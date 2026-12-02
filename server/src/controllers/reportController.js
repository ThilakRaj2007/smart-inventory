const Product = require('../models/Product');
const Order = require('../models/Order');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/reports/summary?from=&to=
exports.getSummaryReport = asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  const dateFilter = {};
  if (from || to) {
    dateFilter.createdAt = {};
    if (from) dateFilter.createdAt.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      dateFilter.createdAt.$lte = end;
    }
  }

  const [
    totalProducts,
    activeProducts,
    lowStockProducts,
    stockValuationAgg,
    orderStatusAgg,
    salesAgg,
    recentOrders,
  ] = await Promise.all([
    Product.countDocuments({}),
    Product.countDocuments({ isActive: true }),
    Product.find({ isActive: true, $expr: { $lte: ['$quantity', '$reorderLevel'] } })
      .populate('categoryId', 'categoryName')
      .populate('supplierId', 'supplierName')
      .sort({ quantity: 1 }),
    Product.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: null,
          totalUnits: { $sum: '$quantity' },
          totalStockValue: { $sum: { $multiply: ['$price', '$quantity'] } },
        },
      },
    ]),
    Order.aggregate([
      { $match: dateFilter },
      { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$totalAmount' } } },
    ]),
    Order.aggregate([
      {
        $match: {
          ...dateFilter,
          status: { $in: ['Confirmed', 'Processing', 'Completed'] },
        },
      },
      {
        $group: {
          _id: null,
          confirmedSalesTotal: { $sum: '$totalAmount' },
          confirmedOrderCount: { $sum: 1 },
        },
      },
    ]),
    Order.find(dateFilter)
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 })
      .limit(10),
  ]);

  const statusCounts = {
    Created: 0,
    Confirmed: 0,
    Processing: 0,
    Completed: 0,
    Cancelled: 0,
  };
  let totalOrders = 0;
  for (const row of orderStatusAgg) {
    statusCounts[row._id] = row.count;
    totalOrders += row.count;
  }

  const stockSummary = stockValuationAgg[0] || { totalUnits: 0, totalStockValue: 0 };
  const salesSummary = salesAgg[0] || { confirmedSalesTotal: 0, confirmedOrderCount: 0 };

  res.json({
    success: true,
    data: {
      products: {
        total: totalProducts,
        active: activeProducts,
        lowStockCount: lowStockProducts.length,
        totalUnits: stockSummary.totalUnits,
        totalStockValue: Math.round(stockSummary.totalStockValue * 100) / 100,
      },
      orders: {
        total: totalOrders,
        byStatus: statusCounts,
        confirmedOrderCount: salesSummary.confirmedOrderCount,
        confirmedSalesTotal: Math.round(salesSummary.confirmedSalesTotal * 100) / 100,
      },
      lowStockProducts,
      recentOrders,
    },
  });
});
