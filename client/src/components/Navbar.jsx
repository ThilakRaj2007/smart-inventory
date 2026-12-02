import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="nav-inner">
        <span className="brand">Smart Inventory</span>
        {user && (
          <nav className="nav-links">
            <NavLink to="/" end>Dashboard</NavLink>
            <NavLink to="/products">Products</NavLink>
            <NavLink to="/categories">Categories</NavLink>
            <NavLink to="/suppliers">Suppliers</NavLink>
            <NavLink to="/inventory">Inventory</NavLink>
            <NavLink to="/orders">Orders</NavLink>
            <NavLink to="/reports">Reports</NavLink>
            {user.role === 'admin' && <NavLink to="/users">Users</NavLink>}
          </nav>
        )}
        <div className="nav-user">
          {user && (
            <>
              <span className="muted small">
                {user.name} &middot; <b>{user.role.replace('_', ' ')}</b>
              </span>
              <button className="btn btn-outline btn-sm" onClick={handleLogout}>
                Logout
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
