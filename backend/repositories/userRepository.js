import { query, withTransaction } from "../config/db.js";

const mapUserRow = (row) => {
  if (!row) {
    return null;
  }

  return {
    id: String(row.id),
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
    emailVerified: Boolean(row.email_verified_at),
  };
};

const createUser = async ({ name, email, passwordHash }) => {
  const { rows } = await query(
    `
      INSERT INTO users (name, email, password_hash)
      VALUES ($1, $2, $3)
      RETURNING id, name, email, password_hash, created_at, email_verified_at;
    `,
    [name, email, passwordHash]
  );

  return mapUserRow(rows[0]);
};

const findUserByEmail = async (email) => {
  const normalizedEmail = String(email).trim().toLowerCase();
  const { rows } = await query(
    `
      SELECT id, name, email, password_hash, created_at, email_verified_at
      FROM users
      WHERE email = $1
      LIMIT 1;
    `,
    [normalizedEmail]
  );

  return mapUserRow(rows[0]);
};

const findUserById = async (id) => {
  const { rows } = await query(
    `
      SELECT id, name, email, password_hash, created_at, email_verified_at
      FROM users
      WHERE id = $1
      LIMIT 1;
    `,
    [id]
  );

  return mapUserRow(rows[0]);
};

// A changed email address starts out unverified.
const updateUser = async (id, { name, email }) => {
  const { rows } = await query(
    `
      UPDATE users
      SET name = COALESCE($2, name),
        email = COALESCE($3, email),
        email_verified_at = CASE WHEN $3::text IS NULL THEN email_verified_at END,
        updated_at = NOW()
      WHERE id = $1
      RETURNING id, name, email, password_hash, created_at, email_verified_at;
    `,
    [id, name ?? null, email ?? null]
  );

  return mapUserRow(rows[0]);
};

// Skips the write if the password was changed in the meantime.
const replacePasswordHash = (id, oldHash, newHash) =>
  query("UPDATE users SET password_hash = $3 WHERE id = $1 AND password_hash = $2", [id, oldHash, newHash]);

const updatePasswordAndRevokeSessions = async (id, passwordHash) =>
  withTransaction(async (client) => {
    const { rows } = await client.query(
      `
        UPDATE users
        SET password_hash = $1, updated_at = NOW()
        WHERE id = $2
        RETURNING id, name, email, password_hash, created_at, email_verified_at;
      `,
      [passwordHash, id]
    );
    if (!rows[0]) return null;
    await client.query(
      "UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL",
      [id]
    );
    return mapUserRow(rows[0]);
  });

export { createUser, findUserByEmail, findUserById, replacePasswordHash, updatePasswordAndRevokeSessions, updateUser };
