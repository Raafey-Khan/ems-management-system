# Employee Management System (EMS)

A full-stack Employee Management System with JWT authentication, role-based access control, employee CRUD, organizational hierarchy with circular-reporting protection, and a responsive analytics dashboard with dark mode.

## Live Demo

- **App (Frontend):** https://ems-frontend-app-lemon.vercel.app
- **API (Backend):** https://ems-backend-api-seven.vercel.app ([health check](https://ems-backend-api-seven.vercel.app/api/health))

| Role | Email | Password |
|---|---|---|
| Super Admin | `admin@ems.com` | `Admin@123` |
| HR Manager | `hr@ems.com` | `Hr@12345` |
| Employee | `employee@ems.com` | `Employee@123` |

## Screenshots

![Employees page (dark mode) — search, filters, sorting, pagination and CRUD actions](screenshots/employees-dark.png)

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS, Recharts, Lucide icons |
| Backend | Node.js, Express.js |
| Database | MongoDB (Mongoose ODM) |
| Auth | JWT (stateless) + bcrypt password hashing |
| Testing | Jest, Supertest, mongodb-memory-server |
| Deployment | Vercel (frontend + serverless backend), Docker Compose for local |

## Features

### Authentication
- Login / logout with JWT (`Bearer` token)
- Passwords hashed with bcrypt (salted, 10 rounds)
- Protected routes on both frontend (route guard) and backend (middleware)
- Inactive / soft-deleted accounts cannot log in

### Role-Based Access Control

| Capability | Super Admin | HR Manager | Employee |
|---|---|---|---|
| View dashboard & employee list | ✅ | ✅ | ❌ |
| Create / edit employees | ✅ | ✅ (not Super Admins) | ❌ |
| Delete employees (soft delete) | ✅ | ❌ | ❌ |
| Assign roles | ✅ | ✅ (not Super Admin role) | ❌ |
| Assign reporting managers | ✅ | ❌ | ❌ |
| View org tree | ✅ | ✅ | ✅ |
| View / edit own profile | ✅ | ✅ | ✅ (phone, photo, password only) |

### Dashboard
- Total / Active / Inactive employees, department count
- Employees-by-department bar chart, role distribution donut chart
- Recent joiners feed

### Employee Management
- Full CRUD with auto-generated employee IDs (`EMP-0001`, …)
- Fields: Employee ID, Name, Email, Phone, Department, Designation, Salary, Joining Date, Status, Role, Reporting Manager, Profile Image
- Search by name / email / employee ID (debounced)
- Filter by department, role, status
- Sort by name and joining date (asc/desc)
- Server-side pagination
- Soft delete (record retained, login blocked, reports unassigned)
- CSV bulk import with per-row error reporting

### Organizational Hierarchy
- Assign / reassign reporting manager
- Interactive expandable reporting tree
- Direct reports view for any employee
- **Circular reporting prevention** — the server walks the manager chain and rejects any assignment that would create a cycle (including self-reporting)

### Validation
- Frontend: inline field validation with helpful messages
- Backend: express-validator + Mongoose schema validation (email format, phone 10–15 digits, non-negative salary, required fields, enum checks)

## Project Structure

```
├── backend/            # Express REST API
│   ├── api/index.js    # Vercel serverless entry
│   ├── server.js       # Local server entry
│   ├── src/
│   │   ├── config/     # DB connection (serverless-safe, cached)
│   │   ├── controllers/
│   │   ├── middleware/ # auth (JWT), RBAC, validation, errors
│   │   ├── models/     # Employee schema (bcrypt hooks, soft delete)
│   │   ├── routes/
│   │   ├── seed/       # demo data seeder
│   │   ├── utils/      # circular-reporting detection
│   │   └── validators/
│   └── tests/          # Jest + Supertest integration tests
├── frontend/           # Next.js app
│   └── src/
│       ├── app/        # login, dashboard, employees, organization, profile
│       ├── components/
│       ├── context/    # Auth + Theme (dark mode) providers
│       └── lib/        # typed API client
├── docker-compose.yml
└── sample-employees.csv
```

## Getting Started (Local)

### Prerequisites
- Node.js 18+
- MongoDB (local, Atlas, or use Docker Compose)

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env   # then edit MONGODB_URI and JWT_SECRET
npm run seed           # loads demo organization + accounts
npm run dev            # http://localhost:5000
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env   # NEXT_PUBLIC_API_URL=http://localhost:5000
npm run dev            # http://localhost:3000
```

### Or run everything with Docker

```bash
docker compose up --build
# frontend: http://localhost:3000, API: http://localhost:5000
# Seed demo data:
docker compose exec backend npm run seed
```

### Demo Accounts (after seeding)

| Role | Email | Password |
|---|---|---|
| Super Admin | `admin@ems.com` | `Admin@123` |
| HR Manager | `hr@ems.com` | `Hr@12345` |
| Employee | `employee@ems.com` | `Employee@123` |

## Running Tests

```bash
cd backend
npm test
```

25 integration tests cover authentication, RBAC boundaries, CRUD, validation, soft delete, search/filter/sort/pagination, circular-reporting prevention, org tree and dashboard stats — all against an in-memory MongoDB.

## API Documentation

Base URL: `http://localhost:5000` (local) or your deployed backend URL.
All protected endpoints require the header `Authorization: Bearer <token>`.

### Auth

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Login, returns `{ token, user }` |
| POST | `/api/auth/logout` | Authenticated | Logout (client discards token) |
| GET | `/api/auth/me` | Authenticated | Current user profile |

**POST `/api/auth/login`**

```json
// Request
{ "email": "admin@ems.com", "password": "Admin@123" }

// Response 200
{
  "success": true,
  "message": "Logged in successfully",
  "data": { "token": "<jwt>", "user": { "...": "..." } }
}
```

### Employees

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/employees` | Super Admin, HR | List with search/filter/sort/pagination |
| POST | `/api/employees` | Super Admin, HR | Create employee |
| GET | `/api/employees/:id` | All (Employee: own only) | Get one employee |
| PUT | `/api/employees/:id` | All (Employee: own limited fields) | Update employee |
| DELETE | `/api/employees/:id` | Super Admin | Soft delete |
| PATCH | `/api/employees/:id/manager` | Super Admin | Assign reporting manager |
| GET | `/api/employees/:id/reportees` | Authenticated | Direct reports |
| GET | `/api/employees/meta/departments` | Super Admin, HR | Distinct departments |
| POST | `/api/employees/import` | Super Admin, HR | CSV bulk import (multipart, field `file`) |

**GET `/api/employees` query parameters**

| Param | Example | Description |
|---|---|---|
| `search` | `?search=arjun` | Matches name, email, employee ID |
| `department` | `?department=Engineering` | Exact department filter |
| `role` | `?role=HR_MANAGER` | `SUPER_ADMIN` \| `HR_MANAGER` \| `EMPLOYEE` |
| `status` | `?status=ACTIVE` | `ACTIVE` \| `INACTIVE` |
| `sortBy` | `?sortBy=joiningDate` | `name`, `joiningDate`, `salary`, `department`, `createdAt` |
| `order` | `?order=asc` | `asc` \| `desc` |
| `page` / `limit` | `?page=2&limit=10` | Pagination (limit max 100) |

**POST `/api/employees`**

```json
{
  "name": "Jane Doe",
  "email": "jane@company.com",
  "password": "Secret@123",
  "phone": "+919876543210",
  "department": "Engineering",
  "designation": "Software Engineer",
  "salary": 95000,
  "joiningDate": "2024-04-01",
  "status": "ACTIVE",
  "role": "EMPLOYEE",
  "reportingManager": "<employee-object-id or null>",
  "profileImage": "https://…"
}
```

**PATCH `/api/employees/:id/manager`**

```json
{ "managerId": "<employee-object-id>" }   // or null to clear
```

Returns `400` with `"This assignment would create a circular reporting chain."` if the assignment creates a cycle.

### Organization & Dashboard

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/organization/tree` | Authenticated | Full reporting tree (nested `directReports`) |
| GET | `/api/dashboard/stats` | Super Admin, HR | Aggregate counts + chart data |

### Error Format

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [{ "field": "email", "message": "Please provide a valid email" }]
}
```

Status codes: `400` validation, `401` unauthenticated, `403` forbidden (RBAC), `404` not found, `409` duplicate (email), `500` server error.

## CSV Import Format

See `sample-employees.csv`. Required columns: `name, email, phone, department, designation, salary, joiningDate`. Optional: `password` (default `Welcome@123`), `status`, `role`.

## Deployment (Vercel)

Two Vercel projects from this monorepo:

1. **Backend** — root directory `backend/`. The Express app is exported through `api/index.js` and every route is rewritten to it (`vercel.json`). Environment variables: `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN` (set to the frontend URL).
2. **Frontend** — root directory `frontend/`. Environment variable: `NEXT_PUBLIC_API_URL` (set to the backend URL).

MongoDB is hosted on MongoDB Atlas (free M0 tier works; allow access from `0.0.0.0/0` for Vercel's dynamic IPs).

## Security Notes

- Passwords are bcrypt-hashed and never returned by the API (`select: false` + `toJSON` strip)
- `helmet` for security headers, configurable CORS allowlist
- JWTs expire (default 1 day) and are validated on every request
- Role checks are enforced server-side on every route, not just hidden in the UI
