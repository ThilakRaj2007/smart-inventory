const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    SKU: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 50 },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    reorderLevel: { type: Number, required: true, min: 0, default: 10 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

productSchema.index({ SKU: 1 }, { unique: true });
productSchema.index({ categoryId: 1, isActive: 1 });
productSchema.index({ supplierId: 1 });
productSchema.index({ quantity: 1, reorderLevel: 1 });

module.exports = mongoose.model('Product', productSchema);
