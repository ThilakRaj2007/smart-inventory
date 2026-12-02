import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { ROLES, formatDate } from '../constants.js';

const EMPTY = { name: '', email: '', password: '', role: 'sales_employee' };

export default function Users() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = () =>
    api('/users')
      .then((d) => setUsers(d.data))
      .catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await api('/users', { method: 'POST', body: form });
      setForm(EMPTY);
      setMsg('User created.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateRole = async (u, role) => {
    setError('');
    try {
      await api(`/users/${u._id}`, { method: 'PATCH', body: { role } });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleActive = async (u) => {
    setError('');
    try {
      await api(`/users/${u._id}`, { method: 'PATCH', body: { isActive: !u.isActive } });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <h2>User Management</h2>
      {error && <div className="alert alert-error">{error}</div>}
      {msg && <div className="alert alert-ok">{msg}</div>}

      <div className="card">
        <h3>Create User</h3>
        <form className="grid-form" onSubmit={handleCreate}>
          <label>
            Full Name
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label>
            Email
            <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label>
            Password
            <input type="password" minLength={6} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </label>
          <label>
            Role
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </label>
          <button className="btn" type="submit">Create User</button>
        </form>
      </div>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Created</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const isSelf = u._id === currentUser._id;
              return (
                <tr key={u._id}>
                  <td><b>{u.name}</b></td>
                  <td>{u.email}</td>
                  <td>
                    <select
                      value={u.role}
                      disabled={isSelf}
                      onChange={(e) => updateRole(u, e.target.value)}
                      style={{ width: 'auto', marginTop: 0 }}
                    >
                      {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                    </select>
                  </td>
                  <td><StatusBadge value={u.isActive ? 'Active' : 'Inactive'} /></td>
                  <td className="small">{formatDate(u.createdAt)}</td>
                  <td>
                    <button
                      className="btn btn-outline btn-sm"
                      disabled={isSelf}
                      onClick={() => toggleActive(u)}
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
