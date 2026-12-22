#!/bin/bash
# ---------------------------------------------------------------------
# JellyNow startup script (LinuxServer custom-cont-init.d)
#
# Runs every time the Jellyfin container starts. It:
#   1. removes the Abyss Spotlight and any older JellyNow/now-hero lines
#   2. copies jellynow.js and jellynow.css into Jellyfin's web folder
#   3. adds one <link> and one <script> line to index.html
#   4. swaps Jellyfin's app and tab icons for JellyNow's (icons folder),
#      so "Add to Home Screen" uses the JellyNow logo
#   5. restyles Jellyfin's start-up page (shown while the server boots)
#   and puts the offline page and its service worker in place
# Jellyfin updates replace the web folder, so redoing this at every
# start keeps JellyNow in place.
#
# Files come from /custom-web if that folder is mapped, otherwise from
# /config/jellynow (inside Jellyfin's own config folder).
# To turn a part off, delete its file and restart Jellyfin.
# ---------------------------------------------------------------------

SRC=""
for s in /custom-web /config/jellynow; do
  if [ -f "$s/jellynow.js" ] || [ -f "$s/jellynow.css" ]; then SRC="$s"; break; fi
done
if [ -z "$SRC" ]; then
  echo "[jellynow] no jellynow.js or jellynow.css found in /custom-web or /config/jellynow"
fi

for d in /usr/share/jellyfin/web /jellyfin/jellyfin-web; do
  [ -f "$d/index.html" ] && WEB="$d" && break
done

if [ -z "$WEB" ]; then
  echo "[jellynow] Jellyfin web folder not found, skipping"
  exit 0
fi

INDEX="$WEB/index.html"

# 1. Clean up: Abyss Spotlight, the earlier now-hero.js, and our own
#    lines (re-added below so they're always current)
sed -i -E \
  -e 's#<script[^>]*data-abyss-spotlight[^>]*></script>##g' \
  -e 's#<script[^>]*now-hero\.js[^>]*></script>##g' \
  -e 's#<script[^>]*data-jellynow[^>]*></script>##g' \
  -e 's#<link[^>]*data-jellynow[^>]*>##g' \
  -e 's#<meta[^>]*data-jellynow[^>]*>##g' \
  -e 's#rel="jn-off-([a-z -]+)"#rel="\1"#g' \
  "$INDEX"
rm -f "$WEB/ui/spotlight-loader.js" "$WEB/ui/spotlight.html" "$WEB/now-hero.js"
rmdir "$WEB/ui" 2>/dev/null
rm -rf "$WEB/jellynow"
rm -f "$WEB/jellynow-sw.js"

# 2. Copy files
mkdir -p "$WEB/jellynow"
VER=$(date +%s)   # changes every start, so browsers fetch the new files

if [ -f "$SRC/jellynow.css" ]; then
  cp "$SRC/jellynow.css" "$WEB/jellynow/jellynow.css"
  sed -i "s#</head>#<link rel=\"stylesheet\" href=\"jellynow/jellynow.css?v=$VER\" data-jellynow></head>#" "$INDEX"
  echo "[jellynow] theme installed"
fi

if [ -f "$SRC/jellynow.js" ]; then
  cp "$SRC/jellynow.js" "$WEB/jellynow/jellynow.js"
  sed -i "s#</body>#<script src=\"jellynow/jellynow.js?v=$VER\" defer data-jellynow></script></body>#" "$INDEX"
  echo "[jellynow] home screen installed"
fi

# the offline page and the small service worker that shows it (it has to sit
# beside index.html to cover the whole app)
if [ -f "$SRC/jellynow-sw.js" ] && [ -f "$SRC/offline.html" ]; then
  cp "$SRC/offline.html" "$WEB/jellynow/offline.html"
  cp "$SRC/jellynow-sw.js" "$WEB/jellynow-sw.js"
  chmod a+r "$WEB/jellynow-sw.js"
  echo "[jellynow] offline page installed"
fi

# the font (Figtree)
if [ -d "$SRC/fonts" ]; then
  cp -r "$SRC/fonts" "$WEB/jellynow/fonts"
  echo "[jellynow] font installed"
fi

[ -f "$SRC/jellynow-version.json" ] && cp "$SRC/jellynow-version.json" "$WEB/jellynow/jellynow-version.json"

if [ -f "$SRC/jellynow.json" ]; then
  cp "$SRC/jellynow.json" "$WEB/jellynow/jellynow.json"
  echo "[jellynow] your settings (jellynow.json) loaded"
fi

# 4. App and tab icons. Jellyfin's own icon lines are switched off by
#    renaming them (rel="jn-off-..."), never deleted, and step 1 puts them
#    back at every start, as uninstall does.
if [ -d "$SRC/icons" ]; then
  cp -r "$SRC/icons" "$WEB/jellynow/icons"
  cat > "$WEB/jellynow/manifest.json" <<'MANIFEST'
{
  "name": "JellyNow",
  "short_name": "JellyNow",
  "description": "Jellyfin, with the JellyNow look",
  "start_url": "../index.html#/home",
  "scope": "../",
  "display": "standalone",
  "theme_color": "#0b1315",
  "background_color": "#0b1315",
  "icons": [
    { "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
MANIFEST
  sed -i -E \
    -e 's#rel="(manifest|apple-touch-icon|shortcut icon|icon)"#rel="jn-off-\1"#g' \
    "$INDEX"
  sed -i "s#</head>#<link rel=\"manifest\" href=\"jellynow/manifest.json?v=$VER\" data-jellynow><link rel=\"apple-touch-icon\" sizes=\"180x180\" href=\"jellynow/icons/apple-touch-icon.png?v=$VER\" data-jellynow><link rel=\"icon\" type=\"image/svg+xml\" href=\"jellynow/icons/favicon.svg?v=$VER\" data-jellynow><link rel=\"icon\" type=\"image/png\" sizes=\"32x32\" href=\"jellynow/icons/favicon-32.png?v=$VER\" data-jellynow><meta name=\"apple-mobile-web-app-title\" content=\"JellyNow\" data-jellynow><meta name=\"apple-mobile-web-app-status-bar-style\" content=\"black-translucent\" data-jellynow></head>#" "$INDEX"
  echo "[jellynow] app and tab icons installed"
fi

# 5. Jellyfin's start-up page ("Jellyfin is still starting..." while the
#    server boots) gets the jelly logo and the JellyNow name, in Night and
#    teal. Its messages stay as Jellyfin wrote them.
#    It's a file beside Jellyfin's program. The original is kept as
#    index.mstemplate.html.jellyfin and put back first every start; a new
#    Jellyfin version brings a new original, which becomes the backup.
#    A file named no-startup beside jellynow.js skips this (the installer
#    makes it when run with JELLYNOW_NO_STARTUP=1).
for T in /usr/lib/jellyfin/bin/ServerSetupApp/index.mstemplate.html /jellyfin/ServerSetupApp/index.mstemplate.html; do
  [ -f "$T" ] || continue
  if grep -q 'data-jellynow' "$T"; then
    [ -f "$T.jellyfin" ] && cp "$T.jellyfin" "$T"
  else
    cp "$T" "$T.jellyfin"
  fi
  [ -f "$SRC/no-startup" ] && break
  grep -q 'data-jellynow' "$T" && break          # no clean original to work from
  cat > /tmp/jellynow-logo.html <<'LOGO'
            <div class="logo" role="img" aria-label="JellyNow" data-jellynow style="display:flex;align-items:center;justify-content:center;gap:.4em;width:auto;max-width:none;font-size:3.4em;font-weight:700;letter-spacing:-.03em;line-height:1;color:#fff"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" aria-hidden="true" style="width:1.3em;height:1.3em;flex:none"> <g> <path d="M116.8 60.0 C117.0 64.7 116.0 70.0 114.5 74.5 C112.9 79.1 110.2 83.3 107.5 87.3 C104.9 91.3 101.9 95.0 98.5 98.3 C95.2 101.7 91.6 105.0 87.5 107.4 C83.5 109.8 78.8 111.7 74.2 112.8 C69.6 113.9 64.7 114.1 60.0 114.0 C55.3 113.9 50.5 113.3 45.9 112.3 C41.3 111.2 36.6 109.8 32.4 107.6 C28.1 105.5 24.0 102.5 20.6 99.2 C17.1 95.9 14.1 91.9 11.7 87.7 C9.2 83.6 7.1 79.0 5.9 74.4 C4.7 69.8 4.0 64.6 4.3 60.0 C4.7 55.4 6.1 50.9 7.8 46.7 C9.5 42.5 11.9 38.7 14.3 34.9 C16.7 31.1 19.0 27.4 22.0 23.8 C24.9 20.3 28.0 16.5 31.9 13.7 C35.8 11.0 40.5 8.6 45.2 7.4 C49.9 6.2 55.2 6.0 60.0 6.4 C64.8 6.7 69.8 7.9 74.3 9.4 C78.8 10.9 83.1 13.0 87.1 15.4 C91.0 17.9 94.5 20.9 97.8 24.1 C101.0 27.2 103.9 30.8 106.5 34.5 C109.1 38.2 111.7 42.1 113.4 46.4 C115.2 50.6 116.6 55.3 116.8 60.0 Z" fill="#19a7a3"/> <ellipse cx="29" cy="31" rx="9.5" ry="5.5" transform="rotate(-40 29 31)" fill="#ffffff" fill-opacity=".5"/> <circle cx="20" cy="43" r="2.7" fill="#ffffff" fill-opacity=".42"/> <g transform="translate(0,-5)"> <path d="M32 60 C30 40 46 28 62 29 C78 30 90 42 88 60 Q84 64 80 61 Q76 66 70 62 Q65 67 60 62 Q54 67 49 62 Q44 66 39 61 Q35 64 32 60 Z" fill="#ffffff"/> <path d="M44 45 Q47 38 55 35" fill="none" stroke="#19a7a3" stroke-width="4" stroke-linecap="round"/> <path d="M40 66 C37 74 44 80 40 88 S38 98 42 102" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/> <path d="M50 67 C53 76 47 84 51 94" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round"/> <path d="M61 66 C58 77 65 85 60 97 S59 104 62 108" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/> <path d="M71 67 C74 75 68 82 72 91" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/> <path d="M80 64 C83 71 79 76 82 83" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/> </g> </g> </svg><span>Jelly<span style="color:#19a7a3">Now</span></span></div>
LOGO
  awk 'BEGIN{skip=0} /<svg class="logo"/{skip=1; while((getline l < "/tmp/jellynow-logo.html")>0) print l; next} skip&&/<\/svg>/{skip=0; next} !skip{print}' "$T" > "$T.new" && mv "$T.new" "$T"
  rm -f /tmp/jellynow-logo.html
  sed -i \
    -e 's#--jf-background: \#101010;#--jf-background: \#0b1315;#' \
    -e 's#--jf-paper: \#202020;#--jf-paper: \#13242a;#' \
    -e 's#--jf-primary: \#00a4dc;#--jf-primary: \#19a7a3;#' \
    -e 's#--jf-primary-dark: \#00729a;#--jf-primary-dark: \#0f7d7a;#' \
    -e 's#name="theme-color" content="\#202020"#name="theme-color" content="\#0b1315"#' \
    -e 's#^\( *\)Jellyfin$#\1JellyNow#' \
    "$T"
  # Figtree, built into the page (the web folder isn't served while Jellyfin starts)
  F="$SRC/fonts/figtree-latin-wght-normal.woff2"
  if [ -f "$F" ] && command -v base64 >/dev/null 2>&1; then
    { printf '<style data-jellynow>@font-face{font-family:"Figtree Variable";font-style:normal;font-weight:300 900;src:url(data:font/woff2;base64,'
      base64 -w0 "$F"
      printf ') format("woff2");}html,body{font-family:"Figtree Variable",-apple-system,"Segoe UI",Roboto,Arial,sans-serif !important;}</style>\n'
    } > /tmp/jellynow-font.html
    awk '/<\/head>/ && !done { while ((getline l < "/tmp/jellynow-font.html") > 0) print l; done=1 } { print }' "$T" > "$T.new" && mv "$T.new" "$T"
    rm -f /tmp/jellynow-font.html
  fi
  chmod a+r "$T"
  echo "[jellynow] start-up page restyled"
  break
done

chmod -R a+rX "$WEB/jellynow"
echo "[jellynow] done ($WEB)"
