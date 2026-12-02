# REST API Documentation

Base URL: `http://localhost:5000/api`
All protected endpoints require `Authorization: Bearer <JWT_TOKEN>`.

## Authentication
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| POST | `/auth/login` | Public | Authenticate with `{ email, password }`; returns `{ token, user }` |
| GET | `/auth/me` | Any authenticated | Returns current logged-in user |

## Users
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| GET | `/users` | `admin` | List users (filters: `role`, `isActive`, `search`) |
| POST | `/users` | `admin` | Create user `{ name, email, password, role }` |
| PATCH | `/users/:id` | `admin` | Update `name`, `role`, `isActive`, or `password` |

## Categories
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| GET | `/categories` | Any authenticated | List categories (`?activeOnly=true`) |
| POST | `/categories` | `admin`, `inventory_manager` | Create category `{ categoryName, description }` |
| PATCH | `/categories/:id` | `admin`, `inventory_manager` | Update or deactivate category |

## Suppliers
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| GET | `/suppliers` | Any authenticated | List suppliers (`?activeOnly=true&search=`) |
| POST | `/suppliers` | `admin`, `inventory_manager` | Create supplier `{ supplierName, email, phone, address }` |
| PATCH | `/suppliers/:id` | `admin`, `inventory_manager` | Update or deactivate supplier |

## Products
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| GET | `/products` | Any authenticated | Paginated list (`search`, `categoryId`, `supplierId`, `lowStock`, `isActive`, `sort`, `page`, `limit`) |
| GET | `/products/:id` | Any authenticated | Product details |
| POST | `/products` | `admin`, `inventory_manager` | Create product (prevents duplicate SKU; logs opening stock receipt if `quantity > 0`) |
| PATCH | `/products/:id` | `admin`, `inventory_manager` | Update metadata/price/reorderLevel/isActive (blocks direct `quantity` edits) |

## Inventory & Stock Movements
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| GET | `/inventory/movements` | Any authenticated | Paginated audit trail (`productId`, `movementType`, `page`, `limit`) |
| GET | `/inventory/low-stock` | Any authenticated | Active products where `quantity <= reorderLevel` |
| POST | `/inventory/movements` | `admin`, `inventory_manager` | Record `RECEIPT` or `ADJUSTMENT` `{ productId, movementType, quantityChange, reason, referenceId }` |

## Orders
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| GET | `/orders` | Any authenticated | Paginated orders (`status`, `search`, `from`, `to`, `page`, `limit`) |
| GET | `/orders/:id` | Any authenticated | Order details with line-item snapshots and `statusHistory` |
| POST | `/orders` | `admin`, `sales_employee` | Create order (supports `x-idempotency-key` header; computes totals server-side) |
| POST | `/orders/:id/confirm` | `admin`, `sales_employee` | Atomically checks & deducts stock, transitions `Created -> Confirmed` |
| PATCH | `/orders/:id/status` | `admin`, `sales_employee` | Advance `Confirmed -> Processing` or `Processing -> Completed` |
| POST | `/orders/:id/cancel` | `admin`, `sales_employee` | Cancel order; restores stock once if previously confirmed |

## Reports
| Method | Endpoint | Roles | Description |
|---|---|---|---|
| GET | `/reports/summary` | Any authenticated | Sales totals, order counts by status, inventory valuation, low-stock alerts (`?from=&to=`) |
