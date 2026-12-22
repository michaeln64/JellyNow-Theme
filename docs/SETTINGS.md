# JellyNow settings

Your settings live in **`jellynow.json`**, next to `jellynow.js` (usually
`/mnt/user/appdata/jellyfin/custom-web/jellynow.json`; the installer prints the
exact path). The installer creates it the first time and **never overwrites
it**, so your choices survive updates. Change a value, save, and restart
Jellyfin. Leave a setting out to use the default; `jellynow.example.json`
beside it always has the full, current list.

```json
{
  "heroItems": 5,
  "showNetworks": false
}
```

| Setting               | Default         | What it does                                  |
|-----------------------|-----------------|-----------------------------------------------|
| `heroItems`           | `8`             | Titles in the banner                          |
| `heroIntervalMs`      | `9000`          | Time on each banner title (ms)                |
| `heroTypes`           | `Movie,Series`  | What the banner features                      |
| `heroMaxRating`       | `"GB-15"`       | Banner titles rated no higher than this (UK 15, US PG-13, TV-14), and rated at all (`""` for any) |
| `heroMinWidth`        | `1800`          | Banner pictures at least this many pixels wide, so they're sharp (`0` for any) |
| `rowSize`             | `16`            | Tiles per row                                 |
| `showEmptyRows`       | `true`          | Keep Next Up when empty                       |
| `showClock`           | `false`         | Clock at the right of the top bar             |
| `showMovieCollections`| `false`         | Movie Collections row under the films row     |
| `replaceLibraryPages` | `true`          | NOW-style Movies / Shows / Music pages        |
| `hideFavourites`      | `true`          | Remove the Favourites link from the top bar   |
| `nowMenu`             | `true`          | NOW-style top menu (search, Home, libraries, cog) |
| `replaceSearch`       | `true`          | NOW-style search page                         |
| `replaceDetails`      | `true`          | NOW-style film and show pages                 |
| `replaceSettings`     | `true`          | The cog opens a NOW-style Settings page       |
| `splash`              | `true`          | Loading screen: plain teal until the first page and its pictures are ready, then it fades |
| `replaceLogin`        | `true`          | NOW-style sign-in: pick a profile, then a PIN pad |
| `pinLength`           | `4`             | PIN digits (signs in as soon as they're all typed) |
| `ssoProvider`         | `""`            | Provider name in the SSO-Auth plugin (e.g. `pocketid`). Set, the sign-in page goes straight to SSO |
| `ssoLabel`            | `"Single sign-on"` | Name on the SSO button, e.g. `Pocket ID` |
| `ssoAutoRedirect`     | `true`          | With `ssoProvider` set, skip the sign-in page (`false`: only show the button) |
| `ssoHidePassword`     | `true`          | With `ssoProvider` set, the sign-in page shows only the SSO button, no name and password fields |
| `settingsBackdrop`    | `false`         | Settings page background: plain teal (`false`) or the blurred banner picture (`true`) |
| `themeAdmin`          | `true`          | NOW colours (not layout) on the Dashboard and Metadata Manager |
| `checkUpdates`        | `true`          | Say in Settings (and with a dot on the cog) when a JellyNow update is out |
| `addToHomeScreen`     | `true`          | On phones and iPads, offer once to add JellyNow to the home screen ("Not now" waits 30 days) |
| `offlinePage`         | `true`          | With no internet, or the server off, show JellyNow's offline page instead of the browser's error |
| `searchKeyboard`      | `true`          | On-screen keyboard down the left of the search page |
| `showMusicRow`        | `false`         | Music row on the home screen (Music stays in the top menu) |
| `desktopMusic`        | `false`         | Music in the top menu on computers and tablets. Phones always have it |
| `holdToMark`          | `true`          | Press and hold a film, show or episode (right-click on a computer) to mark it watched or unwatched |
| `holdToEdit`          | `true`          | Admins only: the same menu also offers **Edit metadata**, which opens Jellyfin's editor on that title |
| `navNetworks`         | `true`          | Networks in the top menu after Shows, on computers and tablets |
| `showBingeRow`        | `true`          | "Binge Worthy" row under Networks: your top-rated shows with episodes left to watch |
| `bingeMinRating`      | `7.5`           | Lowest rating (out of 10) a show needs for Binge Worthy |
| `nowPlayer`           | `true`          | The video player laid out like NOW's: title band on top, skip back / play / skip on in the middle, a thin teal bar with "time / length" at the bottom |
| `nowMusic`            | `true`          | Music in the JellyNow look: a dark bar with a thin teal line while music plays (a floating glass pill on phones), and a Now Playing page with the album art beside the song, a blurred-art background and teal controls |
| `showClassicsRow`     | `true`          | "Classics" row under Binge Worthy: well-rated films that came out 20+ years ago |
| `classicsYears`       | `20`            | How many years ago a film must have come out to count as a classic |
| `classicsMinRating`   | `7`             | Lowest rating (out of 10) a film needs for Classics |
| `collectionRows`      | `true`          | One home row per movie collection (newest added first), after Networks. Turns the built-in Binge Worthy and Classics rows off |
| `collectionRowsMax`   | `10`            | At most this many collection rows (A to Z) |
| `nextUpDays`          | `365`           | Next Up row and page only count shows watched in this many days, like Jellyfin's own row (`0` = no limit) |
| `continueInNextUp`    | `true`          | Next Up row and page start with what you're part-way through (with time left), then the next episodes |
| `nextUpMidway`        | `3`             | Home Next Up row: most part-watched titles shown |
| `nextUpEpisodes`      | `5`             | Home Next Up row: most next episodes shown |
| `nextUpPageMidway`    | `4`             | Next Up page: most part-watched titles shown |
| `nextUpPageTotal`     | `10`            | Next Up page: most titles in all; next episodes fill whatever the part-watched ones leave |
| `showNetworks`        | `true`          | Networks row under Shows                      |
| `networks`            | (9 networks)    | Which networks, in what order, and their names |
| `replaceJellyfinRows` | `true`          | Hide Jellyfin's own home rows (My Media etc.) |
| `refreshAfterMs`      | `60000`         | Home appears instantly when you come back, and reloads in the background if older than this |
| `maintenance`         | `null`          | Planned maintenance notice along the bottom of every page (see below) |

### Changing settings in the app

Admins can change the most useful of these in **Settings > Options**: the
banner, Next Up, the home screen's rows, the menu, the search keys, press and
hold, and the two players. Save puts the choices on every account, so every
device follows them within a couple of minutes, with no restart. People added
later get them the next time you save.

What's chosen there wins over `jellynow.json`; anything left as the file has
it still follows the file. **Reset**, then Save, goes back to the file. The
sign-in settings can only be changed in the file, as a wrong one could lock
people out.

### Planned maintenance notice

Admins: open **Settings > Maintenance**, pick when it starts and ends, and
press Save. It goes to every account, so every device shows it. Clear
removes it. Or, without the Settings page, add this to `jellynow.json`:

```json
"maintenance": {
  "start": "2026-12-20T02:00",
  "end": "2026-12-20T04:00",
  "message": "",
  "noticeHours": 48
}
```

From `noticeHours` before `start` until `end`, every page (sign-in
included) shows a small notice along the bottom: "Planned maintenance: Sun
20 Dec, 02:00 to 04:00". Once `start` passes it turns amber and says
"Maintenance under way". `message` replaces the standard wording if you
want your own. Times are in each viewer's local time. Anyone can hide it
with ×; a new schedule shows again. It never covers a playing video and
goes away by itself at `end`. Set it back to `null` (or remove it) when done.
No restart is needed: the file is read on every page load.

Colours are at the top of `jellynow.css` (`--now-bg`, `--now-focus` and so
on).

To use only the theme, delete `jellynow.js`. To use only the home screen,
delete `jellynow.css`. Restart Jellyfin after either.


## Network logos

Each network shows its logo in white over the network's picture. Netflix,
Apple TV, HBO, FOX, Paramount+ and CBS use logos from
[Simple Icons](https://simpleicons.org) (CC0), built into the script. Prime
Video, Hulu and Disney+ load white logos from the
[selfh.st icon collection](https://selfh.st/icons/) (CC BY 4.0) through
jsDelivr; if one can't load, the network's name shows instead. Networks you
add yourself show their name. `"logoScale"` makes a logo bigger or smaller,
for example `1.5`. To use your own picture for a
network, add `"logo"` with its address to that network in `networks` in
`jellynow.json`, for example
`{ "name": "Hulu", "match": ["Hulu"], "logo": "https://…/hulu.png" }`.
Any colour logo with a clear background works: it's shown in white.


## Filling the Movie Collections row

Jellyfin can group films into their official collections (*Jurassic World*,
*Toy Story*…) by itself, no plugin needed:

1. **Dashboard → Libraries → Movies → Manage library**, tick **Automatically
   add to collection**, and save.
2. On the Movies library, **⋮ → Refresh metadata → Replace all metadata**
   (leave "Replace existing images" unticked) so existing films are checked.

You can also make your own: on any film, **⋮ → Add to collection**.


## Loading the theme from GitHub instead (not recommended)

Installed normally, the theme is part of the page and is ready before anything
shows. Loaded from GitHub through Custom CSS, Jellyfin only fetches it after
the page has appeared, so for about a second each time the page loads you see
Jellyfin's own look first. If you still want to, put this in
**Dashboard → Branding → Custom CSS** (the repository must be public):

```css
@import url('https://cdn.jsdelivr.net/gh/michaeln64/JellyNow-Theme@main/web/jellynow.css');
```

Then install only the home screen, so the theme isn't loaded twice:

```bash
curl -fsSL https://raw.githubusercontent.com/michaeln64/JellyNow-Theme/main/install.sh | JELLYNOW_NO_CSS=1 bash
```

jsDelivr can take up to 12 hours to pick up changes to `@main`. To refresh it
now, open
`https://purge.jsdelivr.net/gh/michaeln64/JellyNow-Theme@main/web/jellynow.css`.

Check it loaded:

```bash
docker logs jellyfin 2>&1 | grep jellynow
```

