const test = require('node:test');
const assert = require('node:assert/strict');
const { validateProductPayload, validateOrderItems } = require('../src/validators/requestValidators');

test('validateProductPayload rejects negative price or missing SKU', () => {
  assert.throws(
    () => validateProductPayload({ name: 'Test', SKU: '', categoryId: '507f1f77bcf86cd799439011', supplierId: '507f1f77bcf86cd799439012', price: 100 }),
    /SKU is required/
  );
  assert.throws(
    () => validateProductPayload({ name: 'Test', SKU: 'SKU-1', categoryId: '507f1f77bcf86cd799439011', supplierId: '507f1f77bcf86cd799439012', price: -5 }),
    /non-negative/
  );
});

test('validateOrderItems rejects empty list, duplicate products, and zero quantity', () => {
  assert.throws(() => validateOrderItems([]), /at least one line item/);
  assert.throws(
    () => validateOrderItems([
      { productId: '507f1f77bcf86cd799439011', quantity: 2 },
      { productId: '507f1f77bcf86cd799439011', quantity: 1 },
    ]),
    /Duplicate product/
  );
  assert.throws(
    () => validateOrderItems([{ productId: '507f1f77bcf86cd799439011', quantity: 0 }]),
    /at least 1/
  );
});
