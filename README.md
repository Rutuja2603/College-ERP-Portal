# College ERP Portal

A production-grade College ERP Portal built as a modular full-stack app:
**React (Vite) + Tailwind CSS** on the frontend, **FastAPI + MongoDB (Motor)**
on the backend, JWT-based auth with refresh tokens, and role-based access
for **Admin** and **Student** users.

This project is being built in parts, on one consistent architecture.
**Part 1** (this delivery) covers the foundation: project structure, DB
connection, full authentication system, protected routes, and the two
role-based dashboard shells.

---

## What's included in Part 1

**Backend**
- Clean modular structure: `core / db / models / repositories / services / api / middleware`
- MongoDB connection via Motor, with index creation on startup
- JWT access + refresh tokens (refresh tokens tracked server-side for real revocation/logout)
- Signup, Login, Refresh, Logout, Email Verification, Forgot/Reset Password, Change Password, `/me`
- Bcrypt password hashing, strong password validation
- Role-based route guards (`admin` / `student`)
- Centralized logging (console + rotating file logs), global exception handlers
- Auto-seeds a default admin account on first run
- Swagger docs at `/api/docs`

**Frontend**
- Vite + React + Tailwind, with a deliberate navy/amber design system (not a generic template look)
- Auth pages: Login, Signup, Forgot Password, Reset Password, Verify Email
- Axios client with automatic access-token refresh on 401
- `AuthContext` + `ProtectedRoute` + `RoleRoute` guards
- Admin dashboard shell + Student dashboard shell, each with their own sidebar/navbar layout
- Dark mode toggle, toast notifications, 404 / 403 / 500 pages

**Nothing left out.** Every module from the original spec — including
Assignments/Submissions, Timetable, Academic Calendar, global search, and
session-timeout handling — now has a working implementation. See Part 11
below for the details.

---

## Part 11 additions: Assignments, Timetable, Calendar, Search, Session Timeout, Deployment

This closes out every remaining item from the original spec plus the
production-readiness gaps flagged earlier.

### Assignments & Submissions
- `assignments` + `assignment_submissions` collections
- Admin: create an assignment for a course (title, description, due date,
  max marks), view all submissions, download each student's file, and grade
  with marks + feedback
- Student: see assignments for enrolled courses, upload a submission
  (PDF/Word/image, up to 5MB) — **submissions past the due date are
  automatically flagged "late"**, duplicate submissions are blocked, and
  once graded the student sees their marks inline
- `/admin/assignments` and `/student/assignments` pages

### Timetable
- `timetable_slots` collection — course + day of week + start/end time +
  room, validated so a slot can't end before it starts
- `/admin/timetable` — add/remove slots, grouped by day
- `/student/timetable` — the student's own weekly schedule, built from
  their enrolled courses' slots only

### Academic Calendar
- `calendar_events` collection — holidays, exams, events, deadlines
- `/admin/calendar` — add/remove events
- `/student/calendar` — upcoming events (past dates excluded automatically)

### Global Search
- `GET /admin/search?q=` — searches Students, Faculty, and Courses in one
  call (top 5 matches each)
- A search bar now lives in the admin top nav — type 2+ characters, see
  grouped results, click through straight to that record's edit page

### Session Timeout Warning
- After 25 minutes of no mouse/keyboard/scroll activity, a modal warns
  "Still there?" with a 60-second countdown before automatic logout
  ("Stay logged in" resets the timer; any real activity elsewhere also
  resets it silently)

### Deployment (Docker)
- `backend/Dockerfile`, `frontend/Dockerfile` (multi-stage, served via
  nginx with SPA routing + `/api` and `/uploads` proxied to the backend
  container), and a root `docker-compose.yml` wiring MongoDB + backend +
  frontend together
- `.env.docker.example` — copy to `.env` next to `docker-compose.yml`,
  fill in real secrets, then `docker compose up -d --build`
- Required secrets (`JWT_SECRET_KEY`, `JWT_REFRESH_SECRET_KEY`,
  `DEFAULT_ADMIN_PASSWORD`) are enforced at container start - compose
  refuses to start with the placeholder values left in

---

## Part 10 additions: Breadcrumbs, Activity History, Settings

**Note on your local fixes:** the `FacultyForm.jsx`, `StudentForm.jsx`, and
`CourseForm.jsx` you edited locally after Part 7 (the `date_of_birth`
empty-string handling and the `.catch()` error handling on faculty/student
list calls) are preserved as-is in this and all future parts — I merged
them in before continuing, so you won't lose that work by updating.

**Backend**
- `GET /admin/activity-log` — a filterable, paginated view over the
  `audit_logs` collection every module has been writing to since Part 2
  (filter by module/entity type or action - create/update/delete), with
  actor names resolved so it reads "Updated Student (roll CSE2024001) by
  Super Admin" instead of raw IDs
- `PUT /auth/me` — update your own display name (available to both roles)

**Frontend**
- **Breadcrumbs** — every page now shows an auto-generated trail
  (Dashboard › Students › Edit) derived from the route, with raw database
  IDs cleanly omitted from the trail
- **Activity History** (`/admin/activity-log`) — the audit trail as a
  readable timeline, filterable by module and action type
- **Settings** (`/admin/settings` and `/student/settings`) — a shared page
  for both roles: update your display name, and change your password
  (reusing the existing `/auth/change-password` endpoint from Part 1)

---

## Part 9 additions: Dashboard Analytics & Charts

Filled in the remaining dashboard requirements from the original spec with
real charts (using `recharts`, already a dependency) instead of placeholder
cards.

**Backend** — `admin.py`'s dashboard summary now also returns:
- `overall_attendance_percentage` — institution-wide, computed across every
  attendance record ever marked
- `monthly_admissions` — student counts grouped by admission month (last 12
  months)
- `course_distribution` — enrolled-student count per course (top 8)
- `revenue_analytics` — fee collected per month (last 6 months)
- `pending_fees_count` — count of fee records still pending/partial/overdue

**One honest substitution:** the spec's "Pending Assignments" widget isn't
included, since there's no Assignments/Submissions module in this build —
**Pending Fees** is shown in its place instead, since it's real data. The
API includes a `note` field explaining this, and the dashboard shows it.

**Frontend** — `/admin` now renders:
- A **bar chart** for Students by Department
- A **pie chart** for Course Distribution (by enrollment)
- A **line chart** for Monthly Admissions
- A **bar chart** for Revenue Analytics
- New stat cards for Attendance Rate and Pending Fees

All grouping/aggregation is done with plain Python (not MongoDB's
`$substrCP` aggregation operator), since that operator isn't supported by
every Mongo-compatible backend/testing tool — this keeps it portable at the
data scale a college ERP actually deals with.

---

## Part 8 additions: Notifications Management

**Backend**
- `notifications` collection + a separate `notification_reads` collection
  (per student, per notification) so one broadcast's read/unread state is
  tracked independently for every student who can see it
- `POST /admin/notifications` — send to **everyone**, **a whole
  department**, **a whole semester**, or **one specific student**; the
  request is validated so, e.g., picking "department" without actually
  supplying a department is rejected, and targeting a student ID that
  doesn't exist is rejected too
- `GET /admin/notifications` — paginated sent-history, filterable by type
- `DELETE /admin/notifications/{id}` — retract a notification
- Student-facing: `GET /student/notifications` (only notifications actually
  targeted to them - broadcast, their department, their semester, or
  personally), `GET /student/notifications/unread-count`, and
  `PUT /student/notifications/{id}/read`

**Frontend**
- `/admin/notifications` — **Send Notification** (title/message/type, and
  a target picker that reveals the right follow-up field - department
  dropdown, semester dropdown, or student search - only when relevant) and
  **Sent History** (list with delete)
- `/student/notifications` — a feed with unread items visually distinct
  (dot + bold), marking as read on click
- The student sidebar now shows a **live unread-count badge** next to
  Notifications

---

## Part 7 additions: Fees Management

**Backend**
- `fees` collection + repository + service - one document per fee due
  (e.g. "Tuition Fee, Semester 3") per student
- `POST /admin/fees` — add a fee due; status (`pending`/`overdue`) is
  derived immediately from the due date
- `PUT /admin/fees/{id}/payment` — record a payment (full or partial).
  Status recalculates automatically (`partial` → `paid`), **rejects
  overpayment** past the remaining balance, and **generates a receipt
  number on the first payment** (kept stable across subsequent partial
  payments on the same fee)
- `PUT /admin/fees/{id}` — correct the due amount/date; blocks setting the
  due amount below what's already been paid
- `GET /admin/fees/{id}/receipt/pdf` — a proper payment receipt PDF
  (receipt number, amount, method, transaction ID, remaining balance) -
  distinct from the plain tabular exports
- `GET /admin/fees/reports/pending` — aggregated pending-fees report
  per student (total due/paid/balance, overdue item count) for collections
  follow-up
- `GET /admin/fees` filtered list (department/fee type/status) +
  PDF/Excel export
- Student-facing: `GET /student/fees` (their own summary + records) and
  `GET /student/fees/{id}/receipt/pdf` (their own receipts only - verified
  against their linked student profile, not just their login)
- Admin dashboard summary now also shows total fee collection

**Frontend**
- `/admin/fees` — a tabbed section: **Add Fee** (search a student, pick fee
  type/semester/amount/due date), **Records** (filterable list with a
  "Pay" button opening a payment modal, receipt download, delete, and
  export), and **Pending Report** (outstanding balances by student, with a
  grand total)
- `/student/fees` — the student's own due/paid/balance summary and a
  per-fee receipt download button
- Admin dashboard now shows a Fee Collection stat card

---

## Fixes alongside Part 6: student-facing pages + email verification UX

Two gaps from earlier parts were fixed here:

1. **The student side only had a dashboard.** Students now have real
   dedicated pages - **My Courses**, **My Attendance**, and **My Results** -
   in their own sidebar, not just summary widgets crammed onto the dashboard.
2. **Email verification felt broken** because no real SMTP server is
   configured by default, so links only ever appeared in backend console
   logs. Now, whenever `SMTP_HOST` is empty in `.env`, the API additionally
   returns the verification/reset link (and, for admin-created accounts, the
   temp password) directly in the response - the frontend shows these as
   clickable links/copyable text right in the UI (signup, forgot-password,
   resend-verification, and the admin's "add student" success screen). Once
   you configure a real `SMTP_HOST`, these dev fields disappear automatically
   and real emails go out instead.

## Part 6 additions: Results/Marks Management

**Backend**
- `results` collection + repository + service - one document per student
  per course, with **grade, grade point, and pass/fail status always
  derived from marks** (never stored independently, so they can't drift
  out of sync with the actual score)
- Grading scale: A+ (90+, 10pt) / A (80+, 9pt) / B+ (70+, 8pt) / B (60+, 7pt)
  / C (50+, 6pt) / D (40+, 5pt) / F (<40, 0pt, fail)
- `POST /admin/results` — add marks; blocks adding for a student not
  enrolled in the course, and blocks duplicate entries (use the edit
  endpoint instead)
- `PUT /admin/results/{id}` — edit marks, grade recalculates automatically
- `GET /admin/results/semester-report` — a student's full semester
  breakdown with **SGPA** (credit-weighted average of grade points) and an
  overall pass/fail verdict
- `GET /admin/results/marksheet/{student_id}/{semester}/pdf` — a proper
  single-student marksheet PDF (header, per-course table, SGPA, result),
  distinct from the plain tabular list export
- `GET /admin/results` filtered list + PDF/Excel export, same pattern as
  every other module
- Student-facing: `GET /student/results?semester=` and
  `GET /student/results/marksheet/{semester}/pdf` for self-service access

**Frontend**
- `/admin/results` — a tabbed section: **Enter Marks** (pick a course,
  enter/edit marks per enrolled student, grade shown live), **Records**
  (filterable list with delete + export), and **Semester Reports** (search
  a student, pick a semester, see their SGPA table and download the
  marksheet)
- `/student/results` — the student's own semester results, SGPA, and a
  marksheet download button

---

## Part 5 additions: Attendance Management

Attendance ties Courses (who's enrolled) and Students together - one
document per student, per course, per date.

**Backend**
- `attendance` collection + repository + service
- `POST /admin/attendance/mark` — bulk-marks a whole class for one date in
  one call; marking the same student/course/date twice **updates** the
  existing record instead of creating a duplicate (upsert on
  `course_id + student_id + date`)
- Validates every student being marked is actually enrolled in that course
- `GET /admin/attendance/course/{id}/date/{date}` — fetches existing marks
  for a class so the "Mark Attendance" screen can pre-fill from an earlier
  save
- `GET /admin/attendance` — filter by course, student, department, and a
  date range, with pagination
- `PUT /admin/attendance/{id}` — correct a single record after the fact
- `GET /admin/attendance/reports/monthly` — per-student present/absent/
  late/excused counts and attendance % for a course + month
- PDF/Excel export honoring the same filters as the list view
- New student-facing endpoints: `GET /student/attendance/summary` (their
  own overall attendance %) and `GET /student/courses` (their enrolled
  courses) — both handle gracefully if a student's login isn't yet linked
  to a Student profile (returns a clear 404 rather than crashing)

**Frontend**
- `/admin/attendance` — a tabbed section:
  - **Mark Attendance**: pick a course + date, the roster loads (pre-filled
    if already marked that day), click each student's status, "mark all"
    shortcuts, save
  - **Records**: filterable/paginated history with inline status correction
    and PDF/Excel export
  - **Monthly Reports**: per-student attendance % table for a course/month,
    color-coded by attendance health
- Student dashboard now shows a live **attendance %** stat card and their
  enrolled courses, instead of Part 1's placeholder card

---

## Part 4 additions: Course Management

Courses are the entity that ties Students and Faculty together.

**Backend**
- `courses` collection + repository + service, same pagination/search/filter/
  export pattern as Students and Faculty
- Full CRUD at `/api/v1/admin/courses`
- `PUT /admin/courses/{id}/faculty` — assigns (or unassigns) one faculty
  member; validates the faculty member exists and denormalizes their name
  onto the course for fast list rendering
- `PUT /admin/courses/{id}/students` — sets the full enrolled-student list;
  validates every student ID exists and **enforces the course's `capacity`**
  (rejects enrollment if it would exceed the seat limit; also blocks
  shrinking `capacity` below the current enrollment on update)
- Admin dashboard summary now also returns `total_courses`

**Frontend**
- `/admin/courses` — searchable/filterable (department/semester/status)
  table showing faculty and enrollment (`X / capacity`), with PDF/Excel export
- `/admin/courses/new` and `/admin/courses/:id/edit` — course details form,
  plus (on edit) a **Faculty Assignment** card and an **Enrolled Students**
  card with live search-and-select enrollment (search a student, click to
  add/remove, save)
- "Courses" added to the admin sidebar; dashboard now shows a courses stat card

**Note:** Faculty's `subjects`/`courses` tag lists from Part 3 remain simple
free-text labels — they're independent of the real Course/Faculty
relationship introduced here (`Course.faculty_id`). This is a deliberate,
low-risk choice to avoid a data migration; a future part could reconcile them
if desired.

---

## Part 3 additions: Faculty Management

Faculty members do **not** get a login account — this app only has Admin
and Student roles (per spec), so a Faculty record is a pure management
entity the admin maintains, with no linked `User`/auth flow.

**Backend**
- `faculty` collection + repository + service, mirroring the Student module's
  structure exactly (same pagination/search/filter/export/photo patterns)
- Full CRUD at `/api/v1/admin/faculty`, plus dedicated
  `PUT /admin/faculty/{id}/subjects` and `.../courses` endpoints for
  assigning subjects/courses (stored as string lists for now — these will
  become real references once the Course module exists)
- Admin dashboard summary now also returns `total_faculty` and a
  `students_by_department` breakdown

**Frontend**
- `/admin/faculty` — searchable/filterable (department/designation/status)
  table with PDF/Excel export
- `/admin/faculty/new` and `/admin/faculty/:id/edit` — form with photo
  upload and a "Subjects & Courses" panel using a new reusable `TagInput`
  chip-entry component
- "Faculty" added to the admin sidebar; dashboard now shows a faculty stat
  card and a students-by-department bar breakdown

---

## Part 2 additions: Student Management

**Backend**
- `students` collection + repository (`app/repositories/student_repository.py`)
- `StudentService` (`app/services/student_service.py`) — creating a student
  also provisions a linked login `User` account with a random temp password,
  emails both a verification link and the temp password
- Full CRUD + search/filter/pagination + photo upload + PDF/Excel export
  (`app/api/v1/students.py`, mounted at `/api/v1/admin/students`)
- Generic, reusable `PaginationParams` dependency, `pdf_export.py` /
  `excel_export.py` report builders, and `file_upload.py` image-upload helper
  — all built to be reused by every future module (Faculty, Courses, etc.)
- `AuditLogRepository` — every create/update/delete now writes an audit
  trail entry (`audit_logs` collection)
- Deleting a student deactivates (not hard-deletes) their login account, so
  audit history stays valid

**Frontend**
- `/admin/students` — searchable, filterable (department/semester/status),
  paginated table with PDF/Excel export buttons
- `/admin/students/new` and `/admin/students/:id/edit` — add/edit form with
  validation, plus in-place photo upload on the edit page
- New reusable UI primitives: `Select`, `Badge`, `Pagination`, `ConfirmDialog`,
  `EmptyState`, and a `useDebouncedValue` hook for the search box
- "Students" added to the admin sidebar

---

## Prerequisites

- Python 3.11+
- Node.js 18+
- A running MongoDB instance (local `mongod`, Docker, or MongoDB Atlas)

---

## Backend setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate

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
- On first startup, a default admin is seeded using `DEFAULT_ADMIN_EMAIL` /
  `DEFAULT_ADMIN_PASSWORD` from `.env` (defaults: `admin@collegeerp.com` /
  `Admin@12345`). **Log in and change this password immediately** in any
  real deployment.

## Frontend setup

```bash
cd frontend
npm install
npm run dev
```

- App: http://localhost:5173
- The Vite dev server proxies `/api` and `/uploads` to `http://localhost:8000`
  (see `vite.config.js`), so no CORS configuration is needed locally.

## Trying it out

1. Start MongoDB, then the backend, then the frontend (in that order).
2. Go to http://localhost:5173/signup and create a student account.
3. Check the backend console/`logs/app.log` for the "[DEV EMAIL]" verification
   link (unless you configured real SMTP), and open it to verify the account.
4. Log in as that student, or log in as the seeded admin
   (`admin@collegeerp.com` / `Admin@12345`) to see the admin dashboard.

## Project structure

```
college-erp/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI app, lifespan, routers, CORS, static files
│   │   ├── core/                   # config, security (JWT/bcrypt), logging, exceptions
│   │   ├── db/                     # MongoDB connection, index setup, admin seed
│   │   ├── models/                 # Pydantic request/response/DB models
│   │   ├── repositories/           # Mongo data access (users, refresh tokens)
│   │   ├── services/                # business logic (auth, email)
│   │   ├── api/
│   │   │   ├── deps.py             # get_current_user, require_role guards
│   │   │   └── v1/                 # auth.py, admin.py, student.py routers
│   │   └── middleware/             # exception handlers, request logging
│   ├── uploads/                    # student/faculty/assignment/profile file storage
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    └── src/
        ├── api/                    # axios client + refresh-token interceptor, API services
        ├── context/ hooks/         # AuthContext, useAuth, useDarkMode
        ├── components/
        │   ├── common/             # ProtectedRoute, RoleRoute
        │   ├── layout/             # AdminLayout, StudentLayout, Sidebar, Navbar, AuthLayout
        │   └── ui/                 # Button, Input, Card, Spinner, StatCard
        ├── pages/                  # auth/, admin/, student/, errors/
        └── routes/                 # AppRoutes.jsx
```

## Notes on design choices

- **Refresh tokens are stored server-side** (in `refresh_tokens`, keyed by JWT `jti`)
  so logout and password-change/reset can actually revoke sessions — a
  purely stateless refresh token can't be revoked before it expires.
- **Public signup is student-only.** Admin accounts are seeded/created directly;
  there's no open endpoint to self-register as an admin.
- **Emails are logged to console/file when SMTP isn't configured**, so the full
  verify-email / forgot-password flow is testable without a real mail server.

---

## Running with Docker (production-style deployment)

This is an alternative to the manual `pip install` / `npm install` setup
described earlier in this README — use whichever you prefer.

1. Make sure Docker and Docker Compose are installed.
2. Copy the env template and fill in real values:
   ```bash
   cp .env.docker.example .env
   ```
   Edit `.env` — at minimum set `JWT_SECRET_KEY`, `JWT_REFRESH_SECRET_KEY`,
   and `DEFAULT_ADMIN_PASSWORD` to real values (compose refuses to start
   otherwise).
3. Build and start everything:
   ```bash
   docker compose up -d --build
   ```
4. Visit **http://localhost** for the app, **http://localhost:8000/api/docs**
   for the API docs.
5. Logs: `docker compose logs -f backend` (or `frontend`, or `mongodb`).
6. Stop everything: `docker compose down` (add `-v` to also wipe the
   MongoDB data volume).

This starts three containers — MongoDB, the FastAPI backend, and the React
frontend served via nginx (which also proxies `/api` and `/uploads` to the
backend) — all on one Docker network.

---

### Status

Every module from the original spec is now implemented and tested:
Authentication, Admin/Student Dashboards with analytics, Student/Faculty/
Course Management, Attendance, Results, Fees, Notifications, Assignments,
Timetable, Academic Calendar, global search, breadcrumbs, activity history,
settings, session-timeout handling, and Docker deployment.

If you'd like anything refined, fixed, extended further, or explained,
just ask.
