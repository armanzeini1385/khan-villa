import crypto from 'node:crypto';

const COOKIE = 'kv_session';
const SESSION_HOURS = 12;

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const candidate = crypto.scryptSync(String(password), salt, 32).toString('hex');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(candidate, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function parseCookies(header = '') {
  const out = {};
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

export function sessionCookie(token, maxAgeSeconds = SESSION_HOURS * 3600) {
  return `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}`;
}

export function clearCookie() {
  return `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

export function createSession(db, staffId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_HOURS * 3600 * 1000);
  db.prepare('INSERT INTO sessions (token_hash, staff_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(hashToken(token), staffId, expires.toISOString(), now.toISOString());
  return { token, expiresAt: expires.toISOString() };
}

export function destroySession(db, token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
}

export function getTokenFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie || '');
  const auth = req.headers.authorization || '';
  if (cookies[COOKIE]) return cookies[COOKIE];
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

export function getSessionUser(db, req) {
  const token = getTokenFromRequest(req);
  if (!token) return null;
  const row = db.prepare(`
    SELECT s.id, s.code, s.username, s.full_name, s.role, s.title, s.unit_id, s.supervisor_id,
           s.phone, s.email, s.is_active, s.employment_status, se.expires_at,
           u.name AS unit_name, sup.full_name AS supervisor_name
    FROM sessions se
    JOIN staff s ON s.id = se.staff_id
    LEFT JOIN units u ON u.id = s.unit_id
    LEFT JOIN staff sup ON sup.id = s.supervisor_id
    WHERE se.token_hash = ? AND se.expires_at > ?
  `).get(hashToken(token), new Date().toISOString());
  if (!row || !row.is_active) return null;
  const { expires_at, ...user } = row;
  return user;
}
