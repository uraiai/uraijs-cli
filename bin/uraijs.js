#!/usr/bin/env node
"use strict";

// The `uraijs` command: ensure the platform binary is present (downloading it on
// first run if postinstall didn't), then exec it transparently. stdio is
// inherited so the CLI's strict stdout(payload)/stderr(chrome) contract and its
// exit codes pass straight through.

const fs = require("fs");
const { spawnSync } = require("child_process");
const binary = require("../lib/binary");
const { download } = require("../lib/download");

async function ensureBinary() {
  if (fs.existsSync(binary.binPath())) return;
  process.stderr.write(
    `uraijs: fetching ${binary.assetName()} (${binary.tag()})...\n`
  );
  await download(binary);
}

(async () => {
  try {
    await ensureBinary();
  } catch (e) {
    process.stderr.write(`uraijs: failed to obtain binary: ${e.message}\n`);
    process.exit(1);
  }

  const res = spawnSync(binary.binPath(), process.argv.slice(2), {
    stdio: "inherit",
  });
  if (res.error) {
    process.stderr.write(`uraijs: ${res.error.message}\n`);
    process.exit(1);
  }
  if (res.signal) {
    process.exit(1);
  }
  process.exit(res.status === null ? 1 : res.status);
})();
