import oracledb
from db import get_connection
from main import table_exists, column_exists, get_password_backend

with get_connection() as connection:

    print("USER_BASE exists:", table_exists(connection, "USER_BASE"))

    print(
        "LOGIN.PASSWORD_HASH exists:",
        column_exists(connection, "LOGIN", "PASSWORD_HASH")
    )

    print(
        "Password backend:",
        get_password_backend(connection)
    )

    cursor = connection.cursor()
    cursor.execute(
        "SELECT SEQ_USER.NEXTVAL FROM dual"
    )
    print("Sequence test:", cursor.fetchone()[0])
    cursor.close()