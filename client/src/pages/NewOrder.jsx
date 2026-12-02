import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { formatCurrency } from '../constants.js';

export default function NewOrder() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [lines, setLines] = useState([{ productId: '', quantity: 1 }]);
  const [idempotencyKey] = useState(() => `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/products?isActive=true&limit=100&sort=name')
      .then((d) => setProducts(d.data))
      .catch((e) => setError(e.message));
  }, []);

  const productMap = Object.fromEntries(products.map((p) => [p._id, p]));

  const updateLine = (idx, patch) => {
    setLines((prev) => prev.map((line, i) => (i === idx ? { ...line, ...patch } : line)));
  };

  const addLine = () => setLines((prev) => [...prev, { productId: '', quantity: 1 }]);
  const removeLine = (idx) => setLines((prev) => prev.filter((_, i) => i !== idx));

  const previewTotal = lines.reduce((sum, l) => {
    const p = productMap[l.productId];
    return sum + (p ? p.price * (Number(l.quantity) || 0) : 0);
  }, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api('/orders', {
        method: 'POST',
        headers: { 'x-idempotency-key': idempotencyKey },
        body: {
          customerName,
          customerContact,
          items: lines.map((l) => ({ productId: l.productId, quantity: Number(l.quantity) })),
        },
      });
      navigate(`/orders/${res.data._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="narrow">
      <h2>Create Customer Order</h2>
      <p className="muted small">
        Prices and totals are calculated and verified on the server. Confirm the order on the next screen to atomically reserve/deduct stock.
      </p>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <form onSubmit={handleSubmit}>
          <div className="grid-2">
            <label>
              Customer Name
              <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Company or customer name" />
            </label>
            <label>
              Customer Contact
              <input value={customerContact} onChange={(e) => setCustomerContact(e.target.value)} placeholder="Email or phone" />
            </label>
          </div>

          <h3>Order Line Items</h3>
          {lines.map((line, idx) => {
            const p = productMap[line.productId];
            return (
              <div key={idx} className="grid-form" style={{ marginBottom: '.65rem' }}>
                <label>
                  Product
                  <select required value={line.productId} onChange={(e) => updateLine(idx, { productId: e.target.value })}>
                    <option value="">Select product</option>
                    {products.map((prod) => (
                      <option key={prod._id} value={prod._id}>
                        {prod.SKU} — {prod.name} ({formatCurrency(prod.price)} | Avail: {prod.quantity})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Quantity {p ? `(Max ${p.quantity})` : ''}
                  <input
                    type="number"
                    min="1"
                    max={p ? Math.max(p.quantity, 1) : undefined}
                    required
                    value={line.quantity}
                    onChange={(e) => updateLine(idx, { quantity: e.target.value })}
                  />
                </label>
                <div className="actions">
                  <span className="small muted">
                    Subtotal: <b>{formatCurrency(p ? p.price * (Number(line.quantity) || 0) : 0)}</b>
                  </span>
                  {lines.length > 1 && (
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => removeLine(idx)}>Remove</button>
                  )}
                </div>
              </div>
            );
          })}

          <div className="row-between" style={{ marginTop: '1rem' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={addLine}>+ Add Line Item</button>
            <div>
              Estimated Total: <b style={{ fontSize: '1.15rem' }}>{formatCurrency(previewTotal)}</b>
            </div>
          </div>

          <div className="actions" style={{ marginTop: '1rem' }}>
            <button className="btn" type="submit" disabled={busy}>
              {busy ? 'Creating Order...' : 'Create Order'}
            </button>
            <button type="button" className="btn btn-outline" onClick={() => navigate('/orders')}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}
