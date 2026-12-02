require('dotenv').config();
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const User = require('./models/User');
const Category = require('./models/Category');
const Supplier = require('./models/Supplier');
const Product = require('./models/Product');
const Order = require('./models/Order');
const StockMovement = require('./models/StockMovement');
const orderService = require('./services/orderService');

(async () => {
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    Category.deleteMany({}),
    Supplier.deleteMany({}),
    Product.deleteMany({}),
    Order.deleteMany({}),
    StockMovement.deleteMany({}),
  ]);

  const mkUser = async (name, email, role, pw) =>
    User.create({
      name,
      email,
      role,
      passwordHash: await bcrypt.hash(pw, 10),
      isActive: true,
    });

  const admin = await mkUser('Arjun Menon', 'admin@inventory.local', 'admin', 'Admin@123');
  const invMgr = await mkUser('Kavitha Rao', 'inventory@inventory.local', 'inventory_manager', 'Inv@123');
  const salesEmp = await mkUser('Siddharth Nair', 'sales@inventory.local', 'sales_employee', 'Sales@123');
  await mkUser('Meera Krishnan', 'viewer@inventory.local', 'viewer', 'View@123');

  const [catElectronics, catOffice, catPackaging] = await Category.insertMany([
    { categoryName: 'Electronics & Peripherals', description: 'Monitors, keyboards, docks, and networking gear' },
    { categoryName: 'Office Furniture', description: 'Ergonomic chairs, standing desks, and storage units' },
    { categoryName: 'Packaging & Supplies', description: 'Shipping cartons, thermal labels, and bubble wrap' },
  ]);

  const [supTech, supFurn, supPack] = await Supplier.insertMany([
    {
      supplierName: 'Apex Tech Distributors',
      email: 'orders@apextech.example.com',
      phone: '+91-98400-11223',
      address: 'Plot 14, SIPCOT IT Park, Siruseri, Chennai',
    },
    {
      supplierName: 'Metro Workspace Solutions',
      email: 'sales@metroworkspace.example.com',
      phone: '+91-98400-44556',
      address: '42 Industrial Estate, Guindy, Chennai',
    },
    {
      supplierName: 'SwiftPack Industrial Co.',
      email: 'supply@swiftpack.example.com',
      phone: '+91-98400-77889',
      address: '88 Avinashi Road, Peelamedu, Coimbatore',
    },
  ]);

  const products = await Product.insertMany([
    {
      name: '27-inch 4K IPS Monitor',
      SKU: 'ELEC-MON-27',
      categoryId: catElectronics._id,
      supplierId: supTech._id,
      price: 24500,
      quantity: 28,
      reorderLevel: 10,
    },
    {
      name: 'Mechanical Wireless Keyboard',
      SKU: 'ELEC-KEY-01',
      categoryId: catElectronics._id,
      supplierId: supTech._id,
      price: 4200,
      quantity: 6, // Low stock!
      reorderLevel: 10,
    },
    {
      name: 'USB-C Triple Display Dock',
      SKU: 'ELEC-DCK-03',
      categoryId: catElectronics._id,
      supplierId: supTech._id,
      price: 7800,
      quantity: 19,
      reorderLevel: 8,
    },
    {
      name: 'Ergonomic Mesh Task Chair',
      SKU: 'FURN-CHR-09',
      categoryId: catOffice._id,
      supplierId: supFurn._id,
      price: 11500,
      quantity: 4, // Low stock!
      reorderLevel: 5,
    },
    {
      name: 'Motorized Standing Desk Frame',
      SKU: 'FURN-DSK-02',
      categoryId: catOffice._id,
      supplierId: supFurn._id,
      price: 18900,
      quantity: 12,
      reorderLevel: 4,
    },
    {
      name: 'Heavy-Duty Corrugated Box (50-Pack)',
      SKU: 'PACK-BOX-50',
      categoryId: catPackaging._id,
      supplierId: supPack._id,
      price: 1650,
      quantity: 45,
      reorderLevel: 15,
    },
    {
      name: 'Direct Thermal Shipping Labels (Roll of 1000)',
      SKU: 'PACK-LBL-1K',
      categoryId: catPackaging._id,
      supplierId: supPack._id,
      price: 620,
      quantity: 8, // Low stock!
      reorderLevel: 12,
    },
  ]);

  // Log initial receipts
  await StockMovement.insertMany(
    products.map((p) => ({
      productId: p._id,
      movementType: 'RECEIPT',
      quantity: p.quantity,
      previousQuantity: 0,
      newQuantity: p.quantity,
      referenceId: 'GRN-2026-001',
      reason: 'Initial warehouse stock receipt',
      updatedBy: invMgr._id,
    }))
  );

  // Order 1: Created (unconfirmed)
  await orderService.createOrder({
    customerName: 'BlueWave Technologies Pvt Ltd',
    customerContact: 'procurement@bluewave.example.com',
    items: [
      { productId: products[0]._id, quantity: 3 },
      { productId: products[2]._id, quantity: 2 },
    ],
    userId: salesEmp._id,
  });

  // Order 2: Confirmed & moved to Processing
  const { order: ord2 } = await orderService.createOrder({
    customerName: 'Kovai FinServ Hub',
    customerContact: '+91-94431-22019',
    items: [
      { productId: products[0]._id, quantity: 4 },
      { productId: products[4]._id, quantity: 2 },
    ],
    userId: salesEmp._id,
  });
  await orderService.confirmOrder({ orderId: ord2._id, userId: salesEmp._id, note: 'PO #KV-884 verified' });
  await orderService.advanceOrderStatus({ orderId: ord2._id, nextStatus: 'Processing', userId: salesEmp._id, note: 'Picking & packing in warehouse' });

  // Order 3: Completed
  const { order: ord3 } = await orderService.createOrder({
    customerName: 'Nova Retail Stores',
    customerContact: 'ops@novaretail.example.com',
    items: [
      { productId: products[5]._id, quantity: 5 },
      { productId: products[6]._id, quantity: 4 },
    ],
    userId: admin._id,
  });
  await orderService.confirmOrder({ orderId: ord3._id, userId: admin._id });
  await orderService.advanceOrderStatus({ orderId: ord3._id, nextStatus: 'Processing', userId: salesEmp._id });
  await orderService.advanceOrderStatus({ orderId: ord3._id, nextStatus: 'Completed', userId: salesEmp._id, note: 'Dispatched via BlueDart AWB #991827' });

  // Order 4: Confirmed then Cancelled (demonstrates CANCEL_RESTORE)
  const { order: ord4 } = await orderService.createOrder({
    customerName: 'Zenith Co-Working',
    customerContact: 'admin@zenithwork.example.com',
    items: [{ productId: products[3]._id, quantity: 2 }],
    userId: salesEmp._id,
  });
  await orderService.confirmOrder({ orderId: ord4._id, userId: salesEmp._id });
  await orderService.cancelOrder({ orderId: ord4._id, userId: admin._id, reason: 'Client postponed office expansion' });

  console.log('Seed completed successfully.');
  console.log('Demo accounts: admin@inventory.local / Admin@123 | inventory@inventory.local / Inv@123 | sales@inventory.local / Sales@123 | viewer@inventory.local / View@123');
  process.exit(0);
})();
