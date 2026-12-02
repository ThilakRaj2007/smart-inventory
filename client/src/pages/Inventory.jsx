import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { MOVEMENT_TYPES, formatDate } from '../constants.js';

export default function Inventory() {
  const { user } = useAuth();
  const canAdjust = ['admin', 'inventory_manager'].includes(user.role);

  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [filterType, setFilterType] = useState('');
  const [page, setPage] = useState(1);

  const [productId, setProductId] = useState('');
  const [movementType, setMovementType] = useState('RECEIPT');
  const [quantityChange, setQuantityChange] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const loadProducts = () =>
    api('/products?limit=100&sort=name')
      .then((d) => setProducts(d.data))
      .catch((e) => setError(e.message));

  const loadMovements = (targetPage = page) => {
    const qs = new URLSearchParams({ page: targetPage, limit: 15 });
    if (filterType) qs.set('movementType', filterType);
    api(`/inventory/movements?${qs.toString()}`)
      .then((d) => {
        setMovements(d.data);
        setPagination(d.pagination);
      })
      .catch((e) => setError(e.message));
  };

  useEffect(() => { loadProducts(); }, []);
  useEffect(() => { loadMovements(page); }, [page, filterType]);

  const handleRecord = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await api('/inventory/movements', {
        method: 'POST',
        body: {
          productId,
          movementType,
          quantityChange: Number(quantityChange),
          referenceId,
          reason,
        },
      });
      setQuantityChange('');
      setReferenceId('');
      setReason('');
      setMsg('Stock movement recorded and inventory updated.');
      loadProducts();
      loadMovements(1);
      setPage(1);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <h2>Inventory &amp; Stock Movements</h2>
      {error && <div className="alert alert-error">{error}</div>}
      {msg && <div className="alert alert-ok">{msg}</div>}

      {canAdjust && (
        <div className="card">
          <h3>Record Stock Receipt or Adjustment</h3>
          <p className="muted small" style={{ marginTop: 0 }}>
            Use positive integers for <b>RECEIPT</b>. For <b>ADJUSTMENT</b>, use positive or negative integers (e.g. <code>-3</code> for damaged units). Stock cannot go below zero.
          </p>
          <form className="grid-form" onSubmit={handleRecord}>
            <label>
              Product
              <select required value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Select product</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.SKU} — {p.name} (Stock: {p.quantity})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Movement Type
              <select value={movementType} onChange={(e) => setMovementType(e.target.value)}>
                <option value="RECEIPT">Stock Receipt (+)</option>
                <option value="ADJUSTMENT">Stock Adjustment (+/-)</option>
              </select>
            </label>
            <label>
              Quantity Change
              <input
                type="number"
                required
                value={quantityChange}
                onChange={(e) => setQuantityChange(e.target.value)}
                placeholder={movementType === 'RECEIPT' ? 'e.g. 25' : 'e.g. -2 or 5'}
              />
            </label>
            <label>
              Reference ID
              <input value={referenceId} onChange={(e) => setReferenceId(e.target.value)} placeholder="GRN / Audit Ref" />
            </label>
            <label>
              Reason
              <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Supplier delivery / cycle count" />
            </label>
            <button className="btn" type="submit">Record Movement</button>
          </form>
        </div>
      )}

      <div className="card">
        <div className="row-between">
          <h3>Audit History (Stock Movements)</h3>
          <select style={{ width: 'auto' }} value={filterType} onChange={(e) => { setFilterType(e.target.value); setPage(1); }}>
            <option value="">All Movement Types</option>
            {MOVEMENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Product</th>
                <th>Type</th>
                <th>Change</th>
                <th>Before &rarr; After</th>
                <th>Reference</th>
                <th>Reason</th>
                <th>By</th>
              </tr>
            </thead>
            <tbody>
              {movements.length === 0 ? (
                <tr><td colSpan={8} className="muted center">No stock movements found.</td></tr>
              ) : (
                movements.map((m) => (
                  <tr key={m._id}>
                    <td className="small">{formatDate(m.createdAt)}</td>
                    <td className="wrap">
                      <code>{m.productId?.SKU}</code> {m.productId?.name}
                    </td>
                    <td><StatusBadge value={m.movementType} /></td>
                    <td><b>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</b></td>
                    <td>{m.previousQuantity} &rarr; <b>{m.newQuantity}</b></td>
                    <td>{m.referenceId || '—'}</td>
                    <td className="wrap small">{m.reason}</td>
                    <td className="small">{m.updatedBy?.name || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pager small muted">
          <span>Page {pagination.page} of {pagination.pages} ({pagination.total} entries)</span>
          <div className="actions">
            <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
            <button className="btn btn-outline btn-sm" disabled={page >= pagination.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      </div>
    </>
  );
}
