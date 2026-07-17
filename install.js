"use strict";

// postinstall: best-effort prefetch of the platform binary so the first real
// invocation is instant. Never fails the install — if the network is
// unavailable (or scripts are disabled), the launcher downloads on first run.

const fs = require("fs");
const binary = require("./lib/binary");
const { download } = require("./lib/download");

(async () => {
  try {
    if (fs.existsSync(binary.binPath())) return;
    process.stderr.write(
      `uraijs: downloading ${binary.assetName()} (${binary.tag()})...\n`
    );
    await download(binary);
    process.stderr.write("uraijs: binary installed.\n");
  } catch (e) {
    process.stderr.write(
      `uraijs: prefetch skipped (${e.message}); will download on first run.\n`
    );
  }
})();
