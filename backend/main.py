import datetime
import hashlib
import secrets
from datetime import timedelta
from typing import Optional

import oracledb
from jose import jwt, JWTError

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from pydantic import BaseModel

from db import get_connection
import os
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
JWT_ACCESS_TOKEN_EXPIRE_MINUTES = int(
    os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", "30")
)

if not JWT_SECRET_KEY:
    raise RuntimeError("JWT_SECRET_KEY is missing from .env")

security = HTTPBearer()
app = FastAPI(title="SIMS Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
def create_access_token(data: dict):
    to_encode = data.copy()

    expire = datetime.datetime.now(datetime.timezone.utc) + timedelta(
        minutes=JWT_ACCESS_TOKEN_EXPIRE_MINUTES
    )

    to_encode.update({"exp": expire})

    return jwt.encode(
        to_encode,
        JWT_SECRET_KEY,
        algorithm=JWT_ALGORITHM
    )
def get_user_role(connection, user_id: int) -> str:
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT CASE
                WHEN s.student_id IS NOT NULL THEN 'Student'
                WHEN f.faculty_id IS NOT NULL THEN 'Faculty'
                WHEN a.admin_id IS NOT NULL THEN 'Admin'
                ELSE 'User'
            END
            FROM USER_BASE u
            LEFT JOIN STUDENT s ON u.user_id = s.user_id
            LEFT JOIN FACULTY f ON u.user_id = f.user_id
            LEFT JOIN ADMIN a ON u.user_id = a.user_id
            WHERE u.user_id = :1
            """,
            [user_id]
        )
        row = cursor.fetchone()
        return row[0] if row else 'User'
    finally:
        cursor.close()
def require_role(*allowed_roles):
    def role_checker(current_user=Depends(get_current_user)):
        if current_user.get("role") not in allowed_roles:
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to perform this action"
            )

        return current_user

    return role_checker

def serialize_row(row, cursor):
    cols = [col[0].lower() for col in cursor.description]
    result = {}
    for col, val in zip(cols, row):
        if isinstance(val, (datetime.datetime, datetime.date)):
            result[col] = val.isoformat()
        else:
            result[col] = val
    return result


def serialize_rows(rows, cursor):
    return [serialize_row(row, cursor) for row in rows]


def column_exists(connection, table_name: str, column_name: str) -> bool:
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT COUNT(*)
            FROM ALL_TAB_COLUMNS
            WHERE OWNER = 'SYSTEM'
              AND TABLE_NAME = :1
              AND COLUMN_NAME = :2
            """,
            [table_name.upper(), column_name.upper()],
        )
        return cursor.fetchone()[0] > 0
    finally:
        cursor.close()

def table_exists(connection, table_name: str) -> bool:
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT COUNT(*)
            FROM ALL_TABLES
            WHERE OWNER = 'SYSTEM'
              AND TABLE_NAME = :1
            """,
            [table_name.upper()],
        )
        return cursor.fetchone()[0] > 0
    finally:
        cursor.close()

def get_password_backend(connection) -> str:
    if (
        table_exists(connection, 'LOGIN')
        and column_exists(connection, 'LOGIN', 'PASSWORD_HASH')
        and column_exists(connection, 'LOGIN', 'PASSWORD_SALT')
    ):
        return 'login'

    return 'none'


def generate_salt() -> str:
    return secrets.token_hex(32).upper()


def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode('utf-8')).hexdigest()


def hash_password_pbkdf2(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac(
        'sha512',
        password.encode('utf-8'),
        bytes.fromhex(salt),
        100000,
    ).hex().upper()


def verify_password(password: str, stored_hash: str, salt: Optional[str] = None) -> bool:
    if salt:
        return hash_password_pbkdf2(password, salt) == stored_hash
    return hash_password(password) == stored_hash

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    token = credentials.credentials

    try:
        payload = jwt.decode(
            token,
            JWT_SECRET_KEY,
            algorithms=[JWT_ALGORITHM]
        )

        user_id = int(payload.get("sub"))
        token_version = payload.get("token_version")

        if token_version is None:
            raise HTTPException(
                status_code=401,
                detail="Invalid authentication token"
            )

        with get_connection() as connection:
            cursor = connection.cursor()

            cursor.execute(
                """
                SELECT u.is_active, l.token_version
                FROM USER_BASE u
                JOIN LOGIN l ON u.user_id = l.user_id
                WHERE u.user_id = :1
                """,
                [user_id]
            )

            row = cursor.fetchone()
            cursor.close()

            if not row or row[0] != "Y":
                raise HTTPException(
                    status_code=403,
                    detail="Account is inactive or does not exist"
                )

            if int(row[1]) != int(token_version):
                raise HTTPException(
                    status_code=401,
                    detail="Session expired. Please log in again."
                )

            current_role = get_user_role(connection, user_id)

            if current_role not in ("Student", "Faculty", "Admin"):
                raise HTTPException(
                    status_code=403,
                    detail="User role is not authorized"
                )

        return {
            "user_id": user_id,
            "role": current_role,
            "email": payload.get("email")
        }

    except HTTPException:
        raise

    except (JWTError, ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"}
        )



def get_sequence_value(
    connection,
    sequence_name: str,
    table_name: str,
    key_column: str,
    fallback: Optional[int] = None
) -> int:

    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT COUNT(*)
            FROM ALL_SEQUENCES
            WHERE SEQUENCE_OWNER = 'SYSTEM'
              AND SEQUENCE_NAME = :1
            """,
            [sequence_name.upper()],
        )

        if cursor.fetchone()[0] > 0:
            cursor.execute(
                f"SELECT {sequence_name}.NEXTVAL FROM dual"
            )
            return cursor.fetchone()[0]

        cursor.execute(
            f"SELECT NVL(MAX({key_column}), 0) + 1 FROM {table_name}"
        )

        row = cursor.fetchone()

        if row and row[0] is not None:
            return row[0]

        if fallback is not None:
            return fallback

        raise HTTPException(
            status_code=500,
            detail=f"Unable to determine ID for {sequence_name}"
        )

    finally:
        cursor.close()


class ApplicationRequest(BaseModel):
    internship_id: int


class UpdateStatus(BaseModel):
    application_id: int
    status: str


class CompanyRequest(BaseModel):
    company_name: str
    city: str
    state: str


class InternshipRequest(BaseModel):
    title: str
    duration: str
    stipend: float
    company_id: int


class ApprovalRequest(BaseModel):
    application_id: int
    faculty_id: int




class ApprovalDecision(BaseModel):
    decision: str


class RemarkRequest(BaseModel):
    application_id: int
    revision_no: int
    remark_type: str
    remark_text: str


class UserBaseRequest(BaseModel):
    first_name: str
    last_name: str
    email: str
    gender: str
    is_active: str = 'Y'


class StudentCreateRequest(UserBaseRequest):
    dept: str
    cgpa: float
    year_of_study: int


class FacultyCreateRequest(UserBaseRequest):
    designation: str
    dept: str


class AuthRequest(BaseModel):
    identifier: str
    password: Optional[str] = None


class AuthRegisterRequest(UserBaseRequest):
    role: str = 'Student'
    username: Optional[str] = None
    password: Optional[str] = None
    dept: Optional[str] = None
    cgpa: Optional[float] = None
    year_of_study: Optional[int] = None
    designation: Optional[str] = None


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

@app.post("/auth/login")
def auth_login(data: AuthRequest):
    try:
        with get_connection() as connection:
            backend = get_password_backend(connection)

            if backend != "login":
                raise HTTPException(
                    status_code=500,
                    detail="Authentication backend not available"
                )

            cursor = connection.cursor()

            try:
                cursor.execute(
                    """
                    SELECT b.user_id,
                           b.first_name,
                           b.last_name,
                           b.email,
                           b.gender,
                           b.is_active,
                           l.password_hash,
                           l.password_salt,
                           l.is_locked,
                           l.token_version
                    FROM USER_BASE b
                    JOIN LOGIN l ON b.user_id = l.user_id
                    WHERE l.username = :1
                    """,
                    [data.identifier]
                )

                row = cursor.fetchone()

                if not row:
                    raise HTTPException(
                        status_code=401,
                        detail="Invalid credentials"
                    )

                (
                    user_id,
                    first_name,
                    last_name,
                    email,
                    gender,
                    is_active,
                    stored_hash,
                    stored_salt,
                    is_locked,
                    token_version
                ) = row

                if is_locked == "Y":
                    raise HTTPException(
                        status_code=403,
                        detail="Account locked after too many failed attempts"
                    )

                if not data.password:
                    raise HTTPException(
                        status_code=400,
                        detail="Password is required"
                    )

                if not stored_hash or not stored_salt:
                    raise HTTPException(
                        status_code=401,
                        detail="Invalid credentials"
                    )

                if not verify_password(
                    data.password,
                    stored_hash,
                    stored_salt
                ):
                    cursor.execute(
                        """
                        UPDATE LOGIN
                        SET failed_attempts = NVL(failed_attempts, 0) + 1
                        WHERE user_id = :1
                        """,
                        [user_id]
                    )
                    connection.commit()

                    raise HTTPException(
                        status_code=401,
                        detail="Invalid credentials"
                    )

                if is_active != "Y":
                    raise HTTPException(
                        status_code=403,
                        detail="User is inactive"
                    )

                cursor.execute(
                    """
                    UPDATE LOGIN
                    SET failed_attempts = 0,
                        is_locked = 'N'
                    WHERE user_id = :1
                    """,
                    [user_id]
                )
                connection.commit()

                role = get_user_role(connection, user_id)

                result = {
                    "user_id": user_id,
                    "first_name": first_name,
                    "last_name": last_name,
                    "email": email,
                    "gender": gender,
                    "is_active": is_active,
                    "role": role
                }

                cursor.execute(
                    "SELECT student_id FROM STUDENT WHERE user_id = :1",
                    [user_id]
                )
                student_row = cursor.fetchone()

                if student_row:
                    result["student_id"] = student_row[0]

                cursor.execute(
                    "SELECT faculty_id FROM FACULTY WHERE user_id = :1",
                    [user_id]
                )
                faculty_row = cursor.fetchone()

                if faculty_row:
                    result["faculty_id"] = faculty_row[0]

                cursor.execute(
                    "SELECT admin_id FROM ADMIN WHERE user_id = :1",
                    [user_id]
                )
                admin_row = cursor.fetchone()

                if admin_row:
                    result["admin_id"] = admin_row[0]

            finally:
                cursor.close()

            access_token = create_access_token({
                "sub": str(user_id),
                "email": email,
                "role": role,
                "token_version": token_version
            })

            return {
                "access_token": access_token,
                "token_type": "bearer",
                "user": result
            }

    except HTTPException:
        raise

    except oracledb.Error as e:
        print("ORACLE LOGIN ERROR:", str(e))
        print("ORACLE ERROR DETAILS:", e.args)

        raise HTTPException(
            status_code=500,
            detail="Database operation failed"
        )



@app.post("/auth/register")
def auth_register(data: AuthRegisterRequest):

    if data.role != 'Student':
        raise HTTPException(
            status_code=400,
            detail='Public registration is only available for Students'
        )

    if not data.password:
        raise HTTPException(
            status_code=400,
            detail='Password is required'
        )
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                'SELECT user_id FROM USER_BASE WHERE email = :1',
                [data.email],
            )
            if cursor.fetchone():
                raise HTTPException(status_code=409, detail='Email already registered')

            backend = get_password_backend(connection)
            user_id = get_sequence_value(connection, 'seq_user', 'USER_BASE', 'user_id')
            insert_columns = ['user_id', 'first_name', 'last_name', 'email', 'gender', 'is_active']
            insert_values = [user_id, data.first_name, data.last_name, data.email, data.gender, data.is_active]
            if backend == 'login':
                login_id = get_sequence_value(connection, 'seq_login', 'LOGIN', 'login_id', fallback=user_id)
                username = data.username.strip() if data.username else data.email
                salt = generate_salt()
                password_hash = hash_password_pbkdf2(data.password, salt)
                cursor.execute(
                    'INSERT INTO LOGIN (login_id, username, password_hash, password_salt, user_id) VALUES (:1, :2, :3, :4, :5)',
                    [login_id, username, password_hash, salt, user_id],
                )

            if data.role == 'Student':
                if data.dept is None or data.cgpa is None or data.year_of_study is None:
                    raise HTTPException(status_code=400, detail='Student registration requires dept, cgpa, and year_of_study')
                student_id = get_sequence_value(connection, 'seq_student', 'STUDENT', 'student_id', fallback=user_id)
                cursor.execute(
                    'INSERT INTO STUDENT (student_id, user_id, dept, dob, cgpa, year_of_study) VALUES (:1, :2, :3, TO_DATE(:4, \'YYYY-MM-DD\'), :5, :6)',
                    [student_id, user_id, data.dept, '2000-01-01', data.cgpa, data.year_of_study],
                )
                created_id = student_id
            elif data.role == 'Faculty':
                if data.designation is None or data.dept is None:
                    raise HTTPException(status_code=400, detail='Faculty registration requires dept and designation')
                faculty_id = get_sequence_value(connection, 'seq_faculty', 'FACULTY', 'faculty_id', fallback=user_id)
                cursor.execute(
                    'INSERT INTO FACULTY (faculty_id, user_id, designation, dept) VALUES (:1, :2, :3, :4)',
                    [faculty_id, user_id, data.designation, data.dept],
                )
                created_id = faculty_id
            else:
                admin_id = get_sequence_value(connection, 'seq_admin', 'ADMIN', 'admin_id', fallback=user_id)
                cursor.execute(
                    'INSERT INTO ADMIN (admin_id, user_id, role) VALUES (:1, :2, :3)',
                    [admin_id, user_id, 'SuperAdmin'],
                )
                created_id = admin_id

            connection.commit()
            return {
                'message': f'{data.role} registered successfully',
                'user_id': user_id,
                'created_id': created_id,
            }
    except HTTPException:
        raise
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))

@app.post('/auth/change-password')
def change_password(
    data: ChangePasswordRequest,
    current_user=Depends(get_current_user)
):
    try:
        if len(data.new_password) < 8:
            raise HTTPException(
                status_code=400,
                detail="New password must contain at least 8 characters"
            )

        if data.current_password == data.new_password:
            raise HTTPException(
                status_code=400,
                detail="New password must be different from current password"
            )

        with get_connection() as connection:
            cursor = connection.cursor()

            cursor.execute(
                """
                SELECT password_hash, password_salt
                FROM LOGIN
                WHERE user_id = :1
                """,
                [current_user["user_id"]]
            )

            row = cursor.fetchone()

            if not row:
                raise HTTPException(
                    status_code=404,
                    detail="Login account not found"
                )

            stored_hash, stored_salt = row

            if not verify_password(
                data.current_password,
                stored_hash,
                stored_salt
            ):
                raise HTTPException(
                    status_code=401,
                    detail="Invalid current password"
                )

            new_salt = generate_salt()
            new_hash = hash_password_pbkdf2(
                data.new_password,
                new_salt
            )

            cursor.execute(
                """
                UPDATE LOGIN
                SET password_hash = :1,
                    password_salt = :2,
                    failed_attempts = 0,
                    is_locked = 'N'
                WHERE user_id = :3
                """,
                [
                    new_hash,
                    new_salt,
                    current_user["user_id"]
                ]
            )

            connection.commit()

            return {
                "message": "Password changed successfully"
            }

    except HTTPException:
        raise

    except oracledb.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while changing password"
        )

@app.get("/applications/student/{student_id}")
def get_applications_for_student(
    student_id: int,
    current_user=Depends(require_role("Student"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()

            cursor.execute(
                """
                SELECT student_id
                FROM STUDENT
                WHERE user_id = :1
                """,
                [current_user["user_id"]],
            )
            row = cursor.fetchone()

            if not row or row[0] != student_id:
                raise HTTPException(
                    status_code=403,
                    detail="You can only view your own applications"
                )

            cursor.execute(
                """
                SELECT application_id, applied_date, status, student_id, internship_id
                FROM APPLICATION
                WHERE student_id = :1
                ORDER BY application_id DESC
                """,
                [student_id],
            )
            rows = cursor.fetchall()
            return {"data": serialize_rows(rows, cursor), "count": len(rows)}

    except oracledb.Error:
        raise HTTPException(status_code=500, detail="Database error")


@app.get("/approvals/faculty/{faculty_id}")
def get_approvals_for_faculty(
    faculty_id: int,
    current_user=Depends(require_role("Faculty"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()

            cursor.execute(
                """
                SELECT faculty_id
                FROM FACULTY
                WHERE user_id = :1
                """,
                [current_user["user_id"]],
            )
            row = cursor.fetchone()

            if not row or row[0] != faculty_id:
                raise HTTPException(
                    status_code=403,
                    detail="You can only view your own approvals"
                )

            cursor.execute(
                """
                SELECT ap.application_id,
                       ap.faculty_id,
                       f.designation,
                       u.first_name || ' ' || u.last_name AS faculty_name,
                       ap.revision_no,
                       ap.approval_date,
                       ap.decision
                FROM APPROVAL ap
                JOIN FACULTY f ON ap.faculty_id = f.faculty_id
                JOIN USER_BASE u ON f.user_id = u.user_id
                WHERE ap.faculty_id = :1
                ORDER BY ap.application_id DESC
                """,
                [faculty_id],
            )
            rows = cursor.fetchall()
            return {"data": serialize_rows(rows, cursor), "count": len(rows)}

    except oracledb.Error:
        raise HTTPException(status_code=500, detail="Database error")


@app.get('/students/user/{user_id}')
def get_student_by_user_id(
    user_id: int,
    current_user=Depends(get_current_user)
):
    try:
        if current_user["role"] not in ("Student", "Admin"):
            raise HTTPException(status_code=403, detail="Access denied")

        if (
            current_user["role"] == "Student"
            and user_id != current_user["user_id"]
        ):
            raise HTTPException(
                status_code=403,
                detail="You can only view your own profile"
            )
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                """
                SELECT s.student_id,
                       u.user_id,
                       u.first_name,
                       u.last_name,
                       u.email,
                       u.gender,
                       u.is_active,
                       s.dept,
                       s.cgpa,
                       s.year_of_study
                FROM STUDENT s
                JOIN USER_BASE u ON s.user_id = u.user_id
                WHERE u.user_id = :1
                """,
                [user_id],
            )
            row = cursor.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail='Student not found')
            return serialize_row(row, cursor)
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get('/faculty/user/{user_id}')
def get_faculty_by_user_id(
    user_id: int,
    current_user=Depends(get_current_user)
):
    try:
        if current_user["role"] not in ("Faculty", "Admin"):
            raise HTTPException(status_code=403, detail="Access denied")

        if (
            current_user["role"] == "Faculty"
            and user_id != current_user["user_id"]
        ):
            raise HTTPException(
                status_code=403,
                detail="You can only view your own profile"
            )
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                """
                SELECT f.faculty_id,
                       u.user_id,
                       u.first_name,
                       u.last_name,
                       u.email,
                       u.gender,
                       u.is_active,
                       f.designation,
                       f.dept
                FROM FACULTY f
                JOIN USER_BASE u ON f.user_id = u.user_id
                WHERE u.user_id = :1
                """,
                [user_id],
            )
            row = cursor.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail='Faculty not found')
            return serialize_row(row, cursor)
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.post("/apply")
def submit_application(
    data: ApplicationRequest,
    current_user=Depends(require_role("Student"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()

            cursor.execute(
                """
                SELECT student_id
                FROM STUDENT
                WHERE user_id = :1
                """,
                [current_user["user_id"]],
            )
            student = cursor.fetchone()

            if not student:
                raise HTTPException(
                    status_code=404,
                    detail="Student profile not found"
                )

            student_id = student[0]

            cursor.execute(
                """
                INSERT INTO APPLICATION
                (application_id, applied_date, status, student_id,
                 internship_id, created_at, updated_at)
                VALUES (
                    seq_application.NEXTVAL,
                    SYSDATE,
                    'Submitted',
                    :1,
                    :2,
                    SYSTIMESTAMP,
                    SYSTIMESTAMP
                )
                """,
                [student_id, data.internship_id],
            )

            connection.commit()

            return {
                "message": "Application successfully submitted"
            }

    except oracledb.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while submitting application"
        )

@app.get("/applications")
def get_applications(
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                """
                SELECT application_id, applied_date, status, student_id, internship_id
                FROM APPLICATION
                ORDER BY application_id DESC
                """
            )
            rows = cursor.fetchall()
            return {"data": serialize_rows(rows, cursor), "count": len(rows)}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get("/applications/status/{status}")
def get_applications_by_status(
    status: str,
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                """
                SELECT application_id, applied_date, status,
                       student_id, internship_id
                FROM APPLICATION
                WHERE status = :1
                ORDER BY application_id DESC
                """,
                [status],
            )
            rows = cursor.fetchall()
            return {
                "data": serialize_rows(rows, cursor),
                "count": len(rows)
            }
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get("/applications/{app_id}/detail")
def get_application_detail(
    app_id: int,
    current_user=Depends(get_current_user)
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()

            cursor.execute(
                """
                SELECT a.application_id,
                       a.applied_date,
                       a.status,
                       a.student_id,
                       a.internship_id,
                       s.dept,
                       s.cgpa,
                       u.first_name || ' ' || u.last_name AS student_name,
                       i.title AS internship_title,
                       c.company_name,
                       s.user_id
                FROM APPLICATION a
                JOIN STUDENT s ON a.student_id = s.student_id
                JOIN USER_BASE u ON s.user_id = u.user_id
                JOIN INTERNSHIP i ON a.internship_id = i.internship_id
                JOIN COMPANY c ON i.company_id = c.company_id
                WHERE a.application_id = :1
                """,
                [app_id],
            )

            row = cursor.fetchone()

            if not row:
                raise HTTPException(
                    status_code=404,
                    detail="Application not found"
                )

            role = current_user.get("role")
            user_id = current_user.get("user_id")

            if role == "Student":
                if row[-1] != user_id:
                    raise HTTPException(
                        status_code=403,
                        detail="You can only view your own applications"
                    )

            elif role == "Faculty":
                cursor.execute(
                    """
                    SELECT 1
                    FROM FACULTY f
                    JOIN APPROVAL ap
                      ON f.faculty_id = ap.faculty_id
                    WHERE f.user_id = :1
                      AND ap.application_id = :2
                    """,
                    [user_id, app_id]
                )

                if not cursor.fetchone():
                    raise HTTPException(
                        status_code=403,
                        detail="This application is not assigned to you"
                    )

            elif role != "Admin":
                raise HTTPException(
                    status_code=403,
                    detail="You do not have permission to view this application"
                )

            return serialize_row(row[:-1], cursor)

    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.put("/update")
def update_application(data: UpdateStatus):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                """
                UPDATE APPLICATION
                SET status = :1, updated_at = SYSTIMESTAMP
                WHERE application_id = :2
                """,
                [data.status, data.application_id],
            )
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Application ID not found")
            connection.commit()
            return {"message": f"Application {data.application_id} updated to {data.status}"}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.delete("/delete/{app_id}")
def delete_application(
    app_id: int,
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                "DELETE FROM APPLICATION WHERE application_id = :1",
                [app_id],
            )
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Application ID not found")
            connection.commit()
            return {"message": f"Application {app_id} deleted successfully"}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get("/companies")
def get_companies(current_user=Depends(get_current_user)):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                "SELECT company_id, company_name, city, state, is_active FROM COMPANY ORDER BY company_id"
            )
            rows = cursor.fetchall()
            return {"data": serialize_rows(rows, cursor), "count": len(rows)}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.post("/companies")
def create_company(
    data: CompanyRequest,
    current_user: dict = Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()

            try:
                cursor.execute(
                    """
                    INSERT INTO COMPANY
                    (company_id, company_name, city, state)
                    VALUES (seq_company.NEXTVAL, :1, :2, :3)
                    """,
                    [data.company_name, data.city, data.state]
                )

                connection.commit()

                return {
                    "message": "Company created successfully"
                }

            finally:
                cursor.close()

    except oracledb.Error:
        raise HTTPException(
            status_code=500,
            detail="Database operation failed"
        )


@app.put("/companies/{company_id}/deactivate")
def deactivate_company(company_id: int):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                "UPDATE COMPANY SET is_active = 'N' WHERE company_id = :1",
                [company_id],
            )
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Company not found")
            connection.commit()
            return {"message": "Company deactivated"}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get("/internships")
def get_internships():
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                """
                SELECT i.internship_id,
                       i.title,
                       i.duration,
                       i.stipend,
                       i.is_active,
                       c.company_name,
                       c.city
                FROM INTERNSHIP i
                JOIN COMPANY c ON i.company_id = c.company_id
                ORDER BY i.internship_id
                """
            )
            rows = cursor.fetchall()
            return {"data": serialize_rows(rows, cursor), "count": len(rows)}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))

@app.post("/internships")
def create_internship(
    data: InternshipRequest,
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                "INSERT INTO INTERNSHIP (internship_id, title, duration, stipend, company_id) VALUES (seq_internship.NEXTVAL, :1, :2, :3, :4)",
                [data.title, data.duration, data.stipend, data.company_id],
            )
            connection.commit()
            return {"message": "Internship created successfully"}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get("/internships/{internship_id}/eligibility")
def get_internship_eligibility(
    internship_id: int,
    current_user=Depends(get_current_user)
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                """
                SELECT 'year' AS type, TO_CHAR(eligible_year) AS value
                FROM INTERNSHIP_YEAR WHERE internship_id = :1
                UNION ALL
                SELECT 'dept' AS type, eligible_dept AS value
                FROM INTERNSHIP_DEPT WHERE internship_id = :1
                UNION ALL
                SELECT 'gender' AS type, eligible_gender AS value
                FROM INTERNSHIP_GENDER WHERE internship_id = :1
                UNION ALL
                SELECT 'min_cgpa' AS type, TO_CHAR(min_cgpa) AS value
                FROM INTERNSHIP_CGPA WHERE internship_id = :1
                """,
                [internship_id],
            )
            rows = cursor.fetchall()
            return {"data": serialize_rows(rows, cursor), "count": len(rows)}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.put("/internships/{internship_id}/toggle")
def toggle_internship(
    internship_id: int,
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                """
                UPDATE INTERNSHIP
                SET is_active = CASE WHEN is_active = 'Y' THEN 'N' ELSE 'Y' END
                WHERE internship_id = :1
                """,
                [internship_id],
            )
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Internship not found")
            connection.commit()
            return {"message": "Internship active state toggled"}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get("/approvals")
def get_approvals(
    current_user=Depends(get_current_user)
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()

            if current_user["role"] == "Admin":
                cursor.execute(
                    """
                    SELECT ap.application_id,
                           ap.faculty_id,
                           ap.revision_no,
                           ap.approval_date,
                           ap.decision,
                           u.first_name || ' ' || u.last_name AS faculty_name
                    FROM APPROVAL ap
                    JOIN FACULTY f ON ap.faculty_id = f.faculty_id
                    JOIN USER_BASE u ON f.user_id = u.user_id
                    ORDER BY ap.application_id, ap.revision_no
                    """
                )

            elif current_user["role"] == "Faculty":
                cursor.execute(
                    """
                    SELECT ap.application_id,
                           ap.faculty_id,
                           ap.revision_no,
                           ap.approval_date,
                           ap.decision,
                           u.first_name || ' ' || u.last_name AS faculty_name
                    FROM APPROVAL ap
                    JOIN FACULTY f ON ap.faculty_id = f.faculty_id
                    JOIN USER_BASE u ON f.user_id = u.user_id
                    WHERE f.user_id = :1
                    ORDER BY ap.application_id, ap.revision_no
                    """,
                    [current_user["user_id"]]
                )

            else:
                raise HTTPException(
                    status_code=403,
                    detail="Access denied"
                )

            rows = cursor.fetchall()

            return {
                "data": serialize_rows(rows, cursor),
                "count": len(rows)
            }

    except oracledb.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while retrieving approvals"
        )


@app.post("/approvals")
def create_approval(
    data: ApprovalRequest,
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()

            # Check that the application exists
            cursor.execute(
                """
                SELECT application_id
                FROM APPLICATION
                WHERE application_id = :1
                """,
                [data.application_id]
            )

            if not cursor.fetchone():
                raise HTTPException(
                    status_code=404,
                    detail="Application not found"
                )

            # Check that the faculty member exists
            cursor.execute(
                """
                SELECT faculty_id
                FROM FACULTY
                WHERE faculty_id = :1
                """,
                [data.faculty_id]
            )

            if not cursor.fetchone():
                raise HTTPException(
                    status_code=404,
                    detail="Faculty member not found"
                )

            # Generate the next revision number
            cursor.execute(
                """
                SELECT NVL(MAX(revision_no), 0) + 1
                FROM APPROVAL
                WHERE application_id = :1
                  AND faculty_id = :2
                """,
                [data.application_id, data.faculty_id]
            )

            revision_no = cursor.fetchone()[0]

            cursor.execute(
                """
                INSERT INTO APPROVAL
                (
                    application_id,
                    faculty_id,
                    revision_no,
                    approval_date,
                    decision
                )
                VALUES (:1, :2, :3, SYSDATE, 'Pending')
                """,
                [
                    data.application_id,
                    data.faculty_id,
                    revision_no
                ]
            )

            connection.commit()

            return {
                "message": "Application assigned successfully",
                "application_id": data.application_id,
                "faculty_id": data.faculty_id,
                "revision_no": revision_no,
                "decision": "Pending"
            }

    except oracledb.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while assigning application"
        )


@app.put("/approvals/{application_id}/{faculty_id}/{revision_no}")
def update_approval(
    application_id: int,
    faculty_id: int,
    revision_no: int,
    data: ApprovalDecision,
    current_user=Depends(require_role("Faculty"))
):
    try:
        if data.decision not in ("Approved", "Rejected"):
            raise HTTPException(
                status_code=400,
                detail="Decision must be Approved or Rejected"
            )

        with get_connection() as connection:
            cursor = connection.cursor()

            cursor.execute(
                """
                SELECT faculty_id
                FROM FACULTY
                WHERE user_id = :1
                """,
                [current_user["user_id"]]
            )

            faculty = cursor.fetchone()

            if not faculty or faculty[0] != faculty_id:
                raise HTTPException(
                    status_code=403,
                    detail="You cannot update another faculty member's approval"
                )

            cursor.execute(
                """
                UPDATE APPROVAL
                SET decision = :1
                WHERE application_id = :2
                  AND faculty_id = :3
                  AND revision_no = :4
                """,
                [
                    data.decision,
                    application_id,
                    faculty_id,
                    revision_no
                ]
            )

            if cursor.rowcount == 0:
                raise HTTPException(
                    status_code=404,
                    detail="Approval record not found"
                )

            connection.commit()

            return {
                "message": "Approval decision updated successfully"
            }

    except oracledb.Error as e:
        print("APPROVAL UPDATE ERROR:", str(e))
        print("ERROR DETAILS:", e.args)
        raise HTTPException(
            status_code=500,
            detail="Approval update failed"
        )
    
@app.get("/approvals/{application_id}/history")
def get_approval_history(
    application_id: int,
    current_user=Depends(get_current_user)
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()

            if current_user["role"] == "Admin":
                cursor.execute(
                    """
                    SELECT ap.application_id,
                           ap.faculty_id,
                           ap.revision_no,
                           ap.approval_date,
                           ap.decision,
                           u.first_name || ' ' || u.last_name AS faculty_name
                    FROM APPROVAL ap
                    JOIN FACULTY f ON ap.faculty_id = f.faculty_id
                    JOIN USER_BASE u ON f.user_id = u.user_id
                    WHERE ap.application_id = :1
                    ORDER BY ap.revision_no
                    """,
                    [application_id]
                )

            elif current_user["role"] == "Faculty":
                cursor.execute(
                    """
                    SELECT ap.application_id,
                           ap.faculty_id,
                           ap.revision_no,
                           ap.approval_date,
                           ap.decision,
                           u.first_name || ' ' || u.last_name AS faculty_name
                    FROM APPROVAL ap
                    JOIN FACULTY f ON ap.faculty_id = f.faculty_id
                    JOIN USER_BASE u ON f.user_id = u.user_id
                    WHERE ap.application_id = :1
                      AND f.user_id = :2
                    ORDER BY ap.revision_no
                    """,
                    [application_id, current_user["user_id"]]
                )

            elif current_user["role"] == "Student":
                cursor.execute(
                    """
                    SELECT ap.application_id,
                           ap.faculty_id,
                           ap.revision_no,
                           ap.approval_date,
                           ap.decision,
                           u.first_name || ' ' || u.last_name AS faculty_name
                    FROM APPROVAL ap
                    JOIN FACULTY f ON ap.faculty_id = f.faculty_id
                    JOIN USER_BASE u ON f.user_id = u.user_id
                    JOIN APPLICATION a ON ap.application_id = a.application_id
                    JOIN STUDENT s ON a.student_id = s.student_id
                    WHERE ap.application_id = :1
                      AND s.user_id = :2
                    ORDER BY ap.revision_no
                    """,
                    [application_id, current_user["user_id"]]
                )

            else:
                raise HTTPException(
                    status_code=403,
                    detail="Access denied"
                )

            rows = cursor.fetchall()

            return {
                "data": serialize_rows(rows, cursor),

                "count": len(rows)
            }

    except oracledb.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while retrieving approval history"
        )

@app.get("/remarks/{application_id}/{faculty_id}/{revision_no}")
def get_remarks(
    application_id: int,
    faculty_id: int,
    revision_no: int,
    current_user=Depends(get_current_user)
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()

            if current_user["role"] == "Admin":
                pass

            elif current_user["role"] == "Faculty":
                cursor.execute(
                    """
                    SELECT faculty_id
                    FROM FACULTY
                    WHERE user_id = :1
                    """,
                    [current_user["user_id"]]
                )

                faculty = cursor.fetchone()

                if not faculty or faculty[0] != faculty_id:
                    raise HTTPException(
                        status_code=403,
                        detail="You can only view your own remarks"
                    )

            else:
                raise HTTPException(
                    status_code=403,
                    detail="Access denied"
                )

            cursor.execute(
                """
                SELECT remark_id,
                       remark_type,
                       remark_text,
                       remark_date
                FROM REMARK
                WHERE application_id = :1
                  AND faculty_id = :2
                  AND revision_no = :3
                ORDER BY remark_id
                """,
                [application_id, faculty_id, revision_no]
            )

            rows = cursor.fetchall()

            return {
                "data": serialize_rows(rows, cursor),
                "count": len(rows)
            }

    except oracledb.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while retrieving remarks"
        )


@app.post("/remarks")
def create_remark(
    data: RemarkRequest,
    current_user=Depends(require_role("Faculty"))
):
    try:
        if data.remark_type not in (
            "General",
            "Correction",
            "Query",
            "Clarification",
            "Final"
        ):
            raise HTTPException(
                status_code=400,
                detail="Invalid remark type"
            )

        if not data.remark_text.strip():
            raise HTTPException(
                status_code=400,
                detail="Remark text cannot be empty"
            )

        with get_connection() as connection:
            cursor = connection.cursor()

            cursor.execute(
                """
                SELECT faculty_id
                FROM FACULTY
                WHERE user_id = :1
                """,
                [current_user["user_id"]]
            )

            faculty = cursor.fetchone()

            if not faculty:
                raise HTTPException(
                    status_code=404,
                    detail="Faculty profile not found"
                )

            faculty_id = faculty[0]

            # Verify that this approval belongs to the faculty member
            cursor.execute(
                """
                SELECT application_id
                FROM APPROVAL
                WHERE application_id = :1
                  AND faculty_id = :2
                  AND revision_no = :3
                """,
                [
                    data.application_id,
                    faculty_id,
                    data.revision_no
                ]
            )

            if not cursor.fetchone():
                raise HTTPException(
                    status_code=403,
                    detail="You are not assigned to this approval"
                )

            cursor.execute(
                """
                INSERT INTO REMARK
                (
                    remark_id,
                    application_id,
                    faculty_id,
                    revision_no,
                    remark_type,
                    remark_text,
                    remark_date
                )
                VALUES (
                    seq_remark.NEXTVAL,
                    :1, :2, :3, :4, :5, SYSDATE
                )
                """,
                [
                    data.application_id,
                    faculty_id,
                    data.revision_no,
                    data.remark_type,
                    data.remark_text.strip()
                ]
            )

            connection.commit()

            return {
                "message": "Remark created successfully"
            }

    except oracledb.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while creating remark"
        )

@app.delete("/remarks/{remark_id}")
def delete_remark(
    remark_id: int,
    current_user=Depends(get_current_user)
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()

            cursor.execute(
                """
                SELECT faculty_id
                FROM REMARK
                WHERE remark_id = :1
                """,
                [remark_id]
            )

            remark = cursor.fetchone()

            if not remark:
                raise HTTPException(
                    status_code=404,
                    detail="Remark not found"
                )

            if current_user["role"] == "Faculty":
                cursor.execute(
                    """
                    SELECT faculty_id
                    FROM FACULTY
                    WHERE user_id = :1
                    """,
                    [current_user["user_id"]]
                )

                faculty = cursor.fetchone()

                if not faculty or faculty[0] != remark[0]:
                    raise HTTPException(
                        status_code=403,
                        detail="You can only delete your own remarks"
                    )

            elif current_user["role"] != "Admin":
                raise HTTPException(
                    status_code=403,
                    detail="Access denied"
                )

            cursor.execute(
                "DELETE FROM REMARK WHERE remark_id = :1",
                [remark_id]
            )

            connection.commit()

            return {
                "message": "Remark deleted successfully"
            }

    except oracledb.Error:
        raise HTTPException(
            status_code=500,
            detail="Database error while deleting remark"
        )


@app.get("/dashboard/stats")
def get_dashboard_stats(
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute("SELECT COUNT(*) FROM STUDENT")
            total_students = cursor.fetchone()[0]
            cursor.execute("SELECT COUNT(*) FROM INTERNSHIP WHERE is_active = 'Y'")
            total_internships = cursor.fetchone()[0]
            cursor.execute("SELECT COUNT(*) FROM APPLICATION")
            total_applications = cursor.fetchone()[0]
            cursor.execute("SELECT COUNT(*) FROM APPROVAL")
            total_approvals = cursor.fetchone()[0]
            cursor.execute(
                "SELECT status, COUNT(*) AS count FROM APPLICATION GROUP BY status"
            )
            status_counts = [dict(status=row[0], count=row[1]) for row in cursor.fetchall()]
            return {
                "total_students": total_students,
                "total_internships": total_internships,
                "total_applications": total_applications,
                "total_approvals": total_approvals,
                "status_counts": status_counts,
            }
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get("/audit-log")
def get_audit_log(
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                "SELECT audit_id, table_name, operation, record_id, changed_by, changed_at, old_values, new_values FROM AUDIT_LOG ORDER BY changed_at DESC FETCH FIRST 100 ROWS ONLY"
            )
            rows = cursor.fetchall()
            return {"data": serialize_rows(rows, cursor), "count": len(rows)}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get("/users")
def get_users(
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                """
                SELECT u.user_id,
                       u.first_name,
                       u.last_name,
                       u.email,
                       u.gender,
                       u.is_active,
                       CASE
                         WHEN s.student_id IS NOT NULL THEN 'Student'
                         WHEN f.faculty_id IS NOT NULL THEN 'Faculty'
                         WHEN a.admin_id IS NOT NULL THEN 'Admin'
                         ELSE 'Unknown'
                       END AS role
                FROM USER_BASE u
                LEFT JOIN STUDENT s ON u.user_id = s.user_id
                LEFT JOIN FACULTY f ON u.user_id = f.user_id
                LEFT JOIN ADMIN a ON u.user_id = a.user_id
                ORDER BY u.user_id
                """
            )
            rows = cursor.fetchall()
            return {"data": serialize_rows(rows, cursor), "count": len(rows)}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.put("/users/{user_id}/toggle")
def toggle_user(
    user_id: int,
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                "UPDATE USER_BASE SET is_active = CASE WHEN is_active = 'Y' THEN 'N' ELSE 'Y' END WHERE user_id = :1",
                [user_id],
            )
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="User not found")
            connection.commit()
            return {"message": "User active state toggled"}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get("/students")
def get_students(
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                """
                SELECT s.student_id,
                       s.dept,
                       s.cgpa,
                       s.year_of_study,
                       u.first_name || ' ' || u.last_name AS full_name,
                       u.email,
                       u.gender,
                       u.is_active
                FROM STUDENT s
                JOIN USER_BASE u ON s.user_id = u.user_id
                ORDER BY s.student_id
                """
            )
            rows = cursor.fetchall()
            return {"data": serialize_rows(rows, cursor), "count": len(rows)}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))

@app.get("/faculty")
def get_faculty(
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                """
                SELECT f.faculty_id,
                       f.designation,
                       f.dept,
                       u.first_name || ' ' || u.last_name AS full_name,
                       u.email,
                       u.is_active
                FROM FACULTY f
                JOIN USER_BASE u ON f.user_id = u.user_id
                ORDER BY f.faculty_id
                """
            )
            rows = cursor.fetchall()
            return {"data": serialize_rows(rows, cursor), "count": len(rows)}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get("/admin")
def get_admin(
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            cursor.execute(
                """
                SELECT a.admin_id,
                       a.role,
                       u.first_name || ' ' || u.last_name AS full_name,
                       u.email,
                       u.gender,
                       u.is_active
                FROM ADMIN a
                JOIN USER_BASE u ON a.user_id = u.user_id
                ORDER BY a.admin_id
                """
            )
            rows = cursor.fetchall()
            return {"data": serialize_rows(rows, cursor), "count": len(rows)}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            user_id = get_sequence_value(connection, 'seq_user', 'USER_BASE', 'user_id')
            cursor.execute(
                "INSERT INTO USER_BASE (user_id, first_name, last_name, email, gender, is_active) VALUES (:1, :2, :3, :4, :5, :6)",
                [user_id, data.first_name, data.last_name, data.email, data.gender, data.is_active],
            )
            cursor.execute("SELECT seq_student.NEXTVAL FROM dual")
            student_id = cursor.fetchone()[0]
            cursor.execute(
                "INSERT INTO STUDENT (student_id, user_id, dept, cgpa, year_of_study) VALUES (:1, :2, :3, :4, :5)",
                [student_id, user_id, data.dept, data.cgpa, data.year_of_study],
            )
            connection.commit()
            return {"message": "Student created successfully", "student_id": student_id}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.post("/faculty")
def create_faculty(
    data: FacultyCreateRequest,
    current_user=Depends(require_role("Admin"))
):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            user_id = get_sequence_value(connection, 'seq_user', 'USER_BASE', 'user_id')
            cursor.execute(
                "INSERT INTO USER_BASE (user_id, first_name, last_name, email, gender, is_active) VALUES (:1, :2, :3, :4, :5, :6)",
                [user_id, data.first_name, data.last_name, data.email, data.gender, data.is_active],
            )
            cursor.execute("SELECT seq_faculty.NEXTVAL FROM dual")
            faculty_id = cursor.fetchone()[0]
            cursor.execute(
                "INSERT INTO FACULTY (faculty_id, user_id, designation, dept) VALUES (:1, :2, :3, :4)",
                [faculty_id, user_id, data.designation, data.dept],
            )
            connection.commit()
            return {"message": "Faculty created successfully", "faculty_id": faculty_id}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.post("/admin")
def create_admin(data: UserBaseRequest):
    try:
        with get_connection() as connection:
            cursor = connection.cursor()
            user_id = get_sequence_value(connection, 'seq_user', 'USER_BASE', 'user_id')
            cursor.execute(
                "INSERT INTO USER_BASE (user_id, first_name, last_name, email, gender, is_active) VALUES (:1, :2, :3, :4, :5, :6)",
                [user_id, data.first_name, data.last_name, data.email, data.gender, data.is_active],
            )
            cursor.execute("SELECT seq_admin.NEXTVAL FROM dual")
            admin_id = cursor.fetchone()[0]
            cursor.execute(
                "INSERT INTO ADMIN (admin_id, user_id, role) VALUES (:1, :2, :3)",
                [admin_id, user_id, 'SuperAdmin'],
            )
            connection.commit()
            return {"message": "Admin created successfully", "admin_id": admin_id}
    except oracledb.Error as error:
        raise HTTPException(status_code=500, detail=str(error))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8001)
