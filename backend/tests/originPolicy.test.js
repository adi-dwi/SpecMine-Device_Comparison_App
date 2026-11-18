import test from "node:test";
import assert from "node:assert/strict";
import { isOriginAllowed } from "../utils/originPolicy.js";

test("origin policy allows configured exact origins only", () => {
  const previousOrigins = process.env.CORS_ORIGIN;
  process.env.CORS_ORIGIN = "https://app.example.com, https://*.preview.example.com";

  try {
    assert.equal(isOriginAllowed("https://app.example.com"), true);
    assert.equal(isOriginAllowed("https://evil.example.com"), false);
    assert.equal(isOriginAllowed("https://feature.preview.example.com"), true);
    assert.equal(isOriginAllowed("https://feature.previewXexample.com"), false);
  } finally {
    if (previousOrigins === undefined) delete process.env.CORS_ORIGIN;
    else process.env.CORS_ORIGIN = previousOrigins;
  }
});
