"use strict";

const fs = require("fs");
const https = require("https");
const crypto = require("crypto");

// Minimal GET with redirect following (GitHub release assets redirect to a
// signed object-store URL). Returns the response body as a Buffer.
function get(url, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { "User-Agent": "uraijs-cli-installer" } }, (res) => {
        const { statusCode, headers } = res;
        if (statusCode >= 300 && statusCode < 400 && headers.location) {
          res.resume();
          if (redirectsLeft === 0) return reject(new Error("too many redirects"));
          return resolve(get(headers.location, redirectsLeft - 1));
        }
        if (statusCode !== 200) {
          res.resume();
          return reject(new Error(`GET ${url} -> HTTP ${statusCode}`));
        }
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve(Buffer.concat(chunks)));
      })
      .on("error", reject);
  });
}

// Download the binary for this platform, verify its SHA-256 against the
// `<asset>.sha256` published in the release, and write it executable.
async function download(binary) {
  const buf = await get(binary.downloadUrl());

  let expected;
  try {
    const line = (await get(binary.checksumUrl())).toString("utf8").trim();
    expected = line.split(/\s+/)[0].toLowerCase();
  } catch (e) {
    throw new Error(
      `could not fetch checksum ${binary.checksumUrl()}: ${e.message}`
    );
  }

  const actual = crypto.createHash("sha256").update(buf).digest("hex");
  if (actual !== expected) {
    throw new Error(
      `checksum mismatch for ${binary.assetName()}: expected ${expected}, got ${actual}`
    );
  }

  fs.writeFileSync(binary.binPath(), buf, { mode: 0o755 });
}

module.exports = { download, get };
