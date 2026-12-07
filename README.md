# Smart Campus Management Backend

Flask REST API for the six-module AI-powered campus management application.

## 1. Requirements
- Python 3.10+
- MySQL 8+ (or SQLite for initial testing)

## 2. Setup (Windows PowerShell)
```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `.env`. For MySQL, create the database first:
```sql
CREATE DATABASE smart_campus CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```
Then set `DATABASE_URL=mysql+pymysql://root:YOUR_PASSWORD@localhost:3306/smart_campus`.
For first testing, leave the SQLite default in place.

## 3. Run
```powershell
python app.py
```
API base URL: `http://127.0.0.1:5000`
Health check: `GET /api/health`

Tables are created automatically on startup for development. For production, use Flask-Migrate/Alembic migrations.

## 4. Authentication
Register: `POST /api/auth/register`
```json
{"name":"Student One","email":"student@example.com","password":"StrongPass123","student_id":"STU001","department":"CSE"}
```
Public registration creates student accounts only. An admin should assign staff/HOD/admin roles through a protected admin workflow before deployment. This starter package intentionally does not expose public role escalation.

Login: `POST /api/auth/login`
```json
{"email":"student@example.com","password":"StrongPass123"}
```
Use returned token on protected endpoints:
`Authorization: Bearer YOUR_ACCESS_TOKEN`

## 5. API summary
- Auth: `/api/auth/register`, `/api/auth/login`, `/api/auth/me`
- Latecomers: `GET/POST /api/latecomers`, `DELETE /api/latecomers/<id>`
- Classrooms: `GET/POST /api/classrooms`, `PATCH/DELETE /api/classrooms/<id>`
- Hall bookings: `GET/POST /api/hall-bookings`, `PATCH /api/hall-bookings/<id>/decision`
- Gate passes: `GET/POST /api/gate-passes`, `PATCH /api/gate-passes/<id>/decision`
- Events: `GET/POST /api/events`, `POST /api/events/<id>/register`, `GET /api/events/<id>/registrations`
- Complaints: `GET/POST /api/complaints`, `PATCH /api/complaints/<id>`
- Dashboard: `GET /api/dashboard/summary`
- AI: `POST /api/ai/chat`, `GET /api/ai/latecomer-risk/<student_id>`,
  `GET /api/ai/classroom-recommendations?capacity=40`,
  `GET /api/ai/hall-recommendations?people=150`,
  `GET /api/ai/gate-pass-analysis/<student_id>`

## 6. Important notes before production
This is a runnable educational starter backend, not a production-certified campus system. Add admin user provisioning, audit logs, rate limiting, password reset, email verification, file upload validation, pagination, database migrations, HTTPS, restrictive CORS, and formal authorization checks. Add booking time-zone rules and robust time overlap handling. AI modules currently use transparent baseline rules/keywords, not trained or validated predictive models. Have staff review AI flags; never automatically punish or deny students based on predictions.

## 7. Create the first administrator
After the first run has created the database tables, run:
```powershell
python create_admin.py
```
Follow the prompts. Keep this admin password private. This script is for initial local setup only.

To promote a trusted existing account to staff/HOD, do so through a secure admin-only workflow (not public registration). For local development only, an administrator can update the role directly in MySQL after verifying the account.
