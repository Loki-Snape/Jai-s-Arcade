import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';

const initialForm = { username: '', email: '', identifier: '', password: '' };

export default function Auth() {
  const [form, setForm] = useState(initialForm);
  const [mode, setMode] = useState('login');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const { login, register, user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) {
      navigate('/', { replace: true });
    }
  }, [loading, user, navigate]);

  const onChange = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const onSwitchMode = () => {
    setMode((current) => (current === 'login' ? 'register' : 'login'));
    setMessage('');
    setForm((current) => ({ ...current, password: '' }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setMessage('');

    const username = form.username.trim();
    const email = form.email.trim();
    const identifier = form.identifier.trim();

    if (mode === 'register') {
      if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) {
        setMessage('Username must be 3 to 30 characters and contain only letters, numbers, or underscores');
        return;
      }

      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setMessage('A valid email is required');
        return;
      }

      if (form.password.length < 6 || form.password.length > 72) {
        setMessage('Password must be between 6 and 72 characters');
        return;
      }
    } else {
      if (!identifier || !form.password.trim()) {
        setMessage('Username or email and password are required');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (mode === 'register') {
        await register(username, email, form.password);
      } else {
        await login(identifier, form.password);
      }
      navigate('/');
    } catch (error) {
      setMessage(error.message || 'Authentication failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="page-shell auth-shell">
      <Navbar />
      <section className="auth-card">
        <div className="section-heading">
          <h1>{mode === 'login' ? 'Welcome back' : 'Create your arcade profile'}</h1>
          <button type="button" className="text-button" onClick={onSwitchMode}>
            Switch to {mode === 'login' ? 'register' : 'login'}
          </button>
        </div>

        <form onSubmit={onSubmit} className="auth-form">
          {mode === 'register' ? (
            <>
              <label>
                Username
                <input name="username" value={form.username} onChange={onChange} autoComplete="username" />
              </label>
              <label>
                Email
                <input name="email" type="email" value={form.email} onChange={onChange} autoComplete="email" />
              </label>
            </>
          ) : (
            <label>
              Username or email
              <input name="identifier" value={form.identifier} onChange={onChange} autoComplete="username" />
            </label>
          )}
          <label>
            Password
            <input name="password" type="password" value={form.password} onChange={onChange} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          </label>
          <button type="submit" className="play-button" disabled={isSubmitting}>
            {mode === 'login' ? 'Login' : 'Register'}
          </button>
          {message && <p className="form-message">{message}</p>}
        </form>
      </section>
    </main>
  );
}
