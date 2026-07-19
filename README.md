
# College ERP Portal

A full-stack College ERP Portal: **React (Vite) + Tailwind CSS** on the
frontend, **FastAPI + MongoDB (Motor)** on the backend, JWT-based auth with
refresh tokens, and role-based access for **Admin** and **Student** users.

---

## Features

### Authentication

- Signup (student), login, logout
- JWT access tokens + server-tracked refresh tokens (so logout/password
  reset can actually revoke sessions, not just expire eventually)
- Email verification, forgot/reset password, change password
- Bcrypt password hashing with strength validation
- Role-based route guards (Admin / Student)
- Update own display name (`/settings`, both roles)
- **Dev-mode email links:** if no SMTP server is configured, verification
  and reset links (and admin-created temp passwords) are shown directly in
  the UI instead of only appearing in server logs

### Admin Dashboard & Analytics

- Summary cards: total students, faculty, courses, admins, fee collection,
  attendance rate, pending fees
- Bar chart — students by department
- Pie chart — course distribution by enrollment
- Line chart — monthly admissions
- Bar chart — revenue analytics (last 6 months)

### Student Management

- Full CRUD, photo upload, search/filter/pagination, PDF/Excel export
- Creating a student provisions a linked login account (temp password +
  verification email)
- Deleting a student deactivates their login (soft delete, keeps audit
  history valid)

### Faculty Management

- Full CRUD, photo upload, search/filter/pagination, PDF/Excel export
- Subjects/courses tag assignment (free-text labels)
- Faculty have no login account — this app only has Admin/Student roles

### Course Management

- Full CRUD, search/filter/pagination, PDF/Excel export
- Assign one faculty member per course (validated against real faculty)
- Enroll/unenroll students with live search-and-select, with **capacity
  enforcement** (rejects over-enrollment, blocks shrinking capacity below
  current enrollment)

### Attendance

- Mark a whole class for one date in one call; re-marking the same
  student/date **updates** the record instead of duplicating it
- Validates every marked student is actually enrolled in that course
- Correct individual records after the fact
- Filter by course/student/department/date range, with pagination
- Monthly per-student report (present/absent/late/excused %), PDF/Excel export
- Student-facing: own attendance %, own detailed history

### Results / Marks

- Grade and grade point **always derived from marks** (never stored
  independently, so they can't drift)
- Grading scale: A+ (90+) / A (80+) / B+ (70+) / B (60+) / C (50+) / D (40+) / F (<40, fail)
- Blocks adding marks for a student not enrolled in the course, blocks
  duplicate entries
- Semester report with **SGPA** (credit-weighted average) and pass/fail verdict
- Downloadable marksheet PDF (per student, per semester)
- Filtered list + PDF/Excel export
- Student-facing: own semester results, SGPA, marksheet download

### Fees

- Add a fee due; status (pending/overdue) derived from the due date
- Record full or partial payments — status recalculates automatically,
  **rejects overpayment**, generates a stable receipt number on first payment
- Downloadable payment receipt PDF
- Pending-fees report (per-student totals, for collections follow-up)
- Filtered list + PDF/Excel export
- Student-facing: own fee summary, own receipt downloads (verified against
  their own student profile, not just their login)

### Notifications

- Send to **everyone**, **a department**, **a semester**, or **one student**
  (request validated against the chosen target)
- Sent-history list, filterable by type, with delete/retract
- Student-facing: notification feed scoped to what's actually targeted to
  them, unread count, mark-as-read
- Live unread-count badge in the student sidebar

### Assignments & Submissions

- Create an assignment for a course (title, description, due date, max marks)
- Students upload a submission (PDF/Word/image, up to 5MB)
- **Late submissions auto-flagged**; duplicate submissions blocked
- Admin views/downloads each submission and grades with marks + feedback
- Student sees their grade inline once graded

### Timetable

- Weekly schedule per course (day, start/end time, room), time-range validated
- Student view is built from their own enrolled courses only

### Academic Calendar

- Holidays, exams, events, deadlines
- Student view shows upcoming events only (past ones excluded automatically)

### Global Search

- Search Students, Faculty, and Courses in a single query from the admin top nav
- Grouped results, click straight through to the record's edit page

### Activity History (Audit Log)

- Every create/update/delete across every module is logged
- Filterable by module and action type, with actor names resolved

### Other UI/UX

- Breadcrumb navigation on every page, auto-derived from the route
- Dark mode toggle
- Toast notifications
- 404 / 403 / 500 error pages
- Session-timeout warning: after 25 minutes idle, a countdown modal warns
  before automatic logout

---

## Tech Stack

**Frontend:** React (Vite), Tailwind CSS, React Router, Axios, React Hook
Form, TanStack Query, Recharts, React Toastify, Framer Motion, Lucide Icons

**Backend:** Python, FastAPI, Pydantic, JWT (python-jose), Passlib/bcrypt,
Motor (async MongoDB driver), ReportLab (PDF), OpenPyXL (Excel)

**Database:** MongoDB

---

## Project Structure

```
college-erp/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI app, lifespan, routers, CORS, static files
│   │   ├── core/                   # config, security (JWT/bcrypt), logging, exceptions
│   │   ├── db/                     # MongoDB connection, index setup, admin seed
│   │   ├── models/                 # Pydantic request/response/DB models
│   │   ├── repositories/           # Mongo data access layer
│   │   ├── services/               # business logic
│   │   ├── api/
│   │   │   ├── deps.py             # get_current_user, require_role guards
│   │   │   └── v1/                 # one router file per module
│   │   ├── middleware/             # exception handlers, request logging
│   │   └── utils/                  # pagination, file upload, PDF/Excel export
│   ├── uploads/                    # student/faculty/assignment photo & file storage
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── api/                    # axios client + refresh-token interceptor, per-module API services
    │   ├── context/ hooks/         # AuthContext, useAuth, useDarkMode, useIdleTimer
    │   ├── components/
    │   │   ├── common/             # ProtectedRoute, RoleRoute, SessionGuard
    │   │   ├── layout/             # AdminLayout, StudentLayout, Sidebar, Navbar, Breadcrumbs
    │   │   └── ui/                 # Button, Input, Card, Select, Badge, Pagination, etc.
    │   ├── pages/                  # auth/, admin/, student/, settings/, errors/
    │   └── routes/                 # AppRoutes.jsx
    ├── Dockerfile
    └── nginx.conf
└── docker-compose.yml
```

---

## Prerequisites

- Python 3.11+
- Node.js 18+
- A running MongoDB instance (local `mongod`, Docker, or MongoDB Atlas)

---

## Setup (manual)

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\Activate.ps1

pip install -r requirements.txt

cp .env.example .env
# Edit .env:
#   - set MONGO_URI to your MongoDB connection string
#   - set JWT_SECRET_KEY / JWT_REFRESH_SECRET_KEY to long random strings
#   - optionally set SMTP_* to send real emails (otherwise emails are logged to console/logs/app.log)

uvicorn app.main:app --reload --port 8000
```

- API docs: http://localhost:8000/api/docs
- Health check: http://localhost:8000/api/health
- A default admin is seeded on first run from `DEFAULT_ADMIN_EMAIL` /
  `DEFAULT_ADMIN_PASSWORD` in `.env` (defaults: `admin@collegeerp.com` /
  `Admin@12345`). **Change this password immediately in any real deployment.**

### Frontend

```bash
cd frontend
npm install
npm run dev
```

- App: http://localhost:5173
- The Vite dev server proxies `/api` and `/uploads` to
  `http://localhost:8000` (see `vite.config.js`), so no CORS config is
  needed locally.

### Trying it out

1. Start MongoDB, then the backend, then the frontend.
2. Go to http://localhost:5173/signup and create a student account.
3. If no SMTP is configured, the verification link appears directly in the
   signup confirmation screen — click it.
4. Log in as that student, or as the seeded admin, to see the dashboard.

---

## Setup (Docker)

```bash
cp .env.docker.example .env
# Edit .env: set JWT_SECRET_KEY, JWT_REFRESH_SECRET_KEY, DEFAULT_ADMIN_PASSWORD

docker compose up -d --build
```

- App: http://localhost
- API docs: http://localhost:8000/api/docs
- Logs: `docker compose logs -f backend` (or `frontend`, `mongodb`)
- Stop: `docker compose down` (add `-v` to also wipe the MongoDB data volume)

This runs three containers — MongoDB, the FastAPI backend, and the React
frontend served via nginx (which proxies `/api` and `/uploads` to the
backend) — on one Docker network.

---

## Notes on Design Choices

- **Refresh tokens are stored server-side** (keyed by JWT `jti`) so logout
  and password changes can actually revoke sessions.
- **Public signup is student-only.** Admin accounts are seeded/created
  directly; there's no open endpoint to self-register as an admin.
- **Faculty have no login account** — only Admin and Student are real
  auth roles in this app.
- **Emails log to console/file when SMTP isn't configured**, with the
  same links surfaced directly in the UI, so the full verification/reset
  flow is testable without a real mail server.
- **Grades and fee/payment statuses are always derived, never stored
  independently** of the underlying marks/payments — they can't drift out
  of sync.

---

If you'd like anything refined, fixed, extended, or explained further, just ask.
