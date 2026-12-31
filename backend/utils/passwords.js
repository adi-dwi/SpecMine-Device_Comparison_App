import crypto from "crypto";

const HASH_PREFIX = "scrypt";
const SALT_LENGTH = 16;
const KEY_LENGTH = 64;
const MAX_MEMORY = 64 * 1024 * 1024;

// Cost settings travel with each hash, so they can be raised later without
// locking anyone out. Older hashes hold no settings and used Node's defaults.
const CURRENT_COST = { N: 32_768, r: 8, p: 3 };
const LEGACY_COST = { N: 16_384, r: 8, p: 1 };

const deriveKey = (password, salt, cost) => new Promise((resolve, reject) => {
  crypto.scrypt(password, salt, KEY_LENGTH, { ...cost, maxmem: MAX_MEMORY }, (error, key) => {
    if (error) reject(error);
    else resolve(key);
  });
});

const formatHash = ({ N, r, p }, salt, key) => [HASH_PREFIX, N, r, p, salt, key].join(":");

const parseHash = (storedHash) => {
  const parts = String(storedHash ?? "").split(":");
  if (parts[0] !== HASH_PREFIX) return null;

  if (parts.length === 3) {
    const [, salt, key] = parts;
    return salt && key ? { cost: LEGACY_COST, salt, key } : null;
  }

  if (parts.length !== 6) return null;
  const [N, r, p] = parts.slice(1, 4).map(Number);
  const [salt, key] = parts.slice(4);
  if (![N, r, p].every((value) => Number.isSafeInteger(value) && value > 0) || !salt || !key) return null;
  return { cost: { N, r, p }, salt, key };
};

const hashPassword = async (password) => {
  const salt = crypto.randomBytes(SALT_LENGTH).toString("hex");
  const key = await deriveKey(password, salt, CURRENT_COST);
  return formatHash(CURRENT_COST, salt, key.toString("hex"));
};

const verifyPassword = async (password, storedHash) => {
  const parsed = parseHash(storedHash);
  if (!parsed) return false;

  const derivedKey = await deriveKey(password, parsed.salt, parsed.cost);
  const originalKey = Buffer.from(parsed.key, "hex");
  return originalKey.length === derivedKey.length && crypto.timingSafeEqual(originalKey, derivedKey);
};

const needsRehash = (storedHash) => {
  const cost = parseHash(storedHash)?.cost;
  return !cost || cost.N !== CURRENT_COST.N || cost.r !== CURRENT_COST.r || cost.p !== CURRENT_COST.p;
};

// Matches no password. Checking against it makes a login for an unknown email
// take as long as one with a wrong password.
const unmatchedHash = (cost) => formatHash(cost, "0".repeat(SALT_LENGTH * 2), "0".repeat(KEY_LENGTH * 2));
const UNKNOWN_USER_HASH = unmatchedHash(CURRENT_COST);

// Costs exactly what a check against an older hash falls short of a current one.
const LEGACY_SHORTFALL_HASH = unmatchedHash({
  ...LEGACY_COST,
  p: (CURRENT_COST.N * CURRENT_COST.p) / LEGACY_COST.N - LEGACY_COST.p,
});

export { hashPassword, LEGACY_SHORTFALL_HASH, needsRehash, UNKNOWN_USER_HASH, verifyPassword };
