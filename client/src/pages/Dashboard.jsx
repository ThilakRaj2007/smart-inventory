import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatCurrency, formatDate } from '../constants.js';

export default function Dashboard() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/reports/summary')
      .then((d) => setSummary(d.data))
      .catch((e) => setError(e.message));
  }, []);

  const canCreateOrder = ['admin', 'sales_employee'].includes(user.role);
  const canManageStock = ['admin', 'inventory_manager'].includes(user.role);

  return (
    <>
      <div className="row-between">
        <div>
          <h2>Dashboard</h2>
          <p className="muted small" style={{ margin: 0 }}>
            Welcome back, {user.name} ({user.role.replace('_', ' ')}).
          </p>
        </div>
        <div className="actions">
          {canCreateOrder && (
            <Link className="btn" to="/orders/new">+ New Order</Link>
          )}
          {canManageStock && (
            <Link className="btn btn-outline" to="/inventory">Record Stock Movement</Link>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {!summary && !error && <p className="muted">Loading dashboard...</p>}

      {summary && (
        <>
          <div className="grid-4">
            <div className="stat">
              <div className="stat-value">{summary.products.active}</div>
              <div className="stat-label">Active Products ({summary.products.totalUnits} units)</div>
            </div>
            <div className="stat c-danger">
              <div className="stat-value">{summary.products.lowStockCount}</div>
              <div className="stat-label">Low-Stock Alerts</div>
            </div>
            <div className="stat c-warn">
              <div className="stat-value">{summary.orders.total}</div>
              <div className="stat-label">Total Orders</div>
            </div>
            <div className="stat c-ok">
              <div className="stat-value">{formatCurrency(summary.orders.confirmedSalesTotal)}</div>
              <div className="stat-label">Confirmed Sales ({summary.orders.confirmedOrderCount} orders)</div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="row-between">
                <h3>Low-Stock Products</h3>
                <Link className="small" to="/inventory">Manage stock &rarr;</Link>
              </div>
              {summary.lowStockProducts.length === 0 ? (
                <p className="muted small">All active products are above their reorder threshold.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th>Product</th>
                        <th>Stock</th>
                        <th>Reorder At</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.lowStockProducts.map((p) => (
                        <tr key={p._id}>
                          <td><code>{p.SKU}</code></td>
                          <td className="wrap">{p.name}</td>
                          <td><StatusBadge value={`${p.quantity} left`} /></td>
                          <td>{p.reorderLevel}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="row-between">
                <h3>Recent Orders</h3>
                <Link className="small" to="/orders">View all orders &rarr;</Link>
              </div>
              {summary.recentOrders.length === 0 ? (
                <p className="muted small">No orders recorded yet.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Customer</th>
                        <th>Status</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.recentOrders.slice(0, 6).map((o) => (
                        <tr key={o._id}>
                          <td><Link to={`/orders/${o._id}`}>{o.orderNumber}</Link></td>
                          <td className="wrap">
                            {o.customerName}
                            <div className="small muted">{formatDate(o.createdAt)}</div>
                          </td>
                          <td><StatusBadge value={o.status} /></td>
                          <td>{formatCurrency(o.totalAmount)}</td>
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
