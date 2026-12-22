#!/bin/bash
# =====================================================================
# JellyNow installer
# ---------------------------------------------------------------------
# Installs the NOW-style theme and home screen for Jellyfin and
# restarts it.
#
#   bash install.sh                       # default: /mnt/user/appdata/jellyfin
#   bash install.sh /path/to/jellyfin     # other appdata folder
#
# It looks at the running Jellyfin container to see which folders it
# already has, and installs into those:
#   - the startup script goes in whatever folder is mapped to
#     /custom-cont-init.d (if none is, it tells you the one line to add)
#   - jellynow.js / jellynow.css go in /custom-web if that's mapped,
#     otherwise in Jellyfin's config folder under jellynow/
# It also removes the Abyss Spotlight startup script if it finds one.
#
# Options (environment variables):
#   JF_CONTAINER=jellyfin   name of the Jellyfin container
#   JF_NO_RESTART=1         don't restart Jellyfin afterwards
#   JELLYNOW_NO_CSS=1       skip the theme file (e.g. you load it from GitHub)
#   JELLYNOW_REF=main       branch or tag to download when run via curl
#   JELLYNOW_TOKEN=...      GitHub token (read-only) when the repository is private
#
# Needs the LinuxServer Jellyfin image (lscr.io / ghcr.io linuxserver).
# =====================================================================
set -euo pipefail

REPO_RAW="https://raw.githubusercontent.com/michaeln64/JellyNow-Theme/${JELLYNOW_REF:-main}"
APPDATA="${1:-/mnt/user/appdata/jellyfin}"
APPDATA="${APPDATA%/}"
CONTAINER="${JF_CONTAINER:-jellyfin}"
AUTH=()
[ -n "${JELLYNOW_TOKEN:-}" ] && AUTH=(-H "Authorization: token $JELLYNOW_TOKEN")

say()  { printf '\033[1;36m[jellynow]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[jellynow]\033[0m %s\n' "$*"; }
die()  { printf '\033[1;31m[jellynow]\033[0m %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "Run this as root (on Unraid, use the web terminal)."

# --- get the files: from this folder if it's a copy of the repo, else download
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
HERE="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || echo "")"

FILES="web/jellynow.js web/jellynow.css web/jellynow.example.json init/90-jellynow.sh
       web/icons/apple-touch-icon.png web/icons/icon-192.png web/icons/icon-512.png
       web/icons/favicon.svg web/icons/favicon-32.png web/jellynow-sw.js web/offline.html
       web/fonts/figtree-latin-wght-normal.woff2 web/fonts/figtree-latin-ext-wght-normal.woff2 web/fonts/OFL.txt"
if [ -n "$HERE" ] && [ -f "$HERE/web/jellynow.js" ]; then
  say "Using files from $HERE"
  for f in $FILES; do mkdir -p "$TMP/$(dirname "$f")"; cp "$HERE/$f" "$TMP/$f"; done
else
  # Look up the exact version first and download that. GitHub can serve a
  # branch's files a few minutes stale after a change, but never a version's.
  JN_API=$(curl -fsSL ${AUTH[@]+"${AUTH[@]}"} "https://api.github.com/repos/michaeln64/JellyNow-Theme/commits/${JELLYNOW_REF:-main}" 2>/dev/null || true)
  JN_SHA=$(printf '%s\n' "$JN_API" | grep -m1 '"sha"' | sed 's/.*"sha": *"\([0-9a-f]*\)".*/\1/' || true)
  JN_DATE=$(printf '%s\n' "$JN_API" | grep -m1 '"date"' | sed 's/.*"date": *"\([^"]*\)".*/\1/' || true)
  [ -n "$JN_SHA" ] && REPO_RAW="https://raw.githubusercontent.com/michaeln64/JellyNow-Theme/$JN_SHA"
  say "Downloading JellyNow (${JELLYNOW_REF:-main}${JN_SHA:+ @ ${JN_SHA:0:7}})"
  for f in $FILES; do
    mkdir -p "$TMP/$(dirname "$f")"
    curl -fsSL ${AUTH[@]+"${AUTH[@]}"} "$REPO_RAW/$f" -o "$TMP/$f" || die "Couldn't download $f.
If the JellyNow repository is private, run it with JELLYNOW_TOKEN set to a read-only GitHub token (JELLYNOW_TOKEN=... bash)."
  done
fi

# --- work out where things go, from the container's own folders
HAVE_CONTAINER=0
INIT_DIR="" WEB_DIR="" CONFIG_DIR=""
if command -v docker >/dev/null 2>&1 && docker inspect "$CONTAINER" >/dev/null 2>&1; then
  HAVE_CONTAINER=1
  mount_src() {
    docker inspect -f '{{range .Mounts}}{{.Destination}}|{{.Source}}{{println}}{{end}}' "$CONTAINER" \
      | awk -F'|' -v d="$1" '$1==d {print $2; exit}'
  }
  INIT_DIR=$(mount_src /custom-cont-init.d)
  WEB_DIR=$(mount_src /custom-web)
  CONFIG_DIR=$(mount_src /config)

  IMAGE=$(docker inspect -f '{{.Config.Image}}' "$CONTAINER")
  case "$IMAGE" in
    *linuxserver*) ;;
    *) warn "'$CONTAINER' uses $IMAGE. JellyNow needs the LinuxServer image"
       warn "(ghcr.io/linuxserver/jellyfin), which runs startup scripts." ;;
  esac
else
  warn "No container called '$CONTAINER' found; installing into $APPDATA."
  warn "If your container has another name:  JF_CONTAINER=yourname bash install.sh"
fi

# Startup script folder
INIT_MAPPED=1
if [ -z "$INIT_DIR" ]; then
  INIT_MAPPED=0
  INIT_DIR="$APPDATA/custom-cont-init.d"
fi

# Theme / home-screen folder: /custom-web if mapped, else inside /config
if [ -n "$WEB_DIR" ]; then
  FILES_DIR="$WEB_DIR";            FILES_IN="/custom-web"
elif [ -n "$CONFIG_DIR" ]; then
  FILES_DIR="$CONFIG_DIR/jellynow"; FILES_IN="/config/jellynow"
else
  FILES_DIR="$APPDATA/custom-web";  FILES_IN="/custom-web"
fi

# --- install
mkdir -p "$INIT_DIR" "$FILES_DIR"

cp "$TMP/web/jellynow.js" "$FILES_DIR/jellynow.js"
chmod 644 "$FILES_DIR/jellynow.js"
if [ "${JELLYNOW_NO_CSS:-0}" = "1" ]; then
  rm -f "$FILES_DIR/jellynow.css"
else
  cp "$TMP/web/jellynow.css" "$FILES_DIR/jellynow.css"
  chmod 644 "$FILES_DIR/jellynow.css"
fi

# your settings: created once from the example, never overwritten by updates
if [ ! -f "$FILES_DIR/jellynow.json" ]; then
  cp "$TMP/web/jellynow.example.json" "$FILES_DIR/jellynow.json"
  chmod 644 "$FILES_DIR/jellynow.json"
  say "Created $FILES_DIR/jellynow.json (your settings; edit it and restart Jellyfin)"
else
  say "Kept your settings in $FILES_DIR/jellynow.json"
fi
cp "$TMP/web/jellynow.example.json" "$FILES_DIR/jellynow.example.json"   # current list of settings, for reference

# the offline page and its service worker
cp "$TMP/web/jellynow-sw.js" "$FILES_DIR/jellynow-sw.js"
cp "$TMP/web/offline.html" "$FILES_DIR/offline.html"
chmod 644 "$FILES_DIR/jellynow-sw.js" "$FILES_DIR/offline.html"

# Jellyfin's start-up page in JellyNow's look, unless JELLYNOW_NO_STARTUP=1
if [ "${JELLYNOW_NO_STARTUP:-0}" = "1" ]; then touch "$FILES_DIR/no-startup"; else rm -f "$FILES_DIR/no-startup"; fi

# app and tab icons (the JellyNow logo), used for "Add to Home Screen".
# JELLYNOW_NO_ICONS=1 keeps Jellyfin's own icons.
rm -rf "$FILES_DIR/icons"
if [ "${JELLYNOW_NO_ICONS:-0}" != "1" ]; then
  mkdir -p "$FILES_DIR/icons"
  cp "$TMP"/web/icons/* "$FILES_DIR/icons/"
  chmod 644 "$FILES_DIR"/icons/*
fi

# the font (Figtree, free under the SIL Open Font License), so nothing has
# to be fetched from the internet
rm -rf "$FILES_DIR/fonts"
mkdir -p "$FILES_DIR/fonts"
cp "$TMP"/web/fonts/* "$FILES_DIR/fonts/"
chmod 644 "$FILES_DIR"/fonts/*

# which version this is, so JellyNow's Settings page can tell you when there's an update
JN_REF="${JELLYNOW_REF:-main}" JN_SHA="${JN_SHA:-}" JN_DATE="${JN_DATE:-}"
if [ -n "$HERE" ] && [ -f "$HERE/web/jellynow.js" ] && command -v git >/dev/null 2>&1 \
   && git -C "$HERE" rev-parse HEAD >/dev/null 2>&1; then
  JN_SHA=$(git -C "$HERE" rev-parse HEAD); JN_DATE=$(git -C "$HERE" log -1 --format=%cI)
fi   # (downloaded: JN_SHA and JN_DATE were looked up before the download)
JN_CSS=true; [ "${JELLYNOW_NO_CSS:-0}" = "1" ] && JN_CSS=false
printf '{"sha":"%s","ref":"%s","date":"%s","css":%s,"installed":"%s"}\n' \
  "$JN_SHA" "$JN_REF" "$JN_DATE" "$JN_CSS" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$FILES_DIR/jellynow-version.json"
chmod 644 "$FILES_DIR/jellynow-version.json"
[ -n "$JN_SHA" ] && say "Version ${JN_SHA:0:7}"

cp "$TMP/init/90-jellynow.sh" "$INIT_DIR/90-jellynow.sh"
sed -i 's/\r$//' "$INIT_DIR/90-jellynow.sh"      # Windows line endings stop it running
chown root:root "$INIT_DIR/90-jellynow.sh"        # LinuxServer only runs root-owned scripts
chmod 755 "$INIT_DIR/90-jellynow.sh"

# Remove Abyss Spotlight's startup script and our older files
for f in "$INIT_DIR"/abyss-spotlight.sh "$INIT_DIR"/90-now-hero.sh; do
  if [ -f "$f" ]; then rm -f "$f"; say "Removed $(basename "$f") (it re-added the old banner at every start)"; fi
done
rm -f "$FILES_DIR/now-hero.js"

# If files moved between locations, don't leave a stale copy behind
for d in "$APPDATA/custom-web" "${CONFIG_DIR:+$CONFIG_DIR/jellynow}"; do
  [ -n "$d" ] && [ "$d" != "$FILES_DIR" ] && rm -f "$d/jellynow.js" "$d/jellynow.css" 2>/dev/null || true
done
for d in "$APPDATA/custom-cont-init.d"; do
  [ "$d" != "$INIT_DIR" ] && rm -f "$d/90-jellynow.sh" 2>/dev/null || true
done

say "Installed:"
say "  $INIT_DIR/90-jellynow.sh  (runs at every Jellyfin start)"
say "  $FILES_DIR/jellynow.js    (NOW home screen)"
[ -f "$FILES_DIR/jellynow.css" ] && say "  $FILES_DIR/jellynow.css   (NOW theme)"

[ "$HAVE_CONTAINER" = "1" ] || exit 0

if [ "$INIT_MAPPED" = "0" ]; then
  echo
  warn "One more step: Jellyfin needs a startup-script folder. Add this one path,"
  warn "then recreate Jellyfin ('Compose Up', or 'Apply' in the Unraid template):"
  echo
  echo "  Docker Compose, under jellyfin: volumes:"
  echo "      - $INIT_DIR:/custom-cont-init.d:ro"
  echo
  echo "  Unraid template: Add another Path"
  echo "      Container Path /custom-cont-init.d  ->  Host Path $INIT_DIR"
  echo
  warn "A plain restart isn't enough; the container has to be recreated."
  exit 0
fi

if [ "${JF_NO_RESTART:-0}" = "1" ]; then
  say "Done. Restart Jellyfin to load JellyNow."
  exit 0
fi

say "Restarting $CONTAINER..."
docker restart "$CONTAINER" >/dev/null
for _ in $(seq 1 30); do
  sleep 2
  if docker logs --since 2m "$CONTAINER" 2>&1 | grep -q '\[jellynow\] done'; then
    docker logs --since 2m "$CONTAINER" 2>&1 | grep '\[jellynow\]' | sed 's/^/  /'
    say "Done. Open Jellyfin and press Ctrl+Shift+R (Cmd+Shift+R on a Mac)."
    exit 0
  fi
done
warn "Jellyfin restarted but JellyNow's startup message didn't appear yet."
warn "Check with:  docker logs $CONTAINER 2>&1 | grep -E 'jellynow|custom-init'"
