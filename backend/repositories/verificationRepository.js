import crypto from "crypto";
import { query, withTransaction } from "../config/db.js";

const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const MAX_SENDS = 4;
const RESEND_SECONDS = 60;

const createCode = () => String(crypto.randomInt(1_000_000)).padStart(6, "0");
const hashCode = (id, code) => crypto.createHash("sha256").update(`${id}:${code}`).digest("hex");
const matchesCode = (row, code) =>
  crypto.timingSafeEqual(Buffer.from(row.code_hash, "hex"), Buffer.from(hashCode(row.id, code), "hex"));

// Requests older than an hour can no longer be resent, so each new one clears them.
const createVerification = async ({ purpose, email, userId = null, name = null, passwordHash = null }) => {
  const id = crypto.randomUUID();
  const code = createCode();
  await query(
    `
      WITH stale AS (
        DELETE FROM email_verifications WHERE created_at < NOW() - INTERVAL '1 hour'
      )
      INSERT INTO email_verifications (id, purpose, email, user_id, name, password_hash, code_hash, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW() + make_interval(mins => $8));
    `,
    [id, purpose, email, userId, name, passwordHash, hashCode(id, code), CODE_MINUTES]
  );
  return { id, code };
};

const findVerification = async (id) => {
  const { rows } = await query(
    `
      SELECT email, send_count,
        GREATEST(0, CEIL($2 - EXTRACT(EPOCH FROM NOW() - sent_at)))::int AS wait_seconds
      FROM email_verifications
      WHERE id = $1 AND created_at > NOW() - INTERVAL '1 hour';
    `,
    [id, RESEND_SECONDS]
  );
  return rows[0] ? { email: rows[0].email, sendCount: rows[0].send_count, waitSeconds: rows[0].wait_seconds } : null;
};

// Replaces the code. Returns null when it was sent too recently or too often, so
// two requests at once can't both send.
const renewVerification = async (id) => {
  const code = createCode();
  const { rows } = await query(
    `
      UPDATE email_verifications
      SET code_hash = $2, attempts = 0, send_count = send_count + 1, sent_at = NOW(),
        expires_at = NOW() + make_interval(mins => $3)
      WHERE id = $1 AND send_count < $4 AND sent_at <= NOW() - make_interval(secs => $5)
        AND created_at > NOW() - INTERVAL '1 hour'
      RETURNING email;
    `,
    [id, hashCode(id, code), CODE_MINUTES, MAX_SENDS, RESEND_SECONDS]
  );
  return rows[0] ? { email: rows[0].email, code } : null;
};

const deleteVerification = (id) => query("DELETE FROM email_verifications WHERE id = $1", [id]);

const applyVerification = async (client, row) => {
  if (row.purpose === "register") {
    const { rows } = await client.query(
      `
        INSERT INTO users (name, email, password_hash, email_verified_at)
        VALUES ($1, $2, $3, NOW())
        RETURNING id, name, email, created_at, email_verified_at;
      `,
      [row.name, row.email, row.password_hash]
    );
    return rows[0];
  }

  // "verify" confirms the address the account still has; "change" moves it to the new one.
  const { rows } = await client.query(
    `
      UPDATE users
      SET email = $2, email_verified_at = NOW(), updated_at = NOW()
      WHERE id = $1 AND ($3 = 'change' OR email = $2)
      RETURNING id, name, email, created_at, email_verified_at;
    `,
    [row.user_id, row.email, row.purpose]
  );
  return rows[0];
};

// Counts the attempt before checking the code, so parallel guesses can't exceed the limit.
const confirmVerification = async (id, code) => {
  const { rows } = await query(
    `
      UPDATE email_verifications
      SET attempts = attempts + 1
      WHERE id = $1 AND attempts < $2 AND expires_at > NOW()
      RETURNING id, code_hash, attempts;
    `,
    [id, MAX_ATTEMPTS]
  );
  if (!rows[0]) return { status: "expired" };
  if (!matchesCode(rows[0], code)) return { status: "wrong", attemptsLeft: MAX_ATTEMPTS - rows[0].attempts };

  return withTransaction(async (client) => {
    // The same code hash must still be there: a resend or an earlier confirm ends this one.
    const { rows: claimed } = await client.query(
      "DELETE FROM email_verifications WHERE id = $1 AND code_hash = $2 RETURNING *",
      [id, rows[0].code_hash]
    );
    const user = claimed[0] ? await applyVerification(client, claimed[0]) : null;
    if (!user) return { status: "expired" };
    return {
      status: "confirmed",
      purpose: claimed[0].purpose,
      user: {
        id: String(user.id),
        name: user.name,
        email: user.email,
        createdAt: user.created_at,
        emailVerified: Boolean(user.email_verified_at),
      },
    };
  });
};

export {
  CODE_MINUTES,
  confirmVerification,
  createVerification,
  deleteVerification,
  findVerification,
  MAX_SENDS,
  renewVerification,
  RESEND_SECONDS,
};
