import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatCurrency, formatDate } from '../constants.js';

export default function OrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const canAct = ['admin', 'sales_employee'].includes(user.role);

  const [order, setOrder] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () =>
    api(`/orders/${id}`)
      .then((d) => setOrder(d.data))
      .catch((e) => setError(e.message));

  useEffect(() => { load(); }, [id]);

  const runAction = async (path, method, body, successText) => {
    setError('');
    setMsg('');
    setBusy(true);
    try {
      const res = await api(path, { method, body });
      setOrder(res.data);
      setNote('');
      setMsg(successText);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!order && !error) return <p className="muted">Loading order...</p>;

  return (
    <>
      <div className="row-between">
        <div>
          <Link className="small" to="/orders">&larr; Back to Orders</Link>
          <h2 style={{ marginTop: '.25rem' }}>{order ? order.orderNumber : 'Order'}</h2>
        </div>
        {order && <StatusBadge value={order.status} />}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {msg && <div className="alert alert-ok">{msg}</div>}

      {order && (
        <div className="detail-grid">
          <div className="card">
            <h3>Order Summary</h3>
            <dl className="meta">
              <dt>Customer</dt>
              <dd><b>{order.customerName}</b></dd>
              <dt>Contact</dt>
              <dd>{order.customerContact || '—'}</dd>
              <dt>Created By</dt>
              <dd>{order.createdBy?.name || '—'}</dd>
              <dt>Created At</dt>
              <dd>{formatDate(order.createdAt)}</dd>
              <dt>Stock Deducted</dt>
              <dd>{order.stockDeducted ? (order.stockRestored ? 'Yes (Restored on Cancel)' : 'Yes') : 'No'}</dd>
            </dl>

            <h3>Line Items (Price Snapshot)</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Unit Price</th>
                    <th>Qty</th>
                    <th>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item, i) => (
                    <tr key={i}>
                      <td><code>{item.skuSnapshot}</code></td>
                      <td className="wrap">{item.productNameSnapshot}</td>
                      <td>{formatCurrency(item.unitPrice)}</td>
                      <td>{item.quantity}</td>
                      <td><b>{formatCurrency(item.lineTotal)}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ textAlign: 'right', marginTop: '.75rem', fontSize: '1.15rem' }}>
              Grand Total: <b>{formatCurrency(order.totalAmount)}</b>
            </div>

            {canAct && !['Completed', 'Cancelled'].includes(order.status) && (
              <div style={{ borderTop: '1px solid var(--border)', marginTop: '1rem', paddingTop: '1rem' }}>
                <h3>Order Actions</h3>
                <input
                  placeholder="Optional note / cancellation reason..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  style={{ marginBottom: '.65rem' }}
                />
                <div className="actions">
                  {order.status === 'Created' && (
                    <button
                      className="btn btn-ok"
                      disabled={busy}
                      onClick={() =>
                        runAction(`/orders/${order._id}/confirm`, 'POST', { note }, 'Order confirmed and stock deducted.')
                      }
                    >
                      Confirm Order &amp; Deduct Stock
                    </button>
                  )}
                  {order.status === 'Confirmed' && (
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() =>
                        runAction(`/orders/${order._id}/status`, 'PATCH', { status: 'Processing', note }, 'Order marked Processing.')
                      }
                    >
                      Move to Processing
                    </button>
                  )}
                  {order.status === 'Processing' && (
                    <button
                      className="btn btn-ok"
                      disabled={busy}
                      onClick={() =>
                        runAction(`/orders/${order._id}/status`, 'PATCH', { status: 'Completed', note }, 'Order marked Completed.')
                      }
                    >
                      Mark Completed
                    </button>
                  )}
                  <button
                    className="btn btn-danger"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        `/orders/${order._id}/cancel`,
                        'POST',
                        { reason: note },
                        order.stockDeducted ? 'Order cancelled and stock restored.' : 'Order cancelled.'
                      )
                    }
                  >
                    Cancel Order
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="card">
            <h3>Order Status History</h3>
            <ul className="timeline">
              {order.statusHistory.map((h, i) => (
                <li key={i}>
                  <div>
                    {h.previousStatus ? (
                      <>
                        <StatusBadge value={h.previousStatus} /> &rarr; <StatusBadge value={h.newStatus} />
                      </>
                    ) : (
                      <StatusBadge value={h.newStatus} />
                    )}
                  </div>
                  <div className="small muted" style={{ marginTop: '.2rem' }}>
                    {h.updatedBy?.name || 'System'} &middot; {formatDate(h.timestamp)}
                  </div>
                  {h.note && <div className="small" style={{ marginTop: '.2rem' }}>{h.note}</div>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
