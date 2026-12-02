import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

const EMPTY = { supplierName: '', email: '', phone: '', address: '' };

export default function Suppliers() {
  const { user } = useAuth();
  const canEdit = ['admin', 'inventory_manager'].includes(user.role);

  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = () =>
    api('/suppliers')
      .then((d) => setSuppliers(d.data))
      .catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await api('/suppliers', { method: 'POST', body: form });
      setForm(EMPTY);
      setMsg('Supplier added.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleActive = async (sup) => {
    setError('');
    try {
      await api(`/suppliers/${sup._id}`, { method: 'PATCH', body: { isActive: !sup.isActive } });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <h2>Suppliers</h2>
      {error && <div className="alert alert-error">{error}</div>}
      {msg && <div className="alert alert-ok">{msg}</div>}

      {canEdit && (
        <div className="card">
          <h3>Add Supplier</h3>
          <form className="grid-form" onSubmit={handleCreate}>
            <label>
              Supplier Name
              <input required value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} />
            </label>
            <label>
              Email
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </label>
            <label>
              Phone
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </label>
            <label>
              Address
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </label>
            <button className="btn" type="submit">Add Supplier</button>
          </form>
        </div>
      )}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Supplier</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Address</th>
              <th>Status</th>
              {canEdit && <th>Action</th>}
            </tr>
          </thead>
          <tbody>
            {suppliers.map((s) => (
              <tr key={s._id}>
                <td><b>{s.supplierName}</b></td>
                <td>{s.email}</td>
                <td>{s.phone}</td>
                <td className="wrap muted">{s.address || '—'}</td>
                <td><StatusBadge value={s.isActive ? 'Active' : 'Inactive'} /></td>
                {canEdit && (
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => toggleActive(s)}>
                      {s.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
