"use strict";

const https = require("https");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const os = require("os");

const REPO = "s54a/treeloc";
const MAX_REDIRECTS = 10;
const REQUEST_TIMEOUT_MS = 30_000;

const TARGET_MAP = {
  "linux:x64": { target: "x86_64-unknown-linux-gnu", ext: "tar.gz" },
  "linux:arm64": { target: "aarch64-unknown-linux-gnu", ext: "tar.gz" },
  "darwin:arm64": { target: "aarch64-apple-darwin", ext: "tar.gz" },
  "darwin:x64": { target: "x86_64-apple-darwin", ext: "tar.gz" },
  "win32:x64": { target: "x86_64-pc-windows-msvc", ext: "zip" },
};

const RECOVERABLE_NET_CODES = new Set([
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "ECONNRESET",
  "ECONNABORTED",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EPIPE",
]);

class DownloadError extends Error {
  constructor(message, { recoverable = false, statusCode = null, code = null } = {}) {
    super(message);
    this.name = "DownloadError";
    this.recoverable = recoverable;
    this.statusCode = statusCode;
    this.code = code;
  }
}

function getPackageVersion() {
  const pkgPath = path.join(__dirname, "..", "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  return pkg.version;
}

function resolveTarget(platform = process.platform, arch = process.arch) {
  const key = `${platform}:${arch}`;
  const match = TARGET_MAP[key];
  if (!match) {
    return null;
  }
  return {
    ...match,
    binaryName: platform === "win32" ? "treeloc.exe" : "treeloc",
  };
}

function getBinaryDir() {
  return path.join(__dirname, "..", "bin", "native");
}

function getBinaryPath(platform = process.platform) {
  return path.join(getBinaryDir(), platform === "win32" ? "treeloc.exe" : "treeloc");
}

function httpGet(url, redirectsLeft = MAX_REDIRECTS) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      reject(new DownloadError(`Invalid URL: ${url}`));
      return;
    }

    if (parsed.protocol !== "https:") {
      reject(new DownloadError(`Refusing non-HTTPS URL: ${url}`));
      return;
    }

    const req = https.get(
      parsed,
      {
        headers: {
          "User-Agent": `treeloc-npm-installer`,
          Accept: "*/*",
        },
        timeout: REQUEST_TIMEOUT_MS,
      },
      (res) => {
        const status = res.statusCode || 0;

        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          if (redirectsLeft <= 0) {
            reject(new DownloadError(`Too many redirects while fetching ${url}`));
            return;
          }
          const nextUrl = new URL(res.headers.location, parsed).toString();
          resolve(httpGet(nextUrl, redirectsLeft - 1));
          return;
        }

        if (status < 200 || status >= 300) {
          res.resume();
          reject(
            new DownloadError(`HTTP ${status} while fetching ${url}`, {
              recoverable: status === 404,
              statusCode: status,
            }),
          );
          return;
        }

        resolve(res);
      },
    );

    req.on("timeout", () => {
      req.destroy(
        new DownloadError(`Request timed out while fetching ${url}`, {
          recoverable: true,
          code: "ETIMEDOUT",
        }),
      );
    });

    req.on("error", (err) => {
      if (err instanceof DownloadError) {
        reject(err);
        return;
      }
      reject(
        new DownloadError(`Network error while fetching ${url}: ${err.message}`, {
          recoverable: RECOVERABLE_NET_CODES.has(err.code),
          code: err.code || null,
        }),
      );
    });
  });
}

async function downloadToFile(url, destPath) {
  const res = await httpGet(url);
  await new Promise((resolve, reject) => {
    const out = fs.createWriteStream(destPath);
    res.pipe(out);
    res.on("error", (err) => {
      out.destroy();
      reject(
        new DownloadError(`Stream error while downloading ${url}: ${err.message}`, {
          recoverable: RECOVERABLE_NET_CODES.has(err.code),
          code: err.code || null,
        }),
      );
    });
    out.on("error", reject);
    out.on("finish", () => out.close(resolve));
  });
}

async function downloadText(url) {
  const res = await httpGet(url);
  return await new Promise((resolve, reject) => {
    const chunks = [];
    res.on("data", (chunk) => chunks.push(chunk));
    res.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    res.on("error", (err) =>
      reject(
        new DownloadError(`Stream error while downloading ${url}: ${err.message}`, {
          recoverable: RECOVERABLE_NET_CODES.has(err.code),
          code: err.code || null,
        }),
      ),
    );
  });
}

function parseSha256(text) {
  const match = text.trim().match(/^([a-fA-F0-9]{64})\b/);
  if (!match) {
    throw new Error(`Invalid SHA-256 checksum file contents: ${JSON.stringify(text.slice(0, 120))}`);
  }
  return match[1].toLowerCase();
}

function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex").toLowerCase()));
    stream.on("error", reject);
  });
}

function verifyChecksum(actualHex, expectedHex, archiveName) {
  const actualBuf = Buffer.from(actualHex, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (
    actualBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(actualBuf, expectedBuf)
  ) {
    throw new Error(
      `SHA-256 checksum mismatch for ${archiveName}: expected ${expectedHex}, got ${actualHex}`,
    );
  }
}

function extractArchive(archivePath, ext, extractDir) {
  if (ext === "tar.gz") {
    execFileSync("tar", ["-xzf", archivePath, "-C", extractDir], {
      stdio: "pipe",
    });
    return;
  }

  // Windows zip: prefer built-in tar (Windows 10+), fall back to PowerShell Expand-Archive.
  try {
    execFileSync("tar", ["-xf", archivePath, "-C", extractDir], {
      stdio: "pipe",
    });
    return;
  } catch {
    // Fall through to PowerShell.
  }

  execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "Expand-Archive -LiteralPath $env:TREELOC_ARCHIVE -DestinationPath $env:TREELOC_DEST -Force",
    ],
    {
      stdio: "pipe",
      env: {
        ...process.env,
        TREELOC_ARCHIVE: archivePath,
        TREELOC_DEST: extractDir,
      },
    },
  );
}

function printFallbackInstructions() {
  console.error(
    [
      "You can install treeloc directly using one of:",
      "  curl -fsSL https://treeloc.s54a.in/install.sh | sh",
      "  cargo install treeloc",
      "  https://github.com/s54a/treeloc/releases",
    ].join("\n"),
  );
}

async function install() {
  const strict = process.env.TREELOC_STRICT_INSTALL === "1";
  const targetInfo = resolveTarget();

  if (!targetInfo) {
    console.error(
      `treeloc: unsupported platform (${process.platform} ${process.arch}). Supported targets: ${Object.keys(TARGET_MAP).join(", ")}.`,
    );
    printFallbackInstructions();
    process.exitCode = 1;
    return;
  }

  const version = getPackageVersion();
  const { target, ext, binaryName } = targetInfo;
  const archiveName = `treeloc-v${version}-${target}.${ext}`;
  const baseUrl = `https://github.com/${REPO}/releases/download/v${version}`;
  const archiveUrl = `${baseUrl}/${archiveName}`;
  const checksumUrl = `${archiveUrl}.sha256`;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "treeloc-install-"));

  try {
    const archivePath = path.join(tmpDir, archiveName);
    const extractDir = path.join(tmpDir, "extract");
    fs.mkdirSync(extractDir, { recursive: true });

    const checksumText = await downloadText(checksumUrl);
    const expectedSha = parseSha256(checksumText);

    await downloadToFile(archiveUrl, archivePath);
    const actualSha = await computeFileSha256(archivePath);
    verifyChecksum(actualSha, expectedSha, archiveName);

    extractArchive(archivePath, ext, extractDir);

    const extractedBinary = path.join(extractDir, binaryName);
    if (!fs.existsSync(extractedBinary)) {
      throw new Error(`Expected binary "${binaryName}" was not found in ${archiveName}`);
    }

    const nativeDir = getBinaryDir();
    fs.mkdirSync(nativeDir, { recursive: true });

    const destPath = path.join(nativeDir, binaryName);
    const stagedPath = path.join(nativeDir, `.${binaryName}.tmp-${process.pid}`);
    try {
      fs.copyFileSync(extractedBinary, stagedPath);
      if (process.platform !== "win32") {
        fs.chmodSync(stagedPath, 0o755);
      }
      fs.renameSync(stagedPath, destPath);
    } catch (err) {
      fs.rmSync(stagedPath, { force: true });
      throw err;
    }
  } catch (err) {
    if (err instanceof DownloadError && err.recoverable && !strict) {
      console.warn(
        `treeloc: warning: could not download prebuilt binary for v${version} (${target}): ${err.message}`,
      );
      console.warn(
        "treeloc: skipping postinstall download (set TREELOC_STRICT_INSTALL=1 to fail on download errors).",
      );
      console.warn(
        "treeloc: the binary will be fetched on first run, or install manually with:",
      );
      console.warn("  curl -fsSL https://treeloc.s54a.in/install.sh | sh");
      console.warn("  cargo install treeloc");
      return;
    }

    console.error(`treeloc: installation failed: ${err.message}`);
    printFallbackInstructions();
    process.exitCode = 1;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

if (require.main === module) {
  install();
}

module.exports = {
  install,
  resolveTarget,
  getBinaryPath,
  parseSha256,
};
