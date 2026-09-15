import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';

const initialForm = { username: '', password: '' };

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

  const onSubmit = async (event) => {
    event.preventDefault();
    setMessage('');

    const username = form.username.trim();
    if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) {
      setMessage('Username must be 3 to 30 characters and contain only letters, numbers, or underscores');
      return;
    }

    if (form.password.length < 6 || form.password.length > 72) {
      setMessage('Password must be between 6 and 72 characters');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'register') {
        await register(username, form.password);
      } else {
        await login(username, form.password);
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
          <button type="button" className="text-button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
            Switch to {mode === 'login' ? 'register' : 'login'}
          </button>
        </div>

        <form onSubmit={onSubmit} className="auth-form">
          <label>
            Username
            <input name="username" value={form.username} onChange={onChange} autoComplete="username" />
          </label>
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
