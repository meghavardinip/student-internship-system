
# Student Internship Management System (SIMS)

A full-stack, role-based web application designed to streamline student internship applications, faculty reviews, and administrative management within an academic institution.

## Overview

The Student Internship Management System (SIMS) provides a centralized platform for managing the internship application and approval process.

It replaces fragmented manual tracking with a structured workflow where students can explore internship opportunities and apply, faculty members can review assigned applications and provide decisions, and administrators can manage users, internships, and application assignments.

## Key Features

### Student
- Secure registration and login.
- Browse available internship opportunities.
- Check internship eligibility.
- Submit internship applications.
- Track application status and review history.
- View faculty remarks and feedback.
- Change account password.

### Faculty
- View assigned applications.
- Review student applications.
- Approve or reject applications.
- Provide remarks and feedback.
- View application revision history.

### Administrator
- Manage student and faculty accounts.
- Create and manage internship opportunities.
- View and manage applications.
- Assign applications to faculty members.
- Monitor approval decisions and remarks.
- Access dashboard statistics and audit information.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Python, FastAPI |
| Database | Oracle Database XE 21c |
| Database Driver | python-oracledb |
| API Communication | Axios, REST API |
| Authentication | JWT |
| Password Security | PBKDF2-HMAC-SHA512 |

## System Architecture

SIMS follows a three-tier architecture:

1. **Presentation Layer:** React-based user interface.
2. **Application Layer:** FastAPI backend handling business logic, authentication, and authorization.
3. **Database Layer:** Oracle XE storing users, internships, applications, approvals, and related records.

## Project Structure

```text
student-internship-system/
│
├── backend/
│   ├── db.py
│   ├── main.py
│   └── requirements.txt
│
├── frontend/
│   ├── package.json
│   ├── package-lock.json
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── App.css
│       ├── index.css
│       ├── api.js
│       ├── AuthContext.jsx
│       └── pages/
│           ├── Dashboard.jsx
│           ├── Applications.jsx
│           ├── Internships.jsx
│           ├── Approvals.jsx
│           ├── Remarks.jsx
│           ├── Users.jsx
│           ├── Login.jsx
│           ├── Register.jsx
│           └── ChangePassword.jsx
│
├── mkdir screenshots/
│   ├── login.png
│   ├── student-dashboard.png
│   ├── applications.png
│   ├── Approvals.png
│   ├── faculty-dashboard.png
│   └── admin-dashboard.png
│
├── sims.sql
└── README.md
```

## Installation and Setup

### Prerequisites

- Python 3.13
- Node.js and npm
- Oracle Database XE 21c
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/meghavardinip/student-internship-system.git
cd student-internship-system
```

### 2. Configure the Database

- Start Oracle Database XE.
- Ensure the required SIMS database schema and tables are created.
- Configure an application database user with the required permissions.
- Keep your database credentials private.

### 3. Configure the Backend

Navigate to the backend directory:

```bash
cd backend
```

Create a `.env` file inside the backend directory:

```env
DB_DSN=localhost:1521/xepdb1
DB_USER=your_database_user
DB_PASSWORD=your_database_password

JWT_SECRET_KEY=your_secure_secret_key
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=30
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the backend:

```bash
uvicorn main:app --reload
```

Backend URL:

`http://127.0.0.1:8000`

Interactive API documentation:

`http://127.0.0.1:8000/docs`

### 4. Configure the Frontend

Open another terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file inside the frontend directory:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Start the frontend:

```bash
npm run dev
```

Open the application at:

`http://localhost:5173`

## Security Features

- JWT-based authentication.
- Role-based access control for Student, Faculty, and Admin users.
- Password hashing using PBKDF2-HMAC-SHA512 with individual salts.
- Protected API endpoints.
- Failed-login tracking and account-locking support.
- Password change functionality.
- Token version validation to invalidate older sessions after password changes.

## Application Workflow

1. A student registers and logs into the application.
2. The student browses internships and submits an application.
3. An administrator assigns the application to a faculty member.
4. The faculty member reviews the application and provides a decision and remarks.
5. The student monitors the application status and review feedback.
6. Administrators oversee the overall process.

## Application Screenshots

### Login Page

![SIMS Login](<mkdir screenshots/login.png>)

### Student Dashboard

![Student Dashboard](<mkdir screenshots/student-dashboard.png>)

### Student Applications

![Student Applications](<mkdir screenshots/applications.png>)

### Faculty Dashboard

![Faculty Dashboard](<mkdir screenshots/faculty-dashboard.png>)

### Faculty Approvals

![Faculty Approvals](<mkdir screenshots/Approvals.png>)

### Admin Dashboard

![Admin Dashboard](<mkdir screenshots/admin-dashboard.png>)

## Future Improvements

- Public cloud deployment.
- Automated email notifications.
- Enhanced reporting and analytics.
- Additional application monitoring features.

## Author

**Meghavardini P**

GitHub: [meghavardinip](https://github.com/meghavardinip)

**Repository:** [Student Internship Management System](https://github.com/meghavardinip/student-internship-system)

---

*Developed as part of BCSE302L – Database Systems.*
