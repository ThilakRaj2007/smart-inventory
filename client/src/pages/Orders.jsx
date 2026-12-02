import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { ORDER_STATUSES, formatCurrency, formatDate } from '../constants.js';

export default function Orders() {
  const { user } = useAuth();
  const canCreate = ['admin', 'sales_employee'].includes(user.role);

  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  const loadOrders = async (targetPage = page) => {
    setError('');
    try {
      const qs = new URLSearchParams({ page: targetPage, limit: 10 });
      if (search.trim()) qs.set('search', search.trim());
      if (status) qs.set('status', status);
      const res = await api(`/orders?${qs.toString()}`);
      setOrders(res.data);
      setPagination(res.pagination);
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => { loadOrders(page); }, [page, status]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    loadOrders(1);
  };

  return (
    <>
      <div className="row-between">
        <h2>Customer Orders</h2>
        {canCreate && <Link className="btn" to="/orders/new">+ Create Order</Link>}
      </div>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <form className="filters" onSubmit={handleSearch}>
          <input placeholder="Search by order # or customer..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All Statuses</option>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button className="btn btn-outline" type="submit">Filter</button>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th>Created</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr><td colSpan={7} className="muted center">No orders found.</td></tr>
              ) : (
                orders.map((o) => (
                  <tr key={o._id}>
                    <td><b>{o.orderNumber}</b></td>
                    <td className="wrap">{o.customerName}</td>
                    <td>{o.items.length} line(s)</td>
                    <td><b>{formatCurrency(o.totalAmount)}</b></td>
                    <td><StatusBadge value={o.status} /></td>
                    <td className="small">{formatDate(o.createdAt)}</td>
                    <td><Link className="btn btn-outline btn-sm" to={`/orders/${o._id}`}>Open</Link></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pager small muted">
          <span>Page {pagination.page} of {pagination.pages} ({pagination.total} total)</span>
          <div className="actions">
            <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
            <button className="btn btn-outline btn-sm" disabled={page >= pagination.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      </div>
    </>
  );
}
