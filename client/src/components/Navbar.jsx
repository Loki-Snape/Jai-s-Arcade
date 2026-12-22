import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ musicToggle = null }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const navbarRef = useRef(null);
  const menuButtonRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search, location.hash]);

  useEffect(() => {
    if (!menuOpen) {
      return undefined;
    }

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const closeOnOutsidePointer = (event) => {
      if (!navbarRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    window.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
    };
  }, [menuOpen]);

  return (
    <header className="navbar" ref={navbarRef}>
      <Link to="/" className="brand">
        Jai&apos;s Arcade
      </Link>
      <nav
        id="primary-navigation"
        className={`navbar__links${menuOpen ? ' navbar__links--open' : ''}`}
        aria-label="Primary navigation"
      >
        <NavLink to="/" end>
          Lobby
        </NavLink>
        <NavLink to="/leaderboard">
          Leaderboard
        </NavLink>
        {user ? (
          <>
            <span>Signed in as {user.username}</span>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                logout();
                setMenuOpen(false);
              }}
            >
              Logout
            </button>
          </>
        ) : (
          <NavLink to="/auth">Login</NavLink>
        )}
      </nav>
      <div className="navbar__tools">
        {musicToggle}
        <button
          ref={menuButtonRef}
          type="button"
          className="navbar__menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span>
        </button>
      </div>
    </header>
  );
}
