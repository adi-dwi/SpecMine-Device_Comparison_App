import crypto from "crypto";
import { query } from "../config/db.js";

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

// Signing in also clears the user's own ended sessions, so they don't pile up.
const createSession = async (userId) => {
  const token = crypto.randomBytes(48).toString("base64url");
  const { rows } = await query(
    `
      WITH ended AS (
        DELETE FROM user_sessions
        WHERE user_id = $2 AND (expires_at <= NOW() OR revoked_at IS NOT NULL)
      )
      INSERT INTO user_sessions (id, user_id, token_hash, expires_at)
      VALUES ($1, $2, $3, NOW() + INTERVAL '7 days')
      RETURNING expires_at;
    `,
    [crypto.randomUUID(), userId, hashToken(token)]
  );
  return { token, expiresAt: rows[0].expires_at };
};

const findActiveSessionUser = async (token) => {
  const { rows } = await query(
    `
      SELECT u.id, u.name, u.email, u.created_at, u.email_verified_at
      FROM user_sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > NOW() AND s.revoked_at IS NULL
      LIMIT 1;
    `,
    [hashToken(token)]
  );
  const user = rows[0];
  return user ? {
    id: String(user.id),
    name: user.name,
    email: user.email,
    createdAt: user.created_at,
    emailVerified: Boolean(user.email_verified_at),
  } : null;
};

const listActiveSessions = async (userId, currentToken) => {
  const { rows } = await query(
    `
      SELECT id, created_at, expires_at, token_hash = $2 AS is_current
      FROM user_sessions
      WHERE user_id = $1 AND expires_at > NOW() AND revoked_at IS NULL
      ORDER BY is_current DESC, created_at DESC;
    `,
    [userId, hashToken(currentToken)]
  );
  return rows.map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    isCurrent: row.is_current,
  }));
};

const revokeSession = (token) =>
  query("UPDATE user_sessions SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL", [hashToken(token)]);

const revokeOtherSessions = (userId, currentToken) =>
  query(
    "UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND token_hash <> $2 AND revoked_at IS NULL",
    [userId, hashToken(currentToken)]
  );

export { createSession, findActiveSessionUser, listActiveSessions, revokeOtherSessions, revokeSession };
