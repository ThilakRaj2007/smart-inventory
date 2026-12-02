import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function Categories() {
  const { user } = useAuth();
  const canEdit = ['admin', 'inventory_manager'].includes(user.role);

  const [categories, setCategories] = useState([]);
  const [categoryName, setCategoryName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = () =>
    api('/categories')
      .then((d) => setCategories(d.data))
      .catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await api('/categories', { method: 'POST', body: { categoryName, description } });
      setCategoryName('');
      setDescription('');
      setMsg('Category created.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleActive = async (cat) => {
    setError('');
    try {
      await api(`/categories/${cat._id}`, { method: 'PATCH', body: { isActive: !cat.isActive } });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <h2>Product Categories</h2>
      {error && <div className="alert alert-error">{error}</div>}
      {msg && <div className="alert alert-ok">{msg}</div>}

      {canEdit && (
        <div className="card">
          <h3>Add Category</h3>
          <form className="grid-form" onSubmit={handleCreate}>
            <label>
              Category Name
              <input required value={categoryName} onChange={(e) => setCategoryName(e.target.value)} placeholder="e.g. Networking" />
            </label>
            <label>
              Description
              <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional description" />
            </label>
            <button className="btn" type="submit">Add Category</button>
          </form>
        </div>
      )}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Category</th>
              <th>Description</th>
              <th>Status</th>
              {canEdit && <th>Action</th>}
            </tr>
          </thead>
          <tbody>
            {categories.map((c) => (
              <tr key={c._id}>
                <td><b>{c.categoryName}</b></td>
                <td className="wrap muted">{c.description || '—'}</td>
                <td><StatusBadge value={c.isActive ? 'Active' : 'Inactive'} /></td>
                {canEdit && (
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => toggleActive(c)}>
                      {c.isActive ? 'Deactivate' : 'Activate'}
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
