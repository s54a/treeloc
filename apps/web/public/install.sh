#!/bin/sh
set -eu

REPO="s54a/treeloc"
BIN_NAME="treeloc"
RELEASES_URL="https://github.com/${REPO}/releases"
API_URL="https://api.github.com/repos/${REPO}/releases/latest"

TMP_DIR=""

say() {
  printf '%s\n' "$*"
}

err() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

need_cmd() {
  command -v "$1" >/dev/null 2>&1
}

cleanup() {
  if [ -n "${TMP_DIR}" ] && [ -d "${TMP_DIR}" ]; then
    rm -rf "${TMP_DIR}"
  fi
}

download_file() {
  url="$1"
  dest="$2"
  if need_cmd curl; then
    curl -fsSL "$url" -o "$dest"
  elif need_cmd wget; then
    wget -qO "$dest" "$url"
  else
    err "curl or wget is required to download ${BIN_NAME}"
  fi
}

fetch_stdout() {
  url="$1"
  if need_cmd curl; then
    curl -fsSL -H "Accept: application/vnd.github+json" "$url"
  elif need_cmd wget; then
    wget -qO- --header="Accept: application/vnd.github+json" "$url"
  else
    err "curl or wget is required to query GitHub releases"
  fi
}

detect_target() {
  os="$(uname -s)"
  arch="$(uname -m)"

  case "$os" in
    Linux)
      os_id="linux"
      ;;
    Darwin)
      os_id="darwin"
      ;;
    *)
      err "unsupported OS '${os}'. Download a binary manually from ${RELEASES_URL}"
      ;;
  esac

  case "$arch" in
    x86_64 | amd64)
      arch_id="x86_64"
      ;;
    aarch64 | arm64)
      arch_id="aarch64"
      ;;
    *)
      err "unsupported architecture '${arch}'. Download a binary manually from ${RELEASES_URL}"
      ;;
  esac

  case "${os_id}-${arch_id}" in
    linux-x86_64)
      printf '%s' "x86_64-unknown-linux-gnu"
      ;;
    linux-aarch64)
      printf '%s' "aarch64-unknown-linux-gnu"
      ;;
    darwin-x86_64)
      printf '%s' "x86_64-apple-darwin"
      ;;
    darwin-aarch64)
      printf '%s' "aarch64-apple-darwin"
      ;;
    *)
      err "unsupported platform '${os_id}/${arch_id}'"
      ;;
  esac
}

resolve_tag() {
  if [ -n "${TREELOC_VERSION:-}" ]; then
    case "${TREELOC_VERSION}" in
      v*) printf '%s' "${TREELOC_VERSION}" ;;
      *)  printf 'v%s' "${TREELOC_VERSION}" ;;
    esac
    return
  fi

  response="$(fetch_stdout "${API_URL}")" || err "could not fetch latest release from ${API_URL}. Set TREELOC_VERSION or check ${RELEASES_URL}"
  tag="$(printf '%s' "$response" | tr -d '\n\r' | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')"
  if [ -z "$tag" ]; then
    err "no published release found at ${RELEASES_URL}. Build from source with: cargo install --git https://github.com/${REPO}"
  fi
  printf '%s' "$tag"
}

verify_sha256() {
  file="$1"
  checksum_file="$2"

  expected="$(awk 'NR==1 { print tolower($1) }' "$checksum_file" | tr -d '\r')"
  if [ -z "$expected" ]; then
    err "checksum file is empty or unreadable"
  fi

  if need_cmd sha256sum; then
    actual="$(sha256sum "$file" | awk '{ print tolower($1) }')"
  elif need_cmd shasum; then
    actual="$(shasum -a 256 "$file" | awk '{ print tolower($1) }')"
  else
    err "sha256sum or shasum is required to verify download integrity"
  fi

  if [ "$expected" != "$actual" ]; then
    err "SHA-256 verification failed! expected=${expected} actual=${actual}"
  fi
}

choose_install_dir() {
  if [ -n "${TREELOC_INSTALL_DIR:-}" ]; then
    printf '%s' "${TREELOC_INSTALL_DIR}"
  elif [ -d "/usr/local/bin" ] && [ -w "/usr/local/bin" ]; then
    printf '%s' "/usr/local/bin"
  else
    if [ -z "${HOME:-}" ]; then
      err "HOME is not set; please specify TREELOC_INSTALL_DIR"
    fi
    printf '%s' "${HOME}/.local/bin"
  fi
}

main() {
  need_cmd tar || err "tar is required to extract ${BIN_NAME}"
  need_cmd mktemp || err "mktemp is required"
  need_cmd awk || err "awk is required"
  need_cmd sed || err "sed is required"

  target="$(detect_target)"
  tag="$(resolve_tag)"
  archive="${BIN_NAME}-${tag}-${target}.tar.gz"
  checksum="${archive}.sha256"
  base_url="${RELEASES_URL}/download/${tag}"

  TMP_DIR="$(mktemp -d)"
  trap cleanup EXIT INT TERM

  say "Downloading ${BIN_NAME} ${tag} (${target})..."
  download_file "${base_url}/${archive}" "${TMP_DIR}/${archive}" \
    || err "failed to download ${base_url}/${archive}"
  download_file "${base_url}/${checksum}" "${TMP_DIR}/${checksum}" \
    || err "failed to download ${base_url}/${checksum}"

  say "Verifying SHA-256 checksum..."
  verify_sha256 "${TMP_DIR}/${archive}" "${TMP_DIR}/${checksum}"

  say "Extracting archive..."
  tar -xzf "${TMP_DIR}/${archive}" -C "${TMP_DIR}"
  if [ ! -f "${TMP_DIR}/${BIN_NAME}" ]; then
    err "expected binary '${BIN_NAME}' not found in archive"
  fi

  install_dir="$(choose_install_dir)"
  mkdir -p "${install_dir}"
  dest="${install_dir}/${BIN_NAME}"

  if need_cmd install; then
    install -m 755 "${TMP_DIR}/${BIN_NAME}" "${dest}"
  else
    cp "${TMP_DIR}/${BIN_NAME}" "${dest}"
    chmod 755 "${dest}"
  fi

  say "Installed ${BIN_NAME} ${tag} to ${dest}"

  case ":${PATH:-}:" in
    *":${install_dir}:"*)
      ;;
    *)
      say ""
      say "Note: ${install_dir} is not currently in your PATH."
      say "Add it by appending this line to your shell profile (~/.bashrc, ~/.zshrc, or ~/.profile):"
      say "  export PATH=\"${install_dir}:\$PATH\""
      ;;
  esac

  say ""
  say "Run '${BIN_NAME} --help' to get started."
}

main "$@"
