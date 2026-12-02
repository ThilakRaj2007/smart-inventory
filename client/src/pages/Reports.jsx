import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import StatusBadge from '../components/StatusBadge.jsx';
import { ORDER_STATUSES, formatCurrency } from '../constants.js';

export default function Reports() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    setError('');
    try {
      const qs = new URLSearchParams();
      if (from) qs.set('from', from);
      if (to) qs.set('to', to);
      const res = await api(`/reports/summary?${qs.toString()}`);
      setReport(res.data);
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <>
      <h2>Inventory &amp; Sales Reports</h2>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <form
          className="grid-form"
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        >
          <label>
            From Date
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>
            To Date
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <div className="actions">
            <button className="btn" type="submit">Apply Period</button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => { setFrom(''); setTo(''); setTimeout(load, 0); }}
            >
              Reset
            </button>
          </div>
        </form>
      </div>

      {report && (
        <>
          <div className="grid-4">
            <div className="stat c-ok">
              <div className="stat-value">{formatCurrency(report.orders.confirmedSalesTotal)}</div>
              <div className="stat-label">Sales Revenue (Confirmed / Processing / Completed)</div>
            </div>
            <div className="stat">
              <div className="stat-value">{formatCurrency(report.products.totalStockValue)}</div>
              <div className="stat-label">Current Inventory Valuation</div>
            </div>
            <div className="stat c-warn">
              <div className="stat-value">{report.products.totalUnits}</div>
              <div className="stat-label">Total Units On Hand</div>
            </div>
            <div className="stat c-danger">
              <div className="stat-value">{report.products.lowStockCount}</div>
              <div className="stat-label">Items At / Below Reorder Level</div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <h3>Order Counts by Status</h3>
              <table>
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Count</th>
                  </tr>
                </thead>
                <tbody>
                  {ORDER_STATUSES.map((s) => (
                    <tr key={s}>
                      <td><StatusBadge value={s} /></td>
                      <td><b>{report.orders.byStatus[s] || 0}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card">
              <h3>Reorder Action List</h3>
              {report.lowStockProducts.length === 0 ? (
                <p className="muted small">No products require reordering right now.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th>Product</th>
                        <th>Supplier</th>
                        <th>Qty / Reorder</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.lowStockProducts.map((p) => (
                        <tr key={p._id}>
                          <td><code>{p.SKU}</code></td>
                          <td className="wrap">{p.name}</td>
                          <td>{p.supplierId?.supplierName || '—'}</td>
                          <td><b>{p.quantity}</b> / {p.reorderLevel}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
