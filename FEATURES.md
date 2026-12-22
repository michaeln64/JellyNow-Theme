# JellyNow features

Everything JellyNow adds to Jellyfin's web interface (Jellyfin 12, Modern
layout). Each feature can be switched off in `jellynow.json`; see
[docs/SETTINGS.md](docs/SETTINGS.md). The last section explains how it's
built, for anyone making something similar.

## Home screen

- **Wide tiles** (the first row, Next Up, Movie Collections): the title in a
  teal label on the picture, like the banner's studio label, with the year or
  time left under it. Next Up shows just the show's name and is a little
  bigger than the other rows. (Phones keep a title strip under the picture.)

- **Rotating banner:** random films and shows with a studio label, the title
  in thin capitals, genre, seasons or running time, year, age rating and a
  short description. It changes every 9 seconds, and selecting it opens the
  title. It fills the screen, with the Next Up row along its foot, and melts into the background instead of ending in an edge.
- **Continue Watching card:** what you watched last (a film or episode you
  stopped part-way through), with the time left, as the first tile of Next
  Up and the same size as the rest. With no shows library (so no Next Up)
  it sits on the banner.
- **Glass look:** the page background runs from Night at the top to a lighter
  teal at the bottom. Row labels, the Continue Watching card and pill tabs
  are see-through glass with a soft edge highlight, and tiles, posters,
  buttons and dialogs have rounded corners throughout.
- **Next Up** opens with a "View All" tile. Titles you're part-way through
  come first, with time left, then the next episodes. Like Jellyfin's own row,
  it only counts shows watched in the last year (`nextUpDays`).
- **A row for each library:**
  - films and shows as portrait posters;
  - music as square covers (off by default).
- **Movie Collections** row under the films (off by default now that each
  collection has its own row; `showMovieCollections: true` brings it back).
- **Networks** row under the shows: Netflix, Apple TV, HBO, FOX, Paramount+,
  Prime Video, Hulu, CBS and Disney+.
  - Each tile shows the network's logo in white over the picture of its
    best-rated show.
  - The list, the order and the names each network goes by can all be
    changed.
- **Binge Worthy:** your top-rated shows with episodes still to watch, with
  a View All page.
- **Classics:** well-rated films that came out 20 or more years ago,
  best first, with a View All page.
- **A row per collection:** each of your movie collections gets its own
  row (newest added first), with View All opening the collection's page.
  These rows take the place of the built-in Binge Worthy and Classics rows
  (turn off with `collectionRows: false`).
- **Any library setup:** each Movies, Shows and Music library gets its own
  row. Movie Collections, Networks, Binge Worthy and Classics appear once,
  after the last library of their kind, and their pages cover every library.
- **Instant start:** the home screen is kept on the device, so it appears at
  once and then refreshes quietly in the background.

## Top menu

- **Font:** the whole site uses **Figtree**, a free font close to the NOW
  app's own. The page you're on is picked out in bold Light Teal.

- Your server name as a bold wordmark (with a soft dark cloud behind it), then
  **Search, Home, your libraries and a settings cog** in a floating glass
  pill, centred like NOW. The page you're on gets a lighter pill of its own.
  There's no bar across the top: once the page scrolls, a soft fade darkens
  the top of the screen so things scrolling up there melt away.
- A **teal dot on the cog** means a JellyNow update is out.
- Hidden on admin pages, where Jellyfin's own menu stays.
- **Phones** get a layout like the NOW app instead of Jellyfin's top bar:
  - your server name in the middle and the cog on the right, with a back
    arrow on the left on pages below the main ones;
  - the cog and back arrow are glass circles, over a soft dark fade instead
    of a bar (buttons are all at least 44px to tap). There is no row of
    tabs: the libraries are reached from Search;
  - **Home, Search and Next Up** in a compact pill floating above the bottom
    edge, with a short shadow that never reaches the edge of the screen;
  - **Search** has **Browse: Movies, Shows, Music** buttons under its box.
    A library opens with the same box and buttons on top, the open one lit
    in teal, so it reads as part of Search; tapping the lit button goes
    back to Search, and tapping the box opens Search ready to type. The
    bottom pill keeps Search lit on those pages;
  - on a library page the sorts are one small switch, with the count beside
    it;
  - banners and title pictures fade in at the top and out at the bottom;
  - on Home, the rows have a heading with **View All** on the right instead
    of a label tile;
  - Next Up tiles look the same as on a computer: the name as a teal label
    on the picture, with the time left under it;
  - other wide tiles (New and Trending, Collections) carry their title in a
    dark-teal strip under the picture, like the Continue Watching card;
  - title pages put the picture across the top, then one line of details,
    a full-width **Play / Resume**, the other actions as a centred row of
    icons with labels, and a three-line description (tap for the rest);
  - **AirPlay** on iPhone and iPad (Cast on Android) stays with the other
    icons on title pages;
  - pop-up menus are square, teal-black and teal-highlighted;
  - the whole page scrolls (Home, lists, search, title pages, settings), so
    in iPhone Safari it runs on under the toolbar and fades to teal there
    instead of stopping at a dark strip. Going back, or turning the phone in
    a list or on a title page, keeps your place.

## Browse pages (Movies, Shows, Music)

- A poster grid on the left with a "1 of 558" counter. On the right are the
  selected title's backdrop and details: stars, year, running time or seasons,
  age rating and description.
- **Sorts:**
  - Films and shows: Recently Added, A–Z, Top Rated.
  - Music: Artists (opens here), Albums, Playlists, each A–Z, three square
    tiles a row, with the name as a teal label on each tile. Playlists
    lists your music playlists from anywhere on the server.
- **View All pages** in the same style:
  - Next Up and Networks as big wide pictures;
  - Movie Collections as posters, with its own sorts;
  - each network's shows.
- **Smooth loading:** the page appears in one go rather than piece by piece,
  posters fade in, and the backdrop cross-fades between titles.

## Title pages

- **Films:**
  - a full-screen backdrop with the title's logo;
  - stars, year, running time, genres and age rating;
  - picture and sound badges: 4K, HD, HDR, Dolby Vision, 5.1, 7.1, Subtitles;
  - the description, cast and director;
  - a white **Play / Resume** button (with time left), then **Start over**,
    **Trailer** and **Mark watched** as icons with small labels beside it;
  - **Cast** and **More Like This** rows.
- **Shows:**
  - **Play S1:E3** for the next episode;
  - season tabs and episode cards with pictures, progress bars and synopses
    (select one to play it).
- **Episodes:**
  - the show's logo with "S1:E3 · title";
  - Resume, Start over, Mark watched and Go to show;
  - the rest of the season, with this episode marked.
- **Albums:**
  - the cover over a blurred copy of itself;
  - the artist (a link to their page), year, tracks, length and genres;
  - **Play / Shuffle / Instant Mix**;
  - a track list (select a track to play from there);
  - **More by** the same artist.
- **Artists:**
  - their round photo over their backdrop;
  - album count, genres and biography;
  - Play, Shuffle and Instant Mix, then their albums.
- **Actors, directors and other crew** (from a Cast row or Search):
  - their round photo, with a soft picture from their best-rated title behind
    (computers and tablets);
  - what they do, their dates and age, and where they were born;
  - their biography, with **Read more** for the rest;
  - rows for the **Movies**, **Shows**, **Episodes** and **Albums** in your
    library they're part of, newest first. Episodes have the season, episode,
    show and title under the picture, like the Continue Watching card.
- **Collections:**
  - the collection's backdrop, or its newest film's if it has none;
  - the number of films and the years they span;
  - Play, Shuffle and Mark watched;
  - every film as a poster, oldest first.
- **AirPlay** on Apple devices, **Cast** to Google devices where Chromecast
  works (Chrome, Edge, Android) are icons beside Play, not in the top bar.
  There is no Party (SyncPlay) button: its menu shows who else is on the
  server. (This hides the button only; SyncPlay itself is switched off per
  user in Jellyfin's Dashboard.)
- **Fast:**
  - a page starts loading, backdrop included, as soon as its tile is pointed
    at or selected;
  - the last four pages are kept, so Back is instant and returns to the same
    place and tile;
  - rows stay as far along as you'd swiped them, here and on the home page;
  - after playback, the resume time and watched state update.

## Video player

Laid out like the NOW player:

- **Top** (a soft fade, no band): your server's name as a wordmark, and under it
  the title ("Show S1, Ep 1 Title" for episodes) with its age rating and a
  CC badge when there are subtitles. Volume, subtitles, audio, settings,
  picture-in-picture and full screen sit on the right in a glass pill, with
  Cast and the back button in glass circles.
- **Middle:** skip back, a big play/pause, skip forward. The skip icons show
  how far they jump (10s back and 30s on by default, from your settings).
- **Bottom** (a soft fade, no band): a rounded teal progress bar with a white dot,
  and the time as **"0:18 / 51:16"** under it.
- **Subtitles and audio together:** one button opens a panel with both,
  side by side: Off and each subtitle track, and each audio track, named by
  language (or the track's own name, like a commentary). What's on now is
  teal; one press switches.
- The settings menu and the "Up Next" card match.
- **AirPlay** on iPhone, iPad and Mac Safari, **Cast** where Chromecast
  works (Chrome, Edge, Android). No SyncPlay in the player.
- **Quality follows a person's limit away from home:** if their account has
  an "Internet streaming bitrate limit" (Dashboard → Users) and they're
  watching from outside your network, the Quality menu only lists choices
  at or below the limit (no "Auto"), and playback starts at the limit. At
  home, or with no limit, the menu is Jellyfin's usual one. Taking the
  limit off puts them back on Auto on their next visit.
- They're Jellyfin's own buttons, moved into place, so everything keeps
  working, keyboards and remotes included.

## Music player

- **Phones only for now:** Music is among Search's Browse buttons on phones, but not in the top
  menu on computers and tablets while it's being polished (turn it on with
  `desktopMusic`).
- **Music bar** (shows at the bottom while music plays): solid Night, a thin
  teal progress line along its top edge, rounded album art, and one light teal
  play/pause between previous and next. Pages stop above it, so nothing
  sits underneath.
- **Music bar on phones:** a floating glass pill just above the tab bar, to
  match it, with round album art, play/pause and a × to stop. Pages scroll on
  behind it, with room at the end to clear it.
- **Now Playing page:** the album art on the left with the song beside it
  (big white title, the artist in light teal, the album dimmer), the art
  blurred behind the whole page, a teal progress bar, a light teal play/pause
  and dark teal previous/next. The queue below has rounded rows, and the song
  playing now is dark teal with teal text. On phones the art sits on top,
  sized so that every button fits above the tab bar, the background fades to
  teal, and the queue opens as a glass card.

## Add a song to a playlist

- On an album's page each song has a **⋯** at the end of its row. It opens
  **Add to playlist**: your music playlists, **New playlist…** (type a name,
  then Create and add) and Cancel. A short "Added to …" confirms it.
- The same menu opens by pressing and holding a song, right-clicking it on a
  computer, or holding OK / Enter on a remote or keyboard.
- On phones the menu grows out of the Home / Search / Next Up pill and
  shrinks back into it. Elsewhere it is a small box in the middle.
- Playlists are Jellyfin's own, so they belong to the account that made them.

## Mark as watched

- **Press and hold** any film, show or episode tile (right-click on a
  computer): a small menu says **Mark as watched** or **Mark as unwatched**,
  whichever fits. It works on the home screen, library pages, search and a
  show's episode list, and the tile updates straight away. On Android, Back
  closes the menu.
- **Admins** also get **Edit metadata** in that menu, which opens Jellyfin's
  editor on that title. It shows on artist, album and playlist tiles too.
  Nobody else sees it, and Options can switch it off (`holdToEdit`).

## Search

- A search box with an **on-screen keyboard** (letters, numbers, Space,
  delete, Clear) for remotes. Typing on a keyboard works too.
- Results in rows: Movies, Shows, Episodes, Collections, People, Albums and
  Artists, each with a count.
- Coming back to search keeps your words and results.

## Planned maintenance notice

- Admins set it in **Settings > Maintenance**: start, end, how early to
  warn, and an optional message, with a live preview. Save puts it on every
  account, so every device sees it; Clear takes it away. (Or set
  `maintenance` in `jellynow.json`.) Every page, sign-in included, shows a small
  notice along the bottom ahead of time, then "Maintenance under way"
  in amber until it ends. It disappears on its own afterwards.
- × hides it for that schedule. It sits above the music bar (and above the bottom pill on phones), never
  over a playing video, and fills the width on phones with a big × to tap.
  It waits for the start-up library card to be closed before appearing. On
  a card that has run out (which never closes) it's a line of text under
  "To renew your card…" instead.

## Settings

- A NOW-style page behind the cog with your picture and name. Then:
  - Profile, Quick Connect, and on phones Remote Control;
  - Playback, Subtitles, Display, Home, Controls;
  - for admins, Dashboard and Metadata Manager;
  - **Family safe** (on by default): the banner and New and Trending only
    show titles rated 15 or under. Each person can turn it off for
    themselves; it follows them to every device;
  - for admins, **Options** (see below), **Library cards** and
    **Maintenance**;
  - Updates;
  - Sign Out, which asks you to press it twice.
- Choosing a setting opens Jellyfin's own form **on the right, beside the
  list**, restyled to match. Everything saves exactly as before. On phones
  it opens as its own page, and going back returns to your place in the list.
- **Other users' settings:** in the Dashboard, an admin's "Edit this user's
  profile, image and personal preferences" opens the same NOW-style page for
  that user: their picture and name, Profile (picture and password),
  Playback, Subtitles, Display, Home, Controls, and a way back to them in the
  Dashboard. The cog still opens your own.
- **Calm:** before a setting is chosen, pointing at one shows its name and
  description on the right. Once a form is open nothing covers it, and the
  list stays still when you switch settings.
- **Display** hides the options that would undo JellyNow or no longer do
  anything:
  - Display mode, Theme, Custom CSS, Disable server CSS and Dashboard theme;
  - Details Banner, Library page size and Backdrops.
- **Updates** shows:
  - the installed version;
  - whether GitHub has a newer one (checked at most every 2 minutes);
  - what changed;
  - the one-line update command, with a Copy button.
- The background is plain teal, or optionally the blurred banner picture.

## Options

- **Settings → Options** (admins only) changes JellyNow for everyone, without
  editing `jellynow.json`:
  - the banner: how many titles, how long each stays, the highest age rating;
  - Next Up: part-watched titles first or not, how many, how far back;
  - the home screen's rows: which ones, and how many titles in each;
  - the menu's Networks and Music, and the on-screen keys in Search;
  - press and hold to mark as watched, the admins' Edit metadata, and the
    video and music players.
- Save puts it on every account. Open devices follow within a couple of
  minutes; turning a player off needs a page refresh.
- Choices that don't count just now are greyed out, and unsaved ones stay put
  while you move over the list.
- Reset goes back to what `jellynow.json` says.

## Library cards

An admin can give someone a "library card" that runs out on a date, and
renew it when they ask.

- **Settings → Library cards** (admins only) lists everyone without admin
  rights. Each row has:
  - a switch to give or take away a card (a new card runs for the "Renew
    adds" length from today);
  - the due date, which can be changed directly;
  - a status: days left (amber in the last 7 days), expired, or no card;
  - **Renew**, which adds the "Renew adds" length (3, 7, 14 or 30
    days): from today if the card has run out, otherwise from its due date.
- **Ask for renewals** holds the librarians' names ("Sam or Alex"), shown on
  everyone's card as "To renew it, ask librarian Sam or Alex."
- **The card page:** each time a person with a card opens Jellyfin, a paper
  library card fills the screen: the server's name, "Borrower's card", their
  name, issue date, a stamped due date, days left and a barcode with a number
  of their own. Continue goes into Jellyfin.
- **Run out:** the card gets an "Expired" stamp, says who to ask, and offers
  only Sign out. Jellyfin stays behind it:
  - the card comes back if it's deleted, hidden or emptied;
  - playback and downloads are refused, and anything playing is paused;
  - a page left open finds out too: the card is checked again every minute,
    when the tab comes back, and just before anything plays.
- Admins never get a card, so an admin can't lock themselves out.
- Cards are kept with each person's account on the server (their `jellynow`
  display preferences), so they follow them to every browser. Changes show
  the next time they open Jellyfin.
- **Screen only:** it's JellyNow that shows the card and holds people back.
  Jellyfin's phone and TV apps don't run JellyNow, a browser with scripts
  turned off isn't stopped, and someone technical could change their own
  due date. It's a reminder for family, not a lock.

## Sign-in

- **"Who's watching?"** with everyone's picture. Then a **PIN pad** that
  works with touch, keyboard or remote.
- The PIN is the account's own Jellyfin password set to digits, so nothing
  changes on the server.
- **Use password instead**, **Other user** and **Quick Connect** are styled
  to match.
- `#/login?jn=0` always opens Jellyfin's own sign-in page.
- **Single sign-on** (with the SSO-Auth plugin): set `ssoProvider` and the
  sign-in page goes straight to your login provider, such as Pocket ID, and
  back in as your own profile. A **Sign in with …** button stays on the page.
  - It redirects at most once a minute per tab, so a failed SSO sign-in
    stops on the page instead of looping.
  - After **Sign Out** it waits for the button, so you stay signed out.
  - The sign-in page then shows only that button (and Quick Connect), with
    no name and password fields. `ssoHidePassword: false` brings them back,
    and `#/login?jn=0` always opens Jellyfin's own page.
  - Hide users from the login screen in Jellyfin so no profiles are listed.

## Remote control and keyboard

- **Arrow keys and remotes** move between tiles and buttons on every NOW page:
  - up and down go row by row, left and right along a row;
  - Up from the top reaches the menu, and OK opens.
- **Back** returns to the tile you were on. On a keyboard, **Backspace or
  Escape** goes back from title, browse and settings pages. Search and
  sign-in keep those keys for typing.
- On Settings, Right moves from the list into the open form and Left moves
  back.
- A teal focus outline shows what's selected.

## Admin pages

- The Dashboard and Metadata Manager keep Jellyfin's layout but get NOW
  colours: the teal-black background and teal accents.

## Look and loading

- Teal-black theme, a teal focus outline, white Play buttons and quieter row
  titles. Colours are variables at the top of `jellynow.css`.
- A **plain teal loading screen** that fades out once the first page is
  ready. Home waits for the pictures on the first screen too (1.5 seconds at
  most), so it appears in one go. On phones the loading screen is the same
  background as the pages, right down under Safari's toolbar.
- Home checks for anything new in the background and only redraws when
  something you can see has changed. The banner stays put when it does.
- Jellyfin's loading ring only shows when something takes longer than
  0.8 seconds.
- Pictures are WebP where possible and only load as they come into view.
- Removes the Abyss Spotlight banner if it's installed.

## App icon

- **Add to Home Screen** (iPhone, iPad, Android) is named **JellyNow**, and it
  and the browser tab use the **JellyNow logo**: a white jellyfish in a teal
  jelly blob, on Night (the app's near-black). The bar at the top of an Android
  phone is Night too, in place of Jellyfin's grey. Logo files, colour codes and type are in
  [`branding/`](branding/).
- JellyNow ships its own small `manifest.json` (Android) and app icon line
  (iPhone). Jellyfin's own icon lines are switched off, not deleted, and come
  back on uninstall. `JELLYNOW_NO_ICONS=1` on the install command keeps
  Jellyfin's icons.
- **"Add to Home Screen" offer:** on a phone or iPad in the browser, Home
  offers once to add JellyNow to the home screen. Android's Chrome adds it in
  one tap; on iPhone and iPad (which can't be prompted by a page) it shows
  the two taps, Share then Add to Home Screen. "Not now" waits 30 days, and
  it never shows once added or in the Jellyfin apps. `addToHomeScreen` turns
  it off.
- **Offline page:** with no internet, or the server switched off, JellyNow
  (in the browser or from the home screen) shows its own page, with the jelly
  logo, "You're offline" and a **Try again** button, instead of the browser's
  error. It reloads by itself when the connection is back. A tiny service
  worker does this and only steps in when a page can't load; nothing else is
  cached. `offlinePage` turns it off.
- **Start-up page:** while the server boots, Jellyfin's "still starting"
  page shows the jelly logo and **JellyNow** on Night with a teal spinner.
  Its messages ("Jellyfin is still starting…") stay as they are. Jellyfin's original is kept beside it and put back on
  uninstall; `JELLYNOW_NO_STARTUP=1` on the install command leaves it alone.

## Install and updates

- **One-command install** on LinuxServer Jellyfin images. It finds your
  folders, keeps your `jellynow.json` and restarts Jellyfin.
- A startup script puts JellyNow back after every Jellyfin update.
- The installer records the installed version, which the Updates panel uses.
- A one-command uninstall.

## How it's built (for other projects)

- **No plugins and no server changes.** It's one CSS file and one script,
  added to Jellyfin's `index.html` by a LinuxServer
  `/custom-cont-init.d` startup script.
- **Overlays rather than rewrites.** Each NOW page is a fixed layer drawn
  over Jellyfin's own page, which stays underneath, hidden. Jellyfin's
  routing, player and settings keep working untouched.
- **Actions press Jellyfin's own buttons.** Play, Shuffle, Trailer, Cast and
  the rest find the matching button on the hidden Jellyfin page for that item
  and click it. Playback, queues and SyncPlay therefore behave exactly as
  Jellyfin intends.
- **Data comes from the signed-in user's API session** (`ApiClient`), so
  each user sees only their own libraries and progress.
- **Watches the page cheaply:** a MutationObserver that is throttled to
  120 ms and paused while the tab is in the background, plus route checks on
  hash changes.
- **Spatial navigation:** arrow keys move to the nearest focusable element
  in that direction, within the current page area.
- **Settings are cached** in `localStorage` so the first screen doesn't wait
  for `jellynow.json`.
