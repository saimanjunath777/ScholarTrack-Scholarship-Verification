/**
 * ScholarTrack - Authentication & Authorization Module
 */
const crypto = require('node:crypto');
const { db, verifyPassword } = require('./database');

const SESSION_DURATION_HOURS = 24;

/**
 * Create a new session for a user
 */
function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DURATION_HOURS * 3600 * 1000).toISOString();

  // Clear any expired sessions
  db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();

  // Insert session
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    expiresAt
  );

  // Update last login
  db.prepare("UPDATE users SET last_login = datetime('now') WHERE id = ?").run(userId);

  return { token, expiresAt };
}

/**
 * Invalidate a session (logout)
 */
function destroySession(token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

/**
 * Validate a token and retrieve active user
 */
function validateSession(token) {
  if (!token) return null;

  const query = `
    SELECT u.id, u.username, u.full_name, u.email, u.role, u.organization_id,
           u.organization_name, u.status, s.expires_at
    FROM sessions s
    JOIN users u ON s.user_id = u.id
    WHERE s.token = ? AND s.expires_at > datetime('now')
  `;
  const user = db.prepare(query).get(token);

  if (!user) return null;
  if (user.status !== 'active') {
    // If account was deactivated, invalidate session immediately
    destroySession(token);
    return null;
  }

  return user;
}

/**
 * Login user with username and password
 */
function authenticateCredentials(username, password) {
  if (!username || !password) {
    return { success: false, message: 'Username and password are required' };
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username.trim());
  if (!user) {
    return { success: false, message: 'Invalid username or password' };
  }

  if (user.status !== 'active') {
    return { success: false, message: 'This admin account has been deactivated. Please contact Super Admin.' };
  }

  const isValid = verifyPassword(password, user.password_hash, user.salt);
  if (!isValid) {
    return { success: false, message: 'Invalid username or password' };
  }

  const session = createSession(user.id);

  return {
    success: true,
    token: session.token,
    expiresAt: session.expiresAt,
    user: {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      organization_id: user.organization_id,
      organization_name: user.organization_name,
      status: user.status
    }
  };
}

/**
 * Extract auth token from request headers or cookies
 */
function extractToken(req) {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7).trim();
  }

  // Also check cookie if present
  if (req.headers.cookie) {
    const cookies = req.headers.cookie.split(';');
    for (const cookie of cookies) {
      const [name, val] = cookie.trim().split('=');
      if (name === 'scholartrack_token' && val) {
        return decodeURIComponent(val);
      }
    }
  }

  return null;
}

module.exports = {
  createSession,
  destroySession,
  validateSession,
  authenticateCredentials,
  extractToken
};
