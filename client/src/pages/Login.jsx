import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@inventory.local');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card auth-card">
      <h2>Sign In</h2>
      <p className="muted small">Smart Inventory &amp; Order Management System</p>
      {error && <div className="alert alert-error">{error}</div>}
      <form onSubmit={handleSubmit}>
        <label>
          Email
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="btn" style={{ width: '100%', justifyContent: 'center' }} disabled={busy}>
          {busy ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
      <div className="alert alert-warn small" style={{ marginTop: '1rem', marginBottom: 0 }}>
        <b>Seed Demo Accounts:</b><br />
        Admin: <code>admin@inventory.local</code> / <code>Admin@123</code><br />
        Inventory Mgr: <code>inventory@inventory.local</code> / <code>Inv@123</code><br />
        Sales: <code>sales@inventory.local</code> / <code>Sales@123</code><br />
        Viewer: <code>viewer@inventory.local</code> / <code>View@123</code>
      </div>
    </div>
  );
}
