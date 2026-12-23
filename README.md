# College Event Management System — Backend API

A secure, modular RESTful backend API for managing college events and student registrations, built with **Node.js**, **Express.js**, **MongoDB**, **Mongoose**, **JWT Authentication**, **bcryptjs**, **dotenv**, and **express-validator**.

---

## Features

- **Role-Based Access Control (RBAC)** for `student`, `organizer`, and `admin` roles
- **Secure Authentication** with `bcryptjs` password hashing, `select: false` password projection, and signed JWT Bearer tokens
- **Event Management** with create, read, update, cancel, upcoming/past views, and search by title, category, and date
- **Concurrency-Safe Registration** using:
  - A unique compound MongoDB index `{ event: 1, student: 1 }` to prevent duplicate registrations
  - Atomic conditional `findOneAndUpdate` seat reservation (`$expr: { $lt: ['$registeredCount', '$maxCapacity'] }`) with safe rollback to prevent overbooking
  - Atomic status transition on cancellation to prevent double seat release
- **Organizer Dashboard** with event summaries, active/cancelled/attended counts, available seats, and student search by name or email
- **Comprehensive Request Validation** via `express-validator`, including MongoDB ObjectId validation, date/deadline validation, and capacity checks
- **Centralized Error Handling** for validation errors, invalid ObjectIds, duplicate keys, malformed JSON, JWT errors, and unexpected failures
- **Security Hardening** with `helmet`, configurable `cors`, JSON payload limits, escaped regex queries (ReDoS prevention), and strict privilege checks on public registration

---

## Project Structure

```text
server/
├── config/
│   ├── db.js                  # MongoDB connection setup
│   └── env.js                 # Environment variable loader & validator
├── controllers/
│   ├── authController.js      # Register, login, getMe handlers
│   ├── eventController.js     # Event CRUD, search, cancel handlers
│   └── registrationController.js # Register, my registrations, cancel, organizer dashboard
├── middleware/
│   ├── authMiddleware.js      # protect, optionalProtect, authorize
│   ├── errorMiddleware.js     # notFound & centralized errorHandler
│   └── validateMiddleware.js  # express-validator error formatter
├── models/
│   ├── User.js                # User schema, bcrypt pre-save hook, indexes
│   ├── Event.js               # Event schema, availableSeats virtual, indexes
│   └── Registration.js        # Registration schema, unique { event, student } index
├── routes/
│   ├── authRoutes.js          # /api/auth/*
│   ├── eventRoutes.js         # /api/events/*
│   └── registrationRoutes.js  # /api/registrations/*
├── utils/
│   ├── ApiError.js            # Operational error class
│   ├── asyncHandler.js        # Async route wrapper
│   ├── generateToken.js       # JWT signing helper
│   ├── queryHelpers.js        # escapeRegex, pagination, UTC day range helpers
│   └── seed.js                # Optional dev script to seed admin & organizer accounts
├── validators/
│   ├── authValidator.js
│   ├── eventValidator.js
│   └── registrationValidator.js
├── .env                       # Local environment variables (gitignored)
├── .env.example               # Template environment variables
├── .gitignore
├── package.json
└── server.js                  # Express app factory & server entrypoint
```

---

## Prerequisites

- **Node.js** v18+ (tested with v22)
- **npm** v9+
- **MongoDB** (local instance or MongoDB Atlas connection URI)

---

## Installation & Setup

1. **Navigate to the backend directory:**
   ```bash
   cd server
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Copy `.env.example` to `.env` (if not already present) and update the values:
   ```bash
   cp .env.example .env
   ```

   Generate a strong `JWT_SECRET`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

   | Variable | Required | Description | Default |
   | --- | --- | --- | --- |
   | `NODE_ENV` | No | `development`, `production`, or `test` | `development` |
   | `PORT` | No | Server port | `5000` |
   | `MONGO_URI` | Yes | MongoDB connection string | — |
   | `JWT_SECRET` | Yes | Secret for signing JWTs (min 32 chars in production) | — |
   | `JWT_EXPIRES_IN` | No | Token lifetime (e.g., `7d`, `12h`) | `7d` |
   | `BCRYPT_SALT_ROUNDS` | No | Bcrypt cost factor (minimum 10) | `12` |
   | `CLIENT_ORIGIN` | No | Comma-separated allowed CORS origins | `http://localhost:3000` |
   | `SEED_ADMIN_*` | No | Optional admin seed credentials for `npm run seed` | — |
   | `SEED_ORGANIZER_*` | No | Optional organizer seed credentials for `npm run seed` | — |

4. **(Optional) Seed Admin & Organizer accounts:**
   Because public registration is intentionally restricted to the `student` role, configure `SEED_ADMIN_*` and/or `SEED_ORGANIZER_*` in `.env` and run:
   ```bash
   npm run seed
   ```
   *(Refuses to run when `NODE_ENV=production`.)*

5. **Run the server:**
   - Development (with auto-reload):
     ```bash
     npm run dev
     ```
   - Production:
     ```bash
     npm start
     ```

6. **Verify health check:**
   ```bash
   curl http://localhost:5000/api/health
   ```

---

## Response Format

**Success:**
```json
{
  "success": true,
  "message": "Optional status message",
  "data": { ... },
  "pagination": {
    "total": 42,
    "page": 1,
    "limit": 10,
    "totalPages": 5
  }
}
```

**Error:**
```json
{
  "success": false,
  "message": "Validation failed.",
  "errors": [
    { "field": "email", "message": "Please provide a valid email address.", "location": "body" }
  ]
}
```

---

## API Reference

Protected routes require the HTTP header:
```http
Authorization: Bearer <your_jwt_token>
```

### Health Check

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server & MongoDB readiness check |

---

### Authentication

#### 1. Register Student — `POST /api/auth/register`
- **Access:** Public (restricted to `student` role; sending `organizer` or `admin` returns `403 Forbidden`)
- **Request Body:**
  ```json
  {
    "name": "Aarav Sharma",
    "email": "aarav@college.edu",
    "password": "Password123",
    "department": "Computer Science",
    "studentId": "CS2026001"
  }
  ```
  - Password must be 8–128 characters and include at least one letter and one number.
  - `department` and `studentId` are optional.
- **Response (`201 Created`):** Returns `{ user, token }` (password is never returned).

#### 2. Login — `POST /api/auth/login`
- **Access:** Public (students, organizers, and admins)
- **Request Body:**
  ```json
  {
    "email": "aarav@college.edu",
    "password": "Password123"
  }
  ```
- **Response (`200 OK`):** Returns `{ user, token }`.

#### 3. Get Current User — `GET /api/auth/me`
- **Access:** Private (any authenticated role)
- **Response (`200 OK`):** Returns `{ user }`.

---

### Events

Valid categories: `technical`, `cultural`, `sports`, `workshop`, `seminar`, `hackathon`, `club`, `other`.
Valid statuses: `upcoming`, `cancelled`, `completed`.

#### 1. Create Event — `POST /api/events`
- **Access:** Private (`organizer`, `admin`)
- **Request Body:**
  ```json
  {
    "title": "Annual AI Hackathon 2027",
    "description": "A 24-hour inter-department hackathon focused on applied AI solutions.",
    "category": "hackathon",
    "venue": "Main Auditorium",
    "date": "2027-02-20T09:00:00.000Z",
    "registrationDeadline": "2027-02-15T23:59:59.000Z",
    "maxCapacity": 120
  }
  ```
- **Validation:** `date` and `registrationDeadline` must be valid ISO 8601 future timestamps with `registrationDeadline <= date`; `maxCapacity` must be an integer between `1` and `10000`.
- **Response (`201 Created`):** Returns `{ event }` including computed `availableSeats`.

#### 2. List & Search Events — `GET /api/events`
- **Access:** Public (`?mine=true` requires authenticated `organizer` or `admin`)
- **Query Parameters:**
  - `search` — case-insensitive partial match on event title
  - `category` — filter by category
  - `status` — `upcoming`, `cancelled`, or `completed`
  - `timeframe` — `upcoming`, `past`, or `all`
  - `date` — filter events on a specific date (`YYYY-MM-DD`)
  - `from`, `to` — date range filters
  - `mine` — `true` (returns only events created by the authenticated organizer/admin)
  - `sort` — `date`, `-date`, `createdAt`, `-createdAt`, `title`, `-title`
  - `page` (default `1`), `limit` (default `10`, max `100`)
- **Example:** `GET /api/events?timeframe=upcoming&category=hackathon&search=AI&page=1&limit=10`
- **Response (`200 OK`):** Returns `{ events }` and `pagination`.

#### 3. Get Event Details — `GET /api/events/:id`
- **Access:** Public
- **Response (`200 OK`):** Returns `{ event }` with populated creator metadata and `availableSeats`.

#### 4. Update Event — `PUT /api/events/:id`
- **Access:** Private (owning `organizer` or `admin`)
- **Request Body:** Any subset of `title`, `description`, `category`, `venue`, `date`, `registrationDeadline`, `maxCapacity`, `status` (`upcoming` or `completed`).
- **Safety Rules:**
  - Cancelled events cannot be updated.
  - `registrationDeadline` cannot exceed `date` (checked against merged existing + updated values).
  - `maxCapacity` cannot be lowered below current `registeredCount` (enforced atomically).
- **Response (`200 OK`):** Returns updated `{ event }`.

#### 5. Cancel Event — `DELETE /api/events/:id`
- **Access:** Private (owning `organizer` or `admin`)
- **Request Body (optional):**
  ```json
  {
    "reason": "Venue unavailable due to maintenance"
  }
  ```
- **Behavior:** Marks the event `cancelled`, resets `registeredCount` to `0`, and automatically transitions all active `registered` student registrations for the event to `cancelled`.
- **Response (`200 OK`):** Returns `{ event, affectedRegistrations }`.

---

### Event Registration

#### 1. Register for Event — `POST /api/events/:id/register`
- **Access:** Private (`student`)
- **Behavior:**
  - Rejects cancelled events, past/started events, and registrations after `registrationDeadline`.
  - Prevents overbooking via atomic seat reservation on `Event`.
  - Prevents duplicate registrations via unique compound index `{ event: 1, student: 1 }` with automatic seat rollback on conflict.
  - Re-activates a previously `cancelled` registration atomically if seats remain and the deadline has not passed.
- **Response (`201 Created` or `200 OK` if re-activated):** Returns `{ registration, availableSeats }`.

#### 2. View My Registrations — `GET /api/registrations/my`
- **Access:** Private (`student`; strictly scoped to the authenticated student)
- **Query Parameters:** `status` (`registered`, `cancelled`, `attended`), `page`, `limit`
- **Response (`200 OK`):** Returns `{ registrations }` with populated event details and `pagination`.

#### 3. Cancel Registration — `DELETE /api/registrations/:id`
- **Access:** Private (owning `student` or `admin`)
- **Behavior:**
  - Rejects if already cancelled/attended, or if the event is cancelled or has already started/ended.
  - Atomically transitions status from `registered` to `cancelled`, then safely decrements `Event.registeredCount` so concurrent cancellations cannot double-release a seat.
- **Response (`200 OK`):** Returns `{ registration }`.

---

### Organizer Dashboard

#### Get Event Registrations & Analytics — `GET /api/events/:id/registrations`
- **Access:** Private (owning `organizer` or `admin`)
- **Query Parameters:**
  - `search` — case-insensitive search on student `name` or `email`
  - `status` — filter by `registered`, `cancelled`, or `attended`
  - `page` (default `1`), `limit` (default `20`, max `100`)
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "event": {
        "_id": "...",
        "title": "Annual AI Hackathon 2027",
        "maxCapacity": 120,
        "registeredCount": 45,
        "availableSeats": 75,
        "status": "upcoming"
      },
      "summary": {
        "totalRegistrations": 50,
        "activeRegistrations": 45,
        "cancelledRegistrations": 5,
        "attendedRegistrations": 0,
        "availableSeats": 75
      },
      "registrations": [
        {
          "_id": "...",
          "status": "registered",
          "registeredAt": "2027-01-10T08:30:00.000Z",
          "student": {
            "_id": "...",
            "name": "Aarav Sharma",
            "email": "aarav@college.edu",
            "department": "Computer Science",
            "studentId": "CS2026001"
          }
        }
      ]
    },
    "pagination": {
      "total": 50,
      "page": 1,
      "limit": 20,
      "totalPages": 3
    }
  }
  ```

To view events created by the logged-in organizer, call:
```http
GET /api/events?mine=true
```
