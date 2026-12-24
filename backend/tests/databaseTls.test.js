import test from "node:test";
import assert from "node:assert/strict";
import { getCertificateErrorHint, getConnectionConfig, getSslConfig, getSslFallbackOverride } from "../config/db.js";

test("explicitly enabled PostgreSQL TLS verifies certificates", () => {
  assert.deepEqual(getSslConfig(true), { rejectUnauthorized: true });
});

test("PostgreSQL TLS accepts a configured CA certificate", () => {
  const previousCa = process.env.PG_SSL_CA;
  const body = "A".repeat(64) + "BBBB";
  const pem = `-----BEGIN CERTIFICATE-----\n${"A".repeat(64)}\nBBBB\n-----END CERTIFICATE-----\n`;

  try {
    for (const value of [
      pem,
      `"${pem.replace(/\n/g, "\\n")}"`,
      pem.replace(/\n/g, "\r\n"),
      pem.replace(/\n/g, " "),
      `-----BEGIN CERTIFICATE-----${body}-----END CERTIFICATE-----`,
    ]) {
      process.env.PG_SSL_CA = value;
      assert.deepEqual(getSslConfig(true), { rejectUnauthorized: true, ca: pem });
    }
  } finally {
    if (previousCa === undefined) delete process.env.PG_SSL_CA;
    else process.env.PG_SSL_CA = previousCa;
  }
});

test("explicit TLS requirement never falls back to an unencrypted connection", () => {
  const previousSsl = process.env.PG_SSL;
  process.env.PG_SSL = "true";

  try {
    assert.equal(
      getSslFallbackOverride(new Error("server does not support SSL connections")),
      null
    );
  } finally {
    if (previousSsl === undefined) delete process.env.PG_SSL;
    else process.env.PG_SSL = previousSsl;
  }
});

test("explicitly disabled PostgreSQL TLS remains disabled", () => {
  assert.equal(getSslConfig(false), false);
  assert.equal(getConnectionConfig(false).ssl, false);
});

test("certificate verification is only relaxed by an explicit setting", () => {
  const previousValue = process.env.PG_SSL_REJECT_UNAUTHORIZED;

  try {
    process.env.PG_SSL_REJECT_UNAUTHORIZED = "false";
    assert.deepEqual(getSslConfig(true), { rejectUnauthorized: false });

    process.env.PG_SSL_REJECT_UNAUTHORIZED = "true";
    assert.deepEqual(getSslConfig(true), { rejectUnauthorized: true });

    delete process.env.PG_SSL_REJECT_UNAUTHORIZED;
    assert.deepEqual(getSslConfig(true), { rejectUnauthorized: true });
  } finally {
    if (previousValue === undefined) delete process.env.PG_SSL_REJECT_UNAUTHORIZED;
    else process.env.PG_SSL_REJECT_UNAUTHORIZED = previousValue;
  }
});

test("certificate errors never trigger an unverified retry", () => {
  for (const message of [
    "self-signed certificate in certificate chain",
    "unable to verify the first certificate",
  ]) {
    assert.equal(getSslFallbackOverride(new Error(message)), null);
  }
});

test("sslmode in DATABASE_URL does not discard the configured TLS options", () => {
  const previousUrl = process.env.DATABASE_URL;

  try {
    process.env.DATABASE_URL = "postgresql://user:pass@db.example.test:5432/app?sslmode=require&application_name=api";
    const config = getConnectionConfig(true);
    assert.equal(config.connectionString, "postgresql://user:pass@db.example.test:5432/app?application_name=api");
    assert.equal(config.ssl.rejectUnauthorized, true);

    process.env.DATABASE_URL = "postgresql://user:pass@db.example.test:5432/app?sslmode=require";
    assert.equal(getConnectionConfig(true).connectionString, "postgresql://user:pass@db.example.test:5432/app");
  } finally {
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  }
});

test("certificate failures explain which setting to fix", () => {
  const previousCa = process.env.PG_SSL_CA;
  const error = Object.assign(new Error("self-signed certificate in certificate chain"), { code: "SELF_SIGNED_CERT_IN_CHAIN" });

  try {
    delete process.env.PG_SSL_CA;
    assert.match(getCertificateErrorHint(error), /not set/);
    process.env.PG_SSL_CA = "prod-ca-2021.crt";
    assert.match(getCertificateErrorHint(error), /holds no certificate/);
    assert.equal(getCertificateErrorHint(new Error("password authentication failed")), null);
  } finally {
    if (previousCa === undefined) delete process.env.PG_SSL_CA;
    else process.env.PG_SSL_CA = previousCa;
  }
});
