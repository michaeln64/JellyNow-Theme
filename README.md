# JellyNow

A theme for [Jellyfin](https://jellyfin.org) that makes it look and feel like a
modern streaming app: a big banner, wide picture tiles, a glass menu, and a
dark teal look on every page.

![Home screen](docs/screenshots/home.jpg)

It needs no plugins. JellyNow is one stylesheet and one script that sit on top
of Jellyfin's own web interface. It only talks to your own server, as whoever
is signed in, so everyone still sees just their own libraries and progress.
Playback stays Jellyfin's own.

## What it looks like

| Movies | A film |
|---|---|
| ![Movies page](docs/screenshots/movies.jpg) | ![Film page](docs/screenshots/film.jpg) |

| A show | Episodes and cast |
|---|---|
| ![Show page](docs/screenshots/show.jpg) | ![Episodes](docs/screenshots/episodes.jpg) |

| Networks |
|---|
| ![Networks page](docs/screenshots/networks.jpg) |

On a phone:

| Home | Movies | A film |
|---|---|---|
| ![Home on a phone](docs/screenshots/phone-home.jpg) | ![Movies on a phone](docs/screenshots/phone-movies.jpg) | ![A film on a phone](docs/screenshots/phone-film.jpg) |

## What you get

- **Home:** a rotating banner of your films and shows, a Next Up row that
  starts with what you're part-way through, then a row for each library.
- **Movies, Shows and Music pages:** a poster grid on the left, the selected
  title's picture and details on the right, sorted by Recently Added, A–Z or
  Top Rated. Music has Artists, Albums and Playlists.
- **Playlists:** add a song to a playlist, or to a new one, from the ⋯ on
  its row (or press and hold it).
- **Film, show, episode, album, artist and actor pages:** a full-screen
  backdrop, the title's logo, one big Play button, then episodes, cast and
  more like this.
- **Networks:** your shows grouped by Netflix, Apple TV, HBO and so on.
- **Search, Settings and sign-in** in the same style, including a "Who's
  watching?" screen with a PIN pad.
- **Players:** a cleaner video player and a Now Playing page for music.
- **Phones and tablets:** its own phone layout with Home, Search and Next Up
  along the bottom, your libraries a tap away from Search, and an app icon
  when you add it to your home screen.
- **Remote and keyboard:** every page works with arrow keys and OK.
- **Library cards:** give someone a borrower's card that runs out on a date.
  They see it, with the days left, each time they open Jellyfin. Once it runs
  out, the card stays up and tells them who to ask to renew it.
- **For admins:** an options page, a planned-maintenance notice, an update
  check, and Edit metadata when you press and hold a title.

The full list is in [FEATURES.md](FEATURES.md).

## Library cards

A library card lets someone use your Jellyfin until a date you choose, like
borrowing from a library.

**To give someone a card** (admins only):

1. Open **Settings** (the cog) and choose **Library cards**.
2. Switch the card on beside their name. It runs for the number of days in
   **Renew adds**; change the date if you want a different one.
3. In **Ask for renewals**, put the name of whoever they should ask when it
   runs out.

![Library cards in Settings](docs/screenshots/library-cards-settings.jpg)

**Renew** adds more days, and switching the card off removes it. Changes save
as you make them. Admins never get a card.

**What they see:**

| While the card runs | Once it has run out |
|---|---|
| ![A library card](docs/screenshots/library-card.jpg) | ![An expired library card](docs/screenshots/library-card-expired.jpg) |

Each time they open Jellyfin, their card shows with the days left, and
**Continue** takes them in. After the due date the card stays on screen,
nothing plays, and it tells them who to ask.

This is a screen in JellyNow, not a lock on the server: Jellyfin's own TV
and phone apps don't show it.

## What you need

- The **LinuxServer** Jellyfin image (`lscr.io/linuxserver/jellyfin`).
  JellyNow uses its startup-script folder.
- Jellyfin 12. JellyNow applies to the whole server and builds on Jellyfin's
  **Dark** theme, which is the default, so there's nothing for each person to
  set. JellyNow also hides the Theme choice, so nobody switches away by accident.

## Install

Run this on the server as root. On Unraid, use the web terminal.

```bash
curl -fsSL https://raw.githubusercontent.com/michaeln64/JellyNow-Theme/main/install.sh | bash
```

It finds your Jellyfin container, copies the files in, and restarts Jellyfin.
Then open Jellyfin and press **Ctrl+Shift+R** (Cmd+Shift+R on a Mac).

If your container or appdata folder has a different name:

```bash
curl -fsSL https://raw.githubusercontent.com/michaeln64/JellyNow-Theme/main/install.sh \
  | JF_CONTAINER=jellyfin bash -s -- /mnt/user/appdata/jellyfin
```

If Jellyfin has no `/custom-cont-init.d` folder yet, the installer tells you
the one line to add. Add it, **recreate** the container (a restart isn't
enough), and run the installer again. In Docker Compose it looks like this:

```yaml
      - /mnt/user/appdata/jellyfin/custom-cont-init.d:/custom-cont-init.d:ro
```

## Update

Run the install command again. Your settings are kept.

## Uninstall

```bash
curl -fsSL https://raw.githubusercontent.com/michaeln64/JellyNow-Theme/main/uninstall.sh | bash
```

## Settings

Admins can change the common options in the app, under **Settings → Options**.
Everything else lives in `jellynow.json`, which the installer creates and
never overwrites. Every setting is listed in
[docs/SETTINGS.md](docs/SETTINGS.md).

## Where it shows

Anywhere that uses Jellyfin's web interface: browsers, Jellyfin Media Player,
and the Android and iOS apps. Native TV apps such as Swiftfin, Android TV,
Roku and Tizen draw their own screens and aren't changed.

## How it works

LinuxServer images run any script in `/custom-cont-init.d` when the container
starts. JellyNow's script copies `jellynow.js` and `jellynow.css` into
Jellyfin's web folder and adds two lines to `index.html`. Jellyfin updates
replace that folder, so the script redoes it on every start.

## Credits

- Font: [Figtree](https://github.com/erikdkennedy/figtree) (SIL Open Font
  License).
- Network logos: [Simple Icons](https://simpleicons.org) (CC0) and the
  [selfh.st icon collection](https://selfh.st/icons/) (CC BY 4.0).

JellyNow is a personal project. It isn't affiliated with or endorsed by
Jellyfin, or by any streaming service whose look inspired it. Film and show
artwork in the screenshots belongs to its owners.
