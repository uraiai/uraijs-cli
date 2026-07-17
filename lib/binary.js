"use strict";

// Resolves the prebuilt-binary details for the current platform and the release
// it should be fetched from. The asset suffixes here MUST match the artifact
// names produced by the uraijs build workflow (`uraijs-<target>`).

const path = require("path");
const { version } = require("../package.json");

// The PUBLIC GitHub repo that hosts the release assets (this repo). The uraijs
// source repo is private, so its releases aren't publicly downloadable; binaries
// are published here instead. Overridable for forks.
const REPO = process.env.URAIJS_CLI_REPO || "uraiai/uraijs-cli";

// process.platform + process.arch  ->  release asset target suffix
const TARGETS = {
  "darwin arm64": "macos-arm64",
  "linux x64": "linux-x86_64",
  "linux arm64": "linux-arm64",
};

function target() {
  const key = `${process.platform} ${process.arch}`;
  const t = TARGETS[key];
  if (!t) {
    throw new Error(
      `unsupported platform '${key}'. uraijs ships macOS arm64 and Linux x64/arm64 binaries.`
    );
  }
  return t;
}

function assetName() {
  return `uraijs-${target()}`;
}

function tag() {
  // The npm package version tracks the release tag 1:1.
  return `v${version}`;
}

function downloadUrl() {
  return `https://github.com/${REPO}/releases/download/${tag()}/${assetName()}`;
}

function checksumUrl() {
  return `${downloadUrl()}.sha256`;
}

// Stored inside the package dir so it is removed on uninstall.
function binPath() {
  return path.join(__dirname, "..", "bin", "uraijs-bin");
}

module.exports = {
  REPO,
  version,
  target,
  assetName,
  tag,
  downloadUrl,
  checksumUrl,
  binPath,
};
