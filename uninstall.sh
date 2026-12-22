#!/bin/bash
# =====================================================================
# JellyNow uninstaller
#   bash uninstall.sh                     # default: /mnt/user/appdata/jellyfin
#   bash uninstall.sh /path/to/jellyfin
# Removes JellyNow's files and its lines from Jellyfin's web page, then
# restarts Jellyfin. Any volume lines you added can stay.
# =====================================================================
set -euo pipefail

APPDATA="${1:-/mnt/user/appdata/jellyfin}"
APPDATA="${APPDATA%/}"
CONTAINER="${JF_CONTAINER:-jellyfin}"

say() { printf '\033[1;36m[jellynow]\033[0m %s\n' "$*"; }

[ "$(id -u)" -eq 0 ] || { echo "Run this as root." >&2; exit 1; }

DIRS_INIT="$APPDATA/custom-cont-init.d"
DIRS_FILES="$APPDATA/custom-web"
HAVE=0
if command -v docker >/dev/null 2>&1 && docker inspect "$CONTAINER" >/dev/null 2>&1; then
  HAVE=1
  mounts=$(docker inspect -f '{{range .Mounts}}{{.Destination}}|{{.Source}}{{println}}{{end}}' "$CONTAINER")
  src() { echo "$mounts" | awk -F'|' -v d="$1" '$1==d {print $2; exit}'; }
  [ -n "$(src /custom-cont-init.d)" ] && DIRS_INIT="$DIRS_INIT $(src /custom-cont-init.d)"
  [ -n "$(src /custom-web)" ] && DIRS_FILES="$DIRS_FILES $(src /custom-web)"
  [ -n "$(src /config)" ] && DIRS_FILES="$DIRS_FILES $(src /config)/jellynow"
fi

for d in $DIRS_INIT;  do rm -f "$d/90-jellynow.sh"; done
for d in $DIRS_FILES; do rm -f "$d/jellynow.js" "$d/jellynow.css" "$d/jellynow.example.json" "$d/jellynow-version.json" "$d/no-startup" "$d/jellynow-sw.js" "$d/offline.html"; rm -rf "$d/icons" "$d/fonts"; done
# your jellynow.json settings file is kept, in case you reinstall
say "Removed JellyNow files"

if [ "$HAVE" = "1" ]; then
  docker exec -u 0 "$CONTAINER" sh -c '
    for d in /usr/share/jellyfin/web /jellyfin/jellyfin-web; do
      [ -f "$d/index.html" ] || continue
      sed -i -E -e "s#<script[^>]*data-jellynow[^>]*></script>##g" \
                -e "s#<link[^>]*data-jellynow[^>]*>##g" \
                -e "s#<meta[^>]*data-jellynow[^>]*>##g" \
                -e "s#rel=\"jn-off-([a-z -]+)\"#rel=\"\\1\"#g" "$d/index.html"
      rm -rf "$d/jellynow"
      rm -f "$d/jellynow-sw.js"
    done
    for t in /usr/lib/jellyfin/bin/ServerSetupApp/index.mstemplate.html /jellyfin/ServerSetupApp/index.mstemplate.html; do
      [ -f "$t.jellyfin" ] && cp "$t.jellyfin" "$t" && rm -f "$t.jellyfin"
    done' || true
  docker restart "$CONTAINER" >/dev/null
  say "Restarted $CONTAINER. Press Ctrl+Shift+R in your browser."
else
  say "Restart Jellyfin to finish."
fi
