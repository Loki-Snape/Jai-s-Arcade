import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { isDisposableEmail, isValidEmail, normalizeEmail } from '../utils/emailUtils.js';

function signToken(user) {
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is not configured');
    return null;
  }

  return jwt.sign(
    { userId: user.id, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
  );
}

export async function registerUser(req, res) {
  const { username: rawUsername, email: rawEmail, password } = req.body ?? {};

  if (typeof rawUsername !== 'string') {
    return res.status(400).json({ message: 'Username is required' });
  }

  const username = rawUsername.trim();
  if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) {
    return res.status(400).json({
      message: 'Username must be 3 to 30 characters and contain only letters, numbers, or underscores',
    });
  }

  if (typeof password !== 'string' || password.length < 6 || password.length > 72) {
    return res.status(400).json({ message: 'Password must be between 6 and 72 characters' });
  }

  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return res.status(400).json({ message: 'A valid email is required' });
  }
  if (isDisposableEmail(email)) {
    return res.status(400).json({ message: 'Disposable email addresses are not allowed' });
  }

  try {
    const existing = await pool.query(
      'SELECT id FROM users WHERE lower(username) = lower($1)',
      [username],
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({ message: 'Username already registered' });
    }

    const existingEmail = await pool.query(
      'SELECT id FROM users WHERE lower(email) = $1',
      [email],
    );
    if (existingEmail.rows.length > 0) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username, email',
      [username, email, passwordHash],
    );

    const user = result.rows[0];
    const token = signToken(user);
    if (!token) {
      return res.status(500).json({ message: 'Server misconfigured' });
    }

    return res.status(201).json({
      user: { id: user.id, username: user.username, email: user.email },
      token,
    });
  } catch (error) {
    if (error.code === '23505') {
      if (error.constraint === 'idx_users_email_lower' || /email/i.test(error.detail || '')) {
        return res.status(409).json({ message: 'Email already registered' });
      }
      if (error.constraint === 'users_username_key' || /username/i.test(error.detail || '')) {
        return res.status(409).json({ message: 'Username already registered' });
      }
      return res.status(409).json({ message: 'Username or email already registered' });
    }

    console.error('Register error:', error.message);
    return res.status(500).json({ message: 'Unable to register user' });
  }
}

export async function loginUser(req, res) {
  const { identifier: rawIdentifier, username: legacyUsername, password } = req.body ?? {};
  const rawLogin = rawIdentifier ?? legacyUsername;

  if (
    typeof rawLogin !== 'string' ||
    !rawLogin.trim() ||
    typeof password !== 'string' ||
    !password
  ) {
    return res.status(400).json({ message: 'Identifier and password are required' });
  }

  const identifier = rawLogin.trim();
  try {
    const isEmail = identifier.includes('@');
    const result = isEmail
      ? await pool.query(
        'SELECT id, username, email, password_hash FROM users WHERE lower(email) = $1',
        [normalizeEmail(identifier)],
      )
      : await pool.query(
        'SELECT id, username, email, password_hash FROM users WHERE lower(username) = lower($1)',
        [identifier],
      );
    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = signToken(user);
    if (!token) {
      return res.status(500).json({ message: 'Server misconfigured' });
    }

    return res.status(200).json({
      user: { id: user.id, username: user.username, email: user.email },
      token,
    });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({ message: 'Unable to log in' });
  }
}

export async function getMe(req, res) {
  try {
    const result = await pool.query(
      'SELECT id, username, email FROM users WHERE id = $1',
      [req.user.userId],
    );
    const user = result.rows[0];

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.status(200).json({
      user: { id: user.id, username: user.username, email: user.email },
    });
  } catch (error) {
    console.error('Get current user error:', error.message);
    return res.status(500).json({ message: 'Unable to retrieve user' });
  }
}
