import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        Jai&apos;s Arcade
      </Link>
      <nav>
        <NavLink to="/" end>
          Lobby
        </NavLink>
        <NavLink to="/leaderboard">
          Leaderboard
        </NavLink>
        {user ? (
          <>
            <span>Signed in as {user.username}</span>
            <button type="button" className="text-button" onClick={logout}>
              Logout
            </button>
          </>
        ) : (
          <NavLink to="/auth">Login</NavLink>
        )}
      </nav>
    </header>
  );
}
