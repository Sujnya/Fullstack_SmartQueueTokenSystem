# Smart Queue Token System (MERN Stack + Socket.IO)

A full-stack, real-time digital queue and token orchestration platform designed for hospitals, banks, colleges, government offices, and multi-counter service centers.

---

## Key Features

- **3 Role-Based Dashboards**: Customer, Counter Operator, and Administrator with JWT authentication and RBAC.
- **Digital Token Generation & QR Verification**: Unique daily-scoped tokens (`OPD-001`, etc.), scannable QR passes, and instant operator verification.
- **Real-Time Queue Updates (Socket.IO)**: Zero-refresh room-based updates (`service:<id>`, `center:<id>`, `user:<id>`) for customer trackers and public kiosk displays.
- **Concurrency & Duplicate Safety**:
  - MongoDB partial unique index prevents a customer from generating duplicate active tokens for the same service on the same day.
  - Atomic `findOneAndUpdate` queue claims prevent two operators from calling the same token simultaneously.
- **Advanced Queue Operations**: Authorized priority lanes (`normal`, `priority`, `emergency`), skip & recall, counter-to-counter / cross-service transfer, automatic daily `QueueSession` creation, and dynamic rolling wait-time estimation.
- **Notifications**: Real-time Socket.IO alerts + optional Nodemailer email notifications when tokens are generated, approaching, or called.

---

## Project Structure

```text
smart-queue-system/
├── backend/
│   ├── config/          # env, MongoDB connection, Nodemailer transport
│   ├── controllers/     # auth, serviceCenters, services, counters, tokens, queue, notifications, admin
│   ├── middleware/      # JWT protect, RBAC authorize, rate limiting, validation, error handler
│   ├── models/          # User, ServiceCenter, Service, Counter, QueueSession, Token, Notification, ActivityLog
│   ├── routes/          # Express REST API routes
│   ├── services/        # atomic queue ops, wait-time calculation, QR generation, notifications, logs
│   ├── socket/          # Socket.IO room & event handlers
│   ├── tests/           # End-to-end API + Socket.IO integration tests
│   ├── utils/           # ApiError, asyncHandler, dateUtils, database seeder
│   ├── app.js
│   ├── server.js
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/  # Sidebar, Navbar, StatCard, StatusBadge, TokenCard, QRCodeModal, ToastContainer
│   │   ├── context/     # AuthContext, SocketContext, ToastContext
│   │   ├── hooks/       # useAuth, useSocket, useToast
│   │   ├── layouts/     # DashboardLayout, AuthLayout
│   │   ├── pages/       # All 13 pages (Landing, Auth, Customer, Operator, Admin, Live Queue, etc.)
│   │   ├── services/    # Axios API clients
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── .env.example
└── postman/
    ├── Smart_Queue_Token_System.postman_collection.json
    └── API_DOCUMENTATION.md
```

---

## Local Installation & Execution Commands

### 1. Prerequisites
- Node.js v18+ (tested on v26.14.0)
- MongoDB Atlas cluster URI (or local MongoDB)

### 2. Backend Setup
```bash
cd backend
npm install
copy .env.example .env
```

Edit `backend/.env` and set your MongoDB Atlas URI and JWT secret:
```env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/smart-queue-system?retryWrites=true&w=majority
JWT_SECRET=your_strong_random_secret_key
```
*(Optional)* To enable Nodemailer emails, set `EMAIL_ENABLED=true` and provide `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS`.

Seed sample centers, services, counters, and demo users:
```bash
npm run seed
```

Start the backend server:
```bash
npm run dev
```
Backend runs at `http://localhost:5000`.

Run the automated backend API + Socket.IO integration test suite:
```bash
npm test
```

### 3. Frontend Setup
Open a new terminal:
```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```
Frontend runs at `http://localhost:5173`.

---

## Seeded Demo Accounts (after `npm run seed`)

| Role | Email | Password |
| :--- | :--- | :--- |
| Administrator | `admin@smartqueue.com` | `Password123!` |
| Counter Operator 1 | `operator1@smartqueue.com` | `Password123!` |
| Counter Operator 2 | `operator2@smartqueue.com` | `Password123!` |
| Customer | `customer@smartqueue.com` | `Password123!` |
| Priority Customer | `priority@smartqueue.com` | `Password123!` |

---

## Postman Integration

Import [Smart_Queue_Token_System.postman_collection.json](./postman/Smart_Queue_Token_System.postman_collection.json) into Postman and follow [API_DOCUMENTATION.md](./postman/API_DOCUMENTATION.md) for endpoint details, headers, payloads, and JWT setup.
