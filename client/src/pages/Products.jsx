import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatCurrency } from '../constants.js';

const EMPTY_FORM = { name: '', SKU: '', categoryId: '', supplierId: '', price: '', quantity: '0', reorderLevel: '10' };

export default function Products() {
  const { user } = useAuth();
  const canEdit = ['admin', 'inventory_manager'].includes(user.role);

  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [lowStock, setLowStock] = useState('');
  const [sort, setSort] = useState('-createdAt');
  const [page, setPage] = useState(1);

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadMeta = async () => {
    const [cRes, sRes] = await Promise.all([api('/categories?activeOnly=true'), api('/suppliers?activeOnly=true')]);
    setCategories(cRes.data);
    setSuppliers(sRes.data);
  };

  const loadProducts = async (targetPage = page) => {
    setError('');
    try {
      const qs = new URLSearchParams({ page: targetPage, limit: 10, sort });
      if (search.trim()) qs.set('search', search.trim());
      if (categoryId) qs.set('categoryId', categoryId);
      if (lowStock) qs.set('lowStock', lowStock);
      const res = await api(`/products?${qs.toString()}`);
      setProducts(res.data);
      setPagination(res.pagination);
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    loadMeta().catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    loadProducts(page);
  }, [page, categoryId, lowStock, sort]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    loadProducts(1);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      if (editingId) {
        await api(`/products/${editingId}`, {
          method: 'PATCH',
          body: {
            name: form.name,
            SKU: form.SKU,
            categoryId: form.categoryId,
            supplierId: form.supplierId,
            price: Number(form.price),
            reorderLevel: Number(form.reorderLevel),
          },
        });
        setMsg('Product updated.');
      } else {
        await api('/products', {
          method: 'POST',
          body: {
            name: form.name,
            SKU: form.SKU,
            categoryId: form.categoryId,
            supplierId: form.supplierId,
            price: Number(form.price),
            quantity: Number(form.quantity),
            reorderLevel: Number(form.reorderLevel),
          },
        });
        setMsg('Product created.');
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      loadProducts(page);
    } catch (err) {
      setError(err.message);
    }
  };

  const startEdit = (p) => {
    setEditingId(p._id);
    setForm({
      name: p.name,
      SKU: p.SKU,
      categoryId: p.categoryId?._id || '',
      supplierId: p.supplierId?._id || '',
      price: String(p.price),
      quantity: String(p.quantity),
      reorderLevel: String(p.reorderLevel),
    });
    setMsg('');
    setError('');
  };

  const toggleActive = async (p) => {
    setError('');
    try {
      await api(`/products/${p._id}`, { method: 'PATCH', body: { isActive: !p.isActive } });
      loadProducts(page);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <h2>Products Catalogue</h2>
      {error && <div className="alert alert-error">{error}</div>}
      {msg && <div className="alert alert-ok">{msg}</div>}

      {canEdit && (
        <div className="card">
          <h3>{editingId ? 'Edit Product' : 'Add New Product'}</h3>
          <form className="grid-form" onSubmit={handleSave}>
            <label>
              SKU
              <input required value={form.SKU} onChange={(e) => setForm({ ...form, SKU: e.target.value })} placeholder="ELEC-001" />
            </label>
            <label>
              Product Name
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Product name" />
            </label>
            <label>
              Category
              <select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">Select category</option>
                {categories.map((c) => <option key={c._id} value={c._id}>{c.categoryName}</option>)}
              </select>
            </label>
            <label>
              Supplier
              <select required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
                <option value="">Select supplier</option>
                {suppliers.map((s) => <option key={s._id} value={s._id}>{s.supplierName}</option>)}
              </select>
            </label>
            <label>
              Unit Price (INR)
              <input type="number" min="0" step="0.01" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </label>
            {!editingId && (
              <label>
                Opening Stock
                <input type="number" min="0" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
              </label>
            )}
            <label>
              Reorder Level
              <input type="number" min="0" required value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} />
            </label>
            <div className="actions">
              <button className="btn" type="submit">{editingId ? 'Save Changes' : 'Add Product'}</button>
              {editingId && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => { setEditingId(null); setForm(EMPTY_FORM); }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <form className="filters" onSubmit={handleSearch}>
          <input placeholder="Search by name or SKU..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}>
            <option value="">All Categories</option>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.categoryName}</option>)}
          </select>
          <select value={lowStock} onChange={(e) => { setLowStock(e.target.value); setPage(1); }}>
            <option value="">All Stock Levels</option>
            <option value="true">Low Stock Only</option>
          </select>
          <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
            <option value="-createdAt">Newest First</option>
            <option value="name">Name (A-Z)</option>
            <option value="price">Price (Low-High)</option>
            <option value="-price">Price (High-Low)</option>
            <option value="quantity">Stock (Low-High)</option>
          </select>
          <button className="btn btn-outline" type="submit">Search</button>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Name</th>
                <th>Category</th>
                <th>Supplier</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                {canEdit && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr><td colSpan={canEdit ? 8 : 7} className="muted center">No products found.</td></tr>
              ) : (
                products.map((p) => {
                  const isLow = p.quantity <= p.reorderLevel;
                  return (
                    <tr key={p._id}>
                      <td><code>{p.SKU}</code></td>
                      <td className="wrap">{p.name}</td>
                      <td>{p.categoryId?.categoryName || '—'}</td>
                      <td>{p.supplierId?.supplierName || '—'}</td>
                      <td>{formatCurrency(p.price)}</td>
                      <td>
                        <b>{p.quantity}</b>{' '}
                        {isLow && <StatusBadge value="Low Stock" />}
                        <div className="small muted">Reorder &le; {p.reorderLevel}</div>
                      </td>
                      <td><StatusBadge value={p.isActive ? 'Active' : 'Inactive'} /></td>
                      {canEdit && (
                        <td>
                          <div className="actions">
                            <button className="btn btn-outline btn-sm" onClick={() => startEdit(p)}>Edit</button>
                            <button className="btn btn-outline btn-sm" onClick={() => toggleActive(p)}>
                              {p.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="pager small muted">
          <span>Showing page {pagination.page} of {pagination.pages} ({pagination.total} total)</span>
          <div className="actions">
            <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
            <button className="btn btn-outline btn-sm" disabled={page >= pagination.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      </div>
    </>
  );
}
