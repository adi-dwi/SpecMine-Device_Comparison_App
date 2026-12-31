import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { getDeviceImageSrc, getDevicePhoto, photos } from "./devicePhotos.js";

const catalog = JSON.parse(readFileSync(new URL("../../../backend/data/db.json", import.meta.url), "utf8")).devices;

test("every photo has its file, its credit and a device in the catalog", () => {
  const names = new Set(catalog.map((device) => `${device.brand} ${device.model}`));

  for (const [name, photo] of Object.entries(photos)) {
    assert.ok(names.has(name), `${name} is not in the catalog`);
    assert.ok(existsSync(new URL(`../../public/device-photos/${photo.file}`, import.meta.url)), photo.file);
    assert.ok(photo.photographer && photo.licence, name);
    assert.match(photo.licenceUrl, /^https:\/\/creativecommons\.org\//);
    assert.match(photo.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  }
});

test("devices without a photo keep their catalog image", () => {
  const device = { brand: "Oppo", model: "A3", image: "/placeholder-phone.svg" };

  assert.equal(getDevicePhoto(device), null);
  assert.equal(getDeviceImageSrc(device), device.image);
  assert.equal(getDeviceImageSrc({ brand: "Google", model: "Pixel 8" }), "/device-photos/google-pixel-8.webp");
});
