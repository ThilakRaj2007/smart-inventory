# Smart Inventory & Order Management System (MERN)

A full-stack MERN application built for retail and distribution businesses to manage product catalogues, categories, suppliers, real-time inventory movements, low-stock alerts, and customer orders with atomic stock validation and audit trails.

## User Roles & Permissions

| Role | Access & Responsibilities |
|---|---|
| **Admin** | Full system access: user management (create, update, deactivate, assign roles), products, categories, suppliers, inventory receipts/adjustments, orders, and reports |
| **Inventory Manager** | Manage products, categories, and suppliers; record stock receipts (`RECEIPT`) and authorised adjustments (`ADJUSTMENT`); view inventory movements, orders, and reports |
| **Sales Employee** | Create customer orders, check live stock availability, confirm orders (triggers atomic stock deduction), update order status (`Processing`, `Completed`), and cancel orders (restores stock once if already confirmed) |
| **Viewer** | Read-only access to products, categories, suppliers, inventory movements, orders, dashboard, and reports |

## Tech Stack
- **Frontend:** React 18, React Router v6, Vite, HTML5, CSS3
- **Backend:** Node.js, Express.js
- **Database:** MongoDB with Mongoose (includes indexes, atomic conditional updates for concurrency safety, and audit snapshots)
- **Security:** JWT authentication, `bcryptjs` password hashing, active-user enforcement, server-side RBAC, centralized error handling

## Project Architecture & Folder Structure

```text
smart-inventory/
├── server/
│   ├── src/
│   │   ├── config/          # MongoDB connection
│   │   ├── models/          # User, Category, Supplier, Product, Order, StockMovement
│   │   ├── validators/      # Server-side payload validation helpers
│   │   ├── services/        # Atomic inventory & order lifecycle business logic
│   │   ├── controllers/     # Route handlers (auth, users, categories, suppliers, products, inventory, orders, reports)
│   │   ├── routes/          # Modular REST API routes
│   │   ├── middleware/      # JWT auth, role authorization, centralized error handler
│   │   ├── utils/           # Constants, ApiError, asyncHandler
│   │   ├── app.js           # Express app setup
│   │   ├── server.js        # Entry point
│   │   └── seed.js          # Realistic sample dataset seeder
│   ├── tests/               # Integration tests (Node built-in test runner + supertest/http)
│   ├── .env.example
│   └── package.json
├── client/
│   ├── src/
│   │   ├── components/      # Navbar, ProtectedRoute, StatusBadge
│   │   ├── context/         # AuthContext (JWT session persistence)
│   │   ├── services/        # API fetch wrapper
│   │   ├── pages/           # Login, Dashboard, Products, Categories, Suppliers, Inventory, Orders, NewOrder, OrderDetail, Reports, Users
│   │   ├── constants.js
│   │   ├── styles.css
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── vite.config.js
│   └── package.json
├── docs/
│   ├── ARCHITECTURE_AND_SCHEMA.md
│   └── API_DOCUMENTATION.md
└── postman/
    └── SmartInventory.postman_collection.json
```

## Prerequisites
- **Node.js** v18+ (v20+ recommended)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string

## Setup & Installation

```bash
# 1. Backend setup
cd server
npm install
cp .env.example .env        # Update MONGO_URI and JWT_SECRET if needed
npm run seed                # Populates demo users, categories, suppliers, products, stock movements & orders
npm run dev                 # Starts API at http://localhost:5000

# 2. Frontend setup (in a new terminal)
cd client
npm install
npm run dev                 # Starts React app at http://localhost:5173
```

### Demo Credentials (`npm run seed`)
| Role | Email | Password |
|---|---|---|
| Admin | `admin@inventory.local` | `Admin@123` |
| Inventory Manager | `inventory@inventory.local` | `Inv@123` |
| Sales Employee | `sales@inventory.local` | `Sales@123` |
| Viewer | `viewer@inventory.local` | `View@123` |

## Key Business Rules Implemented
1. **Server-Side Pricing & Snapshots:** Unit prices, line totals, and order totals are computed exclusively on the server. Each order item stores `productNameSnapshot`, `skuSnapshot`, and `unitPrice` so historical orders remain immutable when catalogue prices change.
2. **Concurrency-Safe Atomic Stock Deduction:** Confirming an order uses atomic conditional `findOneAndUpdate({ _id, quantity: { $gte: qty } }, { $inc: { quantity: -qty } })` per line item with automatic rollback if any subsequent line item lacks sufficient stock—preventing overselling even on standalone MongoDB instances without replica sets, while ensuring stock never drops below zero.
3. **Idempotent Confirmation & Cancellation:** Order state transitions (`Created -> Confirmed -> Processing -> Completed` and `Created/Confirmed/Processing -> Cancelled`) are guarded atomically (`findOneAndUpdate` matching current status). Cancelling an order after stock deduction restores stock **exactly once** and logs `CANCEL_RESTORE` records in `StockMovements`.
4. **Immutable Audit Trail (`StockMovements`):** Every receipt, manual adjustment, order deduction, and cancellation restoration logs `movementType`, `quantity`, `previousQuantity`, `newQuantity`, `referenceId`, `reason`, `updatedBy`, and `createdAt`.
5. **Deactivated Users Blocked Immediately:** `authMiddleware` checks `user.isActive` on every authenticated request; deactivated users cannot log in or use existing tokens.
