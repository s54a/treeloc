#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

const BINARY_NAME = process.platform === "win32" ? "treeloc.exe" : "treeloc";
const BINARY_PATH = path.join(__dirname, "native", BINARY_NAME);
const INSTALL_SCRIPT = path.join(__dirname, "..", "scripts", "install.js");

function printInstallHelp() {
  console.error(
    [
      "treeloc: native binary is not installed.",
      "Install it manually using one of:",
      "  curl -fsSL https://treeloc.s54a.in/install.sh | sh",
      "  cargo install treeloc",
      "  https://github.com/s54a/treeloc/releases",
    ].join("\n"),
  );
}

function ensureBinary() {
  if (fs.existsSync(BINARY_PATH)) {
    return true;
  }

  // Lazy install for runners like `bunx` that skip postinstall scripts by default.
  spawnSync(process.execPath, [INSTALL_SCRIPT], { stdio: "inherit" });

  return fs.existsSync(BINARY_PATH);
}

function run() {
  if (!ensureBinary()) {
    printInstallHelp();
    process.exit(1);
  }

  const child = spawn(BINARY_PATH, process.argv.slice(2), {
    stdio: "inherit",
  });

  const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
  const handlers = new Map();
  for (const sig of signals) {
    const handler = () => {
      if (!child.killed) {
        child.kill(sig);
      }
    };
    handlers.set(sig, handler);
    process.on(sig, handler);
  }

  const cleanup = () => {
    for (const [sig, handler] of handlers) {
      process.removeListener(sig, handler);
    }
  };

  child.on("error", (err) => {
    cleanup();
    console.error(`treeloc: failed to execute ${BINARY_PATH}: ${err.message}`);
    printInstallHelp();
    process.exit(1);
  });

  child.on("exit", (code, signal) => {
    cleanup();
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 1);
  });
}

run();
