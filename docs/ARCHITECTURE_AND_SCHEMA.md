# System Architecture & Database Schema

## 1. High-Level Architecture

```text
+---------------------------------------------------------------+
|                    React 18 SPA (Vite)                        |
|  AuthContext · ProtectedRoute · Dashboard · Products · Orders |
|  Categories · Suppliers · Inventory · Reports · Users         |
+-------------------------------+-------------------------------+
                                | REST JSON (Authorization: Bearer <JWT>)
                                v
+---------------------------------------------------------------+
|                  Express.js REST API Server                   |
|  Middleware: CORS -> JSON Parser -> protect -> authorize      |
|  Routes -> Controllers -> Validators -> Business Services     |
|  Centralized Error Handler (ApiError + Mongoose mapping)      |
+-------------------------------+-------------------------------+
                                | Mongoose ODM (Indexed + Atomic Updates)
                                v
+---------------------------------------------------------------+
|                      MongoDB Database                         |
|  Users · Categories · Suppliers · Products                    |
|  Orders (embedded items & statusHistory) · StockMovements     |
+---------------------------------------------------------------+
```

## 2. Database ER-Style Schema

```text
Users (1) ----< (N) Orders (createdBy)
Users (1) ----< (N) StockMovements (updatedBy)
Categories (1) ----< (N) Products (categoryId)
Suppliers (1) ----< (N) Products (supplierId)
Products (1) ----< (N) StockMovements (productId)
Products (1) ----< (N) Orders.items[].productId (with price/SKU/name snapshot)
```

### Collections & Indexes

1. **Users**: `name`, `email` (unique), `passwordHash` (`select: false`), `role`, `isActive`, `createdAt`, `updatedAt`. Index: `{ role: 1, isActive: 1 }`.
2. **Categories**: `categoryName` (unique), `description`, `isActive`, `createdAt`, `updatedAt`. Index: `{ isActive: 1 }`.
3. **Suppliers**: `supplierName`, `email`, `phone`, `address`, `isActive`, `createdAt`, `updatedAt`. Indexes: `{ supplierName: 1 }`, `{ isActive: 1 }`.
4. **Products**: `name`, `SKU` (unique, uppercase), `categoryId`, `supplierId`, `price`, `quantity` (min 0), `reorderLevel`, `isActive`, `createdAt`, `updatedAt`. Indexes: `{ SKU: 1 }`, `{ categoryId: 1, isActive: 1 }`, `{ supplierId: 1 }`, `{ quantity: 1, reorderLevel: 1 }`.
5. **Orders**: `orderNumber` (unique), `customerName`, `customerContact`, `items[]` (`productId`, `productNameSnapshot`, `skuSnapshot`, `unitPrice`, `quantity`, `lineTotal`), `totalAmount`, `status`, `stockDeducted`, `stockRestored`, `idempotencyKey` (unique sparse), `statusHistory[]`, `createdBy`, `createdAt`, `updatedAt`. Indexes: `{ orderNumber: 1 }`, `{ status: 1, createdAt: -1 }`, `{ createdAt: -1 }`.
6. **StockMovements**: `productId`, `movementType`, `quantity` (signed delta), `previousQuantity`, `newQuantity`, `referenceId`, `reason`, `updatedBy`, `createdAt`. Indexes: `{ productId: 1, createdAt: -1 }`, `{ movementType: 1, createdAt: -1 }`, `{ createdAt: -1 }`.

## 3. Concurrency & Atomic Stock Update Strategy

To work reliably on **both standalone local MongoDB instances and Atlas replica sets**:
- **Order Confirmation (`POST /api/orders/:id/confirm`)**:
  - Each line item executes an atomic conditional update:
    `Product.findOneAndUpdate({ _id: item.productId, isActive: true, quantity: { $gte: item.quantity } }, { $inc: { quantity: -item.quantity } })`.
  - If two sales employees confirm orders for the last remaining units simultaneously, MongoDB's document-level write lock guarantees only one conditional `$gte` update succeeds; the second receives `null`, triggers a compensating rollback of any earlier line items in that order, and returns HTTP `400`.
  - Order state is then flipped atomically with `Order.findOneAndUpdate({ _id, status: 'Created', stockDeducted: false }, ...)`.
- **Order Cancellation (`POST /api/orders/:id/cancel`)**:
  - Atomically flips `{ status: 'Cancelled', stockRestored: true }` first while matching `{ stockRestored: false }`. Only the winning call increments product quantities and logs `CANCEL_RESTORE` records, preventing double-restoration under concurrent cancel clicks.
