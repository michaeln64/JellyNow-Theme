/* =====================================================================
   NOW-style home screen for Jellyfin
   ---------------------------------------------------------------------
   Replaces the home tab with a NOW-like layout:
     - big banner with thin capital title, genres, seasons, year, rating
       and a short description, rotating through random titles
     - wide (16:9) tiles with the title written inside
     - the Continue Watching card at the foot of the banner
     - "Continue Watching" and "Next Up" rows that start with a label tile
     - "Recently added" rows for each of your libraries
   Everything comes from your own Jellyfin server, using the session
   that's already signed in, and respects each user's library access.
   No plugins. Settings are in CONFIG below.
   ===================================================================== */
(function () {
  'use strict';

  /* the folder this script was loaded from (jellynow.json lives there too) */
  var SCRIPT_BASE = document.currentScript && document.currentScript.src
    ? document.currentScript.src.replace(/[?#].*$/, '').replace(/[^/]*$/, '')
    : 'jellynow/';

  var CONFIG = {
    heroItems: 8,              // titles rotating in the banner
    heroIntervalMs: 9000,      // time on each banner title
    heroTypes: 'Movie,Series',
    heroMaxRating: 'GB-15',    // banner: age rating no higher than this ('' for any)
    heroMinWidth: 1800,
    rowSize: 16,               // tiles per row
    showEmptyRows: true,       // keep Next Up visible when empty
    showClock: false,          // clock at the right of the top bar
    showMovieCollections: false,// "Movie Collections" row under the films row
    replaceLibraryPages: true, // NOW-style browse screen for Movies, Shows and Music
    hideFavourites: true,      // remove the Favourites link from the top bar
    nowMenu: true,             // NOW-style top menu: logo, search, Home, libraries, settings cog
    replaceSearch: true,       // NOW-style search page
    replaceDetails: true,      // NOW-style film and show pages (Play uses Jellyfin's own player)
    replaceSettings: true,     // the cog opens a NOW-style Settings page instead of a drop-down
    splash: true,              // loading screen: plain teal until the first page is ready, then it fades
    replaceLogin: true,        // NOW-style sign-in: pick a profile, then type a PIN (the account's password, in digits)
    pinLength: 4,              // PIN digits; signs in as soon as they're all typed
    ssoProvider: '',           // SSO-Auth plugin provider name (e.g. 'pocketid'): the sign-in page goes straight to it ('' for off)
    ssoLabel: 'Single sign-on',// name on the SSO button (e.g. 'Pocket ID')
    ssoAutoRedirect: true,     // with ssoProvider set: skip the sign-in page and go straight to SSO (false: just show the button)
    ssoHidePassword: true,     // with ssoProvider set: the sign-in page shows only the SSO button, no name and password fields
    settingsBackdrop: false,   // Settings page: plain teal background (false) or the blurred banner picture (true)
    themeAdmin: true,          // NOW colours (not layout) on the Dashboard and Metadata Manager
    checkUpdates: true,        // Settings (and a dot on the cog) say when a JellyNow update is out
    addToHomeScreen: true,     // phones and iPads: offer to add JellyNow to the home screen (once; "Not now" waits 30 days)
    offlinePage: true,         // with no internet (or the server off), show JellyNow's offline page, not the browser's error
    searchKeyboard: true,      // on-screen keyboard down the left of the search page
    showMusicRow: false,       // Music row on the home screen (Music stays in the top menu)
    desktopMusic: false,
    holdToEdit: true,          // admins only: the same menu also offers "Edit metadata" (Jellyfin's editor for that title)
    holdToMark: true,          // press and hold (or right-click) a film, show or episode: Mark as watched / unwatched
    navNetworks: true,         // Networks in the top menu after Shows (computers and tablets)       // Music in the top menu on computers and tablets (phones always have it)
    showBingeRow: true,        // "Binge Worthy" row under Networks: top-rated shows with episodes left to watch
    bingeMinRating: 7.5,       // lowest rating (out of 10) for Binge Worthy
    nowMusic: true,            // the music player (the bar along the bottom and the Now Playing page) in the JellyNow look
    nowPlayer: true,           // the video player laid out like NOW's: title band on top, skip/play/skip in the middle, a thin teal bar and "time / length"
    showClassicsRow: true,     // "Classics" row under Binge Worthy: well-rated films from 20+ years ago
    classicsYears: 20,         // how old a film must be (years since it came out) to count as a classic
    classicsMinRating: 7,      // lowest rating (out of 10) for Classics
    collectionRows: true,      // one home row per movie collection, where Binge Worthy and Classics were (those two rows are then off)
    collectionRowsMax: 10,     // at most this many collection rows (A to Z)
    nextUpDays: 365,           // Next Up only counts shows watched in this many days, like Jellyfin's own row (0 = no limit)
    continueInNextUp: true,    // Next Up row and page start with part-watched films and episodes (the row skips the one in the first row's card)
    nextUpMidway: 3,           // home Next Up row: at most this many part-watched titles...
    nextUpEpisodes: 5,         // ...then at most this many next episodes
    nextUpPageMidway: 4,       // Next Up page: at most this many part-watched titles...
    nextUpPageTotal: 10,       // ...and this many titles in all (next episodes fill the rest)
    showNetworks: true,        // "Networks" row under Shows
    /* the networks shown, in this order. "match" lists the names TMDB uses for
       each one (shows also list production companies, so only these count).
       Networks with none of your shows are left out. */
    networks: [
      { name: 'Netflix',     match: ['Netflix'] },
      { name: 'Apple TV',    match: ['Apple TV', 'Apple TV+'] },
      { name: 'HBO',         match: ['HBO', 'Max', 'HBO Max'] },
      { name: 'FOX',         match: ['FOX'] },
      { name: 'Paramount+',  match: ['Paramount+', 'Paramount Network'] },
      { name: 'Prime Video', match: ['Prime Video', 'Amazon Prime Video', 'Amazon'] },
      { name: 'Hulu',        match: ['Hulu'] },
      { name: 'CBS',         match: ['CBS'] },
      { name: 'Disney+',     match: ['Disney+'] }
    ],
    replaceJellyfinRows: true, // hide Jellyfin's own home rows (My Media etc.)
    maintenance: null,         // planned downtime notice: { "start": "2026-12-20T02:00", "end": "2026-12-20T04:00", "message": "", "noticeHours": 48 } (server's local time; null for off)
    refreshAfterMs: 60000,     // coming back to Home shows the last screen at once,
                               // and reloads it in the background if older than this
  };

  var ID = 'now-home';
  var SID = 'now-search';
  var S = { hero: [], heroIndex: 0, timer: null, paused: false, building: false, builtFor: null };

  /* ------------------------------------------------------------------ */
  /* styles                                                             */
  /* ------------------------------------------------------------------ */
  function addStyles() {
    if (document.getElementById(ID + '-style')) return;
    var bg = 'var(--now-bg,#0b1315)';
    /* the title as a teal label on the picture, for the wide tiles of a row */
    var labelled = function (row) {
      var t = '#' + ID + ' ' + row + ' .nh-track > .nh-tile:not(.nh-sq):not(.nh-net):not(.nh-feature):not(.nh-empty):not(.nh-person)';
      return `  ${t}::after{display:block;height:45%;
    background:linear-gradient(0deg,rgba(0,0,0,.7),rgba(0,0,0,0));}
  ${t} .nh-t{left:.7em;right:.7em;bottom:.7em;padding:0;display:flex;flex-direction:column;align-items:flex-start;gap:.3em;}
  ${t} .nh-t b{display:inline-block;max-width:100%;box-sizing:border-box;
    font-size:.68rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#fff;
    background:var(--now-focus,#19a7a3);padding:.2em .5em;border-radius:4px;}
  ${t} .nh-t i{font-size:.72rem;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.8);}
`;
    };
    var css = `
/* the page background on every NOW page: Night at the top to a lighter teal
   at the bottom, with a soft glow along the bottom edge */
:root{--now-page-bg:radial-gradient(ellipse 90% 55% at 50% 115%,rgba(34,195,190,.22),rgba(34,195,190,0) 70%),
  linear-gradient(180deg,var(--now-bg,#0b1315) 0%,#0d1f22 40%,#123236 75%,#17464a 100%);}
/* phones: no glow. It is brightest at the bottom edge, right where iPhone
   Safari carries the page on under its toolbar in one flat colour, so it left
   a line there. This eases into that same flat teal instead. */
@media (max-width:800px){:root{--now-page-bg:linear-gradient(180deg,var(--now-bg,#0b1315) 0%,#0d1f22 35%,#123438 66%,#154549 86%,#164c50 100%);}}
#${ID}{position:relative;margin:0;padding:0;color:#fff;isolation:isolate;
  --nh-overlap:calc(clamp(300px,31vw,560px) * 9 / 16 + 3rem);}   /* how far the first row sits over the banner: the Continue Watching card, with room under it */
/* the page behind Home: Night with soft teal and violet light, pinned to the
   screen, so the glass row labels have colour to blur */
/* (written as [id=…] so it stays on Home: these styles are also shared with
   the details and search pages, whose pictures fade to plain Night) */
[id="${ID}"]::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:
  var(--now-page-bg,var(--now-bg,#0b1315));}   /* Night at the top to a lighter teal at the bottom (set with the top bar) */
/* Jellyfin leaves the room for a list's extra toolbar a moment after you leave
   the list: it pushed Home down, which then jumped up. On Home that room is
   always one toolbar tall (--nh-bar, measured in attach) */
html.nh-on header.MuiAppBar-root + div:empty{height:var(--nh-bar) !important;}
/* coming back to Home: the content eases in, the background is simply there */
#${ID}.nh-enter > *{animation:nh-in .2s ease-out;}
@keyframes nh-in{from{opacity:0;}to{opacity:1;}}
@media (prefers-reduced-motion:reduce){#${ID}.nh-enter > *{animation:none;}}
/* Jellyfin's loading ring only shows if something really is taking a while:
   on a quick load it flashed up on top of the finished page */
.docspinner.mdlSpinnerActive{animation:mdl-spinner__container-rotate 1.568s linear infinite,nh-late .8s;}
@keyframes nh-late{from,to{opacity:0;}}
/* banner */
#${ID} .nh-hero{position:relative;height:78vh;min-height:440px;max-height:960px;cursor:pointer;}
#${ID} .nh-slide{position:absolute;inset:0;opacity:0;visibility:hidden;pointer-events:none;
  transition:opacity 1s ease,visibility 0s linear 1s;}
#${ID} .nh-slide.is-active{opacity:1;visibility:visible;pointer-events:auto;transition:opacity 1s ease;}
/* the banner melts into the gradient below it instead of ending in a flat edge */
/* the picture fades out a little above the dark shading does, so it's never
   left showing un-shaded (a pale band); the text isn't faded at all */
#${ID} .nh-bg{-webkit-mask-image:linear-gradient(0deg,transparent 0,transparent 8%,#000 45%);mask-image:linear-gradient(0deg,transparent 0,transparent 8%,#000 45%);}
#${ID} .nh-slide::after{-webkit-mask-image:linear-gradient(0deg,transparent 0,#000 12%);mask-image:linear-gradient(0deg,transparent 0,#000 12%);}
#${ID} .nh-bg{position:absolute;inset:0;background-size:cover;background-position:center 15%;}
#${ID} .nh-slide::after{content:"";position:absolute;inset:0;background:
  linear-gradient(90deg,${bg} 0%,rgba(11,19,21,.8) 22%,rgba(11,19,21,0) 55%),
  linear-gradient(0deg,${bg} 0%,rgba(11,19,21,.55) 30%,rgba(11,19,21,0) 55%),
  linear-gradient(180deg,rgba(0,0,0,.45) 0%,rgba(0,0,0,.3) 10%,rgba(0,0,0,.15) 22%,rgba(0,0,0,.05) 33%,rgba(0,0,0,0) 42%);}   /* eased: a soft shade behind the top bar, no visible edge */
/* banner text sits just above where the rows overlap the banner (22vh) and
   grows upwards, so long titles never run into "Home / New and Trending" */
#${ID} .nh-info{position:absolute;left:3.3%;top:auto;bottom:calc(var(--nh-overlap) + 2.4rem);width:min(40%,620px);z-index:2;
  max-height:calc(100% - var(--nh-overlap) - 2.4rem - 72px);overflow:hidden;}
#${ID} .nh-kicker{display:inline-block;font-size:.72rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;
  color:#fff;background:var(--now-focus,#19a7a3);padding:.15em .45em;border-radius:4px;margin-bottom:.6em;}
#${ID} .nh-title{font-weight:300;font-size:clamp(2.2rem,4.6vw,4rem);line-height:1.02;letter-spacing:.02em;
  text-transform:uppercase;margin:0 0 .3em 0;color:#fff;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
#${ID} .nh-title.is-long{font-size:clamp(1.7rem,3.1vw,2.7rem);}
#${ID} .nh-meta{display:flex;flex-wrap:wrap;align-items:center;gap:.5em;font-size:.88rem;color:rgba(255,255,255,.8);margin-bottom:.55em;}
#${ID} .nh-badge{border:1px solid rgba(255,255,255,.6);border-radius:4px;padding:0 .3em;font-size:.72rem;line-height:1.35;}
#${ID} .nh-overview{font-size:.92rem;line-height:1.4;color:rgba(255,255,255,.85);margin:0;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
/* rows */
#${ID} .nh-rows{position:relative;z-index:3;margin-top:calc(-1 * var(--nh-overlap));padding:0 0 3em 3.3%;}
#${ID} .nh-row{margin-bottom:1.6em;}
#${ID} .nh-rowhead{display:flex;gap:1.1em;font-size:1.05rem;font-weight:500;margin:0 0 .55em 0;}
#${ID} .nh-rowhead span{color:rgba(255,255,255,.55);}
#${ID} .nh-rowhead span.is-on{color:#fff;}
#${ID} .nh-track{display:flex;gap:10px;overflow-x:auto;overflow-y:visible;scroll-behavior:smooth;
  padding:4px 3.3% 6px 4px;margin-left:-4px;scrollbar-width:none;}
#${ID} .nh-track::-webkit-scrollbar{display:none;}
#${ID} .nh-tile{position:relative;flex:0 0 auto;width:clamp(180px,17.5vw,300px);aspect-ratio:16/9;border-radius:2px;
  overflow:hidden;background:#1b282c center/cover no-repeat;color:#fff;text-decoration:none;outline:none;}
#${ID} .nh-tile::before{content:"";position:absolute;inset:0;z-index:3;border:3px solid transparent;border-radius:2px;
  pointer-events:none;transition:border-color .15s;}
#${ID} .nh-tile:hover::before,#${ID} .nh-tile:focus-visible::before{border-color:var(--now-focus,#19a7a3);}
#${ID} .nh-tile::after{content:"";position:absolute;left:0;right:0;bottom:0;height:55%;
  background:linear-gradient(0deg,rgba(0,0,0,.85),rgba(0,0,0,0));z-index:1;}
#${ID} .nh-tile .nh-t{position:absolute;left:.65em;right:.65em;bottom:.55em;z-index:2;}
#${ID} .nh-tile .nh-t b{display:block;font-size:.88rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#${ID} .nh-tile .nh-t i{display:block;font-style:normal;font-size:.74rem;color:rgba(255,255,255,.75);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#${ID} .nh-tile .nh-prog{position:absolute;left:0;bottom:0;height:3px;background:var(--now-focus,#19a7a3);z-index:2;}
@media (min-width:801px){
  #${ID} .nh-row--nextup .nh-tile{width:clamp(234px,23vw,390px);}     /* Next Up: a little bigger */
  /* wide tiles: the title as a teal label (like the banner's studio label)
     on the picture, the detail (year, time left...) under it in white, over a
     soft shadow. Phones do the same in Next Up; their other
     wide tiles have the title in a strip under the picture. */
${labelled('.nh-row:not(.nh-row--poster)')}  #${ID} .nh-row--big.nh-row:not(.nh-row--poster) .nh-track > .nh-tile:not(.nh-sq):not(.nh-net):not(.nh-feature):not(.nh-empty):not(.nh-person) .nh-t b{font-size:.74rem;}
  #${ID} .nh-row--big.nh-row:not(.nh-row--poster) .nh-track > .nh-tile:not(.nh-sq):not(.nh-net):not(.nh-feature):not(.nh-empty):not(.nh-person) .nh-t i{font-size:.8rem;}
}
#${ID} .nh-label{flex:0 0 auto;width:clamp(120px,9vw,170px);aspect-ratio:auto;display:flex;flex-direction:column;
  justify-content:center;padding:0 1em;background:rgba(27,40,44,.85);border-radius:2px;color:#fff;text-decoration:none;}
#${ID} .nh-label small{font-size:.72rem;color:rgba(255,255,255,.6);margin-bottom:.25em;}
#${ID} .nh-label strong{font-size:1rem;font-weight:500;line-height:1.2;}
#${ID} .nh-label:hover,#${ID} .nh-label:focus-visible{outline:3px solid var(--now-focus,#19a7a3);outline-offset:-3px;}
/* remote: a selected banner gets the teal frame; selected tiles never hide under the top bar */
#${ID} .nh-slide:focus{outline:none;}
/* the banner picked with the keys: a teal bar beside its title. (An outline
   went round the whole banner, and its bottom edge ran behind the cards.) */
#${ID} .nh-info::before{content:"";position:absolute;left:0;top:.2em;bottom:.2em;width:4px;border-radius:2px;
  background:var(--now-focus,#19a7a3);opacity:0;transition:opacity .15s;}
#${ID} .nh-info{box-sizing:border-box;}
#${ID} .nh-slide:focus-visible{outline:none !important;box-shadow:none !important;}
#${ID} .nh-slide:focus-visible .nh-info{padding-left:18px;}
@media (min-width:801px){#${ID} .nh-slide:focus-visible .nh-info{width:calc(min(40%,620px) + 18px);}}   /* the words keep their lines */
#${ID} .nh-slide:focus-visible .nh-info::before{opacity:1;}
#${ID} .nh-tile,#${ID} .nh-label,#${ID} .nh-slide{scroll-margin:96px 0 48px 0;}
/* first row: big wide tiles */
#${ID} .nh-row--big .nh-tile{width:clamp(300px,31vw,560px);}
#${ID} .nh-row--big .nh-tile .nh-t b{font-size:1.02rem;}
#${ID} .nh-row--big .nh-tile .nh-t i{font-size:.8rem;}
/* "what you're watching" card: picture on top, details panel below */
#${ID} .nh-feature{display:flex;flex-direction:column;aspect-ratio:auto;background:#122226;
  width:calc(clamp(300px,31vw,560px) * .6);height:calc(clamp(300px,31vw,560px) * 9 / 16);}
/* a little wider than square (5:4), so the picture keeps its 16:9 shape
   and the details sit underneath; same height as the tiles next to it */
#${ID} .nh-row--big .nh-tile.nh-feature{width:calc(clamp(300px,31vw,560px) * 9 / 16 * 1.25);}
#${ID} .nh-feature::after{display:none;}
#${ID} .nh-feature .nh-fimg{position:relative;flex:0 0 auto;aspect-ratio:16/9;background:#1b282c center/cover no-repeat;}
#${ID} .nh-feature .nh-fprog{position:absolute;left:0;bottom:0;height:3px;background:#fff;}
#${ID} .nh-feature .nh-fpanel{flex:1;display:flex;flex-direction:column;justify-content:center;gap:.12em;padding:.4em .85em;min-width:0;min-height:0;overflow:hidden;}
#${ID} .nh-feature .nh-fpanel small{font-size:.74rem;color:rgba(255,255,255,.65);}
#${ID} .nh-feature .nh-fpanel strong{font-size:1rem;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#${ID} .nh-feature .nh-fpanel span{font-size:.8rem;color:rgba(255,255,255,.65);}
/* the text keeps its full height at every size; the picture takes what's left */
#${ID} .nh-feature .nh-fimg{flex:1 1 auto;min-height:0;}
#${ID} .nh-feature .nh-fpanel{flex:0 0 auto;justify-content:flex-start;padding:.45em .85em .5em;}
#${ID} .nh-feature .nh-fpanel > *{flex-shrink:0;line-height:1.25;}
/* an actor's episodes: the same card, with the whole picture over the details */
#${ID} .nh-row--episodes .nh-tile.nh-feature{width:clamp(234px,23vw,390px);height:auto;}
#${ID} .nh-row--episodes .nh-feature .nh-fimg{flex:0 0 auto;}
#${ID} .nh-row--episodes .nh-feature .nh-fpanel{padding:.55em .85em .65em;}
#${ID} .nh-row--episodes .nh-feature .nh-fpanel span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
/* film rows: portrait posters, no text on top (the poster has the title) */
#${ID} .nh-row--poster .nh-tile{aspect-ratio:2/3;width:clamp(130px,12.5vw,220px);}
#${ID} .nh-row--poster .nh-tile:not(.nh-sq):not(.nh-nopic) .nh-t,
#${ID} .nh-row--poster .nh-tile:not(.nh-sq):not(.nh-nopic)::after{display:none;}
/* no artwork: show the name on a plain tile */
#${ID} .nh-tile.nh-nopic{background:linear-gradient(160deg,#1f3236,#14242a) !important;}
#${ID} .nh-tile.nh-nopic::after{display:none;}
/* empty placeholder in a poster row: poster height, wider for the text */
#${ID} .nh-row--poster .nh-tile.nh-empty{aspect-ratio:auto;width:clamp(260px,30vw,460px);
  height:calc(clamp(130px,12.5vw,220px) * 3 / 2);}
/* label tiles: text at the top like NOW, with a faint "..." at the bottom */
#${ID} .nh-label{justify-content:flex-start;padding:1em;position:relative;}
#${ID} .nh-label::after{content:"\\2026";position:absolute;right:.8em;bottom:.3em;color:rgba(255,255,255,.35);letter-spacing:.1em;}
/* no Favourites link in the top bar (and no Favourites tab on the legacy layout) */
html.nh-hide-fav header.MuiAppBar-root a[href="#/home?tab=1"],
html.nh-hide-fav .homePage .emby-tabs-slider .emby-tab-button[data-index="1"]{display:none !important;}
/* top bar turns solid once you scroll (also in jellynow.css; repeated here
   so it works even while a browser still has an older theme cached) */
html[data-theme="dark"] header.MuiAppBar-root.MuiAppBar-colorDefault{background:rgba(11,19,21,.97) !important;}
/* clock in the top bar */
.nh-clock{margin:0 .9em 0 1.1em;font-size:1.05rem;font-weight:500;color:#fff;white-space:nowrap;align-self:center;}
@media (max-width:700px){.nh-clock{display:none;}}
/* network tiles: darker picture so the name reads like a channel card */
#${ID} .nh-net::after{height:100%;background:linear-gradient(0deg,rgba(0,0,0,.85),rgba(0,0,0,.5));}
#${ID} .nh-net .nh-t b{font-size:1.15rem;font-weight:800;letter-spacing:-.01em;}
/* the network's logo in white, in the middle of the picture */
.net-mark{position:absolute;inset:16% 18% 26%;z-index:2;display:flex;align-items:center;justify-content:center;pointer-events:none;
  filter:drop-shadow(0 2px 8px rgba(0,0,0,.55));}
.net-mark svg,.net-mark img{max-width:100%;max-height:100%;width:auto;height:100%;}
.net-mark img{object-fit:contain;filter:brightness(0) invert(1);}
.net-mark span{color:#fff;font-weight:800;font-size:clamp(1.1rem,2.1vw,1.9rem);letter-spacing:-.02em;text-align:center;line-height:1.05;}
/* music: square album tiles, same height as the wide ones */
#${ID} .nh-tile.nh-sq{aspect-ratio:1/1;width:calc(clamp(180px,17.5vw,300px) * 9 / 16);}
#${ID} .nh-tile.nh-sq .nh-t b{font-size:.8rem;}
#${ID} .nh-tile.nh-sq .nh-t i{font-size:.7rem;}
#${ID} .nh-empty{display:flex;align-items:center;padding:0 1.2em;width:clamp(260px,30vw,460px);
  aspect-ratio:auto;height:calc(clamp(180px,17.5vw,300px) * 9 / 16);
  background:rgba(27,40,44,.45);border:1px dashed rgba(255,255,255,.18);color:rgba(255,255,255,.6);font-size:.85rem;line-height:1.35;}
#${ID} .nh-empty::after,#${ID} .nh-empty::before{display:none;}
/* banner runs up behind the top bar, like NOW, and fills the screen but for
   a strip at the bottom where the next row's "View All" tile peeks in, so
   it's clear there's more below; the Continue Watching card sits along its
   bottom edge */
#${ID} .nh-hero{margin-top:calc(-56px - var(--nh-extra,0px));height:calc(100vh - 80px);height:calc(100dvh - 80px);max-height:none;}
/* the server's name (first top-bar link) becomes a bold wordmark like the NOW logo */
header.MuiAppBar-root .MuiToolbar-root > .MuiStack-root:first-of-type > a:first-child{
  font-weight:800 !important;font-size:1.45rem !important;letter-spacing:-.02em;color:#fff !important;margin-right:.8em;}
header.MuiAppBar-root .MuiToolbar-root > .MuiStack-root:first-of-type > a:first-child::after{display:none !important;}
/* page tweaks while the NOW home is showing */
#homeTab.now-home-active{padding-top:0 !important;}
#homeTab.now-home-active.now-home-replace > .sections{display:none !important;}
/* never flash Jellyfin's own rows while the NOW home screen loads */
html.nh-replace #homeTab > .sections{display:none !important;}
html.nh-replace #homeTab:not(.now-home-active){min-height:100vh;}
#homeTab.now-home-active > .sections{position:relative;z-index:3;}
.featurediframe,#abyss-spotlight-backdrop{display:none !important;}
/* desktop: with just the Continue Watching card in the first row, the card
   sits on the right and the banner text drops to the bottom left, level with it */
@media (min-width:801px){
  #${ID} .nh-row--big .nh-track{justify-content:flex-end;}
  #${ID}.nh-solo .nh-info{bottom:3rem;max-height:calc(100% - 3rem - 72px);}
  /* with a Next Up row: the card is its first tile, the same size as the
     others, and the whole row shows along the foot of the screen */
  #${ID}.nh-innext{--nh-tw:clamp(234px,23vw,390px);--nh-overlap:calc(var(--nh-tw) * 9 / 16 - 3.8rem);}
  #${ID} .nh-row--nextup .nh-tile.nh-feature{width:var(--nh-tw);height:auto;aspect-ratio:16/9;}
  #${ID} .nh-row--nextup .nh-feature .nh-fimg{background-position:center 25%;}
  #${ID} .nh-row--nextup .nh-feature .nh-fpanel{padding:.4em .75em .45em;gap:0;}
  #${ID} .nh-row--nextup .nh-feature .nh-fpanel small{font-size:.7rem;}
  #${ID} .nh-row--nextup .nh-feature .nh-fpanel strong{font-size:.92rem;}
  #${ID} .nh-row--nextup .nh-feature .nh-fpanel span{font-size:.74rem;}
}
/* glass: the row labels, the Continue Watching card's panel and the row tabs
   are frosted panels over the gradient, with a soft edge highlight */
#${ID} .nh-label,#${ID} .nh-feature{background:linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.03));   /* tinted, no blur: blur went pale at the screen's edge */
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.10),inset 0 1px 0 rgba(255,255,255,.14);}   /* no shadow outside: the row scrolls sideways, so it was cut off square */
#${ID} .nh-label,#${ID} .nh-tile,#${ID} .nh-tile::before{border-radius:10px;}
#${ID} .nh-label:hover,#${ID} .nh-label:focus-visible{outline:none;box-shadow:inset 0 0 0 3px var(--now-focus,#19a7a3);}
#${ID} .nh-rowhead{gap:.4em;}
#${ID} .nh-rowhead span{padding:.32em .95em;border-radius:999px;}
#${ID} .nh-rowhead span.is-on{background:rgba(255,255,255,.10);
  -webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5);
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.14),inset 0 1px 0 rgba(255,255,255,.18);}
#${ID} .nh-mhead,#${ID} .nh-mfeat{display:none;}
@media (max-width:800px){
  #${ID} .nh-mhead{display:flex;justify-content:space-between;align-items:baseline;gap:1em;padding-right:3.3%;margin:0 0 .6em;}
  #${ID} .nh-mhead span{font-size:1.12rem;font-weight:600;color:#fff;}
  #${ID} .nh-mhead a{font-size:.82rem;font-weight:500;color:rgba(255,255,255,.85);text-decoration:none;white-space:nowrap;}
  #${ID} .nh-track > .nh-label{display:none;}
  #${ID} .nh-mfeat{display:block;padding-right:3.3%;margin-bottom:1.6em;}
  #${ID} .nh-mfeat .nh-tile.nh-feature{display:flex;width:100% !important;height:auto !important;}
  /* a wider, shorter picture so the next row still shows below it */
  #${ID} .nh-mfeat .nh-fimg{aspect-ratio:2.2/1;background-position:center 30%;}
  #${ID} .nh-mfeat .nh-fpanel{padding:.55em .9em .6em;gap:.05em;}
  #${ID} .nh-mfeat .nh-fpanel strong{font-size:1rem;}
  #${ID} .nh-mfeat{margin-bottom:1.2em;}
  /* the strips under the pictures are glass too, over the gradient */
  #${ID} .nh-row:not(.nh-row--poster):not(.nh-row--nextup) .nh-track > .nh-tile:not(.nh-sq):not(.nh-net):not(.nh-feature):not(.nh-empty):not(.nh-person),
  #${ID} .nh-row:not(.nh-row--poster):not(.nh-row--nextup) .nh-track > .nh-tile:not(.nh-sq):not(.nh-net):not(.nh-feature):not(.nh-empty):not(.nh-person) .nh-t{background-color:rgba(255,255,255,.06) !important;}
  #${ID} .nh-row:not(.nh-row--poster):not(.nh-row--nextup) .nh-track > .nh-tile:not(.nh-sq):not(.nh-net):not(.nh-feature):not(.nh-empty):not(.nh-person){
    box-shadow:inset 0 0 0 1px rgba(255,255,255,.10);}
  #${ID} .nh-row--big .nh-track > .nh-feature{display:none;}
  /* Next Up: the same tiles as on a computer, the Continue Watching card
     first and the same size; its text takes what it needs, the picture the rest */
  #${ID} .nh-row--nextup .nh-tile{width:clamp(234px,72vw,320px);}
${labelled('.nh-row--nextup')}  #${ID} .nh-row--nextup .nh-tile.nh-feature{height:auto;aspect-ratio:16/9;
    background:rgba(255,255,255,.116);box-shadow:inset 0 0 0 1px rgba(255,255,255,.10);}
  #${ID} .nh-row--nextup .nh-feature .nh-fimg{aspect-ratio:auto;flex:1 1 0;background-position:center 25%;}
  #${ID} .nh-row--nextup .nh-feature .nh-fpanel{padding:.4em .75em .5em;gap:0;}
  #${ID} .nh-row--nextup .nh-feature .nh-fpanel small{font-size:.7rem;}
  #${ID} .nh-row--nextup .nh-feature .nh-fpanel strong{font-size:.9rem;}
  #${ID} .nh-row--nextup .nh-feature .nh-fpanel span{font-size:.74rem;}
  /* wide tiles get the Continue Watching card's look: the picture, then a
     dark-teal strip with the title, so nothing is written over the picture */
  #${ID} .nh-row:not(.nh-row--poster):not(.nh-row--nextup) .nh-track > .nh-tile:not(.nh-sq):not(.nh-net):not(.nh-feature):not(.nh-empty):not(.nh-person){display:flex;flex-direction:column;aspect-ratio:auto;height:auto;background-color:#122226;
    background-size:0 0;background-repeat:no-repeat;}
  /* the picture is drawn here, cropped to the same shape on every tile: a
     squarer one drawn on the tile itself ran on down behind the glass strip */
  #${ID} .nh-row:not(.nh-row--poster):not(.nh-row--nextup) .nh-track > .nh-tile:not(.nh-sq):not(.nh-net):not(.nh-feature):not(.nh-empty):not(.nh-person)::after{content:"";position:static;order:-2;flex:0 0 auto;display:block;aspect-ratio:16/9;height:auto;
    background:inherit;background-color:transparent !important;background-size:cover;background-position:center;border-radius:inherit;border-bottom-left-radius:0;border-bottom-right-radius:0;}
  #${ID} .nh-row:not(.nh-row--poster):not(.nh-row--nextup) .nh-track > .nh-tile:not(.nh-sq):not(.nh-net):not(.nh-feature):not(.nh-empty):not(.nh-person) .nh-prog{position:relative;order:-1;flex:0 0 3px;align-self:flex-start;margin-top:-3px;}
  #${ID} .nh-row:not(.nh-row--poster):not(.nh-row--nextup) .nh-track > .nh-tile:not(.nh-sq):not(.nh-net):not(.nh-feature):not(.nh-empty):not(.nh-person) .nh-t{position:static;flex:1 0 auto;padding:.5em .75em .6em;background:#122226;}   /* fills the tile, with or without a second line */
  #${ID} .nh-row:not(.nh-row--poster):not(.nh-row--nextup) .nh-track > .nh-tile:not(.nh-sq):not(.nh-net):not(.nh-feature):not(.nh-empty):not(.nh-person) .nh-t b{font-size:.9rem;font-weight:500;}
}
@media (max-width:700px){
  #${ID} .nh-hero{height:56vh;}
  #${ID} .nh-info{width:88%;top:auto;bottom:calc(16vh + 1.8rem);max-height:calc(100% - 16vh - 1.8rem - 64px);}
  #${ID} .nh-rows{margin-top:-16vh;}
  #${ID} .nh-tile{width:62vw;}
  #${ID} .nh-row--big .nh-tile.nh-feature{width:calc(62vw * 9 / 16 * 1.25);height:calc(62vw * 9 / 16);}
  #${ID} .nh-tile.nh-sq{width:calc(62vw * 9 / 16);}
  #${ID} .nh-empty{height:calc(62vw * 9 / 16);}
}`;
    /* the search page uses the same rows and tiles */
    css = css.split('#' + ID).join(':is(#' + ID + ',#' + SID + ',#now-details)');
    var s = document.createElement('style');
    s.id = ID + '-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  /* ------------------------------------------------------------------ */
  /* helpers                                                            */
  /* ------------------------------------------------------------------ */
  function api() { return window.ApiClient; }
  function uid() { return api() && api().getCurrentUserId(); }

  /* Next Up only counts shows watched recently, like Jellyfin's own home row */
  function nextUpLimit() {
    var d = CONFIG.nextUpDays;
    if (!d) return {};
    return { NextUpDateCutoff: new Date(Date.now() - d * 864e5).toISOString(), EnableRewatching: false };
  }

  function get(path, params) {
    var a = api();
    return a.getJSON(a.getUrl(path, params || {}));
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* pictures: WebP (20-40% smaller) when the browser can show it, else JPEG */
  var WEBP = (function () {
    try { return document.createElement('canvas').toDataURL('image/webp').indexOf('data:image/webp') === 0; }
    catch (e) { return false; }
  })();
  function img(id, type, tag, w) {
    var o = { type: type, tag: tag, maxWidth: w, quality: 82 };
    if (WEBP) o.format = 'Webp';
    return api().getScaledImageUrl(id, o);
  }
  /* full-screen backdrops: no wider than the screen needs (in steps, so the
     server's image cache is reused) */
  function screenWidth() {
    var w = (window.screen && window.screen.width || window.innerWidth) * (window.devicePixelRatio || 1);
    return Math.min(1920, Math.max(960, Math.ceil(w / 320) * 320));
  }

  /* best wide (16:9) picture for a tile */
  function wideImage(item) {
    var t = item.ImageTags || {};
    if (item.Type === 'Episode' && t.Primary) return img(item.Id, 'Primary', t.Primary, 480);
    if (t.Thumb) return img(item.Id, 'Thumb', t.Thumb, 480);
    if (item.ParentThumbItemId && item.ParentThumbImageTag) return img(item.ParentThumbItemId, 'Thumb', item.ParentThumbImageTag, 480);
    if ((item.BackdropImageTags || []).length) return img(item.Id, 'Backdrop', item.BackdropImageTags[0], 480);
    if (item.ParentBackdropItemId && (item.ParentBackdropImageTags || []).length)
      return img(item.ParentBackdropItemId, 'Backdrop', item.ParentBackdropImageTags[0], 480);
    if (t.Primary) return img(item.Id, 'Primary', t.Primary, 480);
    return null;
  }

  /* the first of these shows that has a wide picture (the newest may not yet) */
  function withPicture(list) {
    return list.filter(function (x) { return (x.BackdropImageTags || []).length || (x.ImageTags || {}).Thumb; })[0] || list[0] || null;
  }

  function detailsHash(item) {
    return '#/details?id=' + encodeURIComponent(item.Id) + '&serverId=' + encodeURIComponent(api().serverId());
  }

  function runtime(ticks) {
    var m = Math.round(ticks / 600000000);
    return Math.floor(m / 60) ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + 'm';
  }

  var FIELDS = 'Overview,Genres,OfficialRating,ProductionYear,ChildCount,RunTimeTicks,PrimaryImageAspectRatio,Studios';
  var IMAGES = 'Primary,Backdrop,Thumb';

  /* ------------------------------------------------------------------ */
  /* banner                                                             */
  /* ------------------------------------------------------------------ */
  function heroSlide(item) {
    TYPES[item.Id] = item.Type;
    var s = el('div', 'nh-slide');
    var b = el('div', 'nh-bg');
    var tag = (item.BackdropImageTags || [])[0];
    if (tag) b.dataset.bg = img(item.Id, 'Backdrop', tag, screenWidth());   // loaded when the slide is shown
    s.appendChild(b);

    var info = el('div', 'nh-info');
    var studio = (item.Studios || [])[0];
    if (studio && studio.Name) info.appendChild(el('span', 'nh-kicker', studio.Name));
    else info.appendChild(el('div'));
    /* long titles a size smaller, so they fit in two lines rather than being cut */
    info.appendChild(el('h2', 'nh-title' + ((item.Name || '').length > 26 ? ' is-long' : ''), item.Name));

    var meta = el('div', 'nh-meta');
    var bits = [];
    if ((item.Genres || [])[0]) bits.push(item.Genres[0]);
    if (item.Type === 'Series' && item.ChildCount) bits.push(item.ChildCount + (item.ChildCount === 1 ? ' Season' : ' Seasons'));
    else if (item.RunTimeTicks) bits.push(runtime(item.RunTimeTicks));
    if (item.ProductionYear) bits.push(String(item.ProductionYear));
    bits.forEach(function (x, i) { if (i) meta.appendChild(el('span', null, '•')); meta.appendChild(el('span', null, x)); });
    if (item.OfficialRating) meta.appendChild(el('span', 'nh-badge', item.OfficialRating));
    info.appendChild(meta);
    if (item.Overview) info.appendChild(el('p', 'nh-overview', item.Overview));
    s.appendChild(info);

    s.addEventListener('click', function () { location.hash = detailsHash(item); });
    s.setAttribute('tabindex', '0');
    s.setAttribute('role', 'link');
    s.setAttribute('aria-label', item.Name);
    return s;
  }

  /* pictures load only when their tile comes into view (or close to it).
     One that has already been shown goes straight in, so a row that's redrawn
     doesn't blink */
  var PICS = {};
  function fetchPic(url, then) {
    var im = new Image();
    im.onload = function () { PICS[url] = 1; if (then) then(); };
    im.onerror = function () { if (then) then(); };
    im.src = url;
  }
  var lazyIO = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var t = e.target;
      lazyIO.unobserve(t);
      if (!t.dataset.bg) return;
      var url = t.dataset.bg;
      delete t.dataset.bg;
      if (t.classList.contains('is-pic')) {            // fade in once the picture is here
        fetchPic(url, function () { t.style.backgroundImage = 'url("' + url + '")'; t.classList.add('is-in'); });
      } else {
        t.style.backgroundImage = 'url("' + url + '")';
        fetchPic(url);                                 // (the same download, just to know when it's here)
      }
    });
  }, { rootMargin: '400px 0px' }) : null;
  function setBg(node, url) {
    if (!url) return;
    if (!lazyIO || PICS[url]) { node.style.backgroundImage = 'url("' + url + '")'; node.classList.add('is-in'); return; }
    node.dataset.bg = url;
    lazyIO.observe(node);
  }

  function showHero(i) {
    var root = document.getElementById(ID);
    if (!root || !S.hero.length) return;
    S.heroIndex = (i + S.hero.length) % S.hero.length;
    var slides = root.querySelectorAll('.nh-slide');
    var had = document.activeElement && document.activeElement.classList.contains('nh-slide');
    slides.forEach(function (s, n) { s.classList.toggle('is-active', n === S.heroIndex); });
    if (had && slides[S.heroIndex]) slides[S.heroIndex].focus({ preventScroll: true });   // picked with the keys: the next one stays picked
    /* only the current backdrop and the next one are downloaded */
    [S.heroIndex, (S.heroIndex + 1) % slides.length].forEach(function (n) {
      var bg = slides[n] && slides[n].querySelector('.nh-bg');
      if (bg && bg.dataset.bg) {
        bg.style.backgroundImage = 'url("' + bg.dataset.bg + '")';
        delete bg.dataset.bg;
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* rows                                                               */
  /* ------------------------------------------------------------------ */
  var SQUARE = { MusicAlbum: 1, Audio: 1, MusicArtist: 1, Playlist: 1 };

  /* square picture for music: the album cover */
  function squareImage(item) {
    var t = item.ImageTags || {};
    if (t.Primary) return img(item.Id, 'Primary', t.Primary, 400);
    if (item.AlbumId && item.AlbumPrimaryImageTag) return img(item.AlbumId, 'Primary', item.AlbumPrimaryImageTag, 400);
    return null;
  }

  function posterImage(item) {
    var t = item.ImageTags || {};
    if (t.Primary) return img(item.Id, 'Primary', t.Primary, 360);
    if (item.SeriesId && item.SeriesPrimaryImageTag) return img(item.SeriesId, 'Primary', item.SeriesPrimaryImageTag, 360);
    return null;
  }

  /* network tile: newest show's picture, network name on top */
  /* network logos, white: from Simple Icons (simpleicons.org, CC0). Prime
     Video, Hulu and Disney+ load theirs from the selfh.st icon collection
     (selfh.st/icons, CC BY 4.0). Both go by the network's name, so they work
     with your own networks list too; "logo" on a network overrides them.
     Otherwise the name shows, as it does if a logo picture fails to load */
  var NET_LOGO_FILES = {
    'Prime Video': { logo: 'https://cdn.jsdelivr.net/gh/selfhst/icons/svg/amazon-prime-video-light.svg' },
    'Hulu':        { logo: 'https://cdn.jsdelivr.net/gh/selfhst/icons/svg/hulu-light.svg', logoScale: 1.5 },
    'Disney+':     { logo: 'https://cdn.jsdelivr.net/gh/selfhst/icons/svg/disney-plus-light.svg', logoScale: 1.4 }
  };
  var NET_LOGOS = {
    'Netflix': 'm5.398 0 8.348 23.602c2.346.059 4.856.398 4.856.398L10.113 0H5.398zm8.489 0v9.172l4.715 13.33V0h-4.715zM5.398 1.5V24c1.873-.225 2.81-.312 4.715-.398V14.83L5.398 1.5z',
    'Apple TV': 'M20.57 17.735h-1.815l-3.34-9.203h1.633l2.02 5.987c.075.231.273.9.586 2.012l.297-.997.33-1.006 2.094-6.004H24zm-5.344-.066a5.76 5.76 0 0 1-1.55.207c-1.23 0-1.84-.693-1.84-2.087V9.646h-1.063V8.532h1.121V7.081l1.476-.602v2.062h1.707v1.113H13.38v5.805c0 .446.074.75.214.932.14.182.396.264.75.264.207 0 .495-.041.883-.115zm-7.29-5.343c.017 1.764 1.55 2.358 1.567 2.366-.017.042-.248.842-.808 1.658-.487.71-.99 1.418-1.79 1.435-.783.016-1.03-.462-1.93-.462-.89 0-1.17.445-1.913.478-.758.025-1.344-.775-1.838-1.484-.998-1.451-1.765-4.098-.734-5.88.51-.89 1.426-1.451 2.416-1.46.75-.016 1.468.512 1.93.512.461 0 1.327-.627 2.234-.536.38.016 1.452.157 2.136 1.154-.058.033-1.278.743-1.27 2.219M6.468 7.988c.404-.495.685-1.18.61-1.864-.585.025-1.294.388-1.723.883-.38.437-.71 1.138-.619 1.806.652.05 1.328-.338 1.732-.825Z',
    'HBO': 'M7.042 16.896H4.414v-3.754H2.708v3.754H.01L0 7.22h2.708v3.6h1.706v-3.6h2.628zm12.043.046C21.795 16.94 24 14.689 24 11.978a4.89 4.89 0 0 0-4.915-4.92c-2.707-.002-4.09 1.991-4.432 2.795.003-1.207-1.187-2.632-2.58-2.634H7.59v9.674l4.181.001c1.686 0 2.886-1.46 2.888-2.713.385.788 1.72 2.762 4.427 2.76zm-7.665-3.936c.387 0 .692.382.692.817 0 .435-.305.817-.692.817h-1.33v-1.634zm.005-3.633c.387 0 .692.382.692.817 0 .436-.305.818-.692.818h-1.33V9.373zm1.77 2.607c.305-.039.813-.387.992-.61-.063.276-.068 1.074.006 1.35-.204-.314-.688-.701-.998-.74zm3.43 0a2.462 2.462 0 1 1 4.924 0 2.462 2.462 0 0 1-4.925 0zm2.462 1.936a1.936 1.936 0 1 0 0-3.872 1.936 1.936 0 0 0 0 3.872Z',
    'FOX': 'M3.069 9.7h3.42L6.3 6.932H0v10.136h3.069V13.8h2.789v-2.778H3.069ZM24 6.932h-3.291L19.48 9.1l-1.231-2.168h-3.292l2.871 5.076-2.871 5.06h3.308l1.215-2.142 1.213 2.142H24l-2.871-5.06Zm-12.592 0A5.067 5.067 0 1 0 16.475 12a5.067 5.067 0 0 0-5.067-5.065Zm.888 7.146a.867.867 0 0 1-.873.847.847.847 0 0 1-.837-.858V9.919a.882.882 0 0 1 .837-.9.913.913 0 0 1 .873.9Z',
    'Paramount+': 'M16.347 21.373c.057-.084.151-.314-.025-.74l-.53-1.428c-.073-.182.084-.293.19-.173 0 0 1.004 1.157 1.264 1.64l.495.822c.425.028 1.6.06 2.732.06a3.26 3.26 0 0 1-.316-.364c-1.93-2.392-3.154-3.724-3.166-3.737-.391-.426-.572-.508-.87-.643a4.82 4.82 0 0 1-.138-.065v.364c0 .047-.057.073-.086.022l-2.846-5.001a1.598 1.598 0 0 0-.508-.587l-.277-.194-1.354 3.123c.212 0 .354.216.27.409l-1.25 2.893h1.147c.443 0 .883.087 1.294.255l.302.125s-.913 1.878-.913 2.867c0 .181.028.362.075.534h2.104l-.096-.595s1.266.294 2.502.413M12 2.437c-6.627 0-12 5.373-12 12 0 2.669.873 5.133 2.346 7.126.503-.218.783-.542.983-.791l2.234-2.858a.467.467 0 0 1 .179-.138l.336-.146 3.674-4.659.534-.417 1.094-1.524a.482.482 0 0 1 .101-.102l.478-.347a.34.34 0 0 1 .398-.004l.578.407c.308.216.557.504.726.84l2.322 4.077c.051.09.09.129.182.174.454.227.732.268 1.33.913.277.304 1.495 1.666 3.203 3.784.236.318.538.588.963.783A11.948 11.948 0 0 0 24 14.437c0-6.627-5.373-12-12-12M3.236 15.1l-.778-.253-.48.662v-.818l-.778-.253.778-.253v-.818l.48.662.778-.253-.48.662Zm-.185 2.676-.252.778-.253-.778h-.818l.661-.481-.253-.777.663.48.66-.48-.252.777.662.481Zm.156-6.195.253.778-.661-.48-.663.48.253-.778-.66-.48h.817l.253-.778.252.777h.818Zm1.314-1.76L4.04 9.16l-.778.253.48-.661-.48-.663.778.254.48-.662v.818l.778.253-.777.252Zm2.045-2.862-.253.777-.252-.777h-.818l.662-.48-.253-.778.661.48.661-.48-.252.777.662.48Zm2.577-1.313-.48.661V5.49l-.779-.254.778-.253v-.817l.48.66.78-.253-.481.663.48.66zm3.265-.75.253.778-.661-.48-.662.48.252-.777-.66-.481h.818L12 3.637l.252.778h.818zm2.93.595v.816l-.481-.661-.777.252.48-.662-.48-.662.777.253.48-.66v.817l.779.252zm5.426 8.285.778.253.48-.662v.818l.778.253-.778.253v.818l-.48-.662-.778.253.48-.662zm-3.077-6.04-.253-.777h-.818l.662-.48-.253-.778.662.48.662-.48-.254.778.662.48h-.818zm1.792 2.086v-.818l-.777-.252.777-.253V7.68l.481.662.777-.254-.48.663.48.66-.777-.252zm1.469 1.278.253-.777.254.777h.816l-.66.481.252.778-.662-.48-.661.48.253-.778-.662-.48zm.506 6.676-.253.778-.253-.778h-.817l.662-.481-.253-.777.66.48.663-.48-.253.777.661.481zm-12.08-.615.76-1.588c.024-.048-.032-.108-.067-.067l-.664.668c-.313.329-.847 1.25-.95 1.421l-.808 1.335a.109.109 0 0 1 .1.162l-.739 1.238c-.18.309.145.523.189.452 1.157-1.868 1.832-1.719 1.832-1.719l.387-.897c.022-.047-.001-.1-.05-.12-.12-.05-.316-.27.01-.885z',
    'CBS': 'M12 24C5.314 24 .068 18.587.068 11.949.068 5.413 5.314 0 12 0s11.932 5.413 11.932 11.949C23.932 18.587 18.686 24 12 24zm0-5.106c5.452 0 9.36-3.473 11.109-6.945C21.875 9.294 18.172 5.106 12 5.106c-5.452 0-9.36 3.37-11.109 6.843C2.537 15.42 6.548 18.894 12 18.894zm0-.613c-3.497 0-6.377-2.86-6.377-6.332S8.503 5.617 12 5.617s6.377 2.86 6.377 6.332c0 3.574-2.88 6.332-6.377 6.332Z'
  };
  function netMark(net) {
    var m = el('div', 'net-mark');
    var g = (CONFIG.networks || []).filter(function (n) { return n.name === net.Name; })[0] || {};
    if (!g.logo && NET_LOGO_FILES[net.Name]) g = NET_LOGO_FILES[net.Name];
    if (g.logo) {
      var img = el('img'); img.alt = net.Name;
      if (g.logoScale) img.style.transform = 'scale(' + g.logoScale + ')';
      img.onerror = function () { m.replaceChildren(el('span', null, net.Name)); };
      img.src = g.logo; m.appendChild(img);
    } else if (NET_LOGOS[net.Name]) {
      m.innerHTML = '<svg viewBox="0 0 24 24" aria-label="' + net.Name.replace(/"/g, '') + '"><path fill="#fff" d="' + NET_LOGOS[net.Name] + '"/></svg>';
    } else {
      m.appendChild(el('span', null, net.Name));
    }
    return m;
  }

  function networkTile(net) {
    var a = el('a', 'nh-tile nh-net');
    a.href = net.href;
    var pic = wideImage(net.show);
    setBg(a, pic);
    a.appendChild(netMark(net));
    var t = el('div', 'nh-t');
    t.appendChild(el('i', null, net.ChildCount + (net.ChildCount === 1 ? ' show' : ' shows')));
    a.appendChild(t);
    a.title = net.Name;
    return a;
  }

  function tile(item, size) {
    if (item.Type === 'Network') return networkTile(item);
    var square = !!SQUARE[item.Type];
    var poster = size === 'poster' && !square;
    var a = el('a', square ? 'nh-tile nh-sq' : 'nh-tile');
    a.href = detailsHash(item);
    TYPES[item.Id] = item.Type;
    var pic = square ? squareImage(item) : poster ? (posterImage(item) || wideImage(item)) : wideImage(item);
    if (!pic) a.classList.add('nh-nopic');
    setBg(a, pic);
    var t = el('div', 'nh-t');
    if (item.Type === 'MusicAlbum' || item.Type === 'Audio') {
      t.appendChild(el('b', null, item.Type === 'Audio' ? (item.Album || item.Name) : item.Name));
      var artist = item.AlbumArtist || (item.Artists || [])[0];
      if (artist) t.appendChild(el('i', null, artist));
    } else if (item.Type === 'BoxSet') {
      t.appendChild(el('b', null, item.Name));
      if (item.ChildCount) t.appendChild(el('i', null, item.ChildCount + (item.ChildCount === 1 ? ' title' : ' titles')));
    } else if (item.Type === 'Episode') {
      /* just the show's name (and below, the time left if it's part-watched) */
      t.appendChild(el('b', null, item.SeriesName || item.Name));
    } else {
      t.appendChild(el('b', null, item.Name));
      var sub = [];
      if (item.ProductionYear) sub.push(item.ProductionYear);
      if ((item.Genres || [])[0]) sub.push(item.Genres[0]);
      if (sub.length && !item._left) t.appendChild(el('i', null, sub.join(' • ')));   // films part-watched: time left instead
    }
    if (item._left && timeLeft(item)) t.appendChild(el('i', 'nh-left', timeLeft(item)));
    a.appendChild(t);
    var pct = item.UserData && item.UserData.PlayedPercentage;
    if (pct) { var p = el('div', 'nh-prog'); p.style.width = Math.min(100, pct) + '%'; a.appendChild(p); }
    a.title = item.Name;
    return a;
  }

  function emptyTile(text) {
    var d = el('div', 'nh-tile nh-empty');
    d.appendChild(el('span', null, text));
    return d;
  }

  /* NOW-style "what you're watching" card: picture on top, details below */
  function featureTile(item, listed) {     // listed: in a list of episodes, so it says which one it is
    var a = el('a', 'nh-tile nh-feature');
    a.href = detailsHash(item);
    TYPES[item.Id] = item.Type;
    var pic = el('div', 'nh-fimg');
    var src = wideImage(item);
    setBg(pic, src);
    var pct = item.UserData && item.UserData.PlayedPercentage;
    if (pct) { var p = el('div', 'nh-fprog'); p.style.width = Math.min(100, pct) + '%'; pic.appendChild(p); }
    a.appendChild(pic);
    var panel = el('div', 'nh-fpanel');
    var started = item.UserData && item.UserData.PlaybackPositionTicks > 0;
    var which = listed && [item.ParentIndexNumber === 0 ? 'Special' : item.ParentIndexNumber && 'Season ' + item.ParentIndexNumber,
                           item.IndexNumber != null && 'Episode ' + item.IndexNumber].filter(Boolean).join(' • ');
    panel.appendChild(el('small', null, listed ? which || 'Episode' : !started ? 'Up Next' : item.Type === 'Episode' ? 'Continue Watching TV' : 'Continue Watching'));
    panel.appendChild(el('strong', null, item.Type === 'Episode' ? (item.SeriesName || item.Name) : item.Name));
    var ud = item.UserData || {};
    if (listed) {
      if (item.SeriesName && item.Name) panel.appendChild(el('span', null, item.Name));
    } else if (!started && item.Type === 'Episode') {
      panel.appendChild(el('span', null, ('S' + (item.ParentIndexNumber || 1) + ':E' + (item.IndexNumber || 1) + ' ' + (item.Name || '')).trim()));
    } else if (item.RunTimeTicks && ud.PlaybackPositionTicks) {
      var left = Math.max(1, Math.round((item.RunTimeTicks - ud.PlaybackPositionTicks) / 600000000));
      panel.appendChild(el('span', null, left >= 60
        ? Math.floor(left / 60) + 'h ' + (left % 60) + 'm left'
        : left + (left === 1 ? ' min left' : ' mins left')));
    }
    a.appendChild(panel);
    a.title = item.Name;
    return a;
  }

  /* opts.size: 'big' (large wide tiles), 'poster' (portrait posters), 'episodes'
     (cards with the season and episode under the picture), or none
     opts.feature: an item shown first as a "Continue Watching" card */
  function row(headParts, items, labelTile, opts) {
    opts = opts || {};
    var empty = !items || !items.length;
    if (empty && !opts.feature && !(labelTile && labelTile.emptyText && CONFIG.showEmptyRows)) return null;
    var r = el('section', 'nh-row' + (opts.size ? ' nh-row--' + opts.size : ''));
    /* phones: the Continue Watching card gets a row to itself, above */
    if (opts.feature && opts.size === 'big') {
      var mf = el('div', 'nh-mfeat');
      mf.appendChild(featureTile(opts.feature));
      r.appendChild(mf);
    }
    /* phones: a heading with "View All" instead of the label tile */
    if (labelTile && !headParts) {
      var mh = el('div', 'nh-mhead');
      mh.appendChild(el('span', null, labelTile.text));
      if (labelTile.href) { var va = el('a', null, 'View All'); va.href = labelTile.href; mh.appendChild(va); }
      r.appendChild(mh);
    }
    if (headParts) {
      var h = el('div', 'nh-rowhead');
      headParts.forEach(function (p, i) { h.appendChild(el('span', i === 0 ? 'is-on' : null, p)); });
      r.appendChild(h);
    }
    var track = el('div', 'nh-track');
    if (labelTile) {
      var l = el('a', 'nh-label');
      l.href = labelTile.href || '#';
      l.appendChild(el('small', null, 'View All'));
      l.appendChild(el('strong', null, labelTile.text));
      track.appendChild(l);
    }
    if (opts.feature) track.appendChild(featureTile(opts.feature));
    if (empty) { if (labelTile && labelTile.emptyText && !opts.feature) track.appendChild(emptyTile(labelTile.emptyText)); }
    else items.forEach(function (it) { track.appendChild(opts.size === 'episodes' ? featureTile(it, true) : tile(it, opts.size)); });
    r.appendChild(track);
    return r;
  }

  /* ------------------------------------------------------------------ */
  /* data                                                               */
  /* ------------------------------------------------------------------ */
  /* top-rated shows with episodes still to watch, best first */
  function bingeQuery() {
    return { IncludeItemTypes: 'Series', Recursive: true, Filters: 'IsUnplayed',
             MinCommunityRating: CONFIG.bingeMinRating, SortBy: 'CommunityRating,SortName', SortOrder: 'Descending' };
  }

  /* well-loved films that came out a good while ago, best first */
  function classicsQuery() {
    var d = new Date();
    d.setFullYear(d.getFullYear() - (CONFIG.classicsYears || 20));
    return { IncludeItemTypes: 'Movie', Recursive: true, MaxPremiereDate: d.toISOString(),
             MinCommunityRating: CONFIG.classicsMinRating, SortBy: 'CommunityRating,SortName', SortOrder: 'Descending' };
  }

  /* banner titles: family-friendly (rated, and no higher than heroMaxRating)
     and with a sharp picture. Picks extra at random, then keeps the ones
     whose picture is wide enough */
  /* "Family safe" (Settings > JellyNow): on unless the person turns it off.
     Kept with their account on the server, so it follows them to every
     device, and in this browser so the home screen doesn't wait for it. */
  var FAM = { loaded: {} };
  function famKey() { return 'jellynow-family-' + uid(); }
  function familySafe() {
    try { return localStorage.getItem(famKey()) !== 'off'; } catch (e) { return true; }
  }
  function ageCap(v) { return familySafe() ? v : ''; }
  function familyChanged() {
    /* the home screen is picked again with the new setting */
    try { localStorage.removeItem(cacheKey(uid())); } catch (e) {}
    if (S.data) S.data = Object.assign({}, S.data, { hero: [] });
    S.builtAt = 0;
  }
  function setFamilySafe(on, local) {
    var was = familySafe();
    try { localStorage.setItem(famKey(), on ? 'on' : 'off'); } catch (e) {}
    if (was !== on) familyChanged();
    if (local) return;
    var a = api(), u = uid();
    a.getDisplayPreferences('jellynow', u, 'emby').then(function (p) {
      p = p || {};
      p.CustomPrefs = p.CustomPrefs || {};
      p.CustomPrefs.familySafe = on ? 'on' : 'off';
      return a.updateDisplayPreferences('jellynow', p, u, 'emby');
    }).catch(function (e) { console.warn('[jellynow] could not save Family safe', e); });
  }
  function familyLoad() {
    var u = uid();
    if (!u) return Promise.resolve();
    if (FAM.loaded[u]) return FAM.loaded[u];
    return FAM.loaded[u] = api().getDisplayPreferences('jellynow', u, 'emby').then(function (p) {
      var v = p && p.CustomPrefs && p.CustomPrefs.familySafe;
      if (v === 'on' || v === 'off') setFamilySafe(v === 'on', true);
    }).catch(function () { /* not set yet: on */ });
  }

  var HERO_UNSURE = /^(NR|A|UR|UNRATED|NOT RATED|X|XXX)$/i;   // unrated, or "A" (adults in some countries)
  function heroQuery(userId, common) {
    var q = { IncludeItemTypes: CONFIG.heroTypes, Recursive: true, SortBy: 'Random', HasBackdrop: true,
              Limit: CONFIG.heroItems * (CONFIG.heroMinWidth ? 3 : 1) };
    var heroCap = ageCap(CONFIG.heroMaxRating);
    if (heroCap) { q.MaxOfficialRating = heroCap; q.HasOfficialRating = true; }
    return get('Users/' + userId + '/Items', Object.assign(q, common, { ImageTypeLimit: 1, EnableImageTypes: 'Backdrop' }))
      .then(function (x) {
        var list = ((x && x.Items) || []).filter(function (i) {
          return !heroCap || !HERO_UNSURE.test(i.OfficialRating || '');
        });
        if (!CONFIG.heroMinWidth) return { Items: list.slice(0, CONFIG.heroItems) };
        return Promise.all(list.map(function (i) {
          return get('Items/' + i.Id + '/Images').then(function (imgs) {
            var b = (imgs || []).filter(function (m) { return m.ImageType === 'Backdrop' && !m.ImageIndex; })[0];
            return b && b.Width >= CONFIG.heroMinWidth;
          }).catch(function () { return true; });
        })).then(function (ok) {
          var sharp = list.filter(function (i, n) { return ok[n]; });
          /* not enough sharp ones: top up with the rest rather than show fewer */
          var rest = list.filter(function (i, n) { return !ok[n]; });
          return { Items: sharp.concat(rest).slice(0, CONFIG.heroItems) };
        });
      });
  }

  function loadAll(userId) {
    var common = { Fields: FIELDS, EnableImageTypes: IMAGES, ImageTypeLimit: 1 };
    var hero = heroQuery(userId, common);
    var resumeMovies = get('Users/' + userId + '/Items/Resume', Object.assign({
      Limit: CONFIG.rowSize, MediaTypes: 'Video', IncludeItemTypes: 'Movie'
    }, common));
    var resumeTv = get('Users/' + userId + '/Items/Resume', Object.assign({
      Limit: CONFIG.rowSize, MediaTypes: 'Video', IncludeItemTypes: 'Episode'
    }, common));
    var nextUp = get('Shows/NextUp', Object.assign({
      UserId: userId, Limit: CONFIG.rowSize, EnableResumable: false
    }, nextUpLimit(), common));
    var boxsets = get('Users/' + userId + '/Items', Object.assign({
      IncludeItemTypes: 'BoxSet', Recursive: true, SortBy: 'SortName', Limit: CONFIG.rowSize
    }, common, { Fields: 'ChildCount', EnableUserData: false }));
    var views = get('Users/' + userId + '/Views');
    /* Binge Worthy: best-rated shows you haven't finished */
    var binge = CONFIG.showBingeRow && !CONFIG.collectionRows ? get('Users/' + userId + '/Items', Object.assign(bingeQuery(), {
      Limit: CONFIG.rowSize }, common)) : Promise.resolve(null);
    var classics = CONFIG.showClassicsRow && !CONFIG.collectionRows ? get('Users/' + userId + '/Items', Object.assign(classicsQuery(), {
      Limit: CONFIG.rowSize }, common)) : Promise.resolve(null);
    /* every show with its studios/networks, newest content first */
    /* networks: one tiny request each - how many shows, plus the best-rated one for the picture */
    var series = Promise.all((CONFIG.showNetworks ? CONFIG.networks || [] : []).map(function (g) {
      var studios = (g.match || [g.name]).join('|');
      return get('Users/' + userId + '/Items', {
        IncludeItemTypes: 'Series', Recursive: true, Studios: studios,
        SortBy: 'CommunityRating,DateLastContentAdded', SortOrder: 'Descending', Limit: 8,
        EnableImageTypes: 'Backdrop,Thumb', ImageTypeLimit: 1, EnableUserData: false
      }).then(function (x) {
        return { Type: 'Network', Name: g.name, studios: studios,
                 ChildCount: (x && x.TotalRecordCount) || 0, show: withPicture((x && x.Items) || []) };
      }).catch(function () { return null; });
    }));

    return Promise.all([hero, Promise.resolve(null), resumeMovies, resumeTv, nextUp, Promise.resolve(null), boxsets, views, series, binge, classics].map(function (p) {
      return p.catch(function (e) { console.warn('[now-home]', e); return null; });
    })).then(function (r) {
      var items = function (x) { return (x && x.Items) || []; };
      var res = { hero: items(r[0]), resumeMovies: items(r[2]), resumeTv: items(r[3]),
                  nextUp: items(r[4]), views: items(r[7]) };

      /* networks with at least one show, in the configured order. They're
         filtered by studio name: on some servers one network has several
         studio ids, and filtering by id misses shows */
      res.networks = (r[8] || []).filter(function (g) { return g && g.ChildCount && g.show; });
      res.binge = items(r[9]);
      res.classics = items(r[10]);


      /* collections: straight from the list, no extra request per collection */
      res.movieCollections = items(r[6]).slice(0, CONFIG.rowSize);
      var classify = Promise.resolve();

      var libs = res.views.filter(function (v) {
        return v.CollectionType === 'movies' || v.CollectionType === 'tvshows' ||
               (v.CollectionType === 'music' && CONFIG.showMusicRow);
      });
      var latestPerLib = Promise.all(libs.map(function (v) {
        /* TV: one tile per show, newest content first (not single episodes or seasons) */
        var req = v.CollectionType === 'tvshows'
          ? get('Users/' + userId + '/Items', Object.assign({
              ParentId: v.Id, IncludeItemTypes: 'Series', Recursive: true,
              SortBy: 'DateLastContentAdded,DateCreated', SortOrder: 'Descending', Limit: CONFIG.rowSize
            }, common)).then(function (x) { return (x && x.Items) || []; })
          : get('Users/' + userId + '/Items/Latest', Object.assign({ ParentId: v.Id, Limit: CONFIG.rowSize }, common));
        return req
          .then(function (list) { return { view: v, items: list || [] }; })
          .catch(function () { return { view: v, items: [] }; });
      })).then(function (libRows) { res.libRows = libRows; });

      /* a row per collection: its newest-added titles */
      var perCollection = CONFIG.collectionRows ? Promise.all(items(r[6]).slice(0, CONFIG.collectionRowsMax || 10).map(function (c) {
        return get('Users/' + userId + '/Items', Object.assign({
          ParentId: c.Id, SortBy: 'DateCreated,SortName', SortOrder: 'Descending', Limit: CONFIG.rowSize
        }, common)).then(function (x) { return { coll: c, items: (x && x.Items) || [] }; })
          .catch(function () { return { coll: c, items: [] }; });
      })).then(function (cr) { res.collectionRows = cr; }) : Promise.resolve();

      return Promise.all([classify, latestPerLib, perCollection]).then(function () { return res; });
    });
  }

  /* link to a library of a given type ("movies", "tvshows", "music") */
  function libraryHash(views, type) {
    var v = views.filter(function (x) { return x.CollectionType === type; })[0];
    if (!v) return '#/home';
    var route = type === 'tvshows' ? 'tv' : type;
    return '#/' + route + '?topParentId=' + encodeURIComponent(v.Id) + '&collectionType=' + type;
  }

  /* ------------------------------------------------------------------ */
  /* building the page                                                  */
  /* ------------------------------------------------------------------ */
  /* put the home screen into Jellyfin's home tab and start the banner */
  function attach(homeTab, root) {
    var sections = homeTab.querySelector(':scope > .sections');
    homeTab.insertBefore(root, sections || homeTab.firstChild);
    restoreFocus(S.lastFocus, root);
    homeTab.classList.add('now-home-active');
    var bar = document.querySelector('header.MuiAppBar-root .MuiToolbar-root');
    if (bar && bar.offsetHeight) {
      document.documentElement.style.setProperty('--nh-bar', bar.offsetHeight + 'px');
      document.documentElement.classList.add('nh-on');
    }
    homeTab.classList.toggle('now-home-replace', !!CONFIG.replaceJellyfinRows);
    showHero(S.heroIndex || 0);
    clearInterval(S.timer);
    S.timer = setInterval(function () {
      if (!S.paused && document.visibilityState === 'visible') showHero(S.heroIndex + 1);
    }, CONFIG.heroIntervalMs);
  }

  function byLastPlayed(a, b) {
    var la = (a.UserData && a.UserData.LastPlayedDate) || '', lb = (b.UserData && b.UserData.LastPlayedDate) || '';
    return la < lb ? 1 : la > lb ? -1 : 0;
  }

  /* homeTab may be null: then the screen is built ready for the next visit */
  function build(homeTab, data) {

    var root = el('div');
    root.id = ID;

    /* banner */
    var hero = S.root && S.data && S.heroFrom === data.hero && S.root.querySelector('.nh-hero');
    if (!hero) {                                   // (a refresh keeps the banner that's showing, or it would fade in again)
      S.hero = data.hero.filter(function (i) { return (i.BackdropImageTags || []).length; });
      S.heroIndex = 0;
      hero = el('div', 'nh-hero');
      S.hero.forEach(function (i) { hero.appendChild(heroSlide(i)); });
      hero.addEventListener('mouseenter', function () { S.paused = true; });
      hero.addEventListener('mouseleave', function () { S.paused = false; });
    }
    S.heroFrom = data.hero;

    /* rows */
    var rows = el('div', 'nh-rows');
    var serverId = api().serverId();
    var v = data.views;
    var hasLib = function (type) { return v.some(function (x) { return x.CollectionType === type; }); };
    /* the most recently watched part-finished film or episode leads the first row */
    var onTheGo = data.resumeTv.concat(data.resumeMovies).sort(byLastPlayed)[0];
    /* Next Up: what you're part-way through first (most recent first, minus
       the card above), then the next episode of each show you're following */
    var nextUpRow = data.nextUp;
    if (CONFIG.continueInNextUp) {
      var midway = data.resumeTv.concat(data.resumeMovies).sort(byLastPlayed)
        .filter(function (i) { return i !== onTheGo; })
        .slice(0, CONFIG.nextUpMidway)
        .map(function (i) { return Object.assign({}, i, { _left: true }); });
      var busyShows = {};
      midway.concat(onTheGo ? [onTheGo] : []).forEach(function (i) { if (i.SeriesId) busyShows[i.SeriesId] = 1; });
      nextUpRow = midway.concat(data.nextUp.filter(function (i) { return !busyShows[i.SeriesId]; })
        .slice(0, CONFIG.nextUpEpisodes));
    }
    /* the Continue Watching card is the first tile of Next Up. With no Next Up
       row (no shows library) it gets a row to itself, on the banner */
    var nextUp = hasLib('tvshows') && row(null, nextUpRow, { text: 'Next Up',
      href: '#/list?type=nextup&serverId=' + encodeURIComponent(serverId),
      emptyText: 'Watch an episode of a show and the next one will wait here.' }, { size: 'nextup', feature: onTheGo });
    var list = [
      !nextUp && row(null, [], null, { size: 'big', feature: onTheGo }),
      nextUp
    ];
    list.forEach(function (r) { if (r) rows.appendChild(r); });
    root.classList.toggle('nh-innext', !!nextUp);
    root.classList.toggle('nh-solo', !!list[0]);   // the card is on the banner: its text sits level with it

    /* one row per library, NOW-style: "View All / Movies" tile, then the newest
       titles. Order: films, then shows, then music. Films and shows use
       portrait posters, music square covers. Movie Collections (small tiles,
       the same height as the music row) sits straight under the films row. */
    var ORDER = { movies: 0, tvshows: 1, music: 2 };
    var libs = (data.libRows || []).slice().sort(function (a, b) {
      return ORDER[a.view.CollectionType] - ORDER[b.view.CollectionType];
    });
    /* the extra rows (Movie Collections, Networks, Binge Worthy, Classics)
       come once, after the last library of their kind, however many
       libraries of that kind there are. Classics goes with the shows' extras
       when there are shows (as before), otherwise after the films */
    var last = {};
    libs.forEach(function (lr, i) { last[lr.view.CollectionType] = i; });
    var tvFirst = libs.filter(function (lr) { return lr.view.CollectionType === 'tvshows'; })[0];
    var add = function (r) { if (r) rows.appendChild(r); };
    var classicsRow = function () {
      if (CONFIG.collectionRows) {
        (data.collectionRows || []).forEach(function (cr) {
          if (cr.items.length) add(row(null, cr.items, { text: cr.coll.Name, href: detailsHash(cr.coll) }, { size: 'poster' }));
        });
        return;
      }
      if (!CONFIG.showClassicsRow || !(data.classics || []).length) return;
      add(row(null, data.classics, { text: 'Classics', href: libraryHash(v, 'movies') + '&jnview=classics' }, { size: 'poster' }));
    };
    libs.forEach(function (lr, i) {
      var type = lr.view.CollectionType;
      add(row(null, lr.items, { text: lr.view.Name, href: libraryHash([lr.view], type) },
        { size: type === 'movies' || type === 'tvshows' ? 'poster' : null }));
      if (i !== last[type]) return;
      if (type === 'movies' && CONFIG.showMovieCollections) {
        add(row(null, data.movieCollections, { text: 'Movie Collections', href: libraryHash(v, 'movies') + '&jnview=collections',
          emptyText: 'No movie collections yet. In a film’s ⋮ menu choose "Add to collection", or turn on ' +
                     '"Automatically add to collection" in the Movies library settings.' }));
      }
      if (type === 'movies' && last.tvshows == null) classicsRow();
      if (type !== 'tvshows') return;
      if (CONFIG.showNetworks && (data.networks || []).length) {
        /* a network's page lists its shows from every TV library */
        data.networks.forEach(function (n) {
          n.href = '#/tv?topParentId=' + encodeURIComponent(tvFirst.view.Id) + '&collectionType=tvshows' +
                   '&studios=' + encodeURIComponent(n.studios) + '&nhname=' + encodeURIComponent(n.Name);
        });
        add(row(null, data.networks, { text: 'Networks', href: libraryHash(v, 'tvshows') + '&jnview=networks' }));
      }
      if (CONFIG.showBingeRow && !CONFIG.collectionRows && (data.binge || []).length) {
        add(row(null, data.binge, { text: 'Binge Worthy', href: libraryHash(v, 'tvshows') + '&jnview=binge' }, { size: 'poster' }));
      }
      classicsRow();
    });
    root.appendChild(rows);

    var old = S.root;
    S.root = root;
    root.insertBefore(hero, rows);                 // last, so the old page keeps it until the swap
    if (old && old.isConnected && homeTab && old.parentElement === homeTab) {
      old.replaceWith(root);                       // background refresh: swap in place
      attach(homeTab, root);
    } else {
      if (old) old.remove();
      if (homeTab) attach(homeTab, root);
    }
  }

  function currentHomeTab() { return document.querySelector('#indexPage:not(.hide) #homeTab.is-active'); }

  /* the last home screen is kept in this browser, so opening Jellyfin shows
     it at once; it's then refreshed in the background */
  function cacheKey(userId) { return 'jellynow-home-' + userId + '-' + api().serverId(); }
  function saveHome(userId, data) {
    try { localStorage.setItem(cacheKey(userId), JSON.stringify({ t: Date.now(), data: data })); } catch (e) {}
  }
  function loadHome(userId) {
    try {
      var c = JSON.parse(localStorage.getItem(cacheKey(userId)) || 'null');
      return c && c.data && Date.now() - c.t < 7 * 86400000 ? c.data : null;   // ignore if over a week old
    } catch (e) { return null; }
  }

  /* what the rows show. Left out: the banner (picked at random) and when things
     were last played, which is never shown and only decides the order */
  function rowsKey(data) {
    var order = data.resumeTv.concat(data.resumeMovies).sort(byLastPlayed).map(function (i) { return i.Id; });
    return JSON.stringify([Object.assign({}, data, { hero: null }), order, CONFIG], function (k, v) {
      return k === 'LastPlayedDate' || k === 'PlayCount' ? undefined : v;
    });
  }

  function refresh(userId) {
    S.building = true;
    var anew = S.anew;                             // the options changed: new banner too
    S.anew = false;
    loadAll(userId).then(function (data) {
      if (uid() !== userId) return;                // signed out / switched user meanwhile
      /* the banner on screen stays put during a background refresh; the new
         random picks are saved for next time */
      var shown = !anew && S.root && S.data && S.data.hero && S.data.hero.length ? S.data.hero : null;
      saveHome(userId, data);
      var key = rowsKey(data);
      if (shown && S.builtFor === userId && S.rowsKey === key) { S.builtAt = Date.now(); return; }   // nothing new: leave the page alone
      S.rowsKey = key;
      if (shown) data = Object.assign({}, data, { hero: shown });
      S.data = data;
      build(currentHomeTab(), data);
      S.builtFor = userId;
      S.builtAt = Date.now();
    }).catch(function (e) {
      console.warn('[now-home] could not build home screen', e);
      document.documentElement.classList.remove('nh-replace');   // fall back to Jellyfin's rows
    }).then(function () {
      S.building = false;
      if (S.anew) { S.builtAt = 0; check(); }      // they changed while this was loading
    });
  }

  function check() {
    var homeTab = currentHomeTab();
    if (!homeTab) {
      document.documentElement.classList.remove('nh-on');
      if (S.root && S.root.isConnected) { clearInterval(S.timer); S.root.remove(); }   // kept for next time
      return;
    }
    var userId = uid();
    if (!userId) return;
    if (S.root && S.builtFor === userId) {
      if (S.root.parentElement !== homeTab) {            // instant on return
        S.root.classList.add('nh-enter');
        attach(homeTab, S.root);
        rowsBack(S.root);
      }
      if (!S.building && Date.now() - (S.builtAt || 0) > CONFIG.refreshAfterMs) refresh(userId);
      return;
    }
    /* first visit since the page loaded: show the remembered screen straight away */
    if (!S.root) {
      var cached = loadHome(userId);
      if (cached) {
        S.data = cached;
        S.rowsKey = rowsKey(cached);
        build(homeTab, cached);
        S.builtFor = userId;
        S.builtAt = 0;                             // so it's refreshed straight after
      }
    }
    if (!S.building) {
      S.building = true;                           // (Family safe first: it decides what's picked)
      familyLoad().then(function () { S.building = false; refresh(userId); });
    }
  }

  /* ------------------------------------------------------------------ */
  /* library pages: NOW-style browse screen for Movies, Shows and Music  */
  /*   poster grid on the left, big backdrop + details of the selected   */
  /*   title on the right, "1 of 50" counter, sort tabs                 */
  /* ------------------------------------------------------------------ */
  var BID = 'now-browse';
  var B = { key: null, el: null, items: [], total: 0, loading: false, done: false, sel: -1, t: null, target: null, sort: 0 };
  var SORTS = [
    { name: 'Recently Added', by: 'DateCreated,SortName', order: 'Descending' },
    { name: 'A–Z', by: 'SortName', order: 'Ascending' },
    { name: 'Top Rated', by: 'CommunityRating,SortName', order: 'Descending' }
  ];
  /* music: artists, albums or playlists, each A–Z. Playlists aren't kept
     inside the music library, so they're looked up across the server (the
     ones holding music) */
  var MUSIC_SORTS = [
    { name: 'Artists', by: 'SortName', order: 'Ascending', byArtist: true },
    { name: 'Albums', by: 'SortName', order: 'Ascending' },
    { name: 'Playlists', by: 'SortName', order: 'Ascending', types: 'Playlist', anywhere: true }
  ];
  /* artist order done here: Jellyfin's own artist sort is unreliable, and
     "The Kooks" / "Kooks, The" should sit together under K */
  function artistKey(a) {
    return ((a.Type === 'MusicArtist' ? a.Name : a.AlbumArtist || (a.Artists || [])[0] || '') + '').replace(/^the\s+/i, '').replace(/,\s*the$/i, '').trim();
  }
  function byArtist(a, b) {
    return artistKey(a).localeCompare(artistKey(b), undefined, { sensitivity: 'base', numeric: true }) ||
      (a.ProductionYear || 9999) - (b.ProductionYear || 9999) ||
      (a.SortName || a.Name || '').localeCompare(b.SortName || b.Name || '', undefined, { numeric: true });
  }
  function sortsFor(type, view) { return view === 'nextup' || view === 'networks' || view === 'binge' || view === 'classics' ? [] : type === 'music' ? MUSIC_SORTS : SORTS; }
  var LIBTYPE = { movies: 'Movie', tvshows: 'Series', music: 'MusicAlbum' };

  /* phones: NOW pages scroll the whole page, like Home, rather than a box of
     their own */
  var phoneMQ = window.matchMedia('(max-width:800px)');
  function wholePage() { return phoneMQ.matches; }

  /* a row forgets how far along it was when its page is taken off screen, so
     each one's place is noted as it moves and put back when the page returns */
  document.addEventListener('scroll', function (e) {
    var t = e.target;
    if (t.classList && (t.classList.contains('nh-track') || t.classList.contains('nd-eps'))) t._nowX = t.scrollLeft;
  }, { capture: true, passive: true });
  function rowsBack(root) {
    root.querySelectorAll('.nh-track, .nd-eps').forEach(function (t) {
      if (t._nowX) t.scrollTo({ left: t._nowX, behavior: 'instant' });
    });
  }

  /* the phone rules for that (they go inside a max-width:800px block). With
     the page itself scrolling, Safari on iPhone can shrink its toolbar and
     show the page under it, not a dark strip. Ours sits at the top, Jellyfin's
     own page underneath is lifted out of the way so it adds no height, and the
     background stays put on the screen, so the teal is always along the bottom
     edge (where Safari takes its toolbar colour from) */
  function wholePageCss(id, on) {
    return `
  html.${on} body{overflow:visible !important;}
  html.${on} .skinBody .mainAnimatedPage:not(.hide){position:fixed !important;inset:0 !important;overflow:hidden !important;}
  #${id}{position:absolute;inset:0 0 auto;min-height:100vh;overflow:visible;background:none;}
  #${id}::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:var(--now-page-bg,var(--now-bg,#0b1315));}
  /* only what's on the page eases in. Fading the page itself faded its
     background too, while the part under Safari's toolbar was already there */
  html.${on} #${id}{opacity:1;transition:none;animation:none;}
  html.${on} #${id}.jn-wait > *{opacity:0;animation:none;}`;
  }

  function addBrowseStyles() {
    if (document.getElementById(BID + '-style')) return;
    var css = `
html.nb-on body{overflow:hidden !important;}
/* hide Jellyfin's own library page and its toolbar / A-Z picker underneath */
html.nb-on .skinBody .mainAnimatedPage:not(.hide),
html.nb-on .alphaPicker,
html.nb-on header.MuiAppBar-root .MuiToolbar-root ~ .MuiToolbar-root,
html.nb-on .skinHeader .headerTabs{visibility:hidden !important;}
#${BID}{position:fixed;inset:0;z-index:5;display:flex;padding-top:calc(64px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));box-sizing:border-box;
  background:var(--now-page-bg,var(--now-bg,#0b1315));color:#fff;overflow:hidden;}
#${BID} .nb-bg{position:absolute;top:0;right:0;width:70%;height:100%;overflow:hidden;
  -webkit-mask-image:linear-gradient(90deg,transparent 0,#000 30%),linear-gradient(0deg,transparent 0,#000 30%);-webkit-mask-composite:source-in;
  mask-image:linear-gradient(90deg,transparent 0,#000 30%),linear-gradient(0deg,transparent 0,#000 30%);mask-composite:intersect;}   /* melts into the page's gradient at its left and bottom */
/* the pictures are stacked inside, so the soft edges and shading above stay put while they change */
#${BID} .nb-pic{position:absolute;inset:0;background:transparent center 20%/cover no-repeat;transition:opacity .35s ease;}
#${BID} .nb-pic.is-blur{filter:blur(28px) brightness(.55);transform:scale(1.15);}
#${BID} .nb-pic.is-off{opacity:0;}
#${BID}{transition:opacity .22s ease-out;}
#${BID}.jn-wait{opacity:0;}
#${BID} .nb-card.is-pic{transition:opacity .25s ease-out;}
#${BID} .nb-card.is-pic:not(.is-in){opacity:0;}
@media (prefers-reduced-motion:reduce){#${BID},#${BID} .nb-pic,#${BID} .nb-card.is-pic{transition:none;}}
#${BID} .nb-bg::after{content:"";position:absolute;inset:0;background:
  linear-gradient(90deg,var(--now-bg,#0b1315) 0%,rgba(11,19,21,.55) 30%,rgba(11,19,21,0) 60%),
  linear-gradient(0deg,var(--now-bg,#0b1315) 0%,rgba(11,19,21,0) 45%),
  linear-gradient(180deg,rgba(11,19,21,.3) 0%,rgba(11,19,21,0) 20%);}
#${BID} .nb-left{position:relative;z-index:2;width:min(44%,620px);display:flex;flex-direction:column;
  padding-left:3.3%;background:linear-gradient(90deg,rgba(11,19,21,.55) 70%,rgba(11,19,21,0));}   /* see-through, so the page's gradient shows */
@media (min-width:801px){
  /* the shading runs up behind the menu in one piece, darkest at the very top
     and easing to the list's own strength, so no edge shows on a bright picture */
  #${BID} .nb-left{background:none;}
  #${BID} .nb-left::before{content:"";position:absolute;z-index:-1;left:0;right:0;bottom:0;pointer-events:none;
    top:calc(-64px - env(safe-area-inset-top,0px) - var(--nn-drop,0px));
    background:linear-gradient(180deg,rgba(11,19,21,.94) 0,rgba(11,19,21,.91) 40px,rgba(11,19,21,.82) 90px,rgba(11,19,21,.7) 145px,rgba(11,19,21,.6) 200px,rgba(11,19,21,.55) 260px);
    -webkit-mask-image:linear-gradient(90deg,#000 60%,rgba(0,0,0,.75) 72%,rgba(0,0,0,.3) 88%,transparent);mask-image:linear-gradient(90deg,#000 60%,rgba(0,0,0,.75) 72%,rgba(0,0,0,.3) 88%,transparent);}
}
#${BID} .nb-head{display:flex;align-items:center;flex-wrap:wrap;gap:.3em .9em;margin:.5em 0 .9em;padding-right:1em;}
#${BID} .nb-lib{font-weight:800;font-size:1.2rem;letter-spacing:-.01em;}
#${BID} .nb-div{width:1px;height:1.1em;background:rgba(255,255,255,.35);}
#${BID} .nb-sort{display:flex;gap:1em;}
#${BID} .nb-sort button{background:none;border:0;border-bottom:2px solid transparent;color:rgba(255,255,255,.55);
  font:inherit;font-size:.95rem;cursor:pointer;padding:.15em 0;}
#${BID} .nb-sort button:hover{color:#fff;}
#${BID} .nb-sort button.is-on{color:#fff;border-bottom-color:#fff;}
#${BID} .nb-count{margin-left:auto;color:rgba(255,255,255,.6);font-size:.9rem;white-space:nowrap;}
#${BID} .nb-grid{flex:1;min-height:0;overflow-y:auto;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;
  align-content:start;padding:4px 1em 3em 4px;margin-left:-4px;scrollbar-width:thin;}
#${BID} .nb-grid.is-sq{grid-template-columns:repeat(3,minmax(0,1fr));}
/* Next Up and Networks: wide pictures, two across, with the name on them */
#${BID} .nb-grid.is-wide{grid-template-columns:repeat(2,minmax(0,1fr));}
#${BID} .nb-grid.is-wide .nb-card{padding-top:64%;}     /* a little taller than 16:9 */
#${BID} .nb-grid.is-wide .nb-card::after{content:"";position:absolute;left:0;right:0;bottom:0;height:55%;
  background:linear-gradient(0deg,rgba(0,0,0,.85),rgba(0,0,0,0));}
#${BID} .nb-card.is-net{box-shadow:inset 0 0 0 100vmax rgba(0,0,0,.5);}   /* darker picture, so the logo stands out */
#${BID} .nb-card .nb-cap{position:absolute;left:.7em;right:.7em;bottom:.55em;z-index:1;line-height:1.25;text-shadow:0 1px 3px #000;}
#${BID} .nb-card .nb-cap b{display:block;font-size:.9rem;font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#${BID} .nb-card .nb-cap i{display:block;font-style:normal;font-size:.78rem;color:rgba(255,255,255,.75);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
/* wide cards (Next Up, collections): the title as a teal label, like Home's tiles */
#${BID} .nb-grid.is-wide .nb-card .nb-cap{display:flex;flex-direction:column;align-items:flex-start;gap:.3em;}
#${BID} .nb-grid.is-wide .nb-card .nb-cap b{display:inline-block;max-width:100%;box-sizing:border-box;font-size:.7rem;font-weight:700;
  letter-spacing:.06em;text-transform:uppercase;background:var(--now-focus,#19a7a3);padding:.2em .5em;border-radius:4px;text-shadow:none;}
#${BID} .nb-grid.is-wide .nb-card .nb-cap i{color:#fff;font-size:.74rem;}
/* height set with padding (aspect-ratio collapses rows in a scrolling grid) */
#${BID} .nb-card{position:relative;display:block;width:100%;height:0;padding-top:150%;border-radius:10px;overflow:hidden;
  background:#1b282c center/cover no-repeat;outline:none;}
#${BID} .nb-grid.is-sq .nb-card{padding-top:100%;}
#${BID} .nb-card::before{content:"";position:absolute;inset:0;z-index:2;border:3px solid transparent;border-radius:10px;
  pointer-events:none;transition:border-color .12s;}
#${BID} .nb-card{scroll-margin:24px 0 24px 0;}
#${BID} .nb-card:hover::before,#${BID} .nb-card:focus-visible::before,#${BID} .nb-card.is-sel::before{border-color:var(--now-focus,#19a7a3);}
#${BID} .nb-card .nb-name{position:absolute;inset:auto .5em .5em .5em;font-size:.8rem;font-weight:600;color:#fff;
  text-shadow:0 1px 3px #000;}
/* artists: picture with the name across the bottom */
#${BID} .nb-card.is-artist::after{content:"";position:absolute;left:0;right:0;bottom:0;height:45%;
  background:linear-gradient(0deg,rgba(0,0,0,.85),rgba(0,0,0,0));}
/* the name as a teal label, like the one over a banner's title */
#${BID} .nb-card .nb-artistname{position:absolute;left:.6em;bottom:.6em;z-index:1;max-width:calc(100% - 1.2em);box-sizing:border-box;
  font-size:.7rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;line-height:1.35;color:#fff;
  background:var(--now-focus,#19a7a3);padding:.2em .5em;border-radius:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#${BID} .nb-card .nb-initial{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  font-size:2.6rem;font-weight:300;color:rgba(255,255,255,.45);background:linear-gradient(160deg,#1f3236,#14242a);}
#${BID} .nb-art.is-round{border-radius:50%;}
#${BID} .nb-card .nb-prog{position:absolute;left:0;bottom:0;height:3px;background:var(--now-focus,#19a7a3);z-index:1;}
#${BID} .nb-right{position:relative;z-index:2;flex:1;display:flex;align-items:flex-end;padding:0 4% 9vh 2%;min-width:0;}
#${BID} .nb-info{max-width:600px;}
#${BID} .nb-kicker{display:inline-block;font-size:.72rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;
  background:var(--now-focus,#19a7a3);padding:.15em .45em;border-radius:4px;margin-bottom:.55em;}
#${BID} .nb-art{display:block;width:170px;height:170px;object-fit:cover;border-radius:10px;margin-bottom:.9em;
  box-shadow:0 10px 30px rgba(0,0,0,.6);}
#${BID} .nb-title{font-size:clamp(1.8rem,3vw,2.6rem);font-weight:400;line-height:1.1;margin:0 0 .15em;}
#${BID} .nb-artist{font-size:1.1rem;color:rgba(255,255,255,.85);margin-bottom:.2em;}
#${BID} .nb-meta{display:flex;flex-wrap:wrap;align-items:center;gap:.55em;font-size:.95rem;color:rgba(255,255,255,.8);margin:.35em 0 .8em;}
#${BID} .nb-stars{letter-spacing:.1em;color:#fff;}
#${BID} .nb-sep{opacity:.45;}
#${BID} .nb-badge{border:1px solid rgba(255,255,255,.6);border-radius:4px;padding:0 .3em;font-size:.75rem;line-height:1.35;}
#${BID} .nb-overview{font-size:1rem;line-height:1.45;color:rgba(255,255,255,.88);margin:0;
  display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;}
#${BID} .nb-genres{font-size:.85rem;color:rgba(255,255,255,.6);margin-top:.7em;}
#${BID} .nb-classic{font-size:.8rem;color:rgba(255,255,255,.45);text-decoration:none;}
#${BID} .nb-classic:hover{color:#fff;}
#${BID} .nb-empty{grid-column:1/-1;color:rgba(255,255,255,.6);padding:2em 0;}
#${BID} .nb-search{display:none;}
@media (max-width:800px){
  #${BID} .nb-left{width:100%;padding-right:3.3%;background:none;}
  #${BID} .nb-right,#${BID} .nb-bg{display:none;}
  #${BID} .nb-grid.is-sq{grid-template-columns:repeat(2,minmax(0,1fr));}
  ${wholePageCss(BID, 'nb-on')}
  html.nb-on #${BID}:not(.jn-wait) > :not(.nb-bg){animation:nh-in .2s ease-out;}
  #${BID}{display:block;}
  #${BID} .nb-left{box-sizing:border-box;}
  #${BID} .nb-grid{overflow:visible;}
  /* the same box and buttons as the Search page */
  #${BID} .nb-search{display:block;}
  #${BID} .nb-sbar{display:flex;align-items:center;gap:.6em;margin:0 0 1.2em 0;border-bottom:2px solid rgba(255,255,255,.22);
    color:rgba(255,255,255,.35);text-decoration:none;font:300 1.3rem/1.3 var(--now-font,inherit);}
  #${BID} .nb-sbar svg{flex:0 0 auto;width:24px;height:24px;color:rgba(255,255,255,.6);}
  #${BID} .nb-sbar span{padding:.35em 0;}
  #${BID} .ns-chips{display:flex;flex-wrap:wrap;gap:.6em;margin:.2em 0 1.2em 0;align-items:center;}
  #${BID} .ns-chips small{color:rgba(255,255,255,.55);font-size:.9rem;margin-right:.3em;}
  #${BID} .ns-chip{display:inline-flex;align-items:center;min-height:44px;box-sizing:border-box;padding:0 1.25em;border-radius:999px;
    font-size:.95rem;font-weight:600;text-decoration:none;color:#fff;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);}
  #${BID} .ns-chip.is-on{background:var(--now-focus,#19a7a3);border-color:transparent;}
  /* the sorts as one small switch; the lit Browse button already names the library */
  #${BID} .nb-search ~ .nb-head{flex-wrap:nowrap;gap:.6em;margin:.1em 0 1em;padding-right:0;}
  #${BID} .nb-search ~ .nb-head .nb-lib,#${BID} .nb-search ~ .nb-head .nb-div{display:none;}
  #${BID} .nb-search ~ .nb-head .nb-sort{gap:2px;padding:3px;border-radius:999px;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);}
  #${BID} .nb-search ~ .nb-head .nb-sort button{height:38px;padding:0 .95em;border:0;border-radius:999px;font-size:.85rem;white-space:nowrap;color:rgba(255,255,255,.7);}
  #${BID} .nb-search ~ .nb-head .nb-sort button.is-on{background:rgba(255,255,255,.16);color:#fff;font-weight:600;}
  #${BID} .nb-search ~ .nb-head .nb-count{font-size:.8rem;}
}`;
    var s = document.createElement('style');
    s.id = BID + '-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  /* which library page is open, if any (and not the classic view) */
  function browseTarget() {
    if (!CONFIG.replaceLibraryPages) return null;
    if (/^#\/list\?(.*&)?type=nextup(&|$)/i.test(location.hash) && !/[?&]jn=0/.test(location.hash))
      return { id: 'nextup', type: 'tvshows', view: 'nextup', title: 'Next Up' };
    var m = location.hash.match(/^#\/(movies|tv|music)\?(.*)$/);
    if (!m) return null;
    var q = new URLSearchParams(m[2]);
    var id = q.get('topParentId');
    if (!id || q.get('jn') === '0') return null;
    if (q.get('tab') && q.get('tab') !== '0') return null;   // Jellyfin's own tabs stay as they are
    var view = q.get('jnview');
    return { id: id, type: m[1] === 'tv' ? 'tvshows' : m[1],
             studios: q.get('studios') || null, studioName: q.get('nhname') || null,
             view: view === 'collections' || view === 'networks' || view === 'binge' || view === 'classics' ? view : null,
             title: view === 'collections' ? 'Movie Collections' : view === 'networks' ? 'Networks' :
                    view === 'binge' ? 'Binge Worthy' : view === 'classics' ? 'Classics' : null };
  }

  function stars(r) {
    if (!r) return null;
    var n = Math.max(0, Math.min(5, Math.round(r / 2)));
    return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  }

  function browseInfo(item) {
    var p = el('div', 'nb-info');
    if (item.Type === 'Episode' || item.Type === 'Network') {
      var ep = item.Type === 'Episode', sh = item.show;
      p.appendChild(el('span', 'nb-kicker', ep ? (item._left ? 'Continue Watching' : 'Next Up') : 'Network'));
      p.appendChild(el('h2', 'nb-title', ep ? (item.SeriesName || item.Name) : item.Name));
      var em = el('div', 'nb-meta');
      var parts = ep ? [((epCode(item) ? epCode(item) + ' · ' : '') + (item.Name || '')).trim()]
                     : [item.ChildCount + (item.ChildCount === 1 ? ' show' : ' shows')];
      if (ep && item._left && timeLeft(item)) parts.push(timeLeft(item));
      else if (ep && item.RunTimeTicks) parts.push(runtime(item.RunTimeTicks));
      if (!ep && sh) parts.push('Top rated: ' + sh.Name);
      parts.forEach(function (b, n) { if (n) em.appendChild(el('span', 'nb-sep', '|')); em.appendChild(el('span', null, b)); });
      p.appendChild(em);
      var ov = ep ? item.Overview : sh && sh.Overview;
      if (ov) p.appendChild(el('p', 'nb-overview', ov));
      return p;
    }
    if (item.Type === 'MusicArtist') {
      var face = squareImage(item);
      if (face) { var f = el('img', 'nb-art is-round'); f.src = face; f.alt = ''; p.appendChild(f); }
      p.appendChild(el('span', 'nb-kicker', 'Artist'));
      p.appendChild(el('h2', 'nb-title', item.Name));
      var am = el('div', 'nb-meta');
      if (item._albums) am.appendChild(el('span', null, item._albums + (item._albums === 1 ? ' album' : ' albums')));
      if (am.childNodes.length) p.appendChild(am);
      if (item.Overview) p.appendChild(el('p', 'nb-overview', item.Overview));
      if ((item.Genres || []).length) p.appendChild(el('div', 'nb-genres', item.Genres.slice(0, 3).join(' • ')));
      return p;
    }
    var music = item.Type === 'MusicAlbum';
    if (music) {
      var art = squareImage(item);
      if (art) { var im = el('img', 'nb-art'); im.src = art; im.alt = ''; p.appendChild(im); }
    }
    var studio = (item.Studios || [])[0];
    var kicker = music ? 'Album' : item._left ? 'Continue Watching' : (studio && studio.Name);
    if (kicker) p.appendChild(el('span', 'nb-kicker', kicker));
    p.appendChild(el('h2', 'nb-title', item.Name));
    var artist = item.AlbumArtist || (item.Artists || [])[0];
    if (music && artist) p.appendChild(el('div', 'nb-artist', artist));

    var meta = el('div', 'nb-meta');
    var bits = [];
    var st = stars(item.CommunityRating);
    if (st) bits.push(el('span', 'nb-stars', st));
    if (item.Type === 'Series') {
      if (item.ProductionYear) {
        var end = item.Status === 'Continuing' ? 'Present' : item.EndDate ? new Date(item.EndDate).getFullYear() : '';
        bits.push(el('span', null, item.ProductionYear + (end && end !== item.ProductionYear ? '–' + end : '')));
      }
      if (item.ChildCount) bits.push(el('span', null, item.ChildCount + (item.ChildCount === 1 ? ' Season' : ' Seasons')));
    } else if (music) {
      if (item.ProductionYear) bits.push(el('span', null, String(item.ProductionYear)));
      if (item.ChildCount) bits.push(el('span', null, item.ChildCount + (item.ChildCount === 1 ? ' track' : ' tracks')));
      if (item.RunTimeTicks) bits.push(el('span', null, runtime(item.RunTimeTicks)));
    } else {
      if (item.ProductionYear) bits.push(el('span', null, String(item.ProductionYear)));
      if (item.RunTimeTicks) bits.push(el('span', null, runtime(item.RunTimeTicks)));
    }
    bits.forEach(function (b, i) { if (i) meta.appendChild(el('span', 'nb-sep', '|')); meta.appendChild(b); });
    if (item.OfficialRating) {
      if (bits.length) meta.appendChild(el('span', 'nb-sep', '|'));
      meta.appendChild(el('span', 'nb-badge', item.OfficialRating));
    }
    if (meta.childNodes.length) p.appendChild(meta);
    if (item.Overview) p.appendChild(el('p', 'nb-overview', item.Overview));
    if ((item.Genres || []).length) p.appendChild(el('div', 'nb-genres', item.Genres.slice(0, 3).join(' • ')));
    return p;
  }

  /* the big picture: the new one fades in over the old once it's ready to draw.
     The ones beneath stay until it covers them, so nothing dips or jumps
     however quickly the selection moves */
  function browseBackdrop(root, src, blur) {
    var box = root.querySelector('.nb-bg');
    var tok = B.bgTok = (B.bgTok || 0) + 1;      // also drops a picture still on its way
    src = src || '';
    if (!box || (box.dataset.src || '') === src) { browseReveal(root); return; }
    var put = function () {
      if (tok !== B.bgTok || !root.isConnected) return;
      var under = [].slice.call(box.children);
      box.dataset.src = src;
      if (src) {
        var pic = el('div', 'nb-pic is-off' + (blur ? ' is-blur' : ''));
        pic.style.backgroundImage = 'url("' + src + '")';
        box.appendChild(pic);
        pic.getBoundingClientRect();              // start from see-through
        pic.classList.remove('is-off');
      } else {
        under.forEach(function (o) { o.classList.add('is-off'); });
      }
      setTimeout(function () { under.forEach(function (o) { o.remove(); }); }, 450);
      browseReveal(root);
    };
    if (!src) { put(); return; }
    var im = new Image();
    im.src = src;
    if (im.decode) im.decode().then(put, put); else im.onload = im.onerror = put;
  }
  /* the page itself fades in once its first posters and picture are there */
  function browseReveal(root) {
    if (root.classList.contains('jn-wait')) requestAnimationFrame(function () { root.classList.remove('jn-wait'); });
  }

  function browseSelect(i) {
    var root = B.el;
    if (!root || !B.items[i]) return;
    B.sel = i;
    var item = B.items[i];
    root.querySelectorAll('.nb-card.is-sel').forEach(function (c) { c.classList.remove('is-sel'); });
    var card = root.querySelector('.nb-card[data-i="' + i + '"]');
    if (card) card.classList.add('is-sel');
    root.querySelector('.nb-count').textContent = (i + 1) + ' of ' + B.total;

    clearTimeout(B.t);
    B.t = setTimeout(function () {
      var src = null, blur = false;
      var show = item.Type === 'Network' ? item.show : null;
      if (show && (show.BackdropImageTags || []).length) {
        src = img(show.Id, 'Backdrop', show.BackdropImageTags[0], screenWidth());
      } else if (item.Type === 'Episode' && item.ParentBackdropItemId && (item.ParentBackdropImageTags || []).length) {
        src = img(item.ParentBackdropItemId, 'Backdrop', item.ParentBackdropImageTags[0], screenWidth());
      } else if (item.Type === 'MusicArtist' && !(item.BackdropImageTags || []).length) {
        src = squareImage(item); blur = true;
      } else if (item.Type === 'MusicAlbum') {
        if (item.ParentBackdropItemId && (item.ParentBackdropImageTags || []).length)
          src = img(item.ParentBackdropItemId, 'Backdrop', item.ParentBackdropImageTags[0], screenWidth());
        else { src = squareImage(item); blur = true; }
      } else if ((item.BackdropImageTags || []).length) {
        src = img(item.Id, 'Backdrop', item.BackdropImageTags[0], screenWidth());
      } else {
        src = wideImage(item);
      }
      browseBackdrop(root, src, blur);
      var right = root.querySelector('.nb-right');
      var paint = function () {
        if (B.items[B.sel] !== item) return;      // moved on meanwhile
        right.innerHTML = '';
        right.appendChild(browseInfo(item));
      };
      paint();
      /* description, genres, studio etc. only for the selected title */
      if (item.Type === 'MusicArtist') {
        if (item._albums == null) get('Users/' + uid() + '/Items', { AlbumArtistIds: item.Id, IncludeItemTypes: 'MusicAlbum',
          Recursive: true, Limit: 0 }).then(function (r) { item._albums = r.TotalRecordCount || 0; paint(); }).catch(function () {});
      } else if (!item._full) {
        get('Users/' + uid() + '/Items', {
          Ids: item.Id, Fields: 'Overview,Genres,Studios,EndDate,Status,ChildCount', EnableImageTypes: 'Primary', ImageTypeLimit: 1
        }).then(function (r) {
          var full = r && r.Items && r.Items[0];
          if (!full) return;
          ['Overview', 'Genres', 'Studios', 'EndDate', 'Status', 'ChildCount'].forEach(function (k) {
            if (full[k] !== undefined) item[k] = full[k];
          });
          item._full = true;
          paint();
        }).catch(function () {});
      }
    }, 90);
  }

  function browseCard(item, i, mode) {
    var a = el('a', 'nb-card is-pic');
    a.href = item.Type === 'Network' ? item.href : detailsHash(item);
    a.setAttribute('data-i', i);
    if (item.Type !== 'Network') TYPES[item.Id] = item.Type;
    a.title = item.Name;
    var square = mode === 'sq' || mode === true;
    var src = mode === 'wide' ? wideImage(item.Type === 'Network' ? item.show : item) : square ? squareImage(item) : posterImage(item);
    if (mode === 'wide') {
      if (src) setBg(a, src);
      var cap = el('span', 'nb-cap');
      if (item.Type === 'Episode') {
        cap.appendChild(el('b', null, item.SeriesName || ''));     // (the episode is in the panel beside)
        if (item._left && timeLeft(item)) cap.appendChild(el('i', null, timeLeft(item)));
      } else {
        if (item.Type === 'Network') { a.classList.add('is-net'); a.appendChild(netMark(item)); }
        else cap.appendChild(el('b', null, item.Name));
        if (item._left && timeLeft(item)) cap.appendChild(el('i', null, timeLeft(item)));
        if (item.Type === 'Network') cap.appendChild(el('i', null, item.ChildCount + (item.ChildCount === 1 ? ' show' : ' shows')));
      }
      a.appendChild(cap);
    } else if (item.Type === 'MusicArtist' || item.Type === 'Playlist') {   // a name over the picture: neither has it in the picture, as an album's cover does
      a.classList.add('is-artist');
      if (src) setBg(a, src);
      else a.appendChild(el('span', 'nb-initial', (item.Name || '?').charAt(0).toUpperCase()));
      a.appendChild(el('span', 'nb-artistname', item.Name));
    } else if (item.Type === 'MusicAlbum') {
      if (src) setBg(a, src);
      a.appendChild(el('span', 'nb-artistname', item.Name));       // the same teal label, over the cover
    } else if (src) setBg(a, src);
    else a.appendChild(el('span', 'nb-name', item.Name));
    var pct = item.UserData && item.UserData.PlayedPercentage;
    if (pct) { var p = el('div', 'nb-prog'); p.style.width = Math.min(100, pct) + '%'; a.appendChild(p); }
    if (!a.dataset.bg && !a.style.backgroundImage) a.classList.remove('is-pic');   // nothing to wait for
    a.addEventListener('mouseenter', function () { browseSelect(i); });
    a.addEventListener('focus', function () { browseSelect(i); });
    return a;
  }

  function browseLoadMore() {
    if (B.loading || B.done || !B.el) return;
    B.loading = true;
    var t = B.target, sort = sortsFor(t.type, t.view)[B.sort] || SORTS[0], key = B.key;
    /* sorted here: fetch the whole list once (just what the grid needs), then
       hand it out 60 at a time like the server would */
    var fetchPage = sort.byArtist
      ? (B.all ? Promise.resolve(B.all) : get('Artists/AlbumArtists', {
          ParentId: t.id, UserId: uid(), SortBy: 'SortName', Fields: 'Overview,Genres',
          EnableImageTypes: 'Primary,Backdrop', ImageTypeLimit: 1, EnableUserData: false
        }).then(function (r) { B.all = ((r && r.Items) || []).sort(byArtist); return B.all; }))
        .then(function (all) { return { Items: all.slice(B.items.length, B.items.length + 60), TotalRecordCount: all.length }; })
      : null;
    if (t.view === 'nextup') {
      var pics = { Fields: 'Overview,Genres,Studios', EnableImageTypes: 'Primary,Backdrop,Thumb', ImageTypeLimit: 1 };
      fetchPage = (B.all ? Promise.resolve(B.all) : CONFIG.continueInNextUp
        /* part-watched films and episodes first (most recent first), then the
           next episode of each show, fetched once and handed out 60 at a time */
        ? Promise.all([
            get('Users/' + uid() + '/Items/Resume', Object.assign({ MediaTypes: 'Video', IncludeItemTypes: 'Movie,Episode', Limit: 100 }, pics)),
            get('Shows/NextUp', Object.assign({ UserId: uid(), Limit: 300, EnableResumable: false, EnableTotalRecordCount: false }, nextUpLimit(), pics))
          ]).then(function (r) {
            var mid = ((r[0] && r[0].Items) || []).slice(0, CONFIG.nextUpPageMidway).map(function (i) { i._left = true; return i; });
            var busyShows = {};
            mid.forEach(function (i) { if (i.SeriesId) busyShows[i.SeriesId] = 1; });
            return (B.all = mid.concat(((r[1] && r[1].Items) || []).filter(function (i) { return !busyShows[i.SeriesId]; }))
              .slice(0, CONFIG.nextUpPageTotal));
          })
        : get('Shows/NextUp', Object.assign({ UserId: uid(), Limit: 300, EnableTotalRecordCount: false }, nextUpLimit(), pics))
            .then(function (r) { return (B.all = (r && r.Items) || []); }))
        .then(function (all) { return { Items: all.slice(B.items.length, B.items.length + 60), TotalRecordCount: all.length }; });
    }
    else if (t.view === 'collections') fetchPage = get('Users/' + uid() + '/Items', {
      IncludeItemTypes: 'BoxSet', Recursive: true, SortBy: sort.by, SortOrder: sort.order, StartIndex: B.items.length,
      Limit: 60, Fields: 'ChildCount', EnableImageTypes: 'Primary,Backdrop,Thumb', ImageTypeLimit: 1 });
    /* Binge Worthy, Classics and a network's page cover every library of their kind */
    else if (t.view === 'binge') fetchPage = get('Users/' + uid() + '/Items', Object.assign(bingeQuery(), {
      StartIndex: B.items.length, Limit: 60, Fields: 'ChildCount',
      EnableImageTypes: 'Primary,Backdrop,Thumb', ImageTypeLimit: 1 }));
    else if (t.view === 'classics') fetchPage = get('Users/' + uid() + '/Items', Object.assign(classicsQuery(), {
      StartIndex: B.items.length, Limit: 60, Fields: 'ChildCount',
      EnableImageTypes: 'Primary,Backdrop,Thumb', ImageTypeLimit: 1 }));
    else if (t.view === 'networks') fetchPage = B.items.length ? Promise.resolve({ Items: [], TotalRecordCount: B.total })
      : Promise.all((CONFIG.networks || []).map(function (g) {
          var studios = (g.match || [g.name]).join('|');
          return get('Users/' + uid() + '/Items', { IncludeItemTypes: 'Series', Recursive: true, Studios: studios,
            SortBy: 'CommunityRating,DateLastContentAdded', SortOrder: 'Descending', Limit: 8, Fields: 'Overview',
            EnableImageTypes: 'Backdrop,Thumb,Logo', ImageTypeLimit: 1, EnableUserData: false })
            .then(function (x) {
              return { Type: 'Network', Id: 'net-' + g.name, Name: g.name, _full: true,
                       ChildCount: (x && x.TotalRecordCount) || 0, show: withPicture((x && x.Items) || []),
                       href: '#/tv?topParentId=' + encodeURIComponent(t.id) + '&collectionType=tvshows&studios=' +
                             encodeURIComponent(studios) + '&nhname=' + encodeURIComponent(g.name) };
            }).catch(function () { return null; });
        })).then(function (all) {
          var nets = all.filter(function (n) { return n && n.ChildCount && n.show; });
          return { Items: nets, TotalRecordCount: nets.length };
        });
    (fetchPage || get('Users/' + uid() + '/Items', {
      ParentId: t.studios || sort.anywhere ? undefined : t.id, IncludeItemTypes: sort.types || LIBTYPE[t.type], Recursive: true, Studios: t.studios || undefined,
      SortBy: t.type === 'tvshows' && B.sort === 0 ? 'DateLastContentAdded,DateCreated' : sort.by, SortOrder: sort.order, StartIndex: B.items.length, Limit: 60,
      Fields: 'ChildCount',                        // the rest is fetched for the title you select
      EnableImageTypes: 'Primary,Backdrop,Thumb', ImageTypeLimit: 1
    })).then(function (res) {
      if (key !== B.key || !B.el) return;            // user switched sort or left
      var list = ((res && res.Items) || []).filter(function (i) { return !(i.Type === 'Playlist' && i.MediaType === 'Video'); });
      B.total = (res && res.TotalRecordCount) || B.items.length + list.length;
      var grid = B.el.querySelector('.nb-grid');
      var mode = t.view === 'nextup' || t.view === 'networks' ? 'wide' : t.type === 'music' ? 'sq' : null;
      list.forEach(function (item) {
        var i = B.items.length;
        if (t.view === 'nextup') item._full = true;      // already has its description
        B.items.push(item);
        grid.appendChild(browseCard(item, i, mode));
      });
      if (!B.items.length) grid.appendChild(el('div', 'nb-empty', t.view === 'nextup' ? 'Nothing up next: start a show and its next episode appears here.' : sort.types === 'Playlist' ? 'No music playlists yet.' : 'Nothing here yet.'));
      B.done = B.items.length >= B.total || !list.length;
      if (B.sel < 0 && B.items.length) { browseSelect(0); restoreFocus(null, B.el); }
      else B.el.querySelector('.nb-count').textContent = (B.sel + 1) + ' of ' + B.total;
    }).catch(function (e) {
      console.warn('[now-browse]', e);
    }).then(function () { B.loading = false; });
  }

  function browseBuild(target, libName) {
    var root = el('div');
    root.id = BID;
    root.appendChild(el('div', 'nb-bg'));

    var left = el('div', 'nb-left');
    if (/^(movies|tvshows|music)$/.test(target.type) && !target.view) {
      /* phones: the Search page's box and Browse buttons stay on top, so a
         library reads as part of Search. The box is a link back to Search. */
      var top = el('div', 'nb-search');
      var sb = el('a', 'nb-sbar');
      sb.href = '#/search';
      sb.innerHTML = ICON_SEARCH;
      sb.appendChild(el('span', null, 'Search'));
      sb.setAttribute('aria-label', 'Search');
      top.appendChild(sb);
      var chips = libChips(target.id);
      if (chips) top.appendChild(chips);
      left.appendChild(top);
    }
    var head = el('div', 'nb-head');
    head.appendChild(el('span', 'nb-lib', libName || ''));
    if (sortsFor(target.type, target.view).length) head.appendChild(el('span', 'nb-div'));
    var sorts = el('div', 'nb-sort');
    sortsFor(target.type, target.view).forEach(function (s, n) {
      var b = el('button', n === B.sort ? 'is-on' : null, s.name);
      b.type = 'button';
      b.addEventListener('click', function () {
        if (n === B.sort) return;
        B.sort = n;
        browseOpen(target, true);
      });
      sorts.appendChild(b);
    });
    head.appendChild(sorts);
    head.appendChild(el('span', 'nb-count', ''));
    left.appendChild(head);

    var grid = el('div', 'nb-grid' + (target.view === 'nextup' || target.view === 'networks' ? ' is-wide' : target.type === 'music' ? ' is-sq' : ''));
    grid.addEventListener('scroll', function () {
      if (wholePage()) return;                         // phones: the page scrolls instead
      B.at = grid.scrollTop / grid.scrollHeight * B.items.length;
      if (grid.scrollTop + grid.clientHeight > grid.scrollHeight - 600) browseLoadMore();
    }, { passive: true });
    left.appendChild(grid);
    root.appendChild(left);
    root.appendChild(el('div', 'nb-right'));
    return root;
  }

  /* on phones: remember the place as you go (leaving can move the page before
     we notice), and fetch more near the end */
  window.addEventListener('scroll', function () {
    if (!B.el || !B.el.isConnected || !wholePage() || location.hash.indexOf(B.target.id) < 0) return;
    var all = document.documentElement.scrollHeight;
    B.scrollY = window.scrollY;
    B.at = B.scrollY / all * B.items.length;           // the same place, counted in titles
    if (B.scrollY + window.innerHeight > all - 600) browseLoadMore();
  }, { passive: true });
  /* turning the phone sideways (or resizing the window) swaps between the two
     layouts: carry on from the same part of the list, or of the film page */
  phoneMQ.addEventListener('change', function () {
    var g = B.el && B.el.isConnected && B.el.querySelector('.nb-grid');
    var part = B.at / B.items.length || 0;
    if (g && wholePage()) window.scrollTo(0, part * document.documentElement.scrollHeight);
    else if (g) g.scrollTop = part * g.scrollHeight;
    if (D.el && D.el.isConnected) detailsGo(D.scrollY);
  });

  function browseOpen(target, fresh) {
    var key = target.id + '|' + (target.studios || '') + '|' + (target.view || '') + '|' + B.sort;
    if (!fresh && B.key === key && B.el) {             // coming back: keep place
      if (!B.el.isConnected) {
        var y = B.scrollY || 0;
        document.body.appendChild(B.el);
        var g = B.el.querySelector('.nb-grid');
        if (wholePage()) window.scrollTo(0, y);      // the page, on phones
        else if (g) g.scrollTop = y;                   // a removed element forgets how far it was scrolled
        restoreFocus(B.lastFocus, B.el);
      }
      document.documentElement.classList.add('nb-on');
      return;
    }
    if (B.el) B.el.remove();
    B.key = key; B.target = target; B.at = 0; B.scrollY = 0; B.items = []; B.total = 0; B.done = false; B.sel = -1; B.loading = false; B.all = null;
    var name = '';
    (target.title || target.studioName ? Promise.resolve({ Name: target.title || target.studioName }) : get('Users/' + uid() + '/Items/' + target.id))
      .then(function (v) { name = v && v.Name; })
      .catch(function () {}).then(function () {
        if (B.key !== key) return;
        var h = B.el && B.el.querySelector('.nb-lib');
        if (h) h.textContent = name;
      });
    B.el = browseBuild(target, '');
    B.el.classList.add('jn-wait');
    var waiting = B.el;
    setTimeout(function () { browseReveal(waiting); }, 700);
    document.body.appendChild(B.el);
    document.documentElement.classList.add('nb-on');
    if (wholePage()) window.scrollTo(0, 0);          // a new list starts at the top
    browseLoadMore();
  }

  function browseCheck() {
    var target = browseTarget();
    if (!target || !uid()) {
      if (B.el && B.el.isConnected) {                   // kept in memory to restore the place
        var g = B.el.querySelector('.nb-grid');
        if (!wholePage()) B.scrollY = g ? g.scrollTop : 0;   // on phones it's kept up to date as you scroll
        B.el.remove();
      }
      document.documentElement.classList.remove('nb-on');
      return;
    }
    addBrowseStyles();
    browseOpen(target, false);
  }


  /* ------------------------------------------------------------------ */
  /* search page: big search bar, results in NOW-style rows             */
  /* ------------------------------------------------------------------ */
  var SR = { el: null, q: '', t: null, seq: 0, sugg: null };

  function addSearchStyles() {
    if (document.getElementById(SID + '-style')) return;
    var css = `
html.ns-on .skinBody .mainAnimatedPage:not(.hide){visibility:hidden !important;}
html.ns-on body{overflow:hidden !important;}
html.ns-on[data-theme] body header.MuiAppBar-root.MuiPaper-root{background:rgba(11,19,21,.97) !important;}
/* keyboard column on the left (always there, like NOW), results on the right */
#${SID}{position:fixed;inset:0;z-index:5;display:grid;grid-template-columns:clamp(280px,25vw,360px) minmax(0,1fr);
  padding-top:calc(84px + env(safe-area-inset-top,0px));box-sizing:border-box;background:var(--now-page-bg,var(--now-bg,#0b1315));color:#fff;overflow:hidden;}
#${SID} .ns-side{padding:0 1.8em 2em 3.3vw;overflow-y:auto;scrollbar-width:none;}
#${SID} .ns-main{overflow-y:auto;padding:0 0 4em 0;scrollbar-width:thin;}
#${SID}.no-kb{grid-template-columns:minmax(0,1fr);}
#${SID}.no-kb .ns-side{padding-right:3.3%;overflow:visible;}
#${SID}.no-kb .ns-main{padding-left:3.3vw;}
#${SID} .ns-bar{display:flex;align-items:center;gap:.6em;margin:0 0 1.2em 0;
  border-bottom:2px solid rgba(255,255,255,.22);transition:border-color .2s;}
#${SID} .ns-bar:focus-within{border-bottom-color:var(--now-focus,#19a7a3);}
#${SID} .ns-bar svg{flex:0 0 auto;width:24px;height:24px;color:rgba(255,255,255,.6);}
#${SID} .ns-input{flex:1;min-width:0;background:none;border:0;outline:none;color:#fff;caret-color:var(--now-focus,#19a7a3);
  font:300 clamp(1.3rem,1.9vw,1.8rem)/1.3 var(--now-font,inherit);padding:.35em 0;}
#${SID}.no-kb .ns-input{font-size:clamp(1.6rem,3vw,2.6rem);}
#${SID} .ns-input::placeholder{color:rgba(255,255,255,.35);}
#${SID} .ns-input:focus,#${SID} .ns-input:focus-visible{outline:none !important;box-shadow:none !important;}
#${SID} .ns-clear{background:none;border:0;color:rgba(255,255,255,.55);font-size:1.6rem;cursor:pointer;padding:0 .2em;}
#${SID} .ns-clear:hover{color:#fff;}
/* on-screen keyboard: six keys across, letters then numbers */
#${SID} .ns-kb{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;}
#${SID}.no-kb .ns-kb{display:none;}
#${SID} .ns-key{background:rgba(255,255,255,.07);border:0;border-radius:10px;color:#fff;cursor:pointer;
  font:500 1.05rem/1 var(--now-font,inherit);height:44px;padding:0;text-transform:uppercase;transition:background .1s;}
#${SID} .ns-key.wide{grid-column:span 2;font-size:.85rem;text-transform:none;}
#${SID} .ns-key.gap{margin-top:8px;}
#${SID} .ns-key:hover{background:rgba(255,255,255,.16);}
#${SID} .ns-key:active{background:rgba(255,255,255,.28);}
#${SID} .ns-key:focus,#${SID} .ns-key:focus-visible{outline:none;background:var(--now-focus,#19a7a3);}
#${SID} .ns-chip:focus,#${SID} .ns-clear:focus-visible{outline:2px solid var(--now-focus,#19a7a3);outline-offset:2px;}
#${SID} .ns-chips{display:flex;flex-wrap:wrap;gap:.6em;margin:.3em 0 1.6em 0;align-items:center;}
#${SID} .ns-chips small{color:rgba(255,255,255,.55);font-size:.9rem;margin-right:.3em;}
#${SID} .ns-chip{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);color:#fff;border-radius:999px;
  padding:.35em .95em;font:inherit;font-size:.88rem;cursor:pointer;}
#${SID} .ns-chip:hover,#${SID} .ns-chip:focus-visible{border-color:var(--now-focus,#19a7a3);outline:none;}
#${SID} .ns-libs{display:none;}
#${SID} .ns-libs .ns-chip{display:inline-flex;align-items:center;min-height:44px;box-sizing:border-box;padding:0 1.25em;
  font-size:.95rem;font-weight:600;text-decoration:none;background:rgba(255,255,255,.1);}
#${SID} .ns-libs .ns-chip.is-on{background:var(--now-focus,#19a7a3);border-color:transparent;}
#${SID} .nh-rows{margin-top:0;padding:4px 0 0 0;}
#${SID} .ns-msg{margin:.6em 0;color:rgba(255,255,255,.6);font-size:1rem;}
/* phones and narrow windows: no on-screen keyboard, one column */
@media (max-width:800px){
  #${SID}{grid-template-columns:minmax(0,1fr);overflow-y:auto;display:block;}
  #${SID} .ns-kb{display:none;}
  #${SID} .ns-libs{display:flex;margin:.2em 0 1.4em 0;}
  #${SID} .ns-side{padding:0 3.3%;overflow:visible;}
  #${SID} .ns-main{padding:0 0 4em 3.3%;overflow:visible;}
  ${wholePageCss(SID, 'ns-on')}
  html.ns-on #${SID} > *{animation:nh-in .2s ease-out;}
}
#${SID} .nh-label strong small{display:block;font-size:.78rem;font-weight:400;color:rgba(255,255,255,.55);margin-top:.25em;}
/* people: round photos, name underneath */
#${SID} .nh-tile.nh-person{aspect-ratio:auto;width:calc(clamp(180px,17.5vw,300px) * 9 / 16);height:auto;
  background:none !important;overflow:visible;}
#${SID} .nh-person::after,#${SID} .nh-person::before{display:none;}
#${SID} .nh-person .ns-face{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:1/1;border-radius:50%;
  background:#1b282c center/cover no-repeat;border:3px solid transparent;box-sizing:border-box;transition:border-color .12s;
  background-origin:border-box;   /* the photo fills the whole circle, under the (clear) frame */
  color:rgba(255,255,255,.55);font-size:1.5rem;font-weight:300;letter-spacing:.05em;}
#${SID} .nh-person:hover .ns-face,#${SID} .nh-person:focus-visible .ns-face{border-color:var(--now-focus,#19a7a3);}
#${SID} .nh-person .nh-t{position:static;margin-top:.45em;text-align:center;}
#${SID} .nh-person .nh-t b{font-size:.8rem;white-space:normal;}`;
    var s = document.createElement('style');
    s.id = SID + '-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  function recentSearches() {
    try { return JSON.parse(localStorage.getItem('jellynow-recent') || '[]'); } catch (e) { return []; }
  }
  function rememberSearch(q) {
    try {
      var list = recentSearches().filter(function (x) { return x.toLowerCase() !== q.toLowerCase(); });
      list.unshift(q);
      localStorage.setItem('jellynow-recent', JSON.stringify(list.slice(0, 8)));
    } catch (e) {}
  }

  function personTile(p) {
    var a = el('a', 'nh-tile nh-person');
    a.href = detailsHash(p);
    TYPES[p.Id] = 'Person';
    var face = el('span', 'ns-face');
    var tag = (p.ImageTags || {}).Primary || p.PrimaryImageTag;
    if (tag) setBg(face, img(p.Id, 'Primary', tag, 300));
    else face.textContent = (p.Name || '?').split(/\s+/).map(function (w) { return w.charAt(0); }).slice(0, 2).join('').toUpperCase();
    a.appendChild(face);
    var t = el('div', 'nh-t');
    t.appendChild(el('b', null, p.Name));
    a.appendChild(t);
    a.title = p.Name;
    return a;
  }

  /* a results row: label tile "Movies · 12", then the tiles */
  function resultRow(label, items, total, size, maker) {
    if (!items.length) return null;
    var r = el('section', 'nh-row' + (size ? ' nh-row--' + size : ''));
    var track = el('div', 'nh-track');
    var l = el('div', 'nh-label');
    l.appendChild(el('small', null, 'Results'));
    var strong = el('strong', null, label);
    strong.appendChild(el('small', null, total + (total === 1 ? ' match' : ' matches')));
    l.appendChild(strong);
    track.appendChild(l);
    items.forEach(function (it) { track.appendChild(maker ? maker(it) : tile(it, size)); });
    r.appendChild(track);
    return r;
  }

  function searchArea() { return SR.el && SR.el.querySelector('.ns-results'); }

  /* phones: "Browse  Movies  Shows  Music" under the search box, on Search and
     on the library pages (where the open one is lit). Big screens have the
     top menu instead. */
  function libChips(current) {
    var order = { movies: 0, tvshows: 1, music: 2 };
    var views = (NAV.views || []).filter(function (v) { return v.CollectionType in order; });
    if (!views.length) return null;
    views.sort(function (a, b) { return order[a.CollectionType] - order[b.CollectionType]; });
    var box = el('div', 'ns-chips ns-libs');
    box.appendChild(el('small', null, 'Browse'));
    views.forEach(function (v) {
      var a = el('a', 'ns-chip' + (v.Id === current ? ' is-on' : ''), v.CollectionType === 'tvshows' ? 'Shows' : v.Name);
      a.href = v.Id === current ? '#/search' : libraryHash([v], v.CollectionType);   /* the lit one switches it off: back to Search */
      box.appendChild(a);
    });
    return box;
  }

  function showSuggestions() {
    var area = searchArea();
    if (!area) return;
    area.innerHTML = '';
    var libs = libChips();               /* phones: the way in to the libraries */
    if (libs) area.appendChild(libs);
    var recent = recentSearches();
    if (recent.length) {
      var chips = el('div', 'ns-chips');
      chips.appendChild(el('small', null, 'Recent'));
      recent.forEach(function (q) {
        var c = el('button', 'ns-chip', q);
        c.type = 'button';
        c.addEventListener('click', function () { setQuery(q); });
        chips.appendChild(c);
      });
      area.appendChild(chips);
    }
    var rows = el('div', 'nh-rows');
    area.appendChild(rows);
    var paint = function () {
      if (SR.q) return;
      if (SR.sugg && SR.sugg.length) {
        var r = el('section', 'nh-row');
        var h = el('div', 'nh-rowhead');
        h.appendChild(el('span', 'is-on', 'Suggestions'));
        r.appendChild(h);
        var track = el('div', 'nh-track');
        SR.sugg.forEach(function (it) { track.appendChild(tile(it)); });
        r.appendChild(track);
        rows.appendChild(r);
      }
      var nets = S.data && S.data.networks;
      var tvView = S.data && S.data.views.filter(function (v) { return v.CollectionType === 'tvshows'; })[0];
      if (nets && nets.length && tvView) {
        nets.forEach(function (n) {
          n.href = '#/tv?topParentId=' + encodeURIComponent(tvView.Id) + '&collectionType=tvshows' +
                   '&studios=' + encodeURIComponent(n.studios) + '&nhname=' + encodeURIComponent(n.Name);
        });
        var nr = el('section', 'nh-row');
        var nh = el('div', 'nh-rowhead');
        nh.appendChild(el('span', 'is-on', 'Networks'));
        nr.appendChild(nh);
        var nt = el('div', 'nh-track');
        nets.forEach(function (n) { nt.appendChild(tile(n)); });
        nr.appendChild(nt);
        rows.appendChild(nr);
      }
    };
    if (SR.sugg) paint();
    else get('Users/' + uid() + '/Items', {
      IncludeItemTypes: 'Movie,Series', Recursive: true, SortBy: 'Random', Limit: 16,
      Fields: 'Genres,ProductionYear', EnableImageTypes: 'Primary,Backdrop,Thumb', ImageTypeLimit: 1
    }).then(function (r) { SR.sugg = (r && r.Items) || []; paint(); }).catch(function () {});
  }

  function runSearch(q) {
    var seq = ++SR.seq;
    var area = searchArea();
    var userId = uid();
    var common = { Recursive: true, searchTerm: q, Limit: 24,
      Fields: 'Genres,ProductionYear,PrimaryImageAspectRatio,ChildCount', EnableImageTypes: 'Primary,Backdrop,Thumb', ImageTypeLimit: 1 };
    var items = function (type) {
      return get('Users/' + userId + '/Items', Object.assign({ IncludeItemTypes: type }, common))
        .catch(function () { return { Items: [], TotalRecordCount: 0 }; });
    };
    /* each row appears as soon as its results arrive, in a fixed order */
    var none = { Items: [], TotalRecordCount: 0 };
    var parts = [
      ['Movies', items('Movie'), 'poster'],
      ['Shows', items('Series'), 'poster'],
      ['Episodes', items('Episode')],
      ['Collections', items('BoxSet')],
      /* people via Jellyfin's search hints: ~5x faster than the Persons search,
         and best matches first. Hints give no true total, so 24 means "24+" */
      ['People', get('Search/Hints', { userId: userId, searchTerm: q, Limit: 24, IncludePeople: true,
          IncludeMedia: false, IncludeArtists: false, IncludeGenres: false, IncludeStudios: false })
        .then(function (x) {
          var people = ((x && x.SearchHints) || []).filter(function (h) { return h.Type === 'Person'; })
            .map(function (h) {
              return { Id: h.ItemId || h.Id, Name: h.Name, Type: 'Person',
                       ImageTags: h.PrimaryImageTag ? { Primary: h.PrimaryImageTag } : {} };
            });
          return { Items: people, TotalRecordCount: people.length, more: people.length >= 24 };
        })
        .catch(function () { return none; }), null, personTile],
      ['Albums', items('MusicAlbum')],
      ['Artists', get('Artists', { userId: userId, searchTerm: q, Limit: 24, Fields: 'PrimaryImageAspectRatio', EnableImageTypes: 'Primary' })
        .catch(function () { return none; }).then(function (x) {
          ((x && x.Items) || []).forEach(function (a) { a.Type = 'MusicArtist'; });
          return x;
        })]
    ];
    if (!area) return;
    area.innerHTML = '';
    var msg = el('p', 'ns-msg', 'Searching\u2026');
    area.appendChild(msg);
    var rows = el('div', 'nh-rows');
    area.appendChild(rows);
    var slots = parts.map(function () { var d = el('div'); rows.appendChild(d); return d; });
    var found = 0;
    Promise.all(parts.map(function (part, i) {
      return part[1].then(function (x) {
        if (seq !== SR.seq) return;               // a newer search has started
        var list = (x && x.Items) || [];
        var total = (x && x.TotalRecordCount) || list.length;
        var row = resultRow(part[0], list, x && x.more ? total + '+' : total, part[2], part[3]);
        if (row) { slots[i].appendChild(row); found++; msg.style.display = 'none'; }
      });
    })).then(function () {
      if (seq !== SR.seq) return;
      if (!found) { msg.style.display = ''; msg.textContent = 'Nothing found for \u201c' + q + '\u201d.'; }
    });
  }

  function setQuery(q, fromTyping) {
    SR.q = q.trim();
    var input = SR.el && SR.el.querySelector('.ns-input');
    if (input && !fromTyping) input.value = q;
    if (SR.el) SR.el.querySelector('.ns-clear').style.visibility = q ? 'visible' : 'hidden';
    clearTimeout(SR.t);
    if (!SR.q) { SR.seq++; showSuggestions(); return; }
    SR.t = setTimeout(function () { runSearch(SR.q); }, fromTyping ? 280 : 0);
  }

  function searchBuild() {
    var root = el('div');
    root.id = SID;
    var bar = el('div', 'ns-bar');
    var ic = el('span');
    ic.innerHTML = ICON_SEARCH;
    bar.appendChild(ic.firstChild);
    var input = el('input', 'ns-input');
    input.type = 'text';                   // 'search' adds the browser's own clear button
    input.setAttribute('inputmode', 'search');
    input.setAttribute('enterkeyhint', 'search');
    input.placeholder = CONFIG.searchKeyboard === false ? 'Search films, shows, music and people' : 'Search';
    input.setAttribute('aria-label', 'Search');
    input.autocomplete = 'off';
    input.addEventListener('input', function () { setQuery(input.value, true); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setQuery('');
      if (e.key === 'Enter' && SR.q) rememberSearch(SR.q);
    });
    bar.appendChild(input);
    var clear = el('button', 'ns-clear', '×');
    clear.type = 'button';
    clear.setAttribute('aria-label', 'Clear search');
    clear.addEventListener('click', function () { setQuery(''); input.focus(); });
    bar.appendChild(clear);
    var side = el('div', 'ns-side');
    side.appendChild(bar);
    side.appendChild(keyboardBuild(input));
    root.appendChild(side);
    var main = el('div', 'ns-main');
    root.appendChild(main);
    if (CONFIG.searchKeyboard === false) root.classList.add('no-kb');
    var results = el('div', 'ns-results');
    /* a search counts as "recent" once you open one of its results */
    results.addEventListener('click', function (e) {
      if (SR.q && e.target.closest && e.target.closest('a.nh-tile')) rememberSearch(SR.q);
    });
    main.appendChild(results);
    return root;
  }

  /* on-screen keyboard: A-M / N-Z / 0-9, space, delete, clear */
  function keyboardBuild(input) {
    var kb = el('div', 'ns-kb');
    kb.setAttribute('role', 'group');
    kb.setAttribute('aria-label', 'On-screen keyboard');
    var press = function (fn) {
      return function () { fn(); setQuery(input.value, true); };
    };
    var key = function (label, fn, cls, aria) {
      var k = el('button', 'ns-key' + (cls ? ' ' + cls : ''), label);
      k.type = 'button';
      if (aria) k.setAttribute('aria-label', aria);
      k.addEventListener('click', press(fn));
      kb.appendChild(k);
    };
    var letter = function (ch) { return function () { input.value += ch; }; };
    'abcdefghijklmnopqrstuvwxyz'.split('').forEach(function (ch) { key(ch, letter(ch)); });
    key('Space', function () { if (input.value && !/ $/.test(input.value)) input.value += ' '; }, 'wide');
    key('\u232b', function () { input.value = input.value.slice(0, -1); }, 'wide', 'Delete');
    '1234567890'.split('').forEach(function (ch, i) { key(ch, letter(ch), i < 6 ? 'gap' : null); });
    key('Clear', function () { input.value = ''; }, 'wide');
    /* iPhones and iPads take two quick taps for a double tap: both count for the
       first key and the next few are lost. So a key is pressed as the finger lifts */
    var from = null;
    kb.addEventListener('touchstart', function (e) {
      var t = e.changedTouches[0];
      from = { x: t.clientX, y: t.clientY, id: t.identifier };
    }, { passive: true });
    kb.addEventListener('touchend', function (e) {
      var t = e.changedTouches[0], k = e.target.closest && e.target.closest('.ns-key');
      if (!k || !e.cancelable) return;
      if (from && from.id === t.identifier && Math.abs(t.clientX - from.x) + Math.abs(t.clientY - from.y) > 20) return;   // a scroll
      e.preventDefault();                                  // no second press from the browser's own click
      if (document.activeElement === input) input.blur();  // puts the device's keyboard away, as a click does
      k.click();
    });
    return kb;
  }

  function isTv() {
    return document.documentElement.classList.contains('layout-tv') || document.body.classList.contains('layout-tv') ||
           !!document.querySelector('.layout-tv');
  }

  /* on TVs start on the first key; elsewhere in the text box, ready to type */
  function focusSearch() {
    if (!SR.el || document.getElementById(LCID)) return;   // a library card covers it: no keyboard
    var useKeys = isTv() && CONFIG.searchKeyboard !== false && window.innerWidth > 800;
    var target = useKeys ? SR.el.querySelector('.ns-key') : SR.el.querySelector('.ns-input');
    if (target) target.focus();
  }

  /* ------------------------------------------------------------------ */
  /* NOW-style film and show pages                                      */
  /* (Jellyfin's own page stays underneath, hidden: Play, Resume and    */
  /*  Trailer press its buttons, so playback works exactly as before)   */
  /* ------------------------------------------------------------------ */
  var DID = 'now-details';
  var D = { el: null, id: null, item: null, seq: 0, skip: null, lastFocus: null };
  var TYPES = {};                                   // id -> type, from tiles already shown
  var TAKE = { Movie: 1, Series: 1, Episode: 1, MusicAlbum: 1, MusicArtist: 1, BoxSet: 1, Person: 1 };
  function seriesIdOf(item) { return item.Type === 'Series' ? item.Id : item.SeriesId; }
  var ICON_PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
  var ICON_BACK = '<svg viewBox="0 0 24 24"><path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg>';
  var ICON_FILM = '<svg viewBox="0 0 24 24"><path d="M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V4z"/></svg>';
  var ICON_TV = '<svg viewBox="0 0 24 24"><path d="M21 3H3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5v2h8v-2h5a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 14H3V5h18v12z"/></svg>';
  var ICON_TICK = '<svg viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>';

  function addDetailsStyles() {
    if (document.getElementById(DID + '-style')) return;
    var css = `
html.nd-on body,html.nd-wait body{overflow:hidden !important;}
html.nd-on .skinBody .mainAnimatedPage:not(.hide),html.nd-wait .skinBody .mainAnimatedPage:not(.hide),
html.nd-on .backdropContainer,html.nd-wait .backdropContainer,
html.nd-on .backgroundContainer,html.nd-wait .backgroundContainer{visibility:hidden !important;}
/* top bar turns solid once the page scrolls under it */
#${DID}{position:fixed;inset:0;z-index:5;overflow-y:auto;overflow-x:hidden;background:var(--now-page-bg,var(--now-bg,#0b1315));color:#fff;
  scrollbar-width:thin;}
#${DID} .nd-bg{position:absolute;top:0;right:0;width:78%;height:92vh;background:transparent center 20%/cover no-repeat;
  -webkit-mask-image:linear-gradient(90deg,transparent 0,#000 30%),linear-gradient(0deg,transparent 0,#000 30%);-webkit-mask-composite:source-in;
  mask-image:linear-gradient(90deg,transparent 0,#000 30%),linear-gradient(0deg,transparent 0,#000 30%);mask-composite:intersect;}   /* melts into the page's gradient at its left and bottom */
#${DID} .nd-bg::after{content:"";position:absolute;inset:0;background:
  linear-gradient(90deg,var(--now-bg,#0b1315) 0%,rgba(11,19,21,.7) 25%,rgba(11,19,21,0) 60%),
  linear-gradient(0deg,var(--now-bg,#0b1315) 0%,rgba(11,19,21,.4) 30%,rgba(11,19,21,0) 55%),
  linear-gradient(180deg,rgba(0,0,0,.3) 0%,rgba(0,0,0,0) 18%);}
#${DID} .nd-top{position:relative;z-index:2;min-height:80vh;display:flex;align-items:flex-end;
  padding:96px 3.3% 2.4em;box-sizing:border-box;}
#${DID} .nd-info{width:min(max(64%,620px),860px,100%);}
#${DID} .nd-meta,#${DID} .nd-credits{max-width:680px;}
#${DID} .nd-logo{display:block;max-width:min(440px,85%);max-height:160px;object-fit:contain;object-position:left bottom;
  margin:0 0 1.1em;filter:drop-shadow(0 2px 10px rgba(0,0,0,.5));}
#${DID} .nd-title{font-weight:300;font-size:clamp(2.2rem,4.4vw,3.8rem);line-height:1.02;letter-spacing:.02em;
  text-transform:uppercase;margin:0 0 .3em;}
#${DID} .nd-eptitle{font-size:clamp(1.2rem,2vw,1.6rem);font-weight:500;margin:-.3em 0 .55em;}
#${DID} .nd-ep.is-current .nd-epimg{border-color:rgba(255,255,255,.75);}
#${DID} .nd-ep.is-current .nd-ept b::after{content:"  ·  This episode";font-weight:400;color:rgba(255,255,255,.55);font-size:.8rem;}
#${DID} a.nd-btn{line-height:2.8em;}
#${DID} .nd-meta{display:flex;flex-wrap:wrap;align-items:center;gap:.55em;font-size:.95rem;color:rgba(255,255,255,.82);margin:0 0 .8em;}
#${DID} .nd-stars{letter-spacing:.1em;color:#fff;}
#${DID} .nd-sep{opacity:.45;}
#${DID} .nd-badge{border:1px solid rgba(255,255,255,.6);border-radius:4px;padding:0 .3em;font-size:.75rem;line-height:1.35;}
#${DID} .nd-badge.is-q{background:rgba(255,255,255,.14);border-color:transparent;font-weight:700;}
#${DID} .nd-overview{max-width:620px;font-size:1.02rem;line-height:1.5;color:rgba(255,255,255,.9);margin:0 0 .7em;
  display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;}
#${DID} .nd-credits{font-size:.88rem;color:rgba(255,255,255,.55);margin:.15em 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#${DID} .nd-credits b{font-weight:500;color:rgba(255,255,255,.85);}
#${DID} .nd-actions{display:flex;flex-wrap:wrap;align-items:center;gap:.7em;margin-top:1.4em;}
#${DID} .nd-btn{display:inline-flex;align-items:center;gap:.5em;height:2.8em;padding:0 1.15em;white-space:nowrap;border:0;border-radius:999px;
  background:rgba(255,255,255,.14);color:#fff;font:inherit;font-size:.95rem;font-weight:600;cursor:pointer;
  text-decoration:none;outline:none;scroll-margin:96px 0 48px 0;}
#${DID} .nd-btn:hover{background:rgba(255,255,255,.24);}
#${DID} .nd-btn.is-main{background:#fff;color:#0b1315;}
#${DID} .nd-btn.is-main:hover{background:#e6e6e6;}
#${DID} .nd-btn:focus-visible{box-shadow:0 0 0 3px var(--now-focus,#19a7a3);}
#${DID} .nd-btn.is-on{background:var(--now-focus,#19a7a3);}
#${DID} .nd-btn.is-busy{opacity:.6;pointer-events:none;}
#${DID} .nd-btn svg{width:1.15em;height:1.15em;fill:currentColor;flex:0 0 auto;}
#${DID} .nd-btn small{font-weight:400;opacity:.7;}
#${DID} .nd-btn.nd-round{width:2.8em;padding:0;justify-content:center;}
#${DID} .nd-btn.nd-round svg{width:1.3em;height:1.3em;}
/* everything but Play: an icon with a small label under it, as in the NOW app */
#${DID} .nd-actions .nd-btn:not(.is-main){flex-direction:column;justify-content:flex-start;gap:.4em;height:auto;
  flex:0 0 auto;min-width:64px;padding:.5em .45em .45em;background:none;font-size:.74rem;font-weight:500;
  color:rgba(255,255,255,.82);line-height:1.15;white-space:nowrap;text-align:center;}
#${DID} .nd-actions .nd-btn:not(.is-main):hover{background:rgba(255,255,255,.1);color:#fff;}
#${DID} .nd-actions .nd-btn:not(.is-main) svg{width:1.55rem;height:1.55rem;}
#${DID} .nd-actions .nd-btn.is-on:not(.is-main){background:none;color:var(--now-focus,#19a7a3);}
#${DID} .nd-actions .nd-btn.nd-round{width:auto;}
#${DID} .nd-actions .nd-btn.nd-round::after{content:attr(title);}
#${DID} .nd-actions .nd-btn.is-main{flex:0 0 auto;height:3em;padding:0 1.6em;margin-right:.6em;}
/* one row: labels stay on one line, so every icon and label sits level */
#${DID} .nd-actions{gap:.25em;flex-wrap:wrap;align-items:flex-start;}   /* wraps only if there's truly no room */
#${DID} .nd-actions .nd-btn.is-main{align-self:center;}
#${DID} .nd-classic{font-size:.8rem;color:rgba(255,255,255,.45);text-decoration:none;margin-left:.5em;}
#${DID} .nd-classic:hover,#${DID} .nd-classic:focus-visible{color:#fff;}
#${DID} .nd-rows{position:relative;z-index:2;padding:0 0 4em 3.3%;}
#${DID} .nd-grid{flex-wrap:wrap;overflow:visible;row-gap:16px;gap:16px 12px;}
#${DID} .nd-seasons{display:flex;flex-wrap:wrap;gap:.4em 1.3em;margin:0 0 .7em;}
#${DID} .nd-seasons button{background:none;border:0;border-bottom:2px solid transparent;color:rgba(255,255,255,.55);
  font:inherit;font-size:.98rem;padding:.15em 0;cursor:pointer;outline:none;scroll-margin:96px 0 48px 0;}
#${DID} .nd-seasons button:hover{color:#fff;}
#${DID} .nd-seasons button.is-on{color:#fff;border-bottom-color:#fff;}
#${DID} .nd-seasons button:focus-visible{color:#fff;outline:2px solid var(--now-focus,#19a7a3);outline-offset:4px;}
#${DID} .nd-eps{display:flex;gap:14px;overflow-x:auto;padding:4px 3.3% 8px 4px;margin-left:-4px;scrollbar-width:none;min-height:120px;}
#${DID} .nd-eps::-webkit-scrollbar{display:none;}
#${DID} .nd-ep{flex:0 0 auto;width:clamp(240px,22vw,360px);color:#fff;text-decoration:none;outline:none;
  scroll-margin:96px 0 48px 0;}
#${DID} .nd-epimg{position:relative;aspect-ratio:16/9;border-radius:10px;background:#1b282c center/cover no-repeat;
  border:3px solid transparent;box-sizing:border-box;transition:border-color .12s;
  background-origin:border-box;}   /* the picture runs under the (clear) frame, so its own corners are rounded */
#${DID} .nd-ep:hover .nd-epimg,#${DID} .nd-ep:focus-visible .nd-epimg{border-color:var(--now-focus,#19a7a3);}
#${DID} .nd-epimg .nh-prog{position:absolute;left:0;bottom:0;height:3px;background:var(--now-focus,#19a7a3);}
#${DID} .nd-epimg .nd-seen{position:absolute;top:.4em;right:.4em;width:1.4em;height:1.4em;border-radius:50%;
  background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;}
#${DID} .nd-epimg .nd-seen svg{width:1em;height:1em;fill:#fff;}
#${DID} .nd-ept b{display:block;font-size:.92rem;font-weight:600;margin:.55em 0 .15em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#${DID} .nd-ept i{font-style:normal;font-size:.78rem;color:rgba(255,255,255,.6);}
#${DID} .nd-ept p{font-size:.8rem;line-height:1.4;color:rgba(255,255,255,.72);margin:.35em 0 0;
  display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;}
#${DID} .nd-note{color:rgba(255,255,255,.55);font-size:.9rem;padding:1em 0;}
/* cast: round photos like the search page */
#${DID} .nh-tile.nh-person{aspect-ratio:auto;width:calc(clamp(180px,17.5vw,300px) * 9 / 16);height:auto;
  background:none !important;overflow:visible;}
#${DID} .nh-person::after,#${DID} .nh-person::before{display:none;}
#${DID} .nh-person .ns-face{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:1/1;border-radius:50%;
  background:#1b282c center/cover no-repeat;border:3px solid transparent;box-sizing:border-box;transition:border-color .12s;
  background-origin:border-box;   /* the photo fills the whole circle, under the (clear) frame */
  color:rgba(255,255,255,.55);font-size:1.5rem;font-weight:300;letter-spacing:.05em;}
#${DID} .nh-person:hover .ns-face,#${DID} .nh-person:focus-visible .ns-face{border-color:var(--now-focus,#19a7a3);}
#${DID} .nh-person .nh-t{position:static;margin-top:.45em;text-align:center;}
#${DID} .nh-person .nh-t b{font-size:.8rem;white-space:normal;}
#${DID} .nh-person .nh-t i{text-align:center;}
/* albums: blurred cover behind, cover and details side by side, track list */
#${DID}.is-album .nd-bg.is-blur{position:fixed;inset:-80px;width:auto;height:auto;filter:blur(48px) brightness(.38) saturate(1.25);}
#${DID}.is-album .nd-bg.is-blur::after{background:linear-gradient(0deg,var(--now-bg,#0b1315) 0%,rgba(11,19,21,.25) 70%);}
#${DID} .nd-album{position:relative;z-index:2;display:flex;align-items:flex-end;gap:clamp(1.4em,3vw,2.8em);
  padding:110px 3.3% 2.2em;}
#${DID} .nd-cover{flex:0 0 auto;width:clamp(200px,24vw,340px);aspect-ratio:1/1;object-fit:cover;border-radius:12px;
  box-shadow:0 18px 50px rgba(0,0,0,.6);background:#1b282c;}
#${DID} .nd-cover.is-round{border-radius:50%;}
#${DID}.is-album .nd-bg.is-wide{position:absolute;top:0;right:0;width:78%;height:92vh;}
#${DID} .nd-artistbd{display:none;}   /* phones only */
/* actors and crew: the artist page's layout, with the whole biography a press away */
#${DID}.is-person .nd-overview.is-open{-webkit-line-clamp:unset;display:block;}
#${DID}.is-person .nd-album:has(.nd-overview.is-open){align-items:flex-start;}   /* the photo stays at the top */
#${DID}.is-person .nd-bg.is-wide{opacity:.3;}                                    /* words run over it: readable on a white picture too */
#${DID} .nd-more{background:none;border:0;border-radius:6px;padding:.3em 0;color:var(--now-focus,#19a7a3);font:inherit;font-size:.92rem;
  font-weight:600;cursor:pointer;outline:none;scroll-margin:96px 0 48px 0;}
#${DID} .nd-more[hidden]{display:none;}
#${DID} .nd-more:hover{color:#fff;}
#${DID} .nd-more:focus-visible{color:#fff;outline:2px solid var(--now-focus,#19a7a3);outline-offset:4px;}
#${DID} .nd-album .nd-overview{max-width:760px;-webkit-line-clamp:3;}
#${DID} .nd-cover.is-empty{display:flex;align-items:center;justify-content:center;font-size:4rem;color:rgba(255,255,255,.3);}
#${DID} .nd-album .nd-info{width:auto;flex:1;min-width:0;}
#${DID} .nd-kicker{display:inline-block;font-size:.72rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;
  background:var(--now-focus,#19a7a3);padding:.15em .45em;border-radius:4px;margin-bottom:.7em;}
#${DID} .nd-album .nd-title{font-size:clamp(2rem,4vw,3.4rem);margin-bottom:.15em;}
#${DID} .nd-artist{display:inline-block;font-size:1.3rem;font-weight:500;color:#fff;text-decoration:none;margin-bottom:.45em;outline:none;}
#${DID} a.nd-artist:hover,#${DID} a.nd-artist:focus-visible{text-decoration:underline;text-decoration-color:var(--now-focus,#19a7a3);}
#${DID} .nd-tracks{position:relative;z-index:2;max-width:1000px;margin:0 3.3% 2.4em 0;}
#${DID} .nd-track{display:grid;grid-template-columns:2.6em minmax(0,1fr) auto auto;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;align-items:center;gap:1em;width:100%;
  padding:.8em 1em;background:none;border:0;border-bottom:1px solid rgba(255,255,255,.08);color:#fff;font:inherit;
  text-align:left;cursor:pointer;outline:none;border-radius:10px;scroll-margin:96px 0 48px 0;}
#${DID} .nd-track:hover{background:rgba(255,255,255,.08);}
#${DID} .nd-track:focus-visible{background:rgba(255,255,255,.1);box-shadow:inset 3px 0 0 var(--now-focus,#19a7a3);}
#${DID} .nd-track.is-busy{opacity:.6;}
#${DID} .nd-track .n{color:rgba(255,255,255,.5);text-align:right;font-variant-numeric:tabular-nums;}
#${DID} .nd-track .t b{display:block;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#${DID} .nd-track .t i{display:block;font-style:normal;font-size:.8rem;color:rgba(255,255,255,.55);}
#${DID} .nd-track .d{color:rgba(255,255,255,.6);font-size:.88rem;font-variant-numeric:tabular-nums;}
#${DID} .nd-track .m{display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin:-.6em -.6em -.6em -.4em;border-radius:50%;
  color:rgba(255,255,255,.6);font-size:1.3rem;line-height:1;letter-spacing:.05em;}
#${DID} .nd-track .m:hover{background:rgba(255,255,255,.12);color:#fff;}
#${DID} .nd-disc{font-size:.74rem;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:rgba(255,255,255,.5);
  margin:1.4em 0 .3em 1em;}
@media (max-width:800px){
  #${DID} .nd-album{flex-direction:column;align-items:flex-start;}
  #${DID} .nd-album .nd-cover.is-round{align-self:center;}   /* artist picture in the middle */
}
/* "Starting..." while a show's next episode opens */
.nd-starting{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;
  background:linear-gradient(rgba(11,19,21,.92),rgba(11,19,21,.92));color:#fff;font-size:1.1rem;letter-spacing:.04em;}
/* phones, like the NOW app: the picture across the top, then the title,
   one line of details, a full-width Play button, the other actions as a
   row of icons with labels, and a short description (tap for the rest) */
@media (max-width:800px){
  ${wholePageCss(DID, 'nd-on')}
  /* while a title is being fetched: the page background already, not a dark gap */
  html.nd-wait body::before{content:"";position:fixed;inset:0;z-index:4;pointer-events:none;background:var(--now-page-bg);}
  html.nd-on #${DID} > *{animation:nh-in .2s ease-out;}
  #${DID} .nd-bg{width:100%;top:calc(52px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));height:56.25vw;background-position:center 25%;}
  /* artist pages with a backdrop: laid out like a film or show, the picture
     across the top and the name under it (no round picture) */
  #${DID}.is-artist.has-bd .nd-bg.is-wide{width:100%;top:calc(52px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));height:56.25vw;}
  #${DID}.is-artist.has-bd .nd-album{padding:calc(56.25vw + 52px + env(safe-area-inset-top,0px) + var(--nn-drop,0px) - 3.2em) 16px 1.2em;}
  #${DID}.is-artist.has-bd .nd-album .nd-cover{display:none;}
  #${DID}.is-artist.has-bd .nd-album .nd-title{font-size:1.9rem;}
  #${DID}.is-person .nd-bg.is-wide{display:none;}              /* their photo leads, not a film's picture */
  #${DID}.is-person .nd-album{padding:calc(52px + 1.4em + env(safe-area-inset-top,0px) + var(--nn-drop,0px)) 16px 1.2em;}
  #${DID}.is-person .nd-cover{width:min(46vw,220px);}
  #${DID}.is-person .nd-more{order:10;align-self:flex-start;min-height:44px;padding:0 1em 0 0;}
  #${DID}.is-person .nd-meta > span:first-child{flex:0 0 100%;}   /* dates on a line of their own */
  #${DID}.is-person .nd-meta > span:first-child + .nd-sep{display:none;}
  /* albums: the same, with the cover across the top */
  #${DID}.is-album.has-bd .nd-artistbd{display:block;width:100%;top:calc(52px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));height:56.25vw;background-position:center 40%;}
  #${DID}.is-album.has-bd .nd-bg.is-blur{display:none;}
  #${DID}.is-album.has-bd .nd-album{padding:calc(56.25vw + 52px + env(safe-area-inset-top,0px) + var(--nn-drop,0px) - 3.2em) 16px 1.2em;}
  #${DID}.is-album.has-bd .nd-album .nd-cover{display:none;}
  #${DID}.is-album.has-bd .nd-album .nd-title{font-size:1.9rem;}
  #${DID} .nd-bg::after{background:linear-gradient(0deg,var(--now-bg,#0b1315) 0%,rgba(11,19,21,.55) 22%,rgba(11,19,21,0) 50%),
    linear-gradient(180deg,rgba(0,0,0,.5) 0%,rgba(0,0,0,0) 22%);}
  #${DID} .nd-top{display:block;min-height:0;padding:calc(56.25vw + 52px + env(safe-area-inset-top,0px) + var(--nn-drop,0px) - 3.2em) 16px 1.2em;}
  #${DID} .nd-info{width:100%;display:flex;flex-direction:column;}
  #${DID} .nd-info > :is(.nd-kicker,.nd-artist,.nd-logo){align-self:flex-start;}
  #${DID} .nd-album .nd-info{align-self:stretch;width:100%;}
  #${DID} .nd-logo{max-width:72%;max-height:84px;margin:0 0 .7em;}
  #${DID} .nd-title{font-size:1.9rem;}
  #${DID} .nd-eptitle{font-size:1.05rem;margin:-.2em 0 .45em;}
  #${DID} .nd-meta{font-size:.82rem;gap:.45em;margin:0 0 1em;color:rgba(255,255,255,.7);}
  #${DID} .nd-stars,#${DID} .nd-stars + .nd-sep,#${DID} .nd-badge.is-q{display:none;}
  #${DID} .nd-credits{display:none;}
  #${DID} .nd-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:.3em .2em;margin:0 0 1.1em;}
  #${DID} .nd-actions .nd-btn.is-main{flex:0 0 100%;justify-content:center;text-align:center;height:3em;font-size:1rem;margin:0 0 .6em;}
  #${DID} .nd-actions .nd-btn:not(.is-main){flex-direction:column;justify-content:flex-start;gap:.45em;height:auto;
    padding:.5em .2em;background:none;font-size:.7rem;font-weight:500;color:rgba(255,255,255,.8);white-space:nowrap;
    text-align:center;line-height:1.2;width:auto;flex:1 1 auto;min-width:58px;max-width:none;}
  #${DID} .nd-actions .nd-btn:not(.is-main) svg{width:1.6rem;height:1.6rem;}
  #${DID} .nd-overview{order:9;font-size:.92rem;line-height:1.45;-webkit-line-clamp:3;margin:0;cursor:pointer;}
  #${DID} .nd-overview.is-open{-webkit-line-clamp:unset;display:block;}
  #${DID} .nd-rows{padding-left:16px;}
}`;
    var s = document.createElement('style');
    s.id = DID + '-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  /* which film/show page is open, if any (not the classic view) */
  function detailsTarget() {
    if (!CONFIG.replaceDetails) return null;
    var m = location.hash.match(/^#\/details\?(.*)$/);
    if (!m) return null;
    var q = new URLSearchParams(m[1]);
    if (q.get('jn') === '0') return null;
    return q.get('id');
  }

  /* press one of Jellyfin's own buttons on the (hidden) page for this item,
     waiting for that page to finish loading */
  function pressJellyfin(sel, id, done) {
    var tries = 0;
    (function look() {
      var page = document.querySelector('.itemDetailPage:not(.hide)');
      var b = page && page.querySelector(sel);
      if (b && !b.classList.contains('hide') && page.innerHTML.indexOf(id) >= 0) { b.click(); if (done) done(true); return; }
      if (++tries > 40) { if (done) done(false); return; }       // ~6 seconds
      setTimeout(look, 150);
    })();
  }

  function detailsButton(label, icon, cls, onClick) {
    var b = el('button', 'nd-btn' + (cls ? ' ' + cls : ''));
    b.type = 'button';
    b.innerHTML = icon || '';
    var span = el('span', null, label);
    b.appendChild(span);
    b.addEventListener('click', onClick);
    return b;
  }

  /* phones: the description shows three lines; tap it for the rest */
  document.addEventListener('click', function (e) {
    var ov = e.target && e.target.closest && e.target.closest('#' + DID + ' .nd-overview');
    if (ov) ov.classList.toggle('is-open');
  });

  function busy(b, on) { b.classList.toggle('is-busy', !!on); }

  function timeLeft(item) {
    var ud = item.UserData || {};
    if (!item.RunTimeTicks || !ud.PlaybackPositionTicks) return '';
    var left = Math.max(1, Math.round((item.RunTimeTicks - ud.PlaybackPositionTicks) / 600000000));
    return left >= 60 ? Math.floor(left / 60) + 'h ' + (left % 60) + 'm left' : left + 'm left';
  }

  function epCode(ep) {
    return (ep.ParentIndexNumber != null ? 'S' + ep.ParentIndexNumber + ':' : '') + (ep.IndexNumber != null ? 'E' + ep.IndexNumber : '');
  }

  /* play an episode: open its page and press Jellyfin's Play/Resume there */
  function playEpisode(ep) {
    var cover = el('div', 'nd-starting', 'Starting ' + (epCode(ep) ? epCode(ep) + ' ' : '') + '…');
    document.body.appendChild(cover);
    var gone = function () { cover.remove(); window.removeEventListener('hashchange', check2); };
    var check2 = function () { if (location.hash.indexOf('#/details') !== 0) gone(); };
    window.addEventListener('hashchange', check2);
    D.skip = ep.Id;                                 // an episode keeps Jellyfin's own page
    D.autoEp = ep.Id; D.autoEpSeen = false;
    TYPES[ep.Id] = 'Episode';
    location.hash = detailsHash(ep).slice(1);
    pressJellyfin('.btnPlay', ep.Id, function (ok) {
      setTimeout(gone, ok ? 4000 : 0);
    });
  }

  function qualityBadges(item) {
    var out = [];
    var streams = item.MediaStreams || ((item.MediaSources || [])[0] || {}).MediaStreams || [];
    var v = streams.filter(function (s) { return s.Type === 'Video'; })[0];
    var a = streams.filter(function (s) { return s.Type === 'Audio'; })
                   .sort(function (x, y) { return (y.Channels || 0) - (x.Channels || 0); })[0];
    if (v) {
      if ((v.Width || 0) >= 3200) out.push('4K'); else if ((v.Width || 0) >= 1200) out.push('HD');
      var range = (v.VideoRangeType || v.VideoRange || '') + '';
      if (/DOVI/i.test(range)) out.push('Dolby Vision'); else if (/HDR|HLG/i.test(range)) out.push('HDR');
    }
    if (a && a.Channels >= 8) out.push('7.1'); else if (a && a.Channels >= 6) out.push('5.1');
    if (streams.some(function (s) { return s.Type === 'Subtitle'; })) out.push('Subtitles');
    return out;
  }

  function detailsInfo(item) {
    var info = el('div', 'nd-info');
    var ep = item.Type === 'Episode';
    var bigName = ep ? (item.SeriesName || item.Name) : item.Name;
    var logo = (item.ImageTags || {}).Logo, logoId = item.Id;
    if (!logo && item.ParentLogoItemId && item.ParentLogoImageTag) { logo = item.ParentLogoImageTag; logoId = item.ParentLogoItemId; }
    if (logo) {
      var lg = el('img', 'nd-logo');
      lg.src = img(logoId, 'Logo', logo, 600);
      lg.alt = bigName;
      lg.onerror = function () { lg.replaceWith(el('h1', 'nd-title', bigName)); };
      info.appendChild(lg);
    } else info.appendChild(el('h1', 'nd-title', bigName));
    if (ep) info.appendChild(el('h2', 'nd-eptitle', (epCode(item) ? epCode(item) + '  ·  ' : '') + (item.Name || '')));

    var meta = el('div', 'nd-meta'), bits = [];
    var st = stars(item.CommunityRating);
    if (st) bits.push(el('span', 'nd-stars', st));
    if (item.Type === 'Series') {
      if (item.ProductionYear) {
        var end = item.Status === 'Continuing' ? 'Present' : item.EndDate ? new Date(item.EndDate).getFullYear() : '';
        bits.push(el('span', null, item.ProductionYear + (end && end !== item.ProductionYear ? '–' + end : '')));
      }
      if (item.ChildCount) bits.push(el('span', null, item.ChildCount + (item.ChildCount === 1 ? ' Season' : ' Seasons')));
    } else if (item.Type === 'BoxSet') {
      bits.push(el('span', 'nd-kind', 'Collection'));
      var n = item.ChildCount || item.RecursiveItemCount;
      if (n) bits.push(el('span', null, n + (n === 1 ? ' film' : ' films')));
      bits.push(el('span', 'nd-years'));                  // filled in once the films are in
    } else {
      if (item.ProductionYear) bits.push(el('span', null, String(item.ProductionYear)));
      if (item.RunTimeTicks) bits.push(el('span', null, runtime(item.RunTimeTicks)));
    }
    if ((item.Genres || []).length) bits.push(el('span', null, item.Genres.slice(0, 2).join(', ')));
    bits.forEach(function (b, i) { if (i) meta.appendChild(el('span', 'nd-sep', '|')); meta.appendChild(b); });
    var yrs = meta.querySelector('.nd-years');
    if (yrs) { yrs.style.display = 'none'; yrs.previousSibling.style.display = 'none'; }
    if (item.OfficialRating) meta.appendChild(el('span', 'nd-badge', item.OfficialRating));
    qualityBadges(item).forEach(function (q) { meta.appendChild(el('span', 'nd-badge is-q', q)); });
    info.appendChild(meta);

    if (item.Overview) info.appendChild(el('p', 'nd-overview', item.Overview));
    var people = item.People || [];
    function credit(label, list) {
      if (!list.length) return;
      var c = el('div', 'nd-credits');
      c.appendChild(el('b', null, label + ' '));
      c.appendChild(document.createTextNode(list.slice(0, 4).map(function (p) { return p.Name; }).join(', ')));
      info.appendChild(c);
    }
    credit('Starring', people.filter(function (p) { return p.Type === 'Actor'; }));
    credit(item.Type === 'Series' ? 'Created by' : 'Directed by',
      people.filter(function (p) { return p.Type === 'Director' || (item.Type === 'Series' && p.Type === 'Creator'); }));

    var acts = el('div', 'nd-actions');
    info.appendChild(acts);
    detailsActions(item, acts);
    return info;
  }

  function detailsActions(item, acts) {
    acts.innerHTML = '';
    var ud = item.UserData || {};
    if (item.Type === 'Series') {
      /* Play goes to the next episode to watch */
      var play = detailsButton('Play', ICON_PLAY, 'is-main', function () {
        if (D.next) playEpisode(D.next);
      });
      play.style.visibility = 'hidden';
      acts.appendChild(play);
      get('Shows/NextUp', { SeriesId: item.Id, UserId: uid(), Limit: 1, Fields: 'Overview', EnableTotalRecordCount: false })
        .then(function (r) {
          var ep = (r.Items || [])[0];
          if (!ep) return get('Shows/' + item.Id + '/Episodes', { UserId: uid(), Limit: 1, Fields: 'Overview' })
            .then(function (e) { return (e.Items || [])[0]; });
          return ep;
        })
        .then(function (ep) {
          if (D.item !== item) return;                // a different page by now
          D.next = ep || null;
          if (!ep || !play.isConnected) return;
          var resume = ep.UserData && ep.UserData.PlaybackPositionTicks;
          play.querySelector('span').textContent = (resume ? 'Resume ' : 'Play ') + epCode(ep);
          play.style.visibility = '';
          if (D.wantSeason == null) showSeason(item, ep.SeasonId);
        }).catch(function () {});
    } else {
      var resumable = ud.PlaybackPositionTicks > 0;
      var main = detailsButton(resumable ? 'Resume' : 'Play', ICON_PLAY, 'is-main', function () {
        busy(main, true);
        pressJellyfin('.btnPlay', item.Id, function () { busy(main, false); });
      });
      if (resumable) main.appendChild(el('small', null, timeLeft(item)));
      acts.appendChild(main);
      if (resumable) acts.appendChild(detailsButton('Start over', ICON_BACK, null, function () {
        pressJellyfin('.btnReplay', item.Id);
      }));
      if (item.Type === 'BoxSet') acts.appendChild(detailsButton('Shuffle', ICON_SHUFFLE, null, function () {
        pressJellyfin('.btnShuffle', item.Id);
      }));
      if ((item.RemoteTrailers || []).length || item.LocalTrailerCount) acts.appendChild(detailsButton('Trailer', ICON_FILM, null, function () {
        pressJellyfin('.btnPlayTrailer', item.Id);
      }));
    }
    var seen = detailsButton(ud.Played ? 'Watched' : 'Mark watched', ICON_TICK, ud.Played ? 'is-on' : null, function () {
      busy(seen, true);
      var a = api(), was = !!(item.UserData || {}).Played;
      (was ? a.markUnplayed(uid(), item.Id) : a.markPlayed(uid(), item.Id, new Date()))
        .then(function (u) {
          item.UserData = Object.assign(item.UserData || {}, u || { Played: !was });
          if (!u) item.UserData.Played = !was;
          if (!was) item.UserData.PlaybackPositionTicks = 0;
          detailsActions(item, acts);
          if (item.Type === 'Series' && D.season) showSeason(item, D.season, true);
          var b = acts.querySelector('.nd-btn:last-of-type');
          if (b && (REMOTE.used || isTv())) b.focus();
        })
        .catch(function () { busy(seen, false); });
    });
    acts.appendChild(seen);
    if (item.Type === 'Episode' && item.SeriesId) {
      var show = el('a', 'nd-btn');
      show.innerHTML = ICON_TV + '<span>Go to show</span>';
      show.href = detailsHash({ Id: item.SeriesId });
      acts.appendChild(show);
    }
    shareButtons(acts, 'nd-btn nd-round');
  }

  function episodeCard(ep) {
    var a = el('a', 'nd-ep');
    a.href = detailsHash(ep);
    a.addEventListener('click', function (e) { e.preventDefault(); playEpisode(ep); });
    var pic = el('div', 'nd-epimg');
    var tag = (ep.ImageTags || {}).Primary;
    if (tag) setBg(pic, img(ep.Id, 'Primary', tag, 480));
    var ud = ep.UserData || {};
    if (ud.PlayedPercentage) { var p = el('div', 'nh-prog'); p.style.width = Math.min(100, ud.PlayedPercentage) + '%'; pic.appendChild(p); }
    else if (ud.Played) { var s = el('span', 'nd-seen'); s.innerHTML = ICON_TICK; pic.appendChild(s); }
    a.appendChild(pic);
    var t = el('div', 'nd-ept');
    t.appendChild(el('b', null, (ep.IndexNumber != null ? ep.IndexNumber + '. ' : '') + (ep.Name || '')));
    var sub = [];
    if (ep.RunTimeTicks) sub.push(runtime(ep.RunTimeTicks));
    if (ep.PremiereDate) sub.push(new Date(ep.PremiereDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }));
    if (sub.length) t.appendChild(el('i', null, sub.join(' • ')));
    if (ep.Overview) t.appendChild(el('p', null, ep.Overview));
    a.appendChild(t);
    a.title = ep.Name || '';
    return a;
  }

  function showSeason(item, seasonId, keepPlace) {
    var root = D.el;
    if (!root || !seasonId) return;
    D.season = seasonId; D.wantSeason = seasonId;
    root.querySelectorAll('.nd-seasons button').forEach(function (b) { b.classList.toggle('is-on', b.dataset.id === seasonId); });
    var track = root.querySelector('.nd-eps');
    if (!track) return;
    var seq = ++D.epSeq;
    get('Shows/' + seriesIdOf(item) + '/Episodes', { UserId: uid(), SeasonId: seasonId,
      Fields: 'Overview,PremiereDate', EnableImageTypes: 'Primary', ImageTypeLimit: 1 })
      .then(function (r) {
        if (seq !== D.epSeq) return;
        var x = track.scrollLeft;
        track.innerHTML = '';
        var eps = r.Items || [];
        if (!eps.length) track.appendChild(el('div', 'nd-note', 'No episodes in this season yet.'));
        eps.forEach(function (ep) { track.appendChild(episodeCard(ep)); });
        if (item.Type === 'Episode') {
          var me = track.querySelector('.nd-ep[href*="' + item.Id + '"]');
          if (me) me.classList.add('is-current');
        }
        if (keepPlace) track.scrollLeft = x;
        else {
          var n = D.next && track.querySelector('.nd-ep[href*="' + D.next.Id + '"]');
          if (n) track.scrollLeft = Math.max(0, n.offsetLeft - 40);
        }
      }).catch(function () {});
  }

  /* ---- NOW-style album page ---- */
  var ICON_SHUFFLE = '<svg viewBox="0 0 24 24"><path d="M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z"/></svg>';
  var ICON_MIX = '<svg viewBox="0 0 24 24"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>';

  function albumTrack(t, albumArtist, albumId) {
    var b = el('button', 'nd-track');
    b.type = 'button';
    b.appendChild(el('span', 'n', t.IndexNumber != null ? String(t.IndexNumber) : ''));
    var mid = el('span', 't');
    mid.appendChild(el('b', null, t.Name || ''));
    var artists = (t.Artists || []).join(', ');
    if (artists && artists !== albumArtist) mid.appendChild(el('i', null, artists));
    b.appendChild(mid);
    b.appendChild(el('span', 'd', t.RunTimeTicks ? clock(t.RunTimeTicks) : ''));
    /* add to a playlist: the dots, press and hold, right-click, or hold OK / Enter */
    b.setAttribute('data-song', t.Id);
    b.title = t.Name || '';
    var more = el('span', 'm', '\u22ef');
    more.setAttribute('aria-label', 'Add to playlist');
    more.addEventListener('click', function (e) { e.stopPropagation(); HOLD.a = b; playlistMenu(b); });
    b.appendChild(more);
    var key = { t: null, long: false, down: false };
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();                              // plays on release instead, so a long press can open the menu
      if (e.repeat || key.down) return;
      key.down = true; key.long = false;
      key.t = setTimeout(function () { key.long = true; HOLD.a = b; playlistMenu(b); }, 600);
    });
    b.addEventListener('keyup', function (e) {
      if (e.key !== 'Enter' || !key.down) return;
      key.down = false;
      clearTimeout(key.t);
      if (!key.long) b.click();
    });
    b.addEventListener('blur', function () { key.down = false; clearTimeout(key.t); });
    b.addEventListener('click', function () {
      busy(b, true);
      /* Jellyfin's own track list (hidden underneath) plays from that track */
      pressJellyfin('.listItem[data-id="' + t.Id + '"] .itemAction', albumId, function () { busy(b, false); });
    });
    return b;
  }

  function clock(ticks) {
    var sec = Math.round(ticks / 1e7), m = Math.floor(sec / 60), h = Math.floor(m / 60);
    var ss = ('0' + (sec % 60)).slice(-2);
    return h ? h + ':' + ('0' + (m % 60)).slice(-2) + ':' + ss : m + ':' + ss;
  }

  function albumBuild(item, root) {
    root.classList.add('is-album');
    var cover = (item.ImageTags || {}).Primary;
    var bg = el('div', 'nd-bg is-blur');
    if (cover) bg.style.backgroundImage = 'url("' + img(item.Id, 'Primary', cover, 300) + '")';
    root.appendChild(bg);
    /* phones: laid out like a film's page, with the cover across the top */
    if (cover) {
      var bd = el('div', 'nd-bg is-wide nd-artistbd');
      bd.style.backgroundImage = 'url("' + img(item.Id, 'Primary', cover, 1000) + '")';
      root.insertBefore(bd, root.firstChild);
      root.classList.add('has-bd');
    }

    var top = el('div', 'nd-album');
    if (cover) {
      var im = el('img', 'nd-cover');
      im.src = img(item.Id, 'Primary', cover, 600);
      im.alt = '';
      top.appendChild(im);
    } else top.appendChild(el('div', 'nd-cover is-empty', '♪'));

    var info = el('div', 'nd-info');
    info.appendChild(el('span', 'nd-kicker', 'Album'));
    info.appendChild(el('h1', 'nd-title', item.Name));
    var artist = (item.AlbumArtists || [])[0];
    var artistName = item.AlbumArtist || (artist && artist.Name) || '';
    if (artist && artist.Id) {
      var al = el('a', 'nd-artist', artistName);
      al.href = detailsHash(artist);
      info.appendChild(al);
    } else if (artistName) info.appendChild(el('div', 'nd-artist', artistName));
    var meta = el('div', 'nd-meta'), bits = [];
    if (item.ProductionYear) bits.push(String(item.ProductionYear));
    if (item.ChildCount) bits.push(item.ChildCount + (item.ChildCount === 1 ? ' track' : ' tracks'));
    if (item.RunTimeTicks) bits.push(runtime(item.RunTimeTicks));
    if ((item.Genres || []).length) bits.push(item.Genres.slice(0, 3).join(', '));
    bits.forEach(function (b, i) { if (i) meta.appendChild(el('span', 'nd-sep', '|')); meta.appendChild(el('span', null, b)); });
    info.appendChild(meta);

    var acts = el('div', 'nd-actions');
    var play = detailsButton('Play', ICON_PLAY, 'is-main', function () {
      busy(play, true); pressJellyfin('.btnPlay', item.Id, function () { busy(play, false); });
    });
    acts.appendChild(play);
    acts.appendChild(detailsButton('Shuffle', ICON_SHUFFLE, null, function () { pressJellyfin('.btnShuffle', item.Id); }));
    acts.appendChild(detailsButton('Instant Mix', ICON_MIX, null, function () { pressJellyfin('.btnInstantMix', item.Id); }));
    shareButtons(acts, 'nd-btn nd-round');
    info.appendChild(acts);
    top.appendChild(info);
    root.appendChild(top);

    var rows = el('div', 'nd-rows');
    var list = el('div', 'nd-tracks');
    rows.appendChild(list);
    var more = el('div');
    rows.appendChild(more);
    root.appendChild(rows);

    get('Users/' + uid() + '/Items', { ParentId: item.Id, SortBy: 'ParentIndexNumber,IndexNumber,SortName',
      Fields: 'ParentIndexNumber', EnableImages: false })
      .then(function (r) {
        var tracks = r.Items || [];
        var discs = {};
        tracks.forEach(function (t) { discs[t.ParentIndexNumber || 1] = 1; });
        var multi = Object.keys(discs).length > 1, disc = null;
        tracks.forEach(function (t) {
          if (multi && (t.ParentIndexNumber || 1) !== disc) {
            disc = t.ParentIndexNumber || 1;
            list.appendChild(el('div', 'nd-disc', 'Disc ' + disc));
          }
          list.appendChild(albumTrack(t, artistName, item.Id));
        });
        if (!tracks.length) list.appendChild(el('div', 'nd-note', 'No tracks found.'));
      }).catch(function () {});

    if (artist && artist.Id) {
      get('Users/' + uid() + '/Items', { AlbumArtistIds: artist.Id, IncludeItemTypes: 'MusicAlbum', Recursive: true,
        SortBy: 'ProductionYear,SortName', SortOrder: 'Descending', Limit: CONFIG.rowSize + 1, Fields: FIELDS,
        EnableImageTypes: 'Primary', ImageTypeLimit: 1 })
        .then(function (r) {
          var others = (r.Items || []).filter(function (a) { return a.Id !== item.Id; }).slice(0, CONFIG.rowSize);
          var sec = row(['More by ' + artistName], others, null, {});
          if (sec) more.replaceWith(sec);
        }).catch(function () {});
    }
    return root;
  }

  /* ---- NOW-style artist page ---- */
  function artistBuild(item, root) {
    root.classList.add('is-album');
    root.classList.add('is-artist');
    var pic = (item.ImageTags || {}).Primary, bd = (item.BackdropImageTags || [])[0];
    if (bd) root.classList.add('has-bd');
    var bg = el('div', bd ? 'nd-bg is-wide' : 'nd-bg is-blur');
    if (bd) bg.style.backgroundImage = 'url("' + img(item.Id, 'Backdrop', bd, screenWidth()) + '")';
    else if (pic) bg.style.backgroundImage = 'url("' + img(item.Id, 'Primary', pic, 300) + '")';
    root.appendChild(bg);

    var top = el('div', 'nd-album');
    if (pic) {
      var im = el('img', 'nd-cover is-round');
      im.src = img(item.Id, 'Primary', pic, 600);
      im.alt = '';
      top.appendChild(im);
    } else top.appendChild(el('div', 'nd-cover is-round is-empty', (item.Name || '?').charAt(0).toUpperCase()));

    var info = el('div', 'nd-info');
    info.appendChild(el('span', 'nd-kicker', 'Artist'));
    info.appendChild(el('h1', 'nd-title', item.Name));
    var meta = el('div', 'nd-meta');
    info.appendChild(meta);
    if (item.Overview) info.appendChild(el('p', 'nd-overview', item.Overview));
    var acts = el('div', 'nd-actions');
    var play = detailsButton('Play', ICON_PLAY, 'is-main', function () {
      busy(play, true); pressJellyfin('.btnPlay', item.Id, function () { busy(play, false); });
    });
    acts.appendChild(play);
    acts.appendChild(detailsButton('Shuffle', ICON_SHUFFLE, null, function () { pressJellyfin('.btnShuffle', item.Id); }));
    acts.appendChild(detailsButton('Instant Mix', ICON_MIX, null, function () { pressJellyfin('.btnInstantMix', item.Id); }));
    shareButtons(acts, 'nd-btn nd-round');
    info.appendChild(acts);
    top.appendChild(info);
    root.appendChild(top);

    var rows = el('div', 'nd-rows');
    var slot = el('div');
    rows.appendChild(slot);
    root.appendChild(rows);
    get('Users/' + uid() + '/Items', { AlbumArtistIds: item.Id, IncludeItemTypes: 'MusicAlbum', Recursive: true,
      SortBy: 'ProductionYear,SortName', SortOrder: 'Descending', Fields: FIELDS, EnableImageTypes: 'Primary', ImageTypeLimit: 1 })
      .then(function (r) {
        var albums = r.Items || [];
        var bits = [];
        if (albums.length) bits.push(albums.length + (albums.length === 1 ? ' album' : ' albums'));
        if ((item.Genres || []).length) bits.push(item.Genres.slice(0, 3).join(', '));
        bits.forEach(function (b, i) { if (i) meta.appendChild(el('span', 'nd-sep', '|')); meta.appendChild(el('span', null, b)); });
        var sec = row(['Albums'], albums, null, {});
        if (sec) slot.replaceWith(sec);
      }).catch(function () {});
    return root;
  }

  /* ---- NOW-style page for an actor, director or other crew: photo, dates,
     biography and everything in the library they're in ---- */
  function personDates(item) {
    var born = item.PremiereDate && new Date(item.PremiereDate), died = item.EndDate && new Date(item.EndDate);
    var say = function (d) { return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };
    if (!born || isNaN(born)) return died && !isNaN(died) ? 'Died ' + say(died) : '';
    var to = died && !isNaN(died) ? died : new Date();
    var age = to.getUTCFullYear() - born.getUTCFullYear();
    if (to.getUTCMonth() < born.getUTCMonth() || (to.getUTCMonth() === born.getUTCMonth() && to.getUTCDate() < born.getUTCDate())) age--;
    return to === died ? say(born) + ' – ' + say(died) + ' (aged ' + age + ')' : 'Born ' + say(born) + ' (age ' + age + ')';
  }

  function personBuild(item, root) {
    root.classList.add('is-album', 'is-artist', 'is-person');
    var pic = (item.ImageTags || {}).Primary;
    var bg = el('div', 'nd-bg is-blur');
    if (pic) bg.style.backgroundImage = 'url("' + img(item.Id, 'Primary', pic, 300) + '")';
    root.appendChild(bg);

    var top = el('div', 'nd-album');
    if (pic) {
      var im = el('img', 'nd-cover is-round');
      im.src = img(item.Id, 'Primary', pic, 600);
      im.alt = '';
      top.appendChild(im);
    } else top.appendChild(el('div', 'nd-cover is-round is-empty', (item.Name || '?').charAt(0).toUpperCase()));

    var info = el('div', 'nd-info');
    var kicker = el('span', 'nd-kicker', 'Cast & crew');
    info.appendChild(kicker);
    info.appendChild(el('h1', 'nd-title', item.Name));
    var meta = el('div', 'nd-meta');
    var say = function (b) { if (!b) return; if (meta.firstChild) meta.appendChild(el('span', 'nd-sep', '|')); meta.appendChild(el('span', null, b)); };
    say(personDates(item));
    say((item.ProductionLocations || [])[0]);
    info.appendChild(meta);
    if (item.Overview) {
      var ov = el('p', 'nd-overview', item.Overview);
      var more = el('button', 'nd-more', 'Read more');
      more.type = 'button';
      more.hidden = true;                            // only when there's more to read
      more.addEventListener('click', function () { ov.click(); });   // a tap on the words does the same
      ov.addEventListener('click', function () {
        setTimeout(function () { more.textContent = ov.classList.contains('is-open') ? 'Show less' : 'Read more'; }, 0);
      });
      new ResizeObserver(function () {               // checked again when the screen is turned or resized
        if (!ov.classList.contains('is-open')) more.hidden = ov.scrollHeight <= ov.clientHeight + 2;
      }).observe(ov);
      info.appendChild(ov);
      info.appendChild(more);
    }
    top.appendChild(info);
    root.appendChild(top);

    var rows = el('div', 'nd-rows');
    root.appendChild(rows);
    var list = function (types, limit) {
      return get('Users/' + uid() + '/Items', { PersonIds: item.Id, IncludeItemTypes: types, Recursive: true, Limit: limit,
        SortBy: 'PremiereDate,ProductionYear,SortName', SortOrder: 'Descending', Fields: FIELDS + ',BackdropImageTags',
        EnableImageTypes: IMAGES, ImageTypeLimit: 1 });
    };
    Promise.all([list('Movie,Series,MusicAlbum', 300), list('Episode', CONFIG.rowSize)]).then(function (rs) {
      var all = rs[0].Items || [], eps = rs[1].Items || [];
      var of = function (t) { return all.filter(function (x) { return x.Type === t; }); };
      var films = of('Movie'), shows = of('Series'), albums = of('MusicAlbum');
      if (films.length) say(films.length + (films.length === 1 ? ' movie' : ' movies'));
      if (shows.length) say(shows.length + (shows.length === 1 ? ' show' : ' shows'));
      [row(['Movies'], films, null, { size: 'poster' }), row(['Shows'], shows, null, { size: 'poster' }),
       row(['Episodes'], eps, null, { size: 'episodes' }), row(['Albums'], albums, null, {})].forEach(function (x) { if (x) rows.appendChild(x); });
      if (!rows.firstChild) rows.appendChild(el('div', 'nd-note', 'Nothing with ' + item.Name + ' in your library yet.'));
      /* computers and tablets: the picture from their best-rated title */
      var best = films.concat(shows).filter(function (x) { return (x.BackdropImageTags || []).length; })
        .sort(function (a, b) { return (b.CommunityRating || 0) - (a.CommunityRating || 0); })[0];
      if (best) {
        var wide = el('div', 'nd-bg is-wide');
        wide.style.backgroundImage = 'url("' + img(best.Id, 'Backdrop', best.BackdropImageTags[0], screenWidth()) + '")';
        bg.after(wide);
      }
    }).catch(function () { rows.appendChild(el('div', 'nd-note', 'Couldn’t load their titles. Try again in a moment.')); });
    /* what they do: Actor if they act in anything here, otherwise their job on the newest title */
    get('Users/' + uid() + '/Items', { PersonIds: item.Id, PersonTypes: 'Actor,GuestStar', Recursive: true, Limit: 1, EnableImages: false })
      .then(function (r) {
        if ((r.Items || []).length) { kicker.textContent = 'Actor'; return; }
        return get('Users/' + uid() + '/Items', { PersonIds: item.Id, Recursive: true, Limit: 1, SortBy: 'PremiereDate',
          SortOrder: 'Descending', Fields: 'People', EnableImages: false }).then(function (x) {
            var me = (((x.Items || [])[0] || {}).People || []).filter(function (p) { return p.Id === item.Id && p.Type && p.Type !== 'Unknown'; })[0];
            if (me) kicker.textContent = me.Type.replace(/([a-z])([A-Z])/g, '$1 $2');
          });
      }).catch(function () {});
    return root;
  }

  function detailsBuild(item) {
    var root = el('div');
    root.id = DID;
    root.addEventListener('scroll', function () { if (!wholePage()) D.scrollY = root.scrollTop; }, { passive: true });
    if (item.Type === 'MusicAlbum') return albumBuild(item, root);
    if (item.Type === 'MusicArtist') return artistBuild(item, root);
    if (item.Type === 'Person') return personBuild(item, root);
    var bg = el('div', 'nd-bg');
    var bt = (item.BackdropImageTags || [])[0], bid = item.Id, btype = 'Backdrop';
    if (item.Type === 'Episode') {                  // the show's big picture; the episode still if there isn't one
      if (item.ParentBackdropItemId && (item.ParentBackdropImageTags || []).length) { bid = item.ParentBackdropItemId; bt = item.ParentBackdropImageTags[0]; }
      else if (!bt && (item.ImageTags || {}).Primary) { bt = item.ImageTags.Primary; btype = 'Primary'; }
      D.next = item; D.wantSeason = item.SeasonId || null;
    }
    if (bt) bg.style.backgroundImage = 'url("' + img(bid, btype, bt, screenWidth()) + '")';
    root.appendChild(bg);
    var top = el('div', 'nd-top');
    top.appendChild(detailsInfo(item));
    root.appendChild(top);

    var rows = el('div', 'nd-rows');
    if (item.Type === 'Series' || (item.Type === 'Episode' && item.SeriesId)) {
      var sec = el('section', 'nh-row');
      var head = el('div', 'nh-rowhead');
      head.appendChild(el('span', 'is-on', 'Episodes'));
      sec.appendChild(head);
      var tabs = el('div', 'nd-seasons');
      sec.appendChild(tabs);
      sec.appendChild(el('div', 'nd-eps'));
      rows.appendChild(sec);
      get('Shows/' + seriesIdOf(item) + '/Seasons', { UserId: uid(), EnableImages: false }).then(function (r) {
        var seasons = r.Items || [];
        seasons.forEach(function (s) {
          var b = el('button', null, s.Name);
          b.type = 'button';
          b.dataset.id = s.Id;
          b.addEventListener('click', function () { showSeason(item, s.Id); });
          tabs.appendChild(b);
        });
        if (!seasons.length) sec.querySelector('.nd-eps').appendChild(el('div', 'nd-note', 'No episodes yet.'));
        /* the next episode's season once that's known; the first season if it's slow */
        setTimeout(function () { if (D.wantSeason == null && seasons[0]) showSeason(item, seasons[0].Id); }, D.next === undefined ? 700 : 0);
        if (D.wantSeason) showSeason(item, D.wantSeason);
      }).catch(function () {});
    }
    if (item.Type === 'BoxSet') {
      collectionRows(item, rows, bg, !bt);
      root.appendChild(rows);
      return root;
    }
    var cast = (item.People || []).filter(function (p) { return p.Type === 'Actor'; }).slice(0, CONFIG.rowSize);
    if (cast.length) {
      var cr = el('section', 'nh-row');
      var ch = el('div', 'nh-rowhead'); ch.appendChild(el('span', 'is-on', 'Cast'));
      cr.appendChild(ch);
      var ct = el('div', 'nh-track');
      cast.forEach(function (p) {
        var t = personTile(p);
        if (p.Role) t.querySelector('.nh-t').appendChild(el('i', null, p.Role));
        ct.appendChild(t);
      });
      cr.appendChild(ct);
      rows.appendChild(cr);
    }
    var simSlot = el('div');
    rows.appendChild(simSlot);
    get('Items/' + (item.Type === 'Episode' && item.SeriesId ? item.SeriesId : item.Id) + '/Similar', { UserId: uid(), Limit: CONFIG.rowSize, Fields: FIELDS, EnableImageTypes: IMAGES, ImageTypeLimit: 1 })
      .then(function (r) {
        var sim = row(['More Like This'], r.Items || [], null, { size: 'poster' });
        if (sim) simSlot.replaceWith(sim);
      }).catch(function () {});
    root.appendChild(rows);
    return root;
  }

  /* a collection's films, oldest first, as a grid of posters */
  function collectionRows(item, rows, bg, needBg) {
    var sec = el('section', 'nh-row nh-row--poster nd-coll');
    var head = el('div', 'nh-rowhead');
    head.appendChild(el('span', 'is-on', 'In this collection'));
    sec.appendChild(head);
    var grid = el('div', 'nh-track nd-grid');
    sec.appendChild(grid);
    rows.appendChild(sec);
    get('Users/' + uid() + '/Items', { ParentId: item.Id, SortBy: 'ProductionYear,PremiereDate,SortName', SortOrder: 'Ascending',
      Fields: FIELDS + ',BackdropImageTags', EnableImageTypes: 'Primary,Backdrop,Thumb', ImageTypeLimit: 1 })
      .then(function (r) {
        var films = r.Items || [];
        if (!films.length) { grid.appendChild(el('div', 'nd-note', 'Nothing in this collection yet.')); return; }
        films.forEach(function (f) { grid.appendChild(tile(f, 'poster')); });
        /* year range in the line under the title */
        var ys = films.map(function (f) { return f.ProductionYear; }).filter(Boolean);
        var yrs = D.el && D.el.querySelector('.nd-years');
        if (yrs && ys.length) {
          var lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys);
          yrs.textContent = lo === hi ? String(lo) : lo + '–' + hi;
          yrs.style.display = '';
          if (yrs.previousSibling) yrs.previousSibling.style.display = '';
        }
        /* no picture of its own: use the newest film's */
        if (needBg) {
          var f = films.slice().reverse().filter(function (x) { return (x.BackdropImageTags || []).length; })[0];
          if (f) bg.style.backgroundImage = 'url("' + img(f.Id, 'Backdrop', f.BackdropImageTags[0], screenWidth()) + '")';
        }
      }).catch(function () {});
  }

  /* film/show details, fetched early when a tile is pointed at or selected,
     so the page is usually ready by the time it opens */
  var PREFETCH = {};
  function fullItem(id) {
    var c = PREFETCH[id];
    delete PREFETCH[id];
    if (c && Date.now() - c.at < 60000) return c.p.catch(function () { return get('Users/' + uid() + '/Items/' + id); });
    return get('Users/' + uid() + '/Items/' + id);
  }
  function prefetchFrom(e) {
    var a = e.target && e.target.closest && e.target.closest('a[href^="#/details?id="]');
    if (!a || !CONFIG.replaceDetails || !uid()) return;
    var id = new URLSearchParams(a.getAttribute('href').split('?')[1]).get('id');
    if (!id || !TAKE[TYPES[id]] || PREFETCH[id] || D.id === id) return;
    var keys = Object.keys(PREFETCH);
    if (keys.length > 12) delete PREFETCH[keys[0]];
    PREFETCH[id] = { at: Date.now(), p: get('Users/' + uid() + '/Items/' + id) };
    PREFETCH[id].p.then(function (item) {         // warm the browser's cache with the big picture too
      var bt = (item.BackdropImageTags || [])[0];
      if (bt) new Image().src = img(item.Id, 'Backdrop', bt, screenWidth());
    }).catch(function () { delete PREFETCH[id]; });
  }
  var prefetchT = null;
  function prefetchSoon(e) {                         // only once a tile has been settled on for a moment
    clearTimeout(prefetchT);
    prefetchT = setTimeout(function () { prefetchFrom(e); }, 180);
  }
  document.addEventListener('pointerover', prefetchSoon, { passive: true });
  document.addEventListener('focusin', prefetchSoon);

  /* D.scrollY is how far the film/show page is scrolled, kept up to date as
     you go (leaving can move the page before we notice). It scrolls in its
     own box, or on phones as the whole page */
  function detailsGo(y) { if (wholePage()) window.scrollTo(0, y || 0); else D.el.scrollTop = y || 0; }
  window.addEventListener('scroll', function () {
    if (!D.el || !D.el.isConnected || !wholePage() || location.hash.indexOf(D.id) < 0) return;
    D.scrollY = window.scrollY;
  }, { passive: true });

  function detailsHide() {
    if (D.el && D.el.isConnected) D.el.remove();
    document.documentElement.classList.remove('nd-on', 'nd-wait');
  }

  /* the last few film/show pages, kept so Back to one is instant and
     returns to the same tile */
  var DCACHE = {};
  function stashPage() {
    if (!D.el || !D.id) return;
    DCACHE[D.id] = { el: D.el, item: D.item, lastFocus: D.lastFocus, next: D.next, season: D.season,
                     wantSeason: D.wantSeason, user: D.user, scrollY: D.scrollY || 0, at: Date.now() };
    var keys = Object.keys(DCACHE);
    if (keys.length > 4) delete DCACHE[keys[0]];
  }
  function unstashPage(id) {
    var c = DCACHE[id];
    delete DCACHE[id];
    if (!c || c.user !== uid() || Date.now() - c.at > 600000) return false;
    D.el = c.el; D.item = c.item; D.lastFocus = c.lastFocus; D.next = c.next; D.season = c.season;
    D.wantSeason = c.wantSeason; D.user = c.user; D.scrollY = c.scrollY; D.id = id; D.epSeq = (D.epSeq || 0) + 1;
    return true;
  }

  function detailsCheck() {
    var id = detailsTarget(), h = document.documentElement.classList;
    /* an episode opened only to play it: Back from the video goes straight
       past its Jellyfin page to the show */
    if (D.autoEp) {
      if (/^#\/video/.test(location.hash)) D.autoEpSeen = true;
      else if (id === D.autoEp) {
        if (D.autoEpSeen) { D.autoEp = null; history.back(); return; }
      } else D.autoEp = null;
    }
    if (!id || !uid()) { detailsHide(); if (!id) D.skip = null; return; }
    if (D.skip === id) { detailsHide(); return; }
    if (D.id === id && D.user === uid()) {          // ours already (or still loading)
      if (D.el && !D.el.isConnected) {               // back from playback or another page
        document.body.appendChild(D.el);
        rowsBack(D.el);
        detailsGo(D.scrollY);
        h.add('nd-on');
        restoreFocus(D.lastFocus, D.el);
        detailsRefresh(id);
        /* Jellyfin saves where you stopped a moment after the player closes */
        setTimeout(function () { if (D.id === id && D.el && D.el.isConnected) detailsRefresh(id); }, 2500);
      }
      return;
    }
    var known = TYPES[id];
    if (known && !TAKE[known]) { D.skip = id; detailsHide(); return; }
    addStyles(); addDetailsStyles();
    if (D.el) { D.el.remove(); stashPage(); }
    if (unstashPage(id)) {                          // seen a moment ago: show it again at once
      D.seq++;
      document.body.appendChild(D.el);
      rowsBack(D.el);
      detailsGo(D.scrollY);                           // back where you were on it
      h.remove('nd-wait');
      h.add('nd-on');
      restoreFocus(D.lastFocus, D.el);
      detailsRefresh(id);
      return;
    }
    D.user = uid(); D.scrollY = 0;
    D.el = null; D.id = id; D.item = null; D.lastFocus = null; D.next = undefined;
    D.season = null; D.wantSeason = null; D.epSeq = 0;
    var seq = ++D.seq;
    h.remove('nd-on');
    h.add('nd-wait');                               // hide Jellyfin's page while we find out what this is
    var giveUp = setTimeout(function () { if (D.seq === seq && !D.el) h.remove('nd-wait'); }, 3000);
    /* a quick look at just the type, so people, episodes and albums show
       Jellyfin's own page straight away (the full lookup can be slow) */
    get('Users/' + uid() + '/Items', { Ids: id, Fields: '', EnableImages: false, EnableUserData: false })
      .then(function (r) {
        var t = ((r.Items || [])[0] || {}).Type;
        if (!t || D.seq !== seq || D.el) return;
        TYPES[id] = t;
        if (!TAKE[t]) { clearTimeout(giveUp); D.skip = id; D.id = null; D.seq++; h.remove('nd-wait'); }
      }).catch(function () {});
    fullItem(id).then(function (item) {
      clearTimeout(giveUp);
      if (D.seq !== seq || detailsTarget() !== id) return;
      TYPES[id] = item.Type;
      if (!TAKE[item.Type]) { D.skip = id; D.id = null; h.remove('nd-wait'); return; }
      D.item = item;
      D.el = detailsBuild(item);
      document.body.appendChild(D.el);
      if (wholePage()) window.scrollTo(0, 0);      // a new page starts at the top
      h.remove('nd-wait');
      h.add('nd-on');
      restoreFocus(null, D.el);
    }).catch(function (e) {
      console.warn('[now-details]', e);
      if (D.seq === seq) { D.skip = id; D.id = null; h.remove('nd-wait'); }
    });
  }

  /* after playback: fresh resume point / watched state */
  function detailsRefresh(id) {
    get('Users/' + uid() + '/Items/' + id).then(function (item) {
      if (D.id !== id || !D.el) return;
      D.item = item;
      var acts = D.el.querySelector('.nd-actions');
      var had = acts && acts.contains(document.activeElement);
      if (acts && item.Type !== 'MusicAlbum' && item.Type !== 'MusicArtist' && item.Type !== 'Person') detailsActions(item, acts);
      if (had && (REMOTE.used || isTv())) { var b = acts.querySelector('.nd-btn'); if (b) b.focus(); }
      if (item.Type === 'Series' && D.season) showSeason(item, D.season, true);
    }).catch(function () {});
  }

  /* ------------------------------------------------------------------ */
  /* NOW-style Settings page (the cog). Each choice opens Jellyfin's    */
  /* own settings screen for it, so nothing about settings changes.     */
  /* ------------------------------------------------------------------ */
  var STID = 'now-settings';
  var ST = { el: null, user: null, lastFocus: null, loading: false, outT: null };
  var SICON = {
    profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4z',
    quick: 'M4 6h18V4H4c-1.1 0-2 .9-2 2v11H0v3h14v-3H4V6zm19 2h-6c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h6c.55 0 1-.45 1-1V9c0-.55-.45-1-1-1zm-1 9h-4v-7h4v7z',
    remote: 'M15 9H9c-.55 0-1 .45-1 1v12c0 .55.45 1 1 1h6c.55 0 1-.45 1-1V10c0-.55-.45-1-1-1zm-3 6c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zM7.05 6.05l1.41 1.41a5 5 0 0 1 7.08 0l1.41-1.41a7 7 0 0 0-9.9 0zM12 1C8.96 1 6.21 2.23 4.22 4.22l1.41 1.41a9 9 0 0 1 12.73 0l1.41-1.41A10.96 10.96 0 0 0 12 1z',
    display: 'M21 3H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 14H3V5h18v12z',
    home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
    playback: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 14.5v-9l6 4.5-6 4.5z',
    subtitles: 'M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zM4 12h4v2H4v-2zm10 6H4v-2h10v2zm6 0h-4v-2h4v2zm0-4H10v-2h10v2z',
    controls: 'M20 5H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-9 3h2v2h-2V8zm0 3h2v2h-2v-2zM8 8h2v2H8V8zm0 3h2v2H8v-2zm-1 2H5v-2h2v2zm0-3H5V8h2v2zm9 7H8v-2h8v2zm0-4h-2v-2h2v2zm0-3h-2V8h2v2zm3 3h-2v-2h2v2zm0-3h-2V8h2v2z',
    dashboard: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
    metadata: 'M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58s1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41s-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z',
    maint: 'M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z',
    cards: 'M20 4H4c-1.11 0-2 .89-2 2v12c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4V6h16v12zM6 10h2v2H6zm0 4h8v2H6zm4-4h8v2h-8z',
    family: 'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z',
    opts: 'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z',
    update: 'M21 10.12h-6.78l2.74-2.82c-2.73-2.7-7.15-2.8-9.88-.1a6.875 6.875 0 0 0 0 9.79 7.02 7.02 0 0 0 9.88 0C18.32 15.65 19 14.08 19 12.1h2c0 1.98-.88 4.55-2.64 6.29-3.51 3.48-9.21 3.48-12.72 0-3.5-3.47-3.53-9.11-.02-12.58a8.987 8.987 0 0 1 12.65 0L21 3v7.12zM12.5 8v4.25l3.5 2.08-.72 1.21L11 13V8h1.5z',
    signout: 'M10.09 15.59 11.5 17l5-5-5-5-1.41 1.41L12.67 11H3v2h9.67l-2.58 2.59zM19 3H5a2 2 0 0 0-2 2v4h2V5h14v14H5v-4H3v4a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z'
  };
  /* settings shown on the right of the list (the rest open full screen) */
  var EMBED = /^#\/(userprofile|quickconnect|mypreferences(display|home|playback|subtitles|controls))(\?|$)/;
  function routeOf(h) { return (h || '').split('?')[0]; }
  /* whose settings: the signed-in user, or another user an admin opened
     from the Dashboard ("Edit this user's profile...", ?userId=...) */
  function stUid() {
    var m = /[?&]userId=([0-9a-f-]{32,36})(&|$)/i.exec(location.hash || '');
    return (m && m[1].replace(/-/g, '').toLowerCase()) || uid();
  }
  function stOther() { var me = uid(); return !!me && stUid() !== String(me).replace(/-/g, '').toLowerCase(); }

  function svgIcon(k, cls) {
    if (k === 'jellynow') k = 'update';
    return '<svg viewBox="0 0 24 24"' + (cls ? ' class="' + cls + '"' : '') + '><path d="' + SICON[k] + '"/></svg>';
  }

  function settingsList(admin, other) {
    var q = '?userId=' + encodeURIComponent(other ? other.Id : uid());
    if (other) return [
      { sec: other.Name + '’s account' },
      { k: 'profile', name: 'Profile', href: '#/userprofile' + q, text: other.Name + '’s name, picture and password.' },
      { sec: other.Name + '’s preferences' },
      { k: 'playback', name: 'Playback', href: '#/mypreferencesplayback' + q, text: 'Picture quality at home and away, audio language, the next-episode countdown, and skipping intros.' },
      { k: 'subtitles', name: 'Subtitles', href: '#/mypreferencessubtitles' + q, text: 'Subtitle language, when they appear, and their size and style.' },
      { k: 'display', name: 'Display', href: '#/mypreferencesdisplay' + q, text: 'Language, date format, screensaver, backdrops and theme songs.' },
      { k: 'home', name: 'Home', href: '#/mypreferenceshome' + q, text: 'Jellyfin’s own home screen sections. The NOW home screen has its own rows, which an admin sets under Options.' },
      { k: 'controls', name: 'Controls', href: '#/mypreferencescontrols' + q, text: 'Keyboard and remote shortcuts.' },
      { sec: ' ' },
      { k: 'dashboard', name: 'Back to ' + other.Name + ' in Dashboard', href: '#/dashboard/users/' + encodeURIComponent(other.Id) + '/profile',
        text: 'Permissions, library access, parental control and password for ' + other.Name + '.' }
    ];
    var list = [
      { sec: 'Your account' },
      { k: 'profile', name: 'Profile', href: '#/userprofile' + q, text: 'Your name, picture and password.' },
      { k: 'quick', name: 'Quick Connect', href: '#/quickconnect' + q, text: 'Sign in on a TV or phone by typing a short code here, instead of your password there.' },
      { k: 'remote', name: 'Remote Control', href: '#/queue', text: 'Control what’s playing on another device signed in to this server.' },
      { sec: 'Watching' },
      { k: 'playback', name: 'Playback', href: '#/mypreferencesplayback' + q, text: 'Picture quality at home and away, audio language, the next-episode countdown, and skipping intros.' },
      { k: 'subtitles', name: 'Subtitles', href: '#/mypreferencessubtitles' + q, text: 'Subtitle language, when they appear, and their size and style.' },
      { k: 'display', name: 'Display', href: '#/mypreferencesdisplay' + q, text: 'Language, date format, screensaver, backdrops and theme songs.' },
      { k: 'home', name: 'Home', href: '#/mypreferenceshome' + q, text: 'Jellyfin’s own home screen sections. The NOW home screen has its own rows, which an admin sets under Options.' },
      { k: 'controls', name: 'Controls', href: '#/mypreferencescontrols' + q, text: 'Keyboard and remote shortcuts.' }
    ];
    if (admin) list.push(
      { sec: 'Server' },
      { k: 'dashboard', name: 'Dashboard', href: '#/dashboard', text: 'Users, libraries, transcoding, plugins and scheduled tasks.' },
      { k: 'metadata', name: 'Metadata Manager', href: '#/metadata', text: 'Fix titles, artwork and details for anything in your libraries.' }
    );
    list.push({ sec: 'JellyNow' },
      { k: 'family', name: 'Family safe', toggle: true,
        text: 'On: the banner only shows films and shows rated 15 or under. Off: anything can show there, adult titles included. Just for you, on every device.' });
    if (admin) list.push({ k: 'opts', name: 'Options',
      text: 'Choose the home screen’s rows, what the banner shows, the menu and more, for everyone.' });
    if (admin) list.push({ k: 'cards', name: 'Library cards',
      text: 'Give people a library card that runs out on a date, and renew it when they ask.' });
    if (admin) list.push({ k: 'maint', name: 'Maintenance',
      text: 'Warn everyone about planned downtime with a notice along the bottom of every page.' });
    list.push({ k: 'jellynow', name: 'Updates', text: '' });
    list.push({ sec: ' ' }, { k: 'signout', name: 'Sign Out', text: 'Sign out of Jellyfin on this device.', out: true });
    return list;
  }

  function addSettingsStyles() {
    if (document.getElementById(STID + '-style')) return;
    var css = `
html.nst-on body{overflow:hidden !important;}
html.nst-on .skinBody .mainAnimatedPage:not(.hide){visibility:hidden !important;}
#${STID}{position:fixed;inset:0;z-index:5;display:flex;padding-top:calc(64px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));box-sizing:border-box;
  background:var(--now-page-bg,var(--now-bg,#0b1315));color:#fff;overflow:hidden;}
#${STID} .nst-bg{position:absolute;inset:-60px;background:transparent center/cover no-repeat;
  filter:blur(40px) brightness(.32) saturate(1.2);opacity:0;transition:opacity .6s ease;}
#${STID} .nst-bg.is-on{opacity:1;}
/* plain: NOW's background with a soft teal glow, no picture, no fades (quicker on TVs) */
html.nst-plain #${STID}{background:var(--now-page-bg,var(--now-bg,#0b1315));}
html.nst-plain #${STID} .nst-bg{display:none;}
html.nst-plain #${STID} .nst-item{transition:none;}
html.nst-plain .nst-peek{transition:none;background:rgba(11,19,21,.96);}
#${STID} .nst-left{position:relative;z-index:2;width:min(42%,560px);padding:.6em 0 3em 3.3%;box-sizing:border-box;
  overflow-y:auto;scrollbar-width:none;}
#${STID} .nst-left::-webkit-scrollbar{display:none;}
#${STID} .nst-h{font-size:clamp(1.8rem,3vw,2.4rem);font-weight:300;letter-spacing:.02em;text-transform:uppercase;margin:.3em 0 .7em;}
#${STID} .nst-user{display:flex;align-items:center;gap:1em;margin:0 0 .6em;}
#${STID} .nst-avatar{flex:0 0 auto;width:60px;height:60px;border-radius:50%;background:#1b282c center/cover no-repeat;
  display:flex;align-items:center;justify-content:center;font-size:1.5rem;font-weight:300;color:rgba(255,255,255,.7);}
#${STID} .nst-user b{display:block;font-size:1.15rem;font-weight:600;}
#${STID} .nst-user small{font-size:.85rem;color:rgba(255,255,255,.55);}
#${STID} .nst-sec{font-size:.72rem;font-weight:700;letter-spacing:.09em;text-transform:uppercase;
  color:rgba(255,255,255,.45);margin:1.3em 0 .45em;min-height:.5em;}
#${STID} .nst-item{display:flex;align-items:center;gap:.95em;padding:.85em 1.1em;margin:0 1.6em 3px 0;border-radius:10px;
  color:#fff;text-decoration:none;background:rgba(27,40,44,.6);outline:none;cursor:pointer;
  border:0;width:calc(100% - 1.6em);box-sizing:border-box;font:inherit;text-align:left;scroll-margin:24px 0;transition:background .12s;}
#${STID} .nst-item svg{flex:0 0 auto;width:1.35em;height:1.35em;fill:currentColor;opacity:.8;}
#${STID} .nst-item span{flex:1;font-size:1rem;}
#${STID} .nst-item::after{content:"\\203A";font-size:1.4rem;line-height:1;opacity:.35;}
#${STID} .nst-item:hover,#${STID} .nst-item.is-sel{background:rgba(255,255,255,.13);}
#${STID} .nst-item:focus-visible{box-shadow:inset 0 0 0 3px var(--now-focus,#19a7a3);}
#${STID} .nst-item.is-sel{box-shadow:inset 3px 0 0 var(--now-focus,#19a7a3);}
#${STID} .nst-item.is-sel:focus-visible{box-shadow:inset 0 0 0 3px var(--now-focus,#19a7a3);}
#${STID} .nst-item.is-out::after{content:none;}
#${STID} .nst-item.is-toggle::after{content:none;}
#${STID} .nst-switch{position:relative;flex:0 0 auto;width:2.6em;height:1.45em;border-radius:1em;background:rgba(255,255,255,.25);transition:background .15s;}
#${STID} .nst-switch::before{content:"";position:absolute;top:.15em;left:.15em;width:1.15em;height:1.15em;border-radius:50%;background:#fff;transition:transform .15s;}
#${STID} .nst-item.is-on .nst-switch{background:var(--now-focus,#19a7a3);}
#${STID} .nst-item.is-on .nst-switch::before{transform:translateX(1.15em);}
#${STID} .nst-item.is-confirm{background:#8c2a2a;}
#${STID} .nst-right{position:relative;z-index:2;flex:1;display:flex;align-items:safe flex-end;padding:1.5em 6% 12vh 5%;min-width:0;
  overflow-y:auto;scrollbar-width:none;}
#${STID} .nst-right::-webkit-scrollbar{display:none;}
#${STID} .nst-panel{max-width:560px;}
#${STID} .nst-panel .nst-big{display:block;width:88px;height:88px;fill:var(--now-focus,#19a7a3);margin-bottom:.7em;}
#${STID} .nst-panel .nst-avatar{width:120px;height:120px;font-size:2.8rem;margin-bottom:.8em;}
#${STID} .nst-panel h2{font-size:clamp(1.9rem,3.2vw,2.8rem);font-weight:300;letter-spacing:.02em;text-transform:uppercase;
  line-height:1.05;margin:0 0 .35em;}
#${STID} .nst-panel p{font-size:1.05rem;line-height:1.5;color:rgba(255,255,255,.85);margin:0;}
#${STID} .nst-panel .nst-big.is-small{width:56px;height:56px;}
#${STID} .nst-pill{font-size:.72rem;color:rgba(255,255,255,.5);margin-left:.4em;}
#${STID} .nst-pill.is-new{color:#fff;background:var(--now-focus,#19a7a3);border-radius:999px;padding:.15em .5em;font-weight:700;}
#${STID} .nst-status{font-size:1.15rem !important;color:#fff !important;margin:0 0 .6em !important;}
#${STID} .nst-news{margin:.2em 0 1em;padding-left:1.1em;color:rgba(255,255,255,.8);font-size:.92rem;line-height:1.45;}
#${STID} .nst-news .nst-more{list-style:none;margin-left:-1.1em;color:rgba(255,255,255,.5);}
#${STID} .nst-small{font-size:.82rem !important;color:rgba(255,255,255,.55) !important;margin:.8em 0 .4em !important;}
#${STID} .nst-cmd{display:block;font:.8rem/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:rgba(0,0,0,.45);
  border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:.7em .9em;word-break:break-all;user-select:all;color:#e8f6f5;}
#${STID} .nst-acts{display:flex;gap:.7em;margin-top:1em;}
#${STID} .nst-btn{height:2.6em;padding:0 1.2em;border:0;border-radius:999px;background:rgba(255,255,255,.14);color:#fff;
  font:inherit;font-size:.92rem;font-weight:600;cursor:pointer;outline:none;}
#${STID} .nst-btn:hover{background:rgba(255,255,255,.24);}
#${STID} .nst-btn.is-main{background:#fff;color:#0b1315;}
#${STID} .nst-btn:focus-visible{box-shadow:0 0 0 3px var(--now-focus,#19a7a3);}
/* with a setting open: pointing at another one shows what it is over the form */
.nst-peek{position:fixed;top:calc(64px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));bottom:0;right:0;left:min(42%,560px);z-index:7;pointer-events:none;
  display:flex;align-items:flex-end;padding:0 6% 14vh 2.2em;box-sizing:border-box;
  background:linear-gradient(90deg,rgba(11,19,21,.94),rgba(11,19,21,.86));opacity:0;transition:opacity .15s ease;}
.nst-peek.is-on{opacity:1;}
.nst-peek .nst-panel{max-width:560px;color:#fff;}
.nst-peek .nst-big{display:block;width:88px;height:88px;fill:var(--now-focus,#19a7a3);margin-bottom:.7em;}
.nst-peek .nst-avatar{width:120px;height:120px;border-radius:50%;background:#1b282c center/cover no-repeat;display:flex;
  align-items:center;justify-content:center;font-size:2.8rem;font-weight:300;color:rgba(255,255,255,.7);margin-bottom:.8em;}
.nst-peek h2{font-size:clamp(1.9rem,3.2vw,2.8rem);font-weight:300;letter-spacing:.02em;text-transform:uppercase;line-height:1.05;margin:0 0 .35em;}
.nst-peek p{font-size:1.05rem;line-height:1.5;color:rgba(255,255,255,.85);margin:0 0 .8em;}
.nst-peek .nst-hint{font-size:.8rem;color:rgba(255,255,255,.5);letter-spacing:.04em;}
@media (max-width:800px){.nst-peek{display:none;}}
#${STID} .nst-foot{position:absolute;right:6%;bottom:3.5vh;font-size:.8rem;color:rgba(255,255,255,.4);}
@media (max-width:800px){#${STID} .nst-foot{display:none;}}
/* Remote Control (steering another device) is for phones; bigger screens don't need it */
@media (min-width:801px){#${STID} .nst-item[data-k="remote"]{display:none;}}   /* no room on phones; Updates shows the version */
/* a setting chosen: the list stays on the left, Jellyfin's own form for it
   sits on the right, restyled to match */
html.nst-side body{overflow:auto !important;}
html.nst-side #${STID}{pointer-events:none;}
html.nst-side #${STID} .nst-left{pointer-events:auto;}
html.nst-side #${STID} .nst-right,html.nst-side #${STID} .nst-foot{display:none;}
html.nst-side .skinBody .page:not(.hide){visibility:visible !important;z-index:6;position:relative !important;
  left:0 !important;right:auto !important;margin-left:min(42%,560px) !important;width:auto !important;background:none !important;}
html.nst-side .page:not(.hide) .settingsContainer,
html.nst-side .page:not(.hide) > .padded-left{max-width:820px;padding:1.1em clamp(48px,6vw,120px) 5em 2.2em !important;margin:0 !important;
  box-sizing:border-box;color:#fff;}
html.nst-side .page:not(.hide) .readOnlyContent{max-width:none !important;}
html.nst-side .nst-pagehead{font-size:clamp(1.8rem,3vw,2.4rem);font-weight:300;letter-spacing:.02em;text-transform:uppercase;
  margin:.3em 0 .4em;color:#fff;}
html.nst-side .page:not(.hide) .sectionTitle{font-size:.74rem !important;font-weight:700 !important;
  letter-spacing:.09em;text-transform:uppercase;color:rgba(255,255,255,.5) !important;margin:1.8em 0 .9em !important;}
html.nst-side .page:not(.hide) .verticalSection:first-of-type .sectionTitle{margin-top:.6em !important;}
html.nst-side .page:not(.hide) label.selectLabel,
html.nst-side .page:not(.hide) label.inputLabel,
html.nst-side .page:not(.hide) .inputLabel{color:rgba(255,255,255,.85) !important;font-size:.92rem;}
html.nst-side .page:not(.hide) .fieldDescription{color:rgba(255,255,255,.5) !important;font-size:.82rem;}
html.nst-side .page:not(.hide) select,
html.nst-side .page:not(.hide) input[type=text],html.nst-side .page:not(.hide) input[type=password],
html.nst-side .page:not(.hide) input[type=number],html.nst-side .page:not(.hide) input[type=email],
html.nst-side .page:not(.hide) textarea{background:rgba(27,40,44,.8) !important;color:#fff !important;
  border:1px solid rgba(255,255,255,.12) !important;border-radius:10px !important;}
html.nst-side .page:not(.hide) select:focus,html.nst-side .page:not(.hide) input:focus,
html.nst-side .page:not(.hide) textarea:focus{border-color:var(--now-focus,#19a7a3) !important;
  box-shadow:0 0 0 2px var(--now-focus,#19a7a3) !important;outline:none !important;}
html.nst-side .page:not(.hide) .emby-checkbox:checked + span + .checkboxOutline{
  background-color:var(--now-focus,#19a7a3) !important;border-color:var(--now-focus,#19a7a3) !important;}
html.nst-side .page:not(.hide) .emby-checkbox-label:focus-within .checkboxOutline{
  box-shadow:0 0 0 2px var(--now-focus,#19a7a3);}
html.nst-side .page:not(.hide) .button-submit,
html.nst-side .page:not(.hide) .raised.button-submit{background:#fff !important;color:#0b1315 !important;
  border-radius:999px !important;font-weight:600;max-width:320px;}
html.nst-side .page:not(.hide) .button-submit:focus{box-shadow:0 0 0 3px var(--now-focus,#19a7a3) !important;}
html.nst-side .page:not(.hide) .raised:not(.button-submit){background:rgba(255,255,255,.14) !important;color:#fff !important;border-radius:999px !important;}
html.nst-side .page:not(.hide) .listItem,html.nst-side .page:not(.hide) .paperList{background:rgba(27,40,44,.6) !important;}
html.nst-side .page:not(.hide) :is(select,input,textarea,button,label,a){scroll-margin:96px 0 48px 0;}
/* Jellyfin's newer (MUI) settings screens */
html.nst-side .page:not(.hide) .MuiOutlinedInput-root,html.nst-side .page:not(.hide) .MuiFilledInput-root{background:rgba(27,40,44,.8) !important;border-radius:10px !important;}
html.nst-side .page:not(.hide) .MuiOutlinedInput-notchedOutline{border-color:rgba(255,255,255,.12) !important;}
html.nst-side .page:not(.hide) .Mui-focused .MuiOutlinedInput-notchedOutline{border-color:var(--now-focus,#19a7a3) !important;border-width:2px !important;}
html.nst-side .page:not(.hide) .MuiInputLabel-root.Mui-focused{color:var(--now-focus,#19a7a3) !important;}
html.nst-side .page:not(.hide) .MuiCheckbox-root.Mui-checked,html.nst-side .page:not(.hide) .MuiSwitch-switchBase.Mui-checked{color:var(--now-focus,#19a7a3) !important;}
html.nst-side .page:not(.hide) .Mui-checked + .MuiSwitch-track{background-color:var(--now-focus,#19a7a3) !important;}
html.nst-side .page:not(.hide) .MuiFormHelperText-root{color:rgba(255,255,255,.5) !important;}
html.nst-side .page:not(.hide) .MuiTypography-h2,html.nst-side .page:not(.hide) .MuiTypography-h3,
html.nst-side .page:not(.hide) .MuiTypography-h4{font-size:.74rem !important;font-weight:700 !important;letter-spacing:.09em;
  text-transform:uppercase;color:rgba(255,255,255,.5) !important;margin:1.6em 0 .2em !important;}
html.nst-side .page:not(.hide) .MuiButton-contained{background:#fff !important;color:#0b1315 !important;border-radius:999px !important;font-weight:600;box-shadow:none !important;}
html.nst-side .page:not(.hide) [role=combobox]:focus-visible{box-shadow:0 0 0 2px var(--now-focus,#19a7a3);}
@media (max-width:800px){
  html.nst-side #${STID}{display:none;}
  html.nst-side .skinBody .page:not(.hide){margin-left:0 !important;}
  /* a setting's form: the same background as the list, and no gap above it from
     Jellyfin's empty container, which has the tab bar's spacing too */
  html.nn-on.nst-side .backgroundContainer{background:var(--now-page-bg,var(--now-bg,#0b1315)) !important;}
  html.nn-on.nst-side .mainAnimatedPages.skinBody:not(:has(.page:not(.hide))){padding-bottom:0;}
  /* the list is the page (a setting's own form, beside it on wide screens, already is) */
  ${wholePageCss(STID, 'nst-on:not(.nst-side)')}
  html.nst-plain #${STID}{background:none;}
  #${STID} .nst-bg{position:fixed;}
  #${STID} .nst-left{width:100%;padding-right:3.3%;overflow:visible;}
  #${STID} .nst-item{margin-right:0;width:100%;}
  #${STID} .nst-right{display:none;overflow:visible;}
}`;
    var s = document.createElement('style');
    s.id = STID + '-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  function avatar(user, cls) {
    var a = el('span', cls || 'nst-avatar');
    if (user && user.PrimaryImageTag) {
      a.style.backgroundImage = 'url("' + api().getUrl('Users/' + user.Id + '/Images/Primary',
        { tag: user.PrimaryImageTag, maxWidth: 240, quality: 90 }) + '")';
    } else a.textContent = ((user && user.Name) || '?').charAt(0).toUpperCase();
    return a;
  }

  /* the admin pages that are forms */
  function formFor(k) { return { opts: optsPanel, cards: cardsPanel, maint: maintPanel }[k]; }

  function settingsSelect(item, node) {
    if (!ST.el) return;
    var form = formFor(item.k);
    /* a form: keep it (and what's typed) rather than draw it again */
    if (form && node.classList.contains('is-sel') &&
        ST.el.querySelector('.nst-panel .nlc-admin[data-form="' + item.k + '"]')) return;
    ST.el.querySelectorAll('.nst-item.is-sel').forEach(function (n) { n.classList.remove('is-sel'); });
    node.classList.add('is-sel');
    var panel = ST.el.querySelector('.nst-panel');
    panel.innerHTML = '';
    panel.classList.toggle('is-wide', !!form);
    if (!form) ST.el.classList.remove('is-cards');
    if (item.k === 'jellynow') { updatePanel(panel); return; }
    if (form) { form(panel); return; }
    if (item.k === 'profile') panel.appendChild(avatar(ST.user));
    else panel.insertAdjacentHTML('beforeend', svgIcon(item.k, 'nst-big'));
    panel.appendChild(el('h2', null, item.name));
    if (item.toggle) panel.appendChild(el('p', 'nst-status', familySafe() ? 'On' : 'Off'));
    panel.appendChild(el('p', null, item.text));
  }

  /* pointing at / moving to a choice: on the menu, the right side shows it.
     With a setting open, nothing covers its form (that was too jarring). */
  function preview(it, n) {
    if (EMBED.test(location.hash)) { if (ST.peek) peek(null); return; }
    if (ST.el && ST.el.querySelector('.nlc-admin.is-unsaved')) return;   // choices not saved yet: passing over the list keeps them
    settingsSelect(it, n);
  }
  function peek(it) {
    var p = ST.peek;
    if (!it) { if (p) p.classList.remove('is-on'); return; }
    if (!p) { p = ST.peek = el('div', 'nst-peek'); p.appendChild(el('div', 'nst-panel')); }
    if (!p.isConnected) document.body.appendChild(p);
    var panel = p.firstChild;
    panel.innerHTML = '';
    if (it.k === 'profile') panel.appendChild(avatar(ST.user));
    else panel.insertAdjacentHTML('beforeend', svgIcon(it.k, 'nst-big'));
    panel.appendChild(el('h2', null, it.name));
    var text = it.k === 'jellynow' ? 'See which version you have and whether there’s an update.' : it.text;
    if (text) panel.appendChild(el('p', null, text));
    panel.appendChild(el('small', 'nst-hint', it.out ? 'Press twice to sign out' : 'Select to open'));
    requestAnimationFrame(function () { p.classList.add('is-on'); });
  }

  /* ---- JellyNow updates: the installed version (written by the installer)
     against the latest on GitHub; checked at most every 6 hours ---- */
  var UPD = { p: null };
  var REPO = 'michaeln64/JellyNow-Theme';
  function updateStatus(force) {
    if (!CONFIG.checkUpdates) return Promise.resolve({ state: 'off' });
    if (UPD.p && !force) return UPD.p;
    UPD.p = fetch(SCRIPT_BASE + 'jellynow-version.json?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      .then(function (mine) {
        if (!mine || !mine.sha) return { state: 'unknown', mine: mine };
        var cached = null;
        try { cached = JSON.parse(localStorage.getItem('jellynow-update') || 'null'); } catch (e) {}
        var save = function (o) { try { localStorage.setItem('jellynow-update', JSON.stringify(o)); } catch (e) {} };
        /* 1. the newest version's id: tiny, and when it hasn't changed GitHub answers
              "not modified" without counting it against its hourly limit */
        var recent = !force && cached && cached.latestAt && Date.now() - cached.latestAt < 120000;
        var latest = recent ? Promise.resolve(cached.latestSha)
          : fetch('https://api.github.com/repos/' + REPO + '/commits/main',
                  { headers: { Accept: 'application/vnd.github.sha' }, cache: 'no-cache' })
              .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
              .then(function (t) { return t.trim(); });
        return latest.then(function (latestSha) {
          /* 2. nothing new since last time: same answer */
          if (!force && cached && cached.res && cached.sha === mine.sha && cached.latestSha === latestSha) {
            if (!recent) { cached.latestAt = Date.now(); save(cached); }
            return cached.res;
          }
          var keep = function (res) { save({ sha: mine.sha, latestSha: latestSha, latestAt: Date.now(), res: res }); return res; };
          if (latestSha === mine.sha) {
            return keep({ state: 'current', mine: mine, count: 0, commits: [], latest: { sha: mine.sha, date: mine.date } });
          }
          /* 3. something new: what's changed since the installed version */
          return fetch('https://api.github.com/repos/' + REPO + '/compare/' + mine.sha + '...' + latestSha,
                       { headers: { Accept: 'application/vnd.github+json' } })
            .then(function (r) {
              /* 404: the installed version isn't in the repository's history any more
                 (history was reset), so it's older than anything there */
              if (r.status === 404) return { status: 'ahead', files: [{ filename: 'web/jellynow.js' }], commits: [] };
              if (!r.ok) throw new Error(r.status);
              return r.json();
            })
            .then(function (c) {
              var files = (c.files || []).map(function (f) { return f.filename; });
              var matters = files.some(function (f) { return /^(web|init)\/|^install\.sh$/.test(f); });
              var commits = (c.commits || []).map(function (x) {
                return { msg: x.commit.message.split('\n')[0], date: x.commit.committer.date };
              }).filter(function (x) { return !/^README/i.test(x.msg); }).reverse();
              var last = (c.commits || []).slice(-1)[0];
              return keep({ state: (c.status === 'ahead' || c.status === 'diverged') && matters ? 'update' : 'current',
                            mine: mine, count: commits.length, commits: commits,
                            latest: { sha: latestSha, date: last ? last.commit.committer.date : null } });
            });
        }).catch(function () {
          return cached && cached.res && cached.sha === mine.sha ? cached.res : { state: 'offline', mine: mine };
        });
      });
    UPD.p.then(updateBadges);
    return UPD.p;
  }
  function updateBadges(u) {
    var on = u && u.state === 'update';
    if (NAV.el) NAV.el.querySelectorAll('.nn-cog').forEach(function (c) { c.classList.toggle('has-update', !!on); });
    var pill = ST.el && ST.el.querySelector('.nst-item[data-k="jellynow"] .nst-pill');
    if (pill) {
      pill.textContent = on ? 'Update' : u && u.state === 'current' ? 'Up to date' : '';
      pill.classList.toggle('is-new', !!on);
    }
  }
  function shortDate(d) {
    try { return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; }
  }
  function updateCommand(u) {
    /* the theme installed alongside the script loads before the page shows, so
       the command no longer leaves it out */
    return 'curl -fsSL https://raw.githubusercontent.com/' + REPO + '/main/install.sh | bash';
  }
  function updatePanel(panel, force) {
    panel.innerHTML = '';
    panel.insertAdjacentHTML('beforeend', svgIcon('update', 'nst-big is-small'));
    panel.appendChild(el('h2', null, 'JellyNow'));
    var status = el('p', 'nst-status', 'Checking for updates…');
    panel.appendChild(status);
    updateStatus(force).then(function (u) {
      if (!panel.isConnected) return;
      var mine = u.mine || {};
      var ver = mine.sha ? 'Installed: ' + mine.sha.slice(0, 7) + (mine.date ? ' · ' + shortDate(mine.date) : '') : '';
      status.textContent = u.state === 'update' ? 'An update is ready' + (u.count ? ' (' + u.count + (u.count === 1 ? ' change' : ' changes') + ')' : '') + '.'
        : u.state === 'current' ? 'You’re up to date.'
        : u.state === 'offline' ? 'Couldn’t reach GitHub to check just now.'
        : u.state === 'off' ? 'Update checks are off (checkUpdates in jellynow.json).'
        : 'Can’t tell which version is installed. Run the installer once more and this page will show whether you’re up to date.';
      if (u.state === 'update' && u.commits && u.commits.length) {
        var ul = el('ul', 'nst-news');
        u.commits.slice(0, 6).forEach(function (c) { ul.appendChild(el('li', null, c.msg)); });
        if (u.commits.length > 6) ul.appendChild(el('li', 'nst-more', 'and ' + (u.commits.length - 6) + ' more'));
        panel.appendChild(ul);
      }
      if (u.state === 'update' || u.state === 'unknown') {
        panel.appendChild(el('p', 'nst-small', 'To update, run this in your Unraid terminal. Your jellynow.json settings are kept.'));
        var cmd = el('code', 'nst-cmd', updateCommand(u));
        panel.appendChild(cmd);
      }
      var acts = el('div', 'nst-acts');
      if (u.state === 'update' || u.state === 'unknown') {
        var copy = el('button', 'nst-btn is-main', 'Copy command');
        copy.type = 'button';
        copy.addEventListener('click', function () {
          var t = updateCommand(u);
          (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject())
            .then(function () { copy.textContent = 'Copied'; })
            .catch(function () {
              var r = document.createRange(); r.selectNodeContents(cmd);
              var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
              copy.textContent = 'Selected: press Ctrl+C';
            });
          setTimeout(function () { copy.textContent = 'Copy command'; }, 2500);
        });
        acts.appendChild(copy);
      }
      var again = el('button', 'nst-btn', 'Check again');
      again.type = 'button';
      again.addEventListener('click', function () {
        try { localStorage.removeItem('jellynow-update'); } catch (e) {}
        UPD.p = null;
        updatePanel(panel, true);
        var b = panel.querySelector('.nst-btn');
        if (b && (REMOTE.used || isTv())) setTimeout(function () { var x = panel.querySelector('.nst-btn:last-child'); if (x) x.focus(); }, 900);
      });
      acts.appendChild(again);
      panel.appendChild(acts);
      var foot = [];
      if (ver) foot.push(ver);
      if (u.state === 'update' && u.latest && u.latest.sha) foot.push('Latest: ' + u.latest.sha.slice(0, 7) + (u.latest.date ? ' · ' + shortDate(u.latest.date) : ''));
      if (foot.length) panel.appendChild(el('p', 'nst-small', foot.join('   ·   ')));
    });
  }

  function signOut(node) {
    if (!node.classList.contains('is-confirm')) {        // ask once: easy to press by mistake on a remote
      node.classList.add('is-confirm');
      node.querySelector('span').textContent = 'Press again to sign out';
      clearTimeout(ST.outT);
      ST.outT = setTimeout(function () {
        node.classList.remove('is-confirm');
        node.querySelector('span').textContent = 'Sign Out';
      }, 4000);
      return;
    }
    try { sessionStorage.setItem('jellynow-sso-off', '1'); } catch (e) {}   // signed out on purpose: no SSO bounce back in
    var b = document.querySelector('.userPreferencesPage:not(.hide) .btnLogout');
    if (b) b.click();
    else if (api().logout) api().logout().then(function () { location.hash = '#/login'; location.reload(); });
  }

  function settingsBuild(user, info) {
    var root = el('div');
    root.id = STID;
    var bg = el('div', 'nst-bg');
    var h = S.data && S.data.hero && S.data.hero[S.heroIndex || 0];
    var bt = h && (h.BackdropImageTags || [])[0];
    document.documentElement.classList.toggle('nst-plain', !CONFIG.settingsBackdrop);
    if (bt && CONFIG.settingsBackdrop) {
      var im = new Image();
      im.onload = function () { bg.style.backgroundImage = 'url("' + im.src + '")'; bg.classList.add('is-on'); };
      im.src = img(h.Id, 'Backdrop', bt, 960);
    }
    root.appendChild(bg);

    var left = el('div', 'nst-left');
    left.appendChild(el('h1', 'nst-h', 'Settings'));
    var who = el('div', 'nst-user');
    who.appendChild(avatar(user));
    var names = el('div');
    names.appendChild(el('b', null, user.Name));
    var other = stOther() ? user : null;
    names.appendChild(el('small', null, other ? 'Editing this user’s settings' : 'Signed in to ' + ((info && info.ServerName) || NAV.name || 'Jellyfin')));
    who.appendChild(names);
    left.appendChild(who);

    var first = null;
    settingsList(user.Policy && user.Policy.IsAdministrator, other).forEach(function (it) {
      if (it.sec) { left.appendChild(el('div', 'nst-sec', it.sec.trim())); return; }
      var n = it.href ? el('a', 'nst-item') : el('button', 'nst-item' + (it.out ? ' is-out' : ''));
      if (it.href) n.href = it.href; else n.type = 'button';
      n.dataset.route = it.href ? routeOf(it.href) : '';
      n._item = it;
      if (it.href && EMBED.test(it.href)) n.addEventListener('click', function (e) {
        e.preventDefault();
        if (routeOf(location.hash) === routeOf(it.href)) return;
        if (EMBED.test(location.hash)) location.replace(it.href); else location.hash = it.href.slice(1);
        window.scrollTo(0, 0);
      });
      n.innerHTML = svgIcon(it.k);
      n.appendChild(el('span', null, it.name));
      n.dataset.k = it.k;
      n.addEventListener('mouseenter', function () {
        clearTimeout(ST.hoverT);
        ST.hoverT = setTimeout(function () { preview(it, n); }, 110);
      });
      n.addEventListener('mouseleave', function () { clearTimeout(ST.hoverT); if (EMBED.test(location.hash)) peek(null); });
      n.addEventListener('focus', function () { preview(it, n); });
      n.addEventListener('blur', function () { if (EMBED.test(location.hash)) peek(null); });
      if (it.toggle) {
        n.classList.add('is-toggle');
        var sw = el('i', 'nst-switch');
        n.appendChild(sw);
        var paint = function () { var on = familySafe(); n.classList.toggle('is-on', on); n.setAttribute('aria-pressed', on ? 'true' : 'false'); };
        paint();
        n.addEventListener('click', function () { setFamilySafe(!familySafe()); paint(); settingsSelect(it, n); });
        familyLoad().then(paint);
      }
      if (it.k === 'jellynow') {
        n.appendChild(el('small', 'nst-pill', ''));
        n.addEventListener('click', function () {
          if (EMBED.test(location.hash)) { ST.want = 'jellynow'; location.replace('#/mypreferencesmenu'); }
          else settingsSelect(it, n);
        });
      }
      if (formFor(it.k)) n.addEventListener('click', function () {
        if (EMBED.test(location.hash)) { ST.want = it.k; location.replace('#/mypreferencesmenu'); return; }
        if (!n.classList.contains('is-sel') || !ST.el.querySelector('.nlc-admin[data-form="' + it.k + '"]')) settingsSelect(it, n);
        ST.el.classList.add('is-cards');
        window.scrollTo(0, 0);
      });
      if (it.out) n.addEventListener('click', function () { signOut(n); });
      left.appendChild(n);
      if (!first) first = [it, n];
    });
    root.appendChild(left);

    var right = el('div', 'nst-right');
    right.appendChild(el('div', 'nst-panel'));
    root.appendChild(right);
    var foot = [];
    if (info && info.Version) foot.push('Jellyfin ' + info.Version);
    foot.push('JellyNow');
    root.appendChild(el('div', 'nst-foot', foot.join(' · ')));
    ST.el = root;
    if (first) settingsSelect(first[0], first[1]);
    return root;
  }

  /* Display options that would undo JellyNow (or no longer do anything) */
  var HIDE_DISPLAY = ['layout', 'theme', 'disableCustomCss', 'customCss', 'dashboardTheme', 'enableItemDetailsBanner',
                      'libraryPageSize', 'enableLibraryBackdrops'];
  function hideDisplayOptions(page) {
    if (!page || page.id !== 'displayPreferencesPage') return;
    HIDE_DISPLAY.forEach(function (name) {
      var input = page.querySelector('[name="' + name + '"], #' + name + ', #mui-component-select-' + name);
      var box = input && (input.closest('.MuiFormControl-root') || input.closest('.MuiFormControlLabel-root') ||
                          input.closest('.selectContainer, .checkboxContainer, .inputContainer'));
      if (box && box.style.display !== 'none') {
        box.style.display = 'none';
        var help = box.nextElementSibling;               // a description that sits just under it
        if (help && /MuiFormHelperText|fieldDescription|MuiTypography-body2/.test(help.className)) help.style.display = 'none';
      }
      /* a wrapper left with nothing showing would still leave a gap */
      var up = box && box.parentElement;
      while (up && up !== page && up.classList.contains('MuiFormControl-root') &&
             [].every.call(up.children, function (c) { return c.style.display === 'none' || !c.getClientRects().length; })) {
        up.style.display = 'none';
        up = up.parentElement;
      }
    });
  }

  /* side mode: highlight the open setting and title Jellyfin's form */
  function settingsSide(side) {
    if (!ST.el) return;
    if (ST.route !== location.hash) { ST.route = location.hash; if (ST.peek) peek(null); }   // a different setting opened
    if (!side) {
      var sel = (ST.want && ST.el.querySelector('.nst-item[data-k="' + ST.want + '"]')) || ST.el.querySelector('.nst-item.is-sel');
      ST.want = null;
      if (sel && sel._item) settingsSelect(sel._item, sel);
      return;
    }
    var route = routeOf(location.hash), cur = null;
    ST.el.querySelectorAll('.nst-item').forEach(function (n) {
      var on = n.dataset.route === route;
      n.classList.toggle('is-sel', on);
      if (on) cur = n;
    });
    var page = document.querySelector('.skinBody .page:not(.hide)');
    hideDisplayOptions(page);
    var box = page && (page.querySelector('.settingsContainer') || page.querySelector('.padded-left') || page.firstElementChild);
    if (box && cur && !(box.firstElementChild && box.firstElementChild.classList.contains('nst-pagehead') &&
        box.firstElementChild.textContent === cur._item.name)) {
      var old = box.querySelector('.nst-pagehead');
      if (old) old.remove();
      box.insertBefore(el('h1', 'nst-pagehead', cur._item.name), box.firstChild);
    }
  }

  /* phones: the list scrolls with the page, so remember its place while a
     setting's form or panel takes over */
  window.addEventListener('scroll', function () {
    if (!ST.el || !ST.el.isConnected || !wholePage() || ST.el.classList.contains('is-cards') ||
        document.documentElement.classList.contains('nst-side') || !/^#\/mypreferencesmenu/.test(location.hash)) return;
    ST.scrollY = window.scrollY;
  }, { passive: true });
  function settingsPlace(y) { if (wholePage()) window.scrollTo(0, y || 0); }
  function settingsBack() {                             // from a panel to the list
    if (!ST.el) return;
    ST.el.classList.remove('is-cards');
    settingsPlace(ST.scrollY);
  }

  function settingsCheck() {
    var side = EMBED.test(location.hash);
    var on = CONFIG.replaceSettings && (side || /^#\/mypreferencesmenu/.test(location.hash)) && uid();
    var h = document.documentElement.classList;
    if (!on) {
      if (ST.el && ST.el.isConnected) ST.el.remove();
      if (ST.peek) ST.peek.remove();
      h.remove('nst-on', 'nst-side');
      return;
    }
    addSettingsStyles();
    var wasSide = h.contains('nst-side');
    h.add('nst-on');                                // Jellyfin's list stays hidden underneath
    h.toggle('nst-side', side);
    if (ST.el && ST.user && ST.user.Id === stUid()) {
      var back = !ST.el.isConnected;
      if (back) { document.body.appendChild(ST.el); if (ST.peek) peek(null); }
      settingsSide(side);
      if (!side && wasSide) {                         // back from a form: where you were
        var y = ST.scrollY;
        settingsPlace(y);
        setTimeout(function () {                      // Jellyfin goes to the top as its page shows, just after us
          if (ST.el.isConnected && !h.contains('nst-side')) settingsPlace(y);
        }, 80);
      }
      else if (!side && back) settingsPlace(0);
      /* back from another page (Dashboard, say): with a setting open, land on
         that setting, not on whatever was last pointed at */
      if (back) restoreFocus((side && ST.el.querySelector('.nst-item.is-sel')) || ST.lastFocus, ST.el);
      return;
    }
    if (ST.loading) return;
    ST.loading = true;
    Promise.all([
      get('Users/' + stUid()),
      api().getPublicSystemInfo().catch(function () { return null; })
    ]).then(function (r) {
      ST.loading = false;
      if (ST.el) ST.el.remove();
      ST.user = r[0];
      ST.lastFocus = null;
      settingsBuild(r[0], r[1]);
      updateStatus(false).then(updateBadges);
      if (r[0].Id !== stUid()) { settingsCheck(); return; }   // switched user while loading
      if (/^#\/mypreferencesmenu/.test(location.hash) || EMBED.test(location.hash)) {
        document.body.appendChild(ST.el);
        if (!EMBED.test(location.hash)) settingsPlace(0);
        restoreFocus(null, ST.el);
        settingsSide(EMBED.test(location.hash));
      }
    }).catch(function (e) {
      ST.loading = false;
      console.warn('[now-settings]', e);
      h.remove('nst-on');                           // fall back to Jellyfin's own list
    });
  }

  /* ------------------------------------------------------------------ */
  /* NOW-style sign-in: "Who's watching?", then a PIN pad.             */
  /* The PIN is the account's own Jellyfin password (set to digits).   */
  /* Signing in goes through Jellyfin's own sign-in form, hidden.      */
  /* ------------------------------------------------------------------ */
  var LID = 'now-login';
  var L = { el: null, users: null, user: null, pin: '', busy: false, server: '', watch: null };

  function jfLoginPage() { return document.querySelector('#loginPage:not(.hide)'); }

  /* SSO (SSO-Auth plugin): its start page signs in and comes back to Jellyfin.
     The redirect happens at most once a minute per tab, so a failed SSO
     sign-in lands on this page (with the button) instead of looping, and
     not at all after Sign Out (or the SSO session would sign straight back in). */
  var SSO_KEY = 'jellynow-sso-at';
  function ssoUrl() { return api().getUrl('sso/OID/start/' + encodeURIComponent(CONFIG.ssoProvider)); }
  function ssoGo() {
    try { sessionStorage.setItem(SSO_KEY, String(Date.now())); sessionStorage.removeItem('jellynow-sso-off'); } catch (e) {}
    location.href = ssoUrl();
  }
  function ssoAuto() {
    if (!CONFIG.ssoProvider || !CONFIG.ssoAutoRedirect) return false;
    var at = 0;
    try {
      if (sessionStorage.getItem('jellynow-sso-off')) return false;      // after Sign Out, until the SSO button is used
      at = +sessionStorage.getItem(SSO_KEY) || 0;
    } catch (e) {}
    if (Date.now() - at < 60000) return false;
    ssoGo();
    return true;
  }
  function ssoOnly() { return !!(CONFIG.ssoProvider && CONFIG.ssoHidePassword); }

  /* SSO only: just the button (and Quick Connect, if the server has it) */
  function showSso() {
    L.user = null; L.pin = '';
    var root = loginReset('Sign in');
    root.appendChild(ssoButton());
    if (jfLoginButton(/Quick Connect/i)) {
      var links = el('div', 'nl-links');
      var qc = el('button', 'nl-link', 'Use Quick Connect');
      qc.type = 'button';
      qc.addEventListener('click', quickConnect);
      links.appendChild(qc);
      root.appendChild(links);
    }
    setTimeout(function () { var b = L.el && L.el.querySelector('.nl-sso'); if (b) b.focus(); }, 30);
  }

  function ssoButton(cls) {
    var b = el('button', cls || 'nl-go nl-sso', 'Sign in with ' + CONFIG.ssoLabel);
    b.type = 'button';
    b.addEventListener('click', ssoGo);
    return b;
  }

  function addLoginStyles() {
    if (document.getElementById(LID + '-style')) return;
    var css = `
html.nl-on body{overflow:hidden !important;}
html.nl-on #loginPage,html.nl-on header.MuiAppBar-root,html.nl-on .skinHeader{visibility:hidden !important;}
#${LID}{position:fixed;inset:0;z-index:1200;display:flex;flex-direction:column;align-items:center;justify-content:center;
  padding:80px 4% 40px;box-sizing:border-box;overflow:auto;color:#fff;
  background:radial-gradient(ellipse 70% 60% at 50% 38%,rgba(25,167,163,.17),rgba(25,167,163,0) 70%),linear-gradient(var(--now-bg,#0b1315),var(--now-bg,#0b1315));}
#${LID} .nl-logo{position:absolute;top:18px;left:3.3%;font-weight:800;font-size:1.6rem;letter-spacing:-.02em;}
#${LID} .nl-h{font-size:clamp(1.8rem,3.4vw,2.8rem);font-weight:300;letter-spacing:.02em;text-transform:uppercase;
  margin:0 0 1.3em;text-align:center;}
#${LID} .nl-users{display:flex;flex-wrap:wrap;justify-content:center;gap:clamp(1.4em,3.4vw,3em);max-width:1100px;}
#${LID} .nl-user{display:flex;flex-direction:column;align-items:center;gap:.75em;background:none;border:0;padding:0;
  color:rgba(255,255,255,.7);font:inherit;cursor:pointer;outline:none;}
#${LID} .nl-face{width:clamp(110px,11vw,160px);aspect-ratio:1/1;border-radius:50%;background:#1b282c center/cover no-repeat;
  display:flex;align-items:center;justify-content:center;font-size:3rem;font-weight:300;color:rgba(255,255,255,.55);
  border:3px solid transparent;box-sizing:border-box;transition:transform .12s,border-color .12s;}
#${LID} .nl-user:hover,#${LID} .nl-user:focus-visible{color:#fff;}
#${LID} .nl-user:hover .nl-face,#${LID} .nl-user:focus-visible .nl-face{border-color:var(--now-focus,#19a7a3);transform:scale(1.05);}
#${LID} .nl-user span{font-size:1.08rem;}
#${LID} .nl-other .nl-face{background:rgba(255,255,255,.07);font-size:3.4rem;}
#${LID} .nl-links{display:flex;flex-wrap:wrap;justify-content:center;gap:.6em 1.8em;margin-top:3em;}
#${LID} .nl-link{background:none;border:0;border-bottom:2px solid transparent;color:rgba(255,255,255,.55);font:inherit;
  font-size:.92rem;cursor:pointer;outline:none;padding:.35em 0;}
#${LID} .nl-link:hover,#${LID} .nl-link:focus-visible{color:#fff;border-bottom-color:var(--now-focus,#19a7a3);}
/* PIN */
#${LID} .nl-pin{display:flex;flex-direction:column;align-items:center;}
#${LID} .nl-pin .nl-face{width:96px;margin-bottom:.7em;}
#${LID} .nl-who{font-size:1.35rem;font-weight:500;}
#${LID} .nl-ask{color:rgba(255,255,255,.6);margin:.25em 0 1.4em;}
#${LID} .nl-dots{display:flex;gap:14px;margin-bottom:.9em;}
#${LID} .nl-dot{width:48px;height:58px;border-radius:10px;background:rgba(27,40,44,.85);border:2px solid rgba(255,255,255,.12);
  display:flex;align-items:center;justify-content:center;box-sizing:border-box;}
#${LID} .nl-dot.is-on::after{content:"";width:13px;height:13px;border-radius:50%;background:#fff;}
#${LID} .nl-dot.is-next{border-color:var(--now-focus,#19a7a3);}
#${LID} .nl-err{min-height:1.4em;color:#ff8a80;font-size:.92rem;margin:0 0 .9em;text-align:center;max-width:420px;}
#${LID} .nl-pin.is-wrong .nl-dots{animation:nl-shake .4s;}
@keyframes nl-shake{20%,60%{transform:translateX(-10px);}40%,80%{transform:translateX(10px);}}
#${LID} .nl-keys{display:grid;grid-template-columns:repeat(3,80px);gap:10px;}
#${LID} .nl-key{height:62px;border:0;border-radius:12px;background:rgba(255,255,255,.1);color:#fff;font:inherit;font-size:1.55rem;
  font-weight:300;cursor:pointer;outline:none;}
#${LID} .nl-key:hover{background:rgba(255,255,255,.18);}
#${LID} .nl-key:focus-visible{box-shadow:0 0 0 3px var(--now-focus,#19a7a3);background:rgba(255,255,255,.18);}
#${LID} .nl-key.is-small{font-size:.85rem;font-weight:600;}
#${LID} .nl-key.is-ok{background:#fff;color:#0b1315;}
#${LID} .nl-busy .nl-keys,#${LID} .nl-busy .nl-form{opacity:.5;pointer-events:none;}
/* password form (other user / use password instead) */
#${LID} .nl-form{display:flex;flex-direction:column;gap:.8em;width:min(360px,90vw);}
#${LID} .nl-input{height:3em;padding:0 1em;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(27,40,44,.85);
  color:#fff;font:inherit;font-size:1rem;outline:none;}
#${LID} .nl-input:focus{border-color:var(--now-focus,#19a7a3);box-shadow:0 0 0 2px var(--now-focus,#19a7a3);}
/* the browser's saved-login fill keeps the dark look */
#${LID} .nl-input:-webkit-autofill,#${LID} .nl-input:-webkit-autofill:hover,#${LID} .nl-input:-webkit-autofill:focus{
  -webkit-box-shadow:0 0 0 100px #1b282c inset !important;-webkit-text-fill-color:#fff !important;caret-color:#fff;
  transition:background-color 99999s ease-out 0s;}
#${LID} .nl-input::placeholder{color:rgba(255,255,255,.45);}
#${LID} .nl-plus{background:rgba(255,255,255,.07);font-size:2.6rem;}
#${LID} .nl-qcicon{background:rgba(25,167,163,.15);}
#${LID} .nl-qcicon svg{width:46px;height:46px;fill:var(--now-focus,#19a7a3);}
#${LID} .nl-code{gap:10px;margin:.2em 0 1.2em;}
#${LID} .nl-digit{font-size:2rem;font-weight:300;letter-spacing:0;border-color:rgba(25,167,163,.6);}
#${LID} .nl-steps{margin:0 0 1.2em;padding-left:1.3em;max-width:430px;color:rgba(255,255,255,.75);font-size:.95rem;line-height:1.55;}
#${LID} .nl-wait{color:rgba(255,255,255,.5);font-size:.9rem;animation:nl-pulse 1.6s ease-in-out infinite;}
@keyframes nl-pulse{50%{opacity:.4;}}
html.nl-qc .dialogContainer,html.nl-qc .dialogBackdrop{opacity:0 !important;pointer-events:none !important;}
#${LID} .nl-go{height:3em;border:0;border-radius:999px;background:#fff;color:#0b1315;font:inherit;font-weight:600;font-size:1rem;cursor:pointer;outline:none;}
#${LID} .nl-go:focus-visible{box-shadow:0 0 0 3px var(--now-focus,#19a7a3);}
#${LID} .nl-sso{width:min(360px,90vw);margin:0 0 1.2em;}
#${LID} .nl-or{color:rgba(255,255,255,.45);font-size:.85rem;margin:0 0 1.2em;}`;
    var s = document.createElement('style');
    s.id = LID + '-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  function loginFace(u, cls) {
    var f = el('span', cls || 'nl-face');
    if (u && u.PrimaryImageTag) f.style.backgroundImage = 'url("' + api().getUrl('Users/' + u.Id + '/Images/Primary',
      { tag: u.PrimaryImageTag, maxWidth: 320, quality: 90 }) + '")';
    else f.textContent = ((u && u.Name) || '?').charAt(0).toUpperCase();
    return f;
  }

  function loginReset(title) {
    qcClose();
    var root = L.el;
    root.innerHTML = '';
    root.appendChild(el('div', 'nl-logo', L.server || ''));
    if (title) root.appendChild(el('h1', 'nl-h', title));
    return root;
  }

  function loginFocus(sel) {
    if (!(REMOTE.used || isTv())) return;
    setTimeout(function () { var b = L.el && L.el.querySelector(sel); if (b) b.focus(); }, 30);
  }

  /* Jellyfin's own Quick Connect / Forgot Password buttons, pressed from ours */
  function jfLoginButton(re) {
    var page = jfLoginPage();
    return page && [].slice.call(page.querySelectorAll('button')).filter(function (b) {
      return re.test(b.textContent) && !b.closest('.hide');
    })[0];
  }

  /* Quick Connect: Jellyfin makes the code and waits for it to be approved
     (and signs in when it is); we just show its code our way */
  function qcDialog() {
    return [].filter.call(document.querySelectorAll('.dialog.opened'), function (d) { return /\b\d{6}\b/.test(d.textContent); })[0];
  }
  function qcClose() {
    clearInterval(L.qcT);
    var d = qcDialog(), ok = d && d.querySelector('button');
    if (ok) ok.click();
    document.documentElement.classList.remove('nl-qc');
  }
  function quickConnect() {
    var b = jfLoginButton(/Quick Connect/i);
    if (!b) return;
    var root = loginReset(null);
    var box = el('div', 'nl-pin nl-qcbox');
    box.insertAdjacentHTML('beforeend', '<span class="nl-face nl-qcicon">' + svgIcon('quick') + '</span>');
    box.appendChild(el('div', 'nl-who', 'Quick Connect'));
    var ask = el('div', 'nl-ask', 'Getting a code…');
    box.appendChild(ask);
    var code = el('div', 'nl-dots nl-code');
    box.appendChild(code);
    var how = el('ol', 'nl-steps');
    ['On a phone, tablet or computer where you’re already signed in, open Settings.',
     'Choose Quick Connect and enter this code.',
     'This screen signs in by itself as soon as you do.'].forEach(function (t) { how.appendChild(el('li', null, t)); });
    box.appendChild(el('div', 'nl-err', ''));
    var links = el('div', 'nl-links');
    var back = el('button', 'nl-link', 'Back to profiles');
    back.type = 'button';
    back.addEventListener('click', showUsers);
    links.appendChild(back);
    root.appendChild(box);
    document.documentElement.classList.add('nl-qc');       // Jellyfin's own code box stays out of sight
    b.click();
    var t0 = Date.now();
    L.qcT = setInterval(function () {
      var d = qcDialog(), m = d && d.textContent.match(/\b(\d{6})\b/);
      if (m) {
        clearInterval(L.qcT);
        var ok = d.querySelector('button');
        if (ok) ok.click();                                 // closing it doesn't stop Jellyfin waiting
        ask.textContent = 'Your code';
        m[1].split('').forEach(function (c) { code.appendChild(el('span', 'nl-dot nl-digit', c)); });
        box.insertBefore(how, box.querySelector('.nl-err'));
        box.appendChild(el('div', 'nl-wait', 'Waiting for approval…'));
        box.appendChild(links);
        loginFocus('.nl-link');
      } else if (Date.now() - t0 > 8000) {
        clearInterval(L.qcT);
        document.documentElement.classList.remove('nl-qc');
        ask.textContent = 'Quick Connect isn’t available right now.';
        box.appendChild(links);
      }
    }, 150);
  }

  function showUsers() {
    if (ssoOnly()) { showSso(); return; }
    L.user = null; L.pin = '';
    var root = loginReset('Who’s watching?');
    if (CONFIG.ssoProvider) root.appendChild(ssoButton());
    var list = el('div', 'nl-users');
    (L.users || []).forEach(function (u) {
      var b = el('button', 'nl-user');
      b.type = 'button';
      b.appendChild(loginFace(u));
      b.appendChild(el('span', null, u.Name));
      b.addEventListener('click', function () { showPin(u); });
      list.appendChild(b);
    });
    var other = el('button', 'nl-user nl-other');
    other.type = 'button';
    var plus = el('span', 'nl-face', '+');
    other.appendChild(plus);
    other.appendChild(el('span', null, 'Other user'));
    other.addEventListener('click', function () { showPassword(null); });
    list.appendChild(other);
    root.appendChild(list);
    if (jfLoginButton(/Quick Connect/i)) {
      var links = el('div', 'nl-links');
      var qc = el('button', 'nl-link', 'Use Quick Connect');
      qc.type = 'button';
      qc.addEventListener('click', quickConnect);
      links.appendChild(qc);
      root.appendChild(links);
    }
    loginFocus('.nl-user');
  }

  function showPin(u) {
    if (!u.HasPassword) { L.user = u; signIn(u.Name, ''); return; }
    L.user = u; L.pin = '';
    var root = loginReset(null);
    var box = el('div', 'nl-pin');
    box.appendChild(loginFace(u));
    box.appendChild(el('div', 'nl-who', u.Name));
    box.appendChild(el('div', 'nl-ask', 'Enter your PIN'));
    var dots = el('div', 'nl-dots');
    for (var i = 0; i < CONFIG.pinLength; i++) dots.appendChild(el('span', 'nl-dot'));
    box.appendChild(dots);
    box.appendChild(el('div', 'nl-err', ''));
    var keys = el('div', 'nl-keys');
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].forEach(function (k) {
      var b = el('button', 'nl-key' + (k === 'del' ? ' is-small' : k === 'ok' ? ' is-small is-ok' : ''),
        k === 'del' ? 'Delete' : k === 'ok' ? 'OK' : k);
      b.type = 'button';
      b.addEventListener('click', function () { pinKey(k); });
      keys.appendChild(b);
    });
    box.appendChild(keys);
    var links = el('div', 'nl-links');
    var pw = el('button', 'nl-link', 'Use password instead');
    pw.type = 'button';
    pw.addEventListener('click', function () { showPassword(u); });
    var sw = el('button', 'nl-link', 'Switch profile');
    sw.type = 'button';
    sw.addEventListener('click', showUsers);
    links.appendChild(pw); links.appendChild(sw);
    box.appendChild(links);
    root.appendChild(box);
    pinPaint();
    loginFocus('.nl-key');
  }

  function pinPaint() {
    var dots = L.el && L.el.querySelectorAll('.nl-dot');
    if (!dots) return;
    [].forEach.call(dots, function (d, i) {
      d.classList.toggle('is-on', i < L.pin.length);
      d.classList.toggle('is-next', i === L.pin.length);
    });
  }

  function pinKey(k) {
    if (L.busy || !L.user) return;
    var box = L.el.querySelector('.nl-pin');
    if (box) box.classList.remove('is-wrong');
    if (k === 'del') { L.pin = L.pin.slice(0, -1); pinPaint(); return; }
    if (k === 'ok') { if (L.pin) signIn(L.user.Name, L.pin); return; }
    if (L.pin.length >= CONFIG.pinLength) return;
    L.pin += k;
    pinPaint();
    if (L.pin.length === CONFIG.pinLength) setTimeout(function () { signIn(L.user.Name, L.pin); }, 120);
  }

  function showPassword(u) {
    L.user = u; L.pin = '';
    var root = loginReset(null);
    var box = el('div', 'nl-pin');
    if (u) { box.appendChild(loginFace(u)); box.appendChild(el('div', 'nl-who', u.Name)); box.appendChild(el('div', 'nl-ask', 'Enter your password')); }
    else { box.appendChild(el('span', 'nl-face nl-plus', '+')); box.appendChild(el('div', 'nl-who', 'Other user'));
           box.appendChild(el('div', 'nl-ask', 'Enter your name and password')); }
    if (!u && CONFIG.ssoProvider) { box.appendChild(ssoButton()); box.appendChild(el('div', 'nl-or', 'or use your password')); }
    var form = el('form', 'nl-form');
    var name = el('input', 'nl-input');
    name.placeholder = 'Name'; name.autocomplete = 'username';
    if (u) { name.value = u.Name; name.type = 'hidden'; }
    var pass = el('input', 'nl-input');
    pass.type = 'password'; pass.placeholder = 'Password'; pass.autocomplete = 'current-password';
    var go = el('button', 'nl-go', 'Sign in');
    go.type = 'submit';
    form.appendChild(name); form.appendChild(pass); form.appendChild(go);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!name.value.trim()) { name.focus(); return; }
      L.user = L.user || { Name: name.value.trim() };
      signIn(name.value.trim(), pass.value);
    });
    box.appendChild(form);
    box.appendChild(el('div', 'nl-err', ''));
    var links = el('div', 'nl-links');
    if (u) {
      var pin = el('button', 'nl-link', 'Use PIN instead');
      pin.type = 'button';
      pin.addEventListener('click', function () { showPin(u); });
      links.appendChild(pin);
    }
    var sw = el('button', 'nl-link', 'Switch profile');
    sw.type = 'button';
    sw.addEventListener('click', showUsers);
    links.appendChild(sw);
    box.appendChild(links);
    root.appendChild(box);
    setTimeout(function () { (u ? pass : name).focus(); }, 30);
  }

  /* fill Jellyfin's own (hidden) sign-in form and send it; Jellyfin keeps
     the session exactly as it always does */
  function signIn(name, password) {
    var page = jfLoginPage();
    var n = page && page.querySelector('#txtManualName'), p = page && page.querySelector('#txtManualPassword');
    var btn = page && page.querySelector('.manualLoginForm button[type=submit], .manualLoginForm .button-submit');
    if (!n || !p || !btn) { loginError('Sign-in isn’t ready yet. Try again in a moment.'); return; }
    n.value = name; p.value = password;
    var rem = page.querySelector('.chkRememberLogin');
    if (rem) rem.checked = true;
    L.busy = true;
    var box = L.el.querySelector('.nl-pin');
    if (box) box.classList.add('nl-busy');
    var t0 = Date.now(), seen = {};
    [].forEach.call(document.querySelectorAll('.toast'), function (t) { seen[t.textContent] = 1; });
    clearInterval(L.watch);
    L.watch = setInterval(function () {
      if (!/^#\/login/.test(location.hash) || (api() && api().getCurrentUserId())) {   // signed in
        clearInterval(L.watch); L.busy = false; return;
      }
      var toast = [].filter.call(document.querySelectorAll('.toast'), function (t) { return !seen[t.textContent]; })[0];
      if (toast || Date.now() - t0 > 12000) {
        clearInterval(L.watch);
        var msg = toast ? toast.textContent.trim() : '';
        if (toast) toast.style.display = 'none';
        loginError(/invalid|incorrect|wrong/i.test(msg) || !msg
          ? (password && /^\d+$/.test(password) ? 'That PIN didn’t work. Try again.' : 'That didn’t work. Check and try again.')
          : msg);
      }
    }, 150);
    btn.click();
  }

  function loginError(msg) {
    L.busy = false; L.pin = '';
    var box = L.el && L.el.querySelector('.nl-pin');
    if (!box) return;
    box.classList.remove('nl-busy');
    box.classList.remove('is-wrong'); void box.offsetWidth; box.classList.add('is-wrong');
    var err = box.querySelector('.nl-err');
    if (err) err.textContent = msg;
    pinPaint();
    var pass = box.querySelector('input[type=password]');
    if (pass) { pass.value = ''; pass.focus(); }
  }

  function loginKeys(e) {
    if (!L.el || !L.el.isConnected || !L.user || !L.el.querySelector('.nl-keys')) return;
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); pinKey(e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); pinKey('del'); }
    else if (e.key === 'Escape' || e.key === 'BrowserBack') { e.preventDefault(); showUsers(); }
  }
  document.addEventListener('keydown', loginKeys);

  function loginCheck() {
    /* #/login?jn=0 always gives Jellyfin's own sign-in page, just in case */
    var on = CONFIG.replaceLogin && /^#\/login(\?|$)/.test(location.hash) && !/[?&]jn=0/.test(location.hash) && jfLoginPage();
    var h = document.documentElement.classList;
    if (!on) {
      if (L.el && L.el.isConnected) L.el.remove();
      h.remove('nl-on');
      return;
    }
    addLoginStyles();
    h.add('nl-on');
    if (L.el && L.el.isConnected) return;
    if (ssoAuto()) return;
    if (!L.el) { L.el = el('div'); L.el.id = LID; }
    document.body.appendChild(L.el);
    Promise.all([
      api().getJSON(api().getUrl('Users/Public')).catch(function () { return []; }),
      api().getPublicSystemInfo().catch(function () { return null; })
    ]).then(function (r) {
      L.users = r[0] || [];
      L.server = (r[1] && r[1].ServerName) || '';
      if (!L.el.isConnected) return;
      if (L.users.length || ssoOnly()) showUsers(); else showPassword(null);
    });
  }

  /* ------------------------------------------------------------------ */
  /* remote control / arrow keys on every NOW page                      */
  /* ------------------------------------------------------------------ */
  var REMOTE = { used: false };
  var FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex="0"]';

  function usable(c) {
    if (!c.offsetParent && getComputedStyle(c).position !== 'fixed') return false;
    if (c.closest('.nh-slide:not(.is-active)')) return false;          // hidden banner slides
    var st = getComputedStyle(c);
    return st.visibility !== 'hidden' && st.display !== 'none';
  }

  /* nearest control in the given direction, across the given areas */
  /* the banner sits behind the rows, so measure it by its text block */
  function rectOf(c) {
    if (c.type === 'checkbox' && c.closest('label')) return c.closest('label').getBoundingClientRect();
    var info = c.classList.contains('nh-slide') && c.querySelector('.nh-info');
    return (info || c).getBoundingClientRect();
  }

  function spatialMove(roots, cur, dir) {
    var r = rectOf(cur);
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var best = null, bestScore = Infinity, list = [];
    roots.forEach(function (root) {
      if (!root) return;
      root.querySelectorAll(FOCUSABLE).forEach(function (c) {
        if (c === cur || !usable(c) || c.classList.contains('nn-logo')) return;   // the site's name is for clicking, not a stop for the arrows
        var b = rectOf(c);
        if (!b.width || !b.height) return;
        var main, side;
        /* sideways distance: 0 when the two overlap, else the gap */
        var gapX = Math.max(0, b.left - cx, cx - b.right), gapY = Math.max(0, b.top - cy, cy - b.bottom);
        if (dir === 'right') { if (b.left < r.right - 4) return; main = b.left - r.right; side = gapY; }
        if (dir === 'left')  { if (b.right > r.left + 4) return; main = r.left - b.right; side = gapY; }
        if (dir === 'down')  { if (b.top < r.bottom - 4) return; main = b.top - r.bottom; side = gapX; }
        if (dir === 'up')    { if (b.bottom > r.top + 4) return; main = r.top - b.bottom; side = gapX; }
        list.push({ c: c, main: main, side: side });
      });
    });
    if (!list.length) return null;
    if (dir === 'up' || dir === 'down') {
      /* up/down: go to the nearest row, then the closest thing in it */
      var near = Math.min.apply(null, list.map(function (x) { return x.main; }));
      list = list.filter(function (x) { return x.main <= near + 48; });
      list.forEach(function (x) { var sc = x.side * 4 + x.main; if (sc < bestScore) { bestScore = sc; best = x.c; } });
    } else {
      list.forEach(function (x) { var sc = x.main + x.side * 4; if (sc < bestScore) { bestScore = sc; best = x.c; } });
    }
    return best;
  }

  function focusEl(c) {
    c.focus({ preventScroll: true });
    if (NAV.el && NAV.el.contains(c)) return;                  // the menu never scrolls
    if (c.classList.contains('nh-slide')) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    var topBox = c.closest && c.closest('.nd-top, .nd-album');
    if (topBox) { topBox.parentNode.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    c.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /* the last thing selected on a page (to come back to from the menu) */
  function lastIn(area) {
    return area === B.el ? B.lastFocus : area === S.root ? S.lastFocus
         : (typeof D !== 'undefined' && area === D.el) ? D.lastFocus
         : (typeof ST !== 'undefined' && area === ST.el) ? ST.lastFocus : (area === SR.el ? SR.lastFocus : null);
  }

  /* the NOW page on screen right now, if any */
  function activeArea() {
    var h = document.documentElement.classList;
    if (h.contains('nl-on') && typeof L !== 'undefined') return L.el;
    if (h.contains('ns-on')) return SR.el;
    if (typeof D !== 'undefined' && h.contains('nd-on')) return D.el;
    if (typeof ST !== 'undefined' && h.contains('nst-on')) return ST.el;
    if (h.contains('nb-on')) return B.el;
    if (S.root && S.root.isConnected) return S.root;
    return null;
  }

  function firstFocus(area) {
    if (!area) return null;
    var pick = area === SR.el ? '.ns-key, .ns-input'
             : area === B.el ? '.nb-card'
             : (typeof D !== 'undefined' && area === D.el) ? '.nd-btn'
             : (typeof ST !== 'undefined' && area === ST.el) ? '.nst-item'
             : (typeof L !== 'undefined' && area === L.el) ? '.nl-user, .nl-key, .nl-input'
             : '.nh-row .nh-tile:not(.nh-empty), .nh-slide.is-active';
    var c = [].slice.call(area.querySelectorAll(pick)).filter(usable)[0];
    return c || [].slice.call(area.querySelectorAll(FOCUSABLE)).filter(usable)[0] || null;
  }

  var FORMLAST = null;                              // last control used in a settings form
  document.addEventListener('focusin', function (e) {
    if (document.documentElement.classList.contains('nst-side') && e.target.closest &&
        e.target.closest('.skinBody .page')) FORMLAST = e.target;
  }, true);

  function firstIn(root) {
    return [].slice.call(root.querySelectorAll(FOCUSABLE)).filter(function (c) {
      var r = rectOf(c); return usable(c) && r.width && r.height && r.bottom > 64;
    })[0] || null;
  }

  /* the menu's stop when coming up off a page: the page it's on, never the site's name */
  function navStop() {
    return NAV.el.querySelector('.is-on') || [].filter.call(NAV.el.querySelectorAll(FOCUSABLE), function (c) {
      return usable(c) && !c.classList.contains('nn-logo'); })[0];
  }

  function spatialKey(e) {
    var dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    if (!dir || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    var area = activeArea();
    if (!area) return;
    REMOTE.used = true;
    var cur = document.activeElement;
    if (cur && cur.closest && cur.closest('[role=listbox],[role=menu],.MuiPopover-root,.MuiModal-root,.dialogContainer')) return;
    /* settings with a form on the right: the form counts as part of the page */
    var form = (typeof ST !== 'undefined' && area === ST.el && document.documentElement.classList.contains('nst-side'))
      ? document.querySelector('.skinBody .page:not(.hide)') : null;
    var inArea = cur && (area.contains(cur) || (form && form.contains(cur)) || (NAV.el && NAV.el.contains(cur)));
    if (!inArea) {                                   // nothing selected yet: start on the first tile
      var f = firstFocus(area);
      if (f) { e.preventDefault(); e.stopPropagation(); focusEl(f); }
      return;
    }
    if ((cur.tagName === 'TEXTAREA' || (cur.tagName === 'INPUT' && !/checkbox|radio|button|submit|range/.test(cur.type))) &&
        (dir === 'left' || dir === 'right')) return;   // move the text cursor
    var onNav = NAV.el && NAV.el.contains(cur), best;
    if (onNav) {
      /* the menu is fixed at the top, so treat it as its own strip:
         left/right along it, down back into the page */
      if (dir === 'down') best = (area.contains(lastIn(area)) && usable(lastIn(area)) && lastIn(area)) || firstFocus(area);
      else if (dir !== 'up') best = spatialMove([NAV.el], cur, dir);
    } else if (form) {
      if (area.contains(cur)) {                       // in the list: up/down along it, right into the form
        best = dir === 'right' ? (form.contains(FORMLAST) && usable(FORMLAST) ? FORMLAST : firstIn(form)) : spatialMove([area], cur, dir);
      } else {                                         // in the form: left back to the list
        best = dir === 'left' ? (spatialMove([form], cur, dir) || area.querySelector('.nst-item.is-sel'))
                              : spatialMove([form], cur, dir);
      }
      if (!best && dir === 'up' && NAV.el) best = navStop();
    } else if (cur.closest('.nlc-admin') && area === ST.el) {
      /* an admin form beside the list: up and down stay in it, left goes back */
      var box = cur.closest('.nlc-admin');
      if (box.classList.contains('nop-admin') && (dir === 'up' || dir === 'down')) {
        var all = [].filter.call(box.querySelectorAll(FOCUSABLE), function (n) { return usable(n) && !n.disabled; });   // one per line
        best = all[all.indexOf(cur) + (dir === 'up' ? -1 : 1)];
      } else best = spatialMove([box], cur, dir);
      if (!best && dir === 'left') best = area.querySelector('.nst-item.is-sel');
      if (!best && dir === 'up' && NAV.el) best = navStop();
    } else {
      best = spatialMove([area], cur, dir);
      if (!best && dir === 'up' && NAV.el) best = navStop();
    }
    if (!best) { if (onNav || dir === 'up' || dir === 'down') { e.preventDefault(); e.stopPropagation(); } return; }
    e.preventDefault();
    e.stopPropagation();                            // don't let Jellyfin move focus as well
    /* up into the menu from a title's page: there may be nothing to select above
       the rows (an actor's photo and words), so show the top of the page too */
    if (!onNav && NAV.el && NAV.el.contains(best) && typeof D !== 'undefined' && area === D.el) {
      (wholePage() ? window : area).scrollTo({ top: 0, behavior: 'smooth' });
    }
    focusEl(best);
  }

  /* Back on a keyboard (Backspace or Escape), like a remote's Back button:
     film/show, browse and settings pages. Not while typing, not with a menu
     or dialog open, and not on search or sign-in, which use those keys. */
  function backKey(e) {
    if (!/^(Backspace|Escape|BrowserBack|GoBack)$/.test(e.key) || e.defaultPrevented ||
        e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var area = activeArea();
    if (!area || area === SR.el || (typeof L !== 'undefined' && area === L.el)) return;
    var t = document.activeElement;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    /* (Jellyfin keeps its closed menus in the page, hidden) */
    var open = [].some.call(document.querySelectorAll('.MuiPopover-root, .MuiModal-root, .dialogContainer .dialog, [role=listbox], [role=menu]'),
      function (m) { return m.getClientRects().length && getComputedStyle(m).visibility !== 'hidden' && m.getAttribute('aria-hidden') !== 'true'; });
    if (open) return;
    if (/^#\/home/.test(location.hash) || history.length < 2) return;
    e.preventDefault();
    e.stopPropagation();                            // so Jellyfin doesn't go back a second time
    history.back();
  }

  /* Enter / OK on things that aren't links or buttons (the banner) */
  function enterKey(e) {
    if (e.key !== 'Enter' || e.defaultPrevented) return;
    var t = document.activeElement;
    if (t && t.tagName === 'INPUT' && t.type === 'checkbox') { e.preventDefault(); t.click(); return; }
    if (t && t.getAttribute && (t.getAttribute('role') === 'combobox' || t.getAttribute('aria-haspopup'))) return;   // opens itself
    if (t && t.getAttribute && t.getAttribute('tabindex') === '0' && t.tagName !== 'A' && t.tagName !== 'BUTTON') {
      e.preventDefault();
      t.click();
    }
  }

  /* remember the last thing selected on each page, to return to it after Back */
  function rememberFocus(e) {
    var t = e.target;
    if (S.root && S.root.contains(t)) S.lastFocus = t;
    if (B.el && B.el.contains(t)) B.lastFocus = t;
    if (SR.el && SR.el.contains(t)) SR.lastFocus = t;
    if (typeof D !== 'undefined' && D.el && D.el.contains(t)) D.lastFocus = t;
    if (typeof ST !== 'undefined' && ST.el && ST.el.contains(t)) ST.lastFocus = t;
  }
  function restoreFocus(last, area) {
    if (!REMOTE.used && !isTv()) return;
    setTimeout(function () {
      var c = last && last.isConnected && usable(last) ? last : firstFocus(area);
      if (c && (!document.activeElement || document.activeElement === document.body)) focusEl(c);
    }, 60);
  }

  /* a library card covers the page, so keys stay on it: otherwise the arrows
     went on moving round the page underneath. Up and down scroll it, when it's
     taller than the screen */
  function cardKey(e) {
    var o = document.getElementById(LCID), btn = o && o.querySelector('.nlc-btn');
    if (!btn || e.altKey || e.ctrlKey || e.metaKey) return;
    var arrow = /^Arrow(Up|Down|Left|Right)$/.test(e.key);
    if (!arrow && o.contains(document.activeElement)) return;      // Enter, Tab: the card's own
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') o.scrollTop += e.key === 'ArrowUp' ? -80 : 80;
    if (document.activeElement !== btn) btn.focus({ preventScroll: arrow });
  }

  function setupRemote() {
    window.addEventListener('keydown', cardKey, true);        // before everything else
    document.addEventListener('keydown', spatialKey, true);   // before Jellyfin's own handler
    document.addEventListener('keydown', enterKey, true);
    document.addEventListener('keydown', backKey);
    document.addEventListener('focusin', rememberFocus, true);
  }

  function searchCheck() {
    var on = CONFIG.replaceSearch && location.hash.indexOf('#/search') === 0 && uid();
    if (!on) {
      if (SR.el && SR.el.isConnected) SR.el.remove();
      document.documentElement.classList.remove('ns-on');
      return;
    }
    addStyles();
    addSearchStyles();
    if (!SR.el) SR.el = searchBuild();
    if (!SR.el.isConnected) {
      document.body.appendChild(SR.el);
      document.documentElement.classList.add('ns-on');
      var q = new URLSearchParams(location.hash.split('?')[1] || '').get('query') || SR.q || '';
      setQuery(q);
      setTimeout(focusSearch, 50);
    }
  }

  /* ------------------------------------------------------------------ */
  /* NOW-style top menu: logo, search, Home, libraries, settings cog     */
  /* (drawn over Jellyfin's own left-hand links, which are hidden)      */
  /* ------------------------------------------------------------------ */
  var NAV = { el: null, views: null, name: null, loading: false, user: null };
  var ICON_SEARCH = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" ' +
    'd="M10 3a7 7 0 0 1 5.6 11.2l4.6 4.6-1.4 1.4-4.6-4.6A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg>';
  var ICON_COG = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" ' +
    'd="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.3h-4l-.4 2.6a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 ' +
    '3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1l.4 2.6h4l.4-2.6a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5L19.4 ' +
    '13zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/></svg>';

  function addNavStyles() {
    if (document.getElementById('now-nav-style')) return;
    var css = `
html.nn-on header.MuiAppBar-root .MuiToolbar-root > .MuiStack-root:first-of-type{visibility:hidden !important;}
html.nn-on header.MuiAppBar-root a[href^="#/search"]{display:none !important;}
/* the profile picture is hidden; the cog opens its menu. The button is
   parked under the cog so the menu drops down from there. */
html.nn-on header.MuiAppBar-root button[aria-label="User Menu"]{position:fixed !important;
  top:var(--nn-cog-y,16px);left:var(--nn-cog-x,90%);width:var(--nn-cog-w,24px);height:var(--nn-cog-h,24px);
  min-width:0 !important;padding:0 !important;margin:0 !important;opacity:0 !important;pointer-events:none !important;}
/* SyncPlay and Cast leave the top bar: they're on film, show and album
   pages instead. Jellyfin's buttons stay (invisible) so their menus still
   work, moved under our button when it's pressed. */
html.nn-on header.MuiAppBar-root button:is([aria-label="SyncPlay"],[aria-label="Cast to Device"]){position:fixed !important;
  top:var(--jn-anchor-y,-200px) !important;left:var(--jn-anchor-x,-200px) !important;width:var(--jn-anchor-w,40px) !important;
  height:var(--jn-anchor-h,40px) !important;opacity:0 !important;pointer-events:none !important;margin:0 !important;}
/* Jellyfin's own top bar is invisible under the NOW menu, but it still caught
   clicks, including from its hidden second row (library tabs), which covers
   the top of the page after a refresh. Let clicks go through it. */
@media (min-width:801px){
  html.nn-on header.MuiAppBar-root{pointer-events:none !important;}
  /* Jellyfin shows its side-menu button on smaller screens; the NOW menu
     already has everything in it */
  html.nn-on header.MuiAppBar-root button[aria-label="Open Menu"]{display:none !important;}
}
/* phones: Jellyfin's side menu (the ☰ drawer) in the NOW style, laid out
   like the Settings list, with only what the NOW menu has */
html.nn-on .MuiDrawer-root .MuiBackdrop-root{background:rgba(0,0,0,.6) !important;}
html.nn-on .MuiDrawer-paper{background:var(--now-bg,#0b1315) !important;box-shadow:none !important;
  border-right:1px solid rgba(255,255,255,.06);width:min(80vw,300px) !important;font-family:var(--now-font,inherit);}
html.nn-on .MuiDrawer-paper .MuiList-root{padding:0 0 1em;}
html.nn-on .MuiDrawer-paper .MuiListItem-root{padding:0 14px;}
html.nn-on .MuiDrawer-paper .MuiListItemButton-root{min-height:48px;margin:3px 0;padding:0 14px;border-radius:999px;
  background:rgba(255,255,255,.05);border-left:3px solid transparent;transition:background .12s;}
html.nn-on .MuiDrawer-paper .MuiListItemButton-root:hover,
html.nn-on .MuiDrawer-paper .MuiListItemButton-root.Mui-focusVisible{background:rgba(255,255,255,.11) !important;}
html.nn-on .MuiDrawer-paper .MuiListItemButton-root.jn-cur,
html.nn-on .MuiDrawer-paper .MuiListItemButton-root.Mui-selected{background:rgba(255,255,255,.11) !important;
  border-left-color:var(--now-focus,#19a7a3);}
html.nn-on .MuiDrawer-paper .MuiListItemIcon-root{min-width:38px;color:rgba(255,255,255,.85);}
html.nn-on .MuiDrawer-paper .MuiListItemText-primary{font-size:.98rem;font-weight:400;}
html.nn-on .MuiDrawer-paper .MuiDivider-root{display:none;}
html.nn-on .MuiDrawer-paper .MuiListSubheader-root{background:transparent !important;color:rgba(255,255,255,.5);
  font-size:.72rem;font-weight:600;letter-spacing:.12em;text-transform:uppercase;line-height:1;padding:1.6em 14px .7em;}
/* the first entry (Jellyfin's logo, server name and version) becomes the wordmark */
html.nn-on .MuiDrawer-paper .MuiList-root > .MuiListItem-root:first-child .MuiListItemButton-root{background:none !important;
  border-left-color:transparent !important;min-height:64px;margin:0 0 .6em;padding:0 3px;}
html.nn-on .MuiDrawer-paper .MuiList-root > .MuiListItem-root:first-child .MuiListItemIcon-root,
html.nn-on .MuiDrawer-paper .MuiList-root > .MuiListItem-root:first-child .MuiListItemText-secondary{display:none;}
html.nn-on .MuiDrawer-paper .MuiList-root > .MuiListItem-root:first-child .MuiListItemText-primary{font-weight:800;
  font-size:1.5rem;letter-spacing:-.02em;}
/* the NOW menu has no Favourites or Collections library */
html.nn-on.nh-hide-fav .MuiDrawer-paper .MuiListItem-root:has(> a[href="#/home?tab=1"]),
html.nn-on .MuiDrawer-paper .MuiListItem-root:has(> a[href^="#/boxsets"]){display:none;}
/* pop-up menus (Cast, Party, choices in forms) */
html.nn-on :is(.MuiMenu-paper,.MuiPopover-paper){background:var(--now-surface,#121c1f) !important;border-radius:12px !important;
  border:1px solid rgba(255,255,255,.08);box-shadow:0 14px 34px rgba(0,0,0,.6) !important;}
html.nn-on :is(.MuiMenu-paper,.MuiPopover-paper) .MuiMenuItem-root{min-height:44px;border-left:3px solid transparent;font-size:.95rem;}
html.nn-on :is(.MuiMenu-paper,.MuiPopover-paper) .MuiMenuItem-root:hover,
html.nn-on :is(.MuiMenu-paper,.MuiPopover-paper) .MuiMenuItem-root.Mui-focusVisible{background:rgba(255,255,255,.08) !important;
  border-left-color:var(--now-focus,#19a7a3);}
html.nn-on :is(.MuiMenu-paper,.MuiPopover-paper) .MuiMenuItem-root.Mui-selected{background:rgba(25,167,163,.18) !important;
  border-left-color:var(--now-focus,#19a7a3);}
html.nn-on :is(.MuiMenu-paper,.MuiPopover-paper) .MuiListItemIcon-root{color:rgba(255,255,255,.85);}
html.nn-on :is(.MuiMenu-paper,.MuiPopover-paper) .MuiDivider-root{border-color:rgba(255,255,255,.08);}
/* logo on the left, the rest of the menu centred across the bar, like NOW */
/* The bar draws its own background: a soft fade at the top of a page,
   solid Night once you scroll. It reaches up under the status bar of an
   iPad or iPhone home-screen app, and lays out without transforms (iPad
   Safari can redraw transformed text blurry after fullscreen video). */
/* iPadOS 26 draws a soft dimming blur over the top ~35px below the status bar
   of a home-screen app, which smeared the tops of the menu letters. There
   (status bar present, iPad/desktop layout) the bar is --nn-drop taller and
   the logo and links sit that much lower, clear of it. 0 everywhere else. */
@media (min-width:801px){:root{--nn-drop:min(env(safe-area-inset-top,0px),12px);}}
@media (max-width:800px){:root{--nn-drop:min(env(safe-area-inset-top,0px),16px);}}   /* phones: the fade reaches further */
/* home-screen web apps on iOS: when the page under a NOW page is shorter than
   the screen (Search, Settings), iOS sizes the window without the status bar's
   height and leaves an empty band along the bottom, lifting the bottom pill and
   notices with it. Keeping the page at least screen-tall stops that. */
html.nn-on body{min-height:calc(100% + env(safe-area-inset-top,0px));}
/* iPhones in a browser tab (not a home-screen app, and not Android, whose
   toolbar is at the top): the bottom pill, and what
   sits above it, a little higher. When iPhone Safari's toolbar opens out again
   after scrolling, a pinned bar within its reach gives the toolbar its colour,
   and the dark pill turned it into a dark strip. Up here it keeps the teal. */
@supports (-webkit-touch-callout:none){@media (max-width:800px) and (display-mode:browser){:root{--nn-lift:22px;}
  /* the top bar's backing is a fade, which Safari can't read as one colour, so
     it fell back to a dark colour of its own for the bottom toolbar as well:
     a thin solid strip of the same dark along the very top (under the fade,
     so it doesn't show) gives it one, and the bottom keeps the page's teal */
  html.nn-on #now-nav{height:4px;background-color:#0b1315;}}}
/* the page's own colour is the teal the NOW pages fade to at the bottom, so
   where the page runs on under Safari's shrunk toolbar (scrolling Home on a
   phone) it carries the teal on instead of a dark band. Phones only: on an
   iPad, Safari would colour its top bar with it. Not on the admin pages,
   which keep their own, or while a video plays. */
@media (max-width:800px){html.nn-on:not(.jn-admin):not(.jn-player),html.nn-on:not(.jn-admin):not(.jn-player) body{background-color:#164c50 !important;}}
/* the home-screen app on an iPhone has no toolbar to colour, and iOS tints the
   status bar with the page's colour, so there it's the top bar's dark */
@supports (-webkit-touch-callout:none){@media (max-width:800px) and (display-mode:standalone){
  html.nn-on:not(.jn-admin):not(.jn-player),html.nn-on:not(.jn-admin):not(.jn-player) body{background-color:#0b1315 !important;}}}
#now-nav{position:fixed;top:0;left:0;right:0;box-sizing:border-box;height:calc(64px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));
  padding-top:env(safe-area-inset-top,0px);z-index:1101;font-family:var(--now-font,inherit);pointer-events:none;}
/* the bar's own background. Home and title pages: none, the picture runs up
   behind the links and the page's own shading carries them; a solid layer
   fades in as the page scrolls (--nn-solid, 0 to 1). */
#now-nav::after{content:"";position:absolute;left:0;right:0;top:0;bottom:0;z-index:-1;pointer-events:none;
  background:var(--now-bg,#0b1315);opacity:var(--nn-solid,0);}
#now-nav::before{content:"";position:absolute;left:0;right:0;top:0;bottom:0;z-index:-1;pointer-events:none;display:none;}
@media (min-width:801px){
  /* one see-through bar on every page: Night at 55%, with the page behind
     it blurred (frosted glass) */
  #now-nav::after{opacity:1 !important;background:rgba(11,19,21,.55);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);}
  #now-nav::before{display:none !important;}
  /* search and settings: plain navy */
  html.ns-on #now-nav::before,html.nst-on #now-nav::before{display:none;background:var(--now-bg,#0b1315);}
}
/* home-screen apps run under the status bar (iPad, iPhone): Jellyfin's own
   top bar steps down below it too */
header.MuiAppBar-root{padding-top:env(safe-area-inset-top,0px) !important;}
/* Safari 26 (iPad, iPhone) paints the status bar solid in the colour of any
   pinned full-screen layer with a background colour. Full-screen layers draw
   their background as an image instead, so the picture shows through there */
html.nn-on .backgroundContainer{background-color:transparent !important;background-image:linear-gradient(var(--now-bg,#0b1315),var(--now-bg,#0b1315)) !important;}
@media (min-width:801px){
  /* the NOW bar has its own background. (Stronger than the theme file's
     rules, which make Jellyfin's 54px header solid once you scroll.) */
  html.nn-on body header.MuiAppBar-root.MuiAppBar-root{background:none !important;}
}
#now-nav a,#now-nav button{pointer-events:auto;color:rgba(255,255,255,.8);text-decoration:none;}
/* menu text: semi-bold and near-white, in whole pixels (15px text on a 20px line) */
#now-nav .nn-logo{position:absolute;left:3.3%;top:calc(env(safe-area-inset-top,0px) + var(--nn-drop,0px));height:64px;display:flex;align-items:center;
  font-weight:800;font-size:1.6rem;letter-spacing:-.02em;color:#fff;white-space:nowrap;}
#now-nav .nn-links{position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + var(--nn-drop,0px));height:64px;pointer-events:none;
  display:flex;justify-content:center;align-items:center;gap:clamp(1.1em,2.4vw,2.4em);}
#now-nav .nn-links a,#now-nav .nn-links button{position:relative;font-size:15px;line-height:20px;font-weight:600;letter-spacing:.01em;padding:10px 0;color:rgba(255,255,255,.95);
  white-space:nowrap;background:none;border:0;font-family:inherit;cursor:pointer;}
#now-nav .nn-links a:hover,#now-nav .nn-links button:hover{color:#fff;}
#now-nav .nn-links .is-on{color:#22c3be;font-weight:700;}     /* Light Teal: the page you're on */
#now-nav .nn-links .is-on::after{content:"";position:absolute;left:0;right:0;bottom:-3px;height:2px;background:#22c3be;}
#now-nav .nn-links .nn-icon{display:flex;align-items:center;padding:10px 2px;}
#now-nav .nn-cog.has-update::before{content:"";position:absolute;top:.2em;right:-.3em;width:8px;height:8px;border-radius:50%;
  background:var(--now-focus,#19a7a3);box-shadow:0 0 0 2px rgba(11,19,21,.9);}
#now-nav .nn-links a:focus-visible,#now-nav .nn-links button:focus-visible{outline:2px solid var(--now-focus,#19a7a3);outline-offset:4px;}
#now-nav .nn-mtop,#now-nav .nn-tabs,#now-nav .nn-bottom{display:none;}
#now-nav .nn-tabs .nn-net{display:none !important;}   /* Networks: big screens only */
${CONFIG.desktopMusic ? '' : '@media (min-width:801px){#now-nav .nn-links .nn-music{display:none;}}   /* Music: phones only for now */'}
/* desktop: no bar across the top. The links float in one frosted glass pill
   in the middle (the page you're on gets a lighter pill of its own), and the
   wordmark sits on its own with a soft shadow */
@media (min-width:801px){
  /* no bar, but once the page scrolls a soft fade (no edge) darkens and blurs
     the top of the screen, so titles and cards scrolling up there melt away
     behind the pill and the wordmark instead of showing through sharp */
  #now-nav::after{bottom:-40px;opacity:var(--nn-solid,0) !important;
    background:linear-gradient(180deg,rgba(11,19,21,.88) 0%,rgba(11,19,21,.72) 25%,rgba(11,19,21,.48) 48%,rgba(11,19,21,.24) 68%,rgba(11,19,21,.08) 86%,rgba(11,19,21,0) 100%) !important;
    -webkit-backdrop-filter:none !important;backdrop-filter:none !important;   /* no blur: blurring bright pictures left a white haze */
    bottom:-90px;-webkit-mask-image:none;mask-image:none;}   /* taller and eased instead of masked, so it tapers off gently */
  #now-nav .nn-logo{text-shadow:0 1px 12px rgba(0,0,0,.55);}
  /* behind the wordmark: a soft dark cloud with no edge, blurring what's
     behind it and tapering away to nothing, so it reads over the rows */
  #now-nav .nn-logo::before{content:"";position:absolute;z-index:-1;left:-56px;right:-56px;top:-16px;bottom:-12px;pointer-events:none;
    background:radial-gradient(closest-side,rgba(11,19,21,.5) 0%,rgba(11,19,21,.32) 45%,rgba(11,19,21,.12) 75%,rgba(11,19,21,0) 100%);
    -webkit-mask-image:radial-gradient(closest-side,#000 20%,rgba(0,0,0,.5) 65%,transparent 100%);mask-image:radial-gradient(closest-side,#000 20%,rgba(0,0,0,.5) 65%,transparent 100%);}
  #now-nav .nn-links{left:50%;right:auto;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + var(--nn-drop,0px) + 10px);height:44px;
    gap:2px;padding:0 5px;border-radius:999px;pointer-events:auto;box-sizing:border-box;
    background:rgba(11,19,21,.45);-webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5);
    box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),inset 0 1px 0 rgba(255,255,255,.16),0 8px 24px rgba(0,0,0,.3);}
  #now-nav .nn-links a,#now-nav .nn-links button{padding:7px 15px;border-radius:999px;transition:background-color .15s;}
  #now-nav .nn-links .nn-icon{padding:7px 11px;}
  #now-nav .nn-links a:hover,#now-nav .nn-links button:hover{background:rgba(255,255,255,.08);}
  #now-nav .nn-links .is-on{color:#fff;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);}
  #now-nav .nn-links .is-on::after{display:none;}
  #now-nav .nn-links a:focus-visible,#now-nav .nn-links button:focus-visible{outline-offset:-2px;}
  #now-nav .nn-cog.has-update::before{top:5px;right:6px;}
  /* Movies, Shows, Networks, search and settings: their dark side panel's
     shading carries on up behind the pill, so there's no line where the
     panel starts under the top bar */
  html.ns-on #now-nav::before,html.nst-on #now-nav::before{display:block !important;}
}
/* phones, like the NOW app: wordmark in the middle and the cog on the right,
   a row of tabs (Home and your libraries) under it on Home and the library
   pages, and Home / Search / Next Up along the bottom. Jellyfin's own top
   bar is hidden. */
@media (max-width:800px){
  html.nn-on header.MuiAppBar-root{visibility:hidden !important;pointer-events:none !important;}
  #now-nav{height:0;padding:0;}
  #now-nav::after{display:none;}
  /* one frosted panel behind the wordmark strip and the tabs row, so the
     two read as one bar with no seam between their blurs */
  #now-nav::before{display:block;position:fixed;top:0;left:0;right:0;bottom:auto;height:calc(52px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));z-index:-1;
    background:rgba(11,19,21,.55);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);}
  html.nn-tabs #now-nav::before{height:calc(96px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));}
  #now-nav .nn-logo,#now-nav .nn-links{display:none;}
  #now-nav .nn-mtop{display:flex;position:fixed;top:0;left:0;right:0;box-sizing:border-box;height:calc(52px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));padding-top:calc(env(safe-area-inset-top,0px) + var(--nn-drop,0px));align-items:center;justify-content:center;
    background:none;pointer-events:auto;}
  #now-nav .nn-mlogo{font-weight:800;font-size:1.35rem;letter-spacing:-.02em;color:#fff;white-space:nowrap;
    max-width:64vw;overflow:hidden;text-overflow:ellipsis;}
  #now-nav .nn-mtop .nn-cog{position:absolute;right:10px;top:calc(env(safe-area-inset-top,0px) + var(--nn-drop,0px));bottom:0;margin:auto 0;height:44px;box-sizing:border-box;display:flex;padding:10px;
    background:none;border:0;cursor:pointer;color:#fff;}
  #now-nav .nn-mtop .nn-cog svg{width:23px;height:23px;}
  #now-nav .nn-mtop .nn-cog.has-update::before{top:8px;right:7px;}
  #now-nav .nn-mback{position:absolute;left:6px;top:calc(env(safe-area-inset-top,0px) + var(--nn-drop,0px));bottom:0;margin:auto 0;height:44px;box-sizing:border-box;display:flex;padding:10px;
    background:none;border:0;cursor:pointer;color:#fff;}
  #now-nav .nn-mback svg{width:24px;height:24px;fill:currentColor;}
  html.nn-root #now-nav .nn-mback{display:none;}
  html.nn-tabs #now-nav .nn-tabs{display:flex;position:fixed;top:calc(52px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));left:0;right:0;height:44px;gap:1.7em;padding:0 16px;
    overflow-x:auto;scrollbar-width:none;background:none;border-bottom:1px solid rgba(255,255,255,.1);
    pointer-events:auto;}
  #now-nav .nn-tabs::-webkit-scrollbar{display:none;}
  /* centred, but still scrolls from the first tab if there are too many to fit */
  #now-nav .nn-tabs a:first-child{margin-left:auto;}
  #now-nav .nn-tabs a:last-child{margin-right:auto;}
  #now-nav .nn-tabs a{position:relative;flex:0 0 auto;font-size:.98rem;line-height:44px;color:rgba(255,255,255,.62);}
  #now-nav .nn-tabs a.is-on{color:#22c3be;font-weight:700;}     /* Light Teal, like the desktop bar */
  #now-nav .nn-tabs a.is-on::after{content:"";position:absolute;left:0;right:0;bottom:0;height:3px;background:#22c3be;}
  /* on an iPhone home screen the page reaches the bottom edge: the bar keeps
     its 56px and adds the home-indicator space underneath (border-box, so
     that space isn't added twice) */
  #now-nav .nn-bottom{display:flex;position:fixed;left:0;right:0;bottom:0;box-sizing:border-box;
    height:calc(56px + env(safe-area-inset-bottom,0px));padding-bottom:env(safe-area-inset-bottom,0px);background:rgba(11,19,21,.72);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);border-top:1px solid rgba(255,255,255,.08);
    pointer-events:auto;}
  #now-nav .nn-bottom a{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;
    gap:4px;font-size:.7rem;color:rgba(255,255,255,.55);}
  #now-nav .nn-bottom svg{width:24px;height:24px;fill:currentColor;}
  #now-nav .nn-bottom a.is-on{color:#22c3be;}
  #now-nav .nn-bottom a.is-on::before{content:"";position:absolute;top:-1px;left:28%;right:28%;height:2px;background:#22c3be;}
  /* room for the bars */
  html.nn-on.nn-tabs #${BID}{padding-top:calc(96px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));}
  html.nn-on #${BID},html.nn-on #${STID}{padding-bottom:calc(56px + env(safe-area-inset-bottom,0px));}
  html.nn-on #${STID}{padding-top:calc(52px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));}
  html.nn-on #${SID}{padding-top:calc(64px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));padding-bottom:calc(56px + env(safe-area-inset-bottom,0px));}
  html.nn-on #${DID}{padding-bottom:calc(56px + env(safe-area-inset-bottom,0px));}
  html.nn-on #${ID}{padding-top:calc(52px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));}
  html.nn-on.nn-tabs #${ID}{padding-top:calc(96px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));}
  html.nn-on #${ID}{padding-bottom:calc(68px + env(safe-area-inset-bottom,0px));}
  html.nn-on #${ID}{z-index:0;}   /* own layer, so the banner's reflection paints above Jellyfin's page backgrounds */
  html.nn-on .skinBody{padding-bottom:calc(56px + env(safe-area-inset-bottom,0px));}
  /* glass, like the desktop: no bars across the screen. A soft dark fade at
     the top (no blur, no edge) keeps the wordmark readable; the tabs float in
     a glass pill under it, the cog and back button sit in glass circles, and
     Home / Search / Next Up float in a glass pill above the bottom edge */
  #now-nav::before{-webkit-backdrop-filter:none;backdrop-filter:none;--s:calc(env(safe-area-inset-top,0px) + var(--nn-drop,0px));--f:130px;height:calc(var(--s) + var(--f));
    /* solid under the status bar, then eased out: it starts at full strength, so there's no line where the status bar ends */
    background:linear-gradient(180deg,rgb(11,19,21) var(--s),rgba(11,19,21,.97) calc(var(--s) + var(--f)*.12),rgba(11,19,21,.86) calc(var(--s) + var(--f)*.28),
      rgba(11,19,21,.64) calc(var(--s) + var(--f)*.46),rgba(11,19,21,.36) calc(var(--s) + var(--f)*.65),rgba(11,19,21,.13) calc(var(--s) + var(--f)*.83),rgba(11,19,21,0) 100%);}
  html.nn-tabs #now-nav::before{--f:180px;height:calc(var(--s) + var(--f));}
  #now-nav .nn-mlogo{text-shadow:0 1px 12px rgba(0,0,0,.55);}
  #now-nav .nn-mtop .nn-cog,#now-nav .nn-mback{width:44px;height:44px;padding:0;align-items:center;justify-content:center;border-radius:50%;
    background:rgba(11,19,21,.45);-webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5);
    box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),inset 0 1px 0 rgba(255,255,255,.16);}
  #now-nav .nn-mtop .nn-cog svg{width:21px;height:21px;}
  #now-nav .nn-mtop .nn-cog.has-update::before{top:4px;right:4px;}
  html.nn-tabs #now-nav .nn-tabs{left:50%;right:auto;transform:translateX(-50%);width:max-content;max-width:calc(100% - 24px);box-sizing:border-box;
    top:calc(52px + env(safe-area-inset-top,0px) + var(--nn-drop,0px));height:44px;gap:2px;padding:0 4px;align-items:center;border:0;border-radius:999px;
    background:rgba(11,19,21,.45);-webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5);
    box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),inset 0 1px 0 rgba(255,255,255,.16),0 6px 18px rgba(0,0,0,.3);}
  /* each tab is the pill's full height to tap (44px); the lighter pill on the
     current one is drawn inside it */
  #now-nav .nn-tabs a{line-height:44px;padding:0 14px;font-size:.92rem;font-weight:600;color:rgba(255,255,255,.8);}
  #now-nav .nn-tabs a.is-on{color:#fff;}
  #now-nav .nn-tabs a.is-on::after{left:0;right:0;top:5px;bottom:5px;height:auto;z-index:-1;border-radius:999px;
    background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);}
  #now-nav .nn-bottom{left:14px;right:14px;bottom:calc(10px + env(safe-area-inset-bottom,0px) + var(--nn-lift,0px));height:60px;padding:0 6px;border:0;border-radius:999px;
    background:rgba(11,19,21,.78);-webkit-backdrop-filter:none;backdrop-filter:none;   /* no blur: next to the screen's edge it goes pale */
    /* a short shadow: a longer one reaches the screen's edge (or Safari's
       toolbar, which is one flat colour) and is cut off in a straight line */
    box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),inset 0 1px 0 rgba(255,255,255,.16),0 3px 7px rgba(0,0,0,.34);}
  #now-nav .nn-bottom a{margin:6px 2px;border-radius:999px;color:rgba(255,255,255,.7);}
  /* compact: only as wide as its three buttons, centred */
  #now-nav .nn-bottom{left:50%;right:auto;transform:translateX(-50%);width:max-content;height:54px;padding:0 5px;gap:2px;}
  #now-nav .nn-bottom a{flex:0 0 auto;min-width:66px;padding:0 12px;margin:5px 0;gap:2px;font-size:.64rem;}
  #now-nav .nn-bottom svg{width:21px;height:21px;}
  #now-nav .nn-bottom a.is-on{color:#fff;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);}
  #now-nav .nn-bottom a.is-on::before{display:none;}
  /* phones: the banner and title pictures start below the tabs, so they
     fade in from the top as well as out at the bottom (no hard edges), and
     the full width shows (no side fade) */
  #${ID} .nh-bg,#${ID} .nh-slide::after,#${DID} .nd-bg,#${BID} .nb-bg{
    -webkit-mask-image:linear-gradient(180deg,transparent 0,#000 30%,#000 55%,transparent 96%) !important;-webkit-mask-composite:source-over !important;
    mask-image:linear-gradient(180deg,transparent 0,#000 30%,#000 55%,transparent 96%) !important;mask-composite:add !important;}
  /* room for the floating bottom pill */
  html.nn-on #${BID},html.nn-on #${STID},html.nn-on #${SID},html.nn-on #${DID},html.nn-on .skinBody{padding-bottom:calc(80px + env(safe-area-inset-bottom,0px) + var(--nn-lift,0px));}
  html.nn-on #${ID}{padding-bottom:calc(92px + env(safe-area-inset-bottom,0px) + var(--nn-lift,0px));}
}`;
    var s = document.createElement('style');
    s.id = 'now-nav-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  /* Figtree: free, and close to the NOW app's own (private) typeface. The
     whole site's font, signed in or not (the sign-in page too), Jellyfin's
     own pages and menus included */
  function addFont() {
    if (document.getElementById('jn-font-style')) return;
    /* the font files come with the install (jellynow/fonts); the copy online
       is only used if they're missing */
    var face = function (file, range) {
      return '@font-face{font-family:\'Figtree Variable\';font-style:normal;font-display:swap;font-weight:300 900;' +
        'src:url(jellynow/fonts/' + file + ') format(\'woff2\'),' +
        'url(https://cdn.jsdelivr.net/npm/@fontsource-variable/figtree@5/files/' + file + ') format(\'woff2\');' +
        'unicode-range:' + range + ';}';
    };
    var s = document.createElement('style');
    s.id = 'jn-font-style';
    s.textContent = face('figtree-latin-ext-wght-normal.woff2', 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF') +
      face('figtree-latin-wght-normal.woff2', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD') +
      ':root{--now-font:\'Figtree Variable\',-apple-system,"Segoe UI",Roboto,Arial,sans-serif;}' +
      'html body{font-family:var(--now-font) !important;}';
    document.head.appendChild(s);
  }

  /* admin pages keep Jellyfin's layout; only the colours change: NOW's
     teal-black instead of grey, teal instead of Jellyfin's blue, square corners */
  function addAdminStyles() {
    if (document.getElementById('jn-admin-style')) return;
    var T = 'var(--now-focus,#19a7a3)', A = 'html.jn-admin ';
    var css = `
${A}body,${A}.backgroundContainer,${A}.skinBody,${A}main{background-color:var(--now-bg,#0b1315) !important;}
${A}header.MuiAppBar-root{background:rgba(11,19,21,.97) !important;box-shadow:none !important;
  border-bottom:1px solid rgba(255,255,255,.06);}
${A}.MuiDrawer-paper{background:#0e1a1d !important;background-image:none !important;border-color:rgba(255,255,255,.06) !important;}
${A}.MuiPaper-root:not(.MuiAppBar-root):not(.MuiDrawer-paper):not(.MuiAlert-root):not(.MuiSnackbarContent-root){
  background-color:#14242a !important;background-image:none !important;}
${A}.MuiPaper-rounded,${A}.MuiButton-root,${A}.MuiOutlinedInput-root,${A}.MuiCard-root,${A}.MuiChip-root,
${A}.MuiAlert-root,${A}.MuiToggleButton-root,${A}.MuiListItemButton-root{border-radius:10px !important;}
/* teal instead of blue */
${A}.MuiButton-containedPrimary{background-color:${T} !important;color:#fff !important;}
${A}.MuiButton-containedPrimary:hover{background-color:#148f8b !important;}
${A}.MuiButton-outlinedPrimary,${A}.MuiButton-textPrimary,${A}.MuiIconButton-colorPrimary{color:${T} !important;}
${A}.MuiButton-outlinedPrimary{border-color:rgba(25,167,163,.55) !important;}
${A}.MuiLink-root,${A}.button-link,${A}a.lnkMediaFolder{color:${T} !important;text-decoration-color:rgba(25,167,163,.4) !important;}
${A}.MuiListItemButton-root.Mui-selected{background-color:rgba(25,167,163,.2) !important;}
${A}.MuiListItemButton-root.Mui-selected .MuiListItemIcon-root,${A}.MuiListItemButton-root.Mui-selected .MuiTypography-root{color:#fff !important;}
${A}.MuiCheckbox-root.Mui-checked,${A}.MuiRadio-root.Mui-checked,${A}.MuiSwitch-switchBase.Mui-checked,
${A}.MuiSvgIcon-colorPrimary,${A}.MuiCircularProgress-colorPrimary{color:${T} !important;}
${A}.Mui-checked + .MuiSwitch-track{background-color:${T} !important;opacity:.6 !important;}
${A}.MuiTabs-indicator,${A}.MuiLinearProgress-barColorPrimary,${A}.MuiChip-colorPrimary,${A}.MuiChip-filledPrimary,
${A}.MuiAvatar-colorDefault,${A}.MuiSlider-thumb,${A}.MuiSlider-track,${A}.MuiBadge-colorPrimary{background-color:${T} !important;}
${A}.MuiSlider-track,${A}.MuiSlider-thumb{border-color:${T} !important;}
${A}.MuiLinearProgress-colorPrimary{background-color:rgba(25,167,163,.25) !important;}
${A}.MuiTab-root.Mui-selected{color:#fff !important;}
${A}.Mui-focused .MuiOutlinedInput-notchedOutline{border-color:${T} !important;}
${A}.MuiInputLabel-root.Mui-focused,${A}.MuiFormLabel-root.Mui-focused{color:${T} !important;}
${A}.defaultCardBackground{background-color:#1f3236 !important;}
/* older screens (Metadata Manager, plugin pages) */
${A}.metadataSidebarIcon.folder,${A}.metadataSidebarIcon{color:${T} !important;}
${A}.jstree-clicked,${A}.jstree-wholerow-clicked{background:rgba(25,167,163,.25) !important;}
${A}.jstree-hovered,${A}.jstree-wholerow-hovered{background:rgba(255,255,255,.06) !important;}
${A}.button-submit,${A}.raised.button-submit{background-color:${T} !important;color:#fff !important;border-radius:999px !important;}
${A}.emby-checkbox:checked + span + .checkboxOutline{background-color:${T} !important;border-color:${T} !important;}
${A}.emby-select-withcolor:focus,${A}.emby-input:focus,${A}.emby-textarea:focus{border-color:${T} !important;}
${A}main .MuiList-root{background-color:#14242a !important;}
${A}.paperList,${A}.listItem-border,${A}.cardBox.visualCardBox,${A}.dashboardSection .paper{background-color:#14242a !important;}`;
    var s = document.createElement('style');
    s.id = 'jn-admin-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  function navLink(href, label, cls, html) {
    var a = el('a', cls || null);
    a.href = href;
    if (html) { a.innerHTML = html; a.setAttribute('aria-label', label); a.title = label; }
    else a.textContent = label;
    return a;
  }

  function navActive() {
    if (!NAV.el) return;
    var h = location.hash;
    var q = new URLSearchParams(h.split('?')[1] || '');
    NAV.el.querySelectorAll('[data-k]').forEach(function (a) {
      var k = a.getAttribute('data-k');
      var on = k === 'home' ? /^#\/(home)?(\?|$)/.test(h) && !q.get('tab')
             : k === 'search' ? h.indexOf('#/search') === 0
             : k === 'settings' ? /^#\/(mypreferences|userprofile)/.test(h)
             : k === 'networks' ? q.get('jnview') === 'networks' || (/^#\/tv\?/.test(h) && !!q.get('studios'))
             : q.get('topParentId') === k && q.get('jnview') !== 'networks' && !q.get('studios');
      a.classList.toggle('is-on', !!on);
    });
    /* phones: no tab row. Search lists the libraries under its box, and the
       library pages keep that box and list on top. The bottom bar lights
       Search on those pages, as they are reached from it */
    var lib = /^#\/(home)?(\?|$)/.test(h) || (/^#\/(movies|tv|music)(\?|$)/.test(h) && !q.get('jnview'));
    document.documentElement.classList.toggle('nn-tabs', false);   /* the library pages carry the search bar and Browse buttons instead */
    document.documentElement.classList.toggle('nn-root', lib || h.indexOf('#/search') === 0 || /^#\/list\?type=nextup/.test(h));
    NAV.el.querySelectorAll('[data-b]').forEach(function (a) {
      var k = a.getAttribute('data-b');
      var home = /^#\/(home)?(\?|$)/.test(h);
      var on = k === 'home' ? home : k === 'search' ? h.indexOf('#/search') === 0 || (lib && !home) : /^#\/list\?type=nextup/.test(h);
      a.classList.toggle('is-on', !!on);
    });
  }

  /* phones: underline-equivalent in Jellyfin's side menu (the page you're on) */
  function drawerActive() {
    var paper = document.querySelector('.MuiDrawer-paper');
    if (!paper) return;
    var h = location.hash, q = new URLSearchParams(h.split('?')[1] || '');
    paper.querySelectorAll('a.MuiListItemButton-root').forEach(function (a) {
      var href = a.getAttribute('href') || '', aq = new URLSearchParams(href.split('?')[1] || '');
      var on = aq.get('topParentId') ? aq.get('topParentId') === q.get('topParentId')
             : href === '#/home' && /^#\/(home)?(\?|$)/.test(h) && !q.get('tab');
      a.classList.toggle('jn-cur', !!on);
    });
  }

  /* put the hidden profile button under the cog, then open its menu */
  function parkUserButton() {
    var cog = NAV.el && NAV.el.querySelector('.nn-cog');
    if (!cog) return;
    var r = cog.getBoundingClientRect(), st = document.documentElement.style;
    st.setProperty('--nn-cog-x', r.left + 'px');
    st.setProperty('--nn-cog-y', r.top + 'px');
    st.setProperty('--nn-cog-w', r.width + 'px');
    st.setProperty('--nn-cog-h', r.height + 'px');
  }
  /* Jellyfin's own SyncPlay / Cast button, opened from one of ours */
  function headerButton(label) {
    return document.querySelector('header.MuiAppBar-root button[aria-label="' + label + '"]');
  }
  function openHeaderMenu(label, from) {
    var b = headerButton(label);
    if (!b) return;
    var r = from.getBoundingClientRect(), st = document.documentElement.style;
    st.setProperty('--jn-anchor-x', r.left + 'px');
    st.setProperty('--jn-anchor-y', r.top + 'px');
    st.setProperty('--jn-anchor-w', r.width + 'px');
    st.setProperty('--jn-anchor-h', r.height + 'px');
    requestAnimationFrame(function () { b.click(); });
  }
  /* AirPlay on Apple devices (Safari's own picker); Cast to Google devices
     where Chromecast works (Chrome, Edge, Android). Firefox gets neither. */
  var CAN_AIRPLAY = !!window.WebKitPlaybackTargetAvailabilityEvent;
  var CAN_CAST = !CAN_AIRPLAY && !!(window.chrome || window.NativeShell);
  var ICON_AIRPLAY = '<svg viewBox="0 0 24 24"><path d="M6 22h12l-6-6zM21 3H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h4v-2H3V5h18v12h-4v2h4c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z"/></svg>';

  /* AirPlay: Safari only offers the picker for something that's playing, so
     start it (Play or Resume, as the page's main button would), then open the
     picker on Jellyfin's player as soon as it appears. If Safari won't open it
     without another tap, the AirPlay button in the player's controls does. */
  function airplayButton(row, cls) {
    var b = el('button', cls + ' jn-share');
    b.type = 'button';
    b.title = 'AirPlay';
    b.setAttribute('aria-label', 'AirPlay');
    b.innerHTML = ICON_AIRPLAY;
    b.addEventListener('click', function () {
      var main = row.querySelector('.nd-btn.is-main');
      if (!main) return;
      main.click();
      var tries = 0;
      (function wait() {
        var v = document.querySelector('video.htmlvideoplayer, video, audio');
        if (v && v.webkitShowPlaybackTargetPicker && (v.readyState > 0 || v.src)) {
          try { v.webkitShowPlaybackTargetPicker(); } catch (e) { /* the player's own AirPlay button */ }
          return;
        }
        if (++tries < 40) setTimeout(wait, 250);
      })();
    });
    row.appendChild(b);
  }

  /* Cast / AirPlay buttons for a page's button row. No Party (SyncPlay): its
     menu shows who else is on the server */
  function shareButtons(row, cls) {
    if (CAN_AIRPLAY) airplayButton(row, cls);
    [['Cast to Device', 'Cast']].forEach(function (x) {
      if (x[0] === 'Cast to Device' && !CAN_CAST) return;
      var hb = headerButton(x[0]);
      if (!hb) return;
      var b = el('button', cls + ' jn-share');
      b.type = 'button';
      b.title = x[1];
      b.setAttribute('aria-label', x[1]);
      var svg = hb.querySelector('svg');
      if (svg) b.appendChild(svg.cloneNode(true));
      b.addEventListener('click', function () { openHeaderMenu(x[0], b); });
      row.appendChild(b);
    });
  }

  function openUserMenu() {
    if (CONFIG.replaceSettings) { location.hash = '#/mypreferencesmenu'; return; }
    parkUserButton();
    var btn = document.querySelector('header.MuiAppBar-root button[aria-label="User Menu"]');
    if (btn) btn.click();
    else location.hash = '#/mypreferencesmenu';
  }
  window.addEventListener('resize', parkUserButton);
  window.addEventListener('resize', function () { if (typeof navSolid === 'function') navSolid(); });
  /* phones show Jellyfin's top bar: its profile picture opens the NOW
     Settings page too (it has everything that menu had) */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('header.MuiAppBar-root button[aria-label="User Menu"]');
    if (!b || !CONFIG.replaceSettings || !document.documentElement.classList.contains('nn-on') || !uid()) return;
    e.preventDefault();
    e.stopPropagation();
    if (!/^#\/mypreferencesmenu/.test(location.hash)) location.hash = '#/mypreferencesmenu';
  }, true);

  function navBuild() {
    var nav = el('nav');
    nav.id = 'now-nav';
    nav.appendChild(navLink('#/home', NAV.name || 'Home', 'nn-logo'));
    var links = el('div', 'nn-links');
    var s = navLink('#/search', 'Search', 'nn-icon', ICON_SEARCH); s.setAttribute('data-k', 'search'); links.appendChild(s);
    var home = navLink('#/home', 'Home'); home.setAttribute('data-k', 'home'); links.appendChild(home);
    var ORDER = { movies: 0, tvshows: 1, music: 2 };
    (NAV.views || []).filter(function (v) { return v.CollectionType in ORDER; })
      .sort(function (a, b) { return ORDER[a.CollectionType] - ORDER[b.CollectionType]; })
      .forEach(function (v) {
        var a = navLink(libraryHash(NAV.views, v.CollectionType), v.Name, v.CollectionType === 'music' ? 'nn-music' : null);
        a.setAttribute('data-k', v.Id);
        links.appendChild(a);
        if (v.CollectionType === 'tvshows' && CONFIG.navNetworks && !links.querySelector('[data-k="networks"]')) {
          var n = navLink(libraryHash(NAV.views, 'tvshows') + '&jnview=networks', 'Networks', 'nn-net');
          n.setAttribute('data-k', 'networks');
          links.appendChild(n);
        }
      });
    var cog = el('button', 'nn-icon nn-cog');
    cog.type = 'button';
    cog.innerHTML = ICON_COG;
    cog.setAttribute('aria-label', 'Settings and profile');
    cog.title = 'Settings and profile';
    cog.setAttribute('data-k', 'settings');
    cog.addEventListener('click', openUserMenu);
    links.appendChild(cog);
    nav.appendChild(links);

    /* phones */
    var mtop = el('div', 'nn-mtop');
    mtop.appendChild(navLink('#/home', NAV.name || 'Home', 'nn-mlogo'));
    var mcog = cog.cloneNode(true);
    mcog.removeAttribute('data-k');
    mcog.addEventListener('click', openUserMenu);
    mtop.appendChild(mcog);
    var mback = el('button', 'nn-mback');
    mback.type = 'button';
    mback.setAttribute('aria-label', 'Back');
    mback.title = 'Back';
    mback.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>';
    mback.addEventListener('click', function () { if (history.length > 1) history.back(); else location.hash = '#/home'; });
    mtop.appendChild(mback);
    nav.appendChild(mtop);
    var tabs = el('div', 'nn-tabs');
    links.querySelectorAll('a[data-k]').forEach(function (a) {
      if (/^(search|home)$/.test(a.getAttribute('data-k'))) return;   /* both are in the bottom bar */
      tabs.appendChild(a.cloneNode(true));
    });
    nav.appendChild(tabs);
    var bottom = el('div', 'nn-bottom');
    [['home', '#/home', 'Home', svgIcon('home')],
     ['search', '#/search', 'Search', ICON_SEARCH],
     ['nextup', '#/list?type=nextup&serverId=' + encodeURIComponent(api().serverId()), 'Next Up', svgIcon('playback')]
    ].forEach(function (x) {
      var a = navLink(x[1], x[2], null, x[3] + '<span>' + x[2] + '</span>');
      a.removeAttribute('title');
      a.setAttribute('data-b', x[0]);
      bottom.appendChild(a);
    });
    nav.appendChild(bottom);
    return nav;
  }

  /* how solid the bar is: 0 at the top of a page, 1 once the banner (or the
     first 200px) has scrolled away, gradually in between */
  var rootVars = {};
  function setRootVar(name, value) {                    // only when it changes: each write restyles the whole page
    if (rootVars[name] === value) return;
    rootVars[name] = value;
    document.documentElement.style.setProperty(name, value);
  }
  function navSolid() {
    var d = document.documentElement.classList.contains('nd-on') && document.getElementById(DID);
    var hero = d ? d.querySelector('.nd-bg') : document.querySelector('#' + ID + ' .nh-hero');
    var span = hero && hero.offsetHeight ? Math.max(120, Math.min(220, hero.offsetHeight * 0.3)) : 160;
    var v = Math.max(0, Math.min(1, (d && !wholePage() ? d.scrollTop : pageScrollY()) / span));
    setRootVar('--nn-solid', v.toFixed(3));
  }

  /* how far the page has scrolled. Usually the window, but in a home-screen
     app on an iPad Jellyfin's page scrolls inside its own box instead */
  var scrollBox = null;
  function pageScrollY() {
    var y = Math.max(window.scrollY || 0, document.body.scrollTop || 0);
    if (scrollBox && scrollBox.isConnected) y = Math.max(y, scrollBox.scrollTop || 0);
    return y;
  }

  /* the banner should start at the very top of the screen. In a home-screen
     app on an iPad or iPhone, Jellyfin pushes the page down by the status
     bar too, so measure how far it still is from the top and pull it up */
  function heroPull() {
    var h = document.querySelector('#' + ID + ' .nh-hero');
    if (!h || !h.offsetParent || window.innerWidth <= 800) return;
    var root = document.documentElement;
    var cur = parseFloat(root.style.getPropertyValue('--nh-extra')) || 0;
    var top = h.getBoundingClientRect().top + pageScrollY() + cur;
    var want = top > 1 && top < 160 ? Math.round(top) : 0;
    if (want !== cur) root.style.setProperty('--nh-extra', want + 'px');
  }

  function placeNav() {
    if (!CONFIG.nowMenu) return;
    var header = document.querySelector('header.MuiAppBar-root');
    var userId = uid();
    /* watching something: by address, or as soon as Jellyfin's player is up
       (on an iPad it can show, and load for a while, before the address changes) */
    var vp = document.querySelector('.videoPlayerContainer');
    var player = /^#\/video/.test(location.hash) ||      // (Now Playing for music keeps the bar)
      !!(vp && !vp.classList.contains('hide') && vp.getClientRects().length);   // (it's fixed, so no offsetParent)
    /* the Dashboard, Metadata Manager and plugin pages have Jellyfin's own
       admin top bar (back arrow, side menu): leave those as they are */
    var admin = /^#\/(dashboard|metadata|configurationpage)(\/|\?|$)/.test(location.hash);
    document.documentElement.classList.toggle('jn-admin', !!(admin && CONFIG.themeAdmin));
    if (admin && CONFIG.themeAdmin) addAdminStyles();
    if (!header || !userId || player || admin) {    // signed out, the legacy layout, watching something, or admin
      if (NAV.el) NAV.el.remove();
      document.documentElement.classList.remove('nn-on');
      return;
    }
    if (NAV.user !== userId) { NAV.user = userId; NAV.views = null; if (NAV.el) { NAV.el.remove(); NAV.el = null; } }
    if (!NAV.views) {
      if (NAV.loading) return;
      NAV.loading = true;
      Promise.all([
        get('Users/' + userId + '/Views').then(function (r) { return (r && r.Items) || []; }).catch(function () { return []; }),
        api().getPublicSystemInfo().then(function (i) { return i && i.ServerName; }).catch(function () { return null; })
      ]).then(function (r) {
        NAV.views = r[0]; NAV.name = r[1]; NAV.loading = false;
        placeNav();
      });
      return;
    }
    addNavStyles();
    heroPull();
    navSolid();
    if (!NAV.el) {
      NAV.el = navBuild();
      /* Search opened before the menu existed: draw it again, now with its library buttons */
      if (SR.el && SR.el.isConnected && !SR.q) showSuggestions();
    }
    if (!NAV.el.isConnected) document.body.appendChild(NAV.el);
    document.documentElement.classList.add('nn-on');
    navActive();
    drawerActive();
    parkUserButton();
    splashCheck();                                   // the loading screen may have been waiting for the menu
    if (CONFIG.checkUpdates && !NAV.checked) { NAV.checked = true; setTimeout(function () { updateStatus(false); }, 4000); }
    else if (UPD.p && !NAV.el.dataset.badged) { NAV.el.dataset.badged = '1'; UPD.p.then(updateBadges); }
  }

  /* clock at the right-hand end of the top bar, e.g. "8:16pm" */
  function clockText() {
    var d = new Date(), h = d.getHours(), m = d.getMinutes();
    return (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? 'am' : 'pm');
  }
  function placeClock() {
    if (!CONFIG.showClock) return;
    var bar = document.querySelector('header.MuiAppBar-root .MuiToolbar-root') ||
              document.querySelector('.skinHeader .headerRight');
    if (!bar) return;
    var c = bar.querySelector(':scope > .nh-clock');
    if (!c) { c = el('span', 'nh-clock'); bar.appendChild(c); }
    var t = clockText();
    if (c.textContent !== t) c.textContent = t;
  }
  setInterval(placeClock, 15000);

  /* ------------------------------------------------------------------ */
  /* start-up                                                           */
  /* ------------------------------------------------------------------ */
  /* your settings: jellynow.json next to this script, applied over CONFIG.
     Updates never touch that file, so your choices are kept. */
  /* your jellynow.json settings. The last copy is kept in the browser so the
     page can start straight away; the file is still read every time, and a
     change is picked up at once */
  var DEFAULTS = JSON.parse(JSON.stringify(CONFIG));
  function applySettings(user) {
    OPT.json = user || {};
    Object.keys(DEFAULTS).forEach(function (k) { CONFIG[k] = JSON.parse(JSON.stringify(DEFAULTS[k])); });
    Object.keys(user || {}).forEach(function (k) {
      if (k.charAt(0) !== '_' && Object.prototype.hasOwnProperty.call(CONFIG, k)) CONFIG[k] = user[k];
    });
    OPT.base = Object.assign({}, CONFIG);
    Object.assign(CONFIG, optsSaved());           // an admin's choices in Settings > Options come last
  }
  function loadSettings() {
    return fetch(SCRIPT_BASE + 'jellynow.json?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return null; });
  }
  function savedSettings() {
    try { return JSON.parse(localStorage.getItem('jellynow-settings') || 'null'); } catch (e) { return null; }
  }

  /* ---- loading screen: NOW's teal background over everything while the
     page gets going, so Jellyfin's own look never shows; fades out as soon
     as the first JellyNow page is ready (no picture, no text: costs nothing) ---- */
  var SPLASH = { at: 0 };
  function splashShow() {
    if (!CONFIG.splash || document.getElementById('jn-splash')) return;
    var st = document.createElement('style');
    st.id = 'jn-splash-style';
    st.textContent = `
#jn-splash{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;pointer-events:none;
  background:radial-gradient(ellipse 70% 60% at 50% 50%,rgba(25,167,163,.16),rgba(25,167,163,0) 70%),#0b1315;
  transition:opacity .45s ease;}
#jn-splash.is-done{opacity:0;}
/* phones: the same background as the pages, part of the page and taller than
   the screen, not pinned to it. iPhone Safari gives its toolbar the colour of
   anything pinned and only lets go once it has gone, so the bottom of the
   screen stayed dark after the rest of the page had appeared. */
@media (max-width:800px){
  #jn-splash{position:absolute;inset:0 0 auto;height:calc(100vh + 160px);background:var(--now-page-bg) 0 0/100% 100svh no-repeat,#164c50;}
  #jn-splash-top{position:fixed;top:0;left:0;right:0;height:56px;z-index:99999;pointer-events:none;background-color:#0b1315;}   /* the colour for the status bar, until the menu is there */
  body:has(> #jn-splash) header.MuiAppBar-root{background:#0b1315 !important;}   /* (the status bar takes its colour from this one too) */
  html:has(> body > #jn-splash),html > body:has(> #jn-splash){background-color:#164c50 !important;}
}
/* each JellyNow page eases in when it opens (opacity only: the cheapest kind) */
#now-details,#now-search,#now-login{animation:jn-in .2s ease-out;}   /* not Settings: its list stays put when a setting opens */
@keyframes jn-in{from{opacity:0;}to{opacity:1;}}
@media (prefers-reduced-motion:reduce){#jn-splash{transition:none;}#now-details,#now-search,#now-login{animation:none;}}`;
    document.head.appendChild(st);
    var d = document.createElement('div');
    d.id = 'jn-splash';
    document.body.appendChild(d);
    var top = document.createElement('div');
    top.id = 'jn-splash-top';
    document.body.appendChild(top);
    SPLASH.at = Date.now();
    setTimeout(splashDone, 6000);                    // never stays longer than this
  }
  function splashDone() {
    var d = document.getElementById('jn-splash');
    if (!d || d.classList.contains('is-done')) return;
    setTimeout(function () {
      d.classList.add('is-done');
      var top = document.getElementById('jn-splash-top');
      if (top) top.remove();                           // the menu's own strip takes over
      setTimeout(function () { d.remove(); }, 600);
    }, Math.max(0, 250 - (Date.now() - SPLASH.at)));  // no blink, but never makes you wait
  }
  function splashCheck() {
    if (!document.getElementById('jn-splash')) return;
    /* signed in with the NOW menu on: wait until it has replaced Jellyfin's
       own top bar, or the fade shows the old bar (and your picture) for a moment */
    if (CONFIG.nowMenu && uid() && document.querySelector('header.MuiAppBar-root') &&
        !document.documentElement.classList.contains('nn-on') &&
        !/^#\/(video|dashboard|metadata|configurationpage)/.test(location.hash)) return;
    var ready = document.querySelector('#' + ID + ' .nh-row, #' + BID + ' .nb-card, #' + DID + ' .nd-actions, #' + STID +
      ' .nst-item, #' + LID + ' .nl-users, #' + LID + ' .nl-form, #' + LID + ' .nl-sso, #' + SID + ' .ns-key') ||
      /^#\/(dashboard|metadata|configurationpage|video|queue)/.test(location.hash) ||
      (location.hash && !/^#\/(home|movies|tv|music|list|details|search|login|mypreferences|userprofile|quickconnect)/.test(location.hash) &&
       document.querySelector('.skinBody .page:not(.hide)'));
    if (!ready || SPLASH.waiting) return;
    var home = document.getElementById(ID);
    if (!home || !home.isConnected) { splashDone(); return; }
    /* Home: wait for the pictures on the first screen, so it all appears
       together rather than piece by piece (but not for long on a slow line) */
    SPLASH.waiting = true;
    var left = 1, one = function () { if (!--left) splashDone(); };
    home.querySelectorAll('.nh-slide.is-active .nh-bg, .nh-tile, .nh-fimg').forEach(function (n) {
      var r = n.getBoundingClientRect();
      if (!r.width || r.top > window.innerHeight + 100 || r.left > window.innerWidth) return;
      var m = /url\("(.+?)"\)/.exec(n.style.backgroundImage), url = n.dataset.bg || (m && m[1]);
      if (!url || PICS[url]) return;
      left++;
      fetchPic(url, one);
    });
    one();
    setTimeout(splashDone, 1500);
  }

  /* ---- a per-user "Internet streaming bitrate limit": when this visit is
     away from home (not in Jellyfin's local network), the player's Quality
     menu only offers what that limit allows, and playback starts at the
     limit rather than at "Auto". At home, or with no limit, nothing
     changes. Jellyfin keeps the away-from-home choice in two localStorage
     keys; the server enforces the limit either way, this is what the menu
     shows. ---- */
  var QC = { key: null, cap: 0, watching: false };
  var QC_MAX = 'maxbitrate-Video-false';
  var QC_AUTO = 'enableautobitratebitrate-Video-false';
  var QC_MINE = 'jellynow-quality-cap';                  // what we set, so it can be undone
  function qualityCap() {
    var api = window.ApiClient;
    var uid = api && api.getCurrentUserId && api.getCurrentUserId();
    if (!uid || typeof api.getEndpointInfo !== 'function') return;
    var key = api.serverId() + '|' + uid;
    if (QC.key === key) return;
    QC.key = key;
    QC.cap = 0;
    Promise.all([api.getEndpointInfo(), api.getUser(uid)]).then(function (r) {
      if (QC.key !== key) return;
      var away = r[0] && !r[0].IsInNetwork;
      var limit = (r[1] && r[1].Policy && r[1].Policy.RemoteClientBitrateLimit) || 0;
      var ls = window.localStorage;
      if (away && limit > 0) {
        QC.cap = limit;
        var now = parseInt(ls.getItem(QC_MAX) || '0', 10);
        if (ls.getItem(QC_AUTO) !== 'false' || !now || now > limit) {
          ls.setItem(QC_AUTO, 'false');
          ls.setItem(QC_MAX, String(limit));
        }
        ls.setItem(QC_MINE, String(limit));
        qualityWatch();
      } else if (away && ls.getItem(QC_MINE)) {
        /* the limit was taken off (or another person signed in): back to Auto */
        ls.setItem(QC_AUTO, 'true');
        ls.removeItem(QC_MAX);
        ls.removeItem(QC_MINE);
      }
    }).catch(function () { QC.key = null; });
  }
  /* trim the Quality menu the moment Jellyfin adds it (before it's drawn).
     It's the only menu whose items are all bitrates: "Auto" is 0, the
     rest are bits per second, each labelled "… Mbps" or "… kbps" */
  function qualityTrim(sheet) {
    if (!QC.cap || !sheet) return;
    var items = [].slice.call(sheet.querySelectorAll('.actionSheetMenuItem'));
    var isQuality = items.length > 1 && items.every(function (b) {
      return /^\d+$/.test(b.getAttribute('data-id') || '') &&
        (b.getAttribute('data-id') === '0' || /bps\s*$/i.test(b.textContent));
    });
    if (!isQuality) return;
    items.forEach(function (b) {
      var bps = parseInt(b.getAttribute('data-id'), 10);
      if (bps === 0 || bps > QC.cap) b.style.display = 'none';
    });
  }
  function qualityWatch() {
    if (QC.watching) return;
    QC.watching = true;
    new MutationObserver(function (muts) {
      if (!QC.cap) return;
      muts.forEach(function (m) {
        [].forEach.call(m.addedNodes, function (n) {
          if (n.nodeType !== 1) return;
          qualityTrim(n.classList.contains('actionSheet') ? n : n.querySelector('.actionSheet'));
        });
      });
    }).observe(document.body, { childList: true });
  }

  /* ---- Library cards: an admin gives a person a "library card" that runs
     out on a date (Settings > Library cards). While it runs, the person sees
     their card each time they open Jellyfin, and a banner on the home screen
     counts down the days. Once it has run out, the card says so and
     Jellyfin stays behind it. Kept in each person's 'jellynow' display
     preferences on the server (cardDue, cardIssued, cardAsk), so it follows
     them to every browser. Screen only: this script is what holds them
     back, so Jellyfin's own apps, or a browser with scripts turned off,
     aren't stopped. ---- */
  var LCID = 'now-card';
  var LC = { key: null, card: null, shown: false, expired: false, guard: false, net: false, css: '',
             admin: false, loading: null, loadedAt: 0 };
  function lcToday() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function lcParse(s) {
    var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function lcIso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function lcNice(d) { return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function lcDays(due) { return Math.round((due - lcToday()) / 864e5); }       // 0 or less: run out
  function lcPlural(n) { return n + (n === 1 ? ' day' : ' days'); }
  /* the same number for the same person, from their account id */
  function lcNumber(id) {
    var s = String(id || '').replace(/[^0-9a-f]/gi, ''), n = '';
    for (var i = 0; i < 12; i++) n += parseInt(s.charAt(i * 2) || '0', 16) % 10;
    return n.slice(0, 4) + ' ' + n.slice(4, 8) + ' ' + n.slice(8);
  }
  /* the barcode: drawn from the person's id, so everyone's is their own, with
     bars of different widths like a real one (a drawing, so it stays crisp
     on the tilted card; a repeating background showed a seam there) */
  function lcBars(id) {
    var s = String(id || '').replace(/[^0-9a-f]/gi, '') || '0', x = 0, out = '';
    var bar = function (w) { out += '<rect x="' + x + '" y="0" width="' + w + '" height="10"/>'; x += w; };
    bar(1); x += 1; bar(1); x += 1;                               // guard bars
    for (var i = 0; i < 48; i++) {
      var v = (parseInt(s.charAt(i % s.length), 16) || 0) + i;    // + i: the pattern doesn't repeat when the id is read twice
      bar(1 + v % 3);
      x += 1 + ((v >> 2) & 1);
    }
    bar(1); x += 1; bar(1);
    return '<svg viewBox="0 0 ' + x + ' 10" preserveAspectRatio="none" aria-hidden="true">' + out + '</svg>';
  }
  function lcAskText(ask, expired) {
    var who = (ask || '').trim();
    var to = expired ? 'To renew your card and get back into Jellyfin, ' : 'To renew it, ';
    return to + (who ? 'ask librarian ' + who + '.' : 'ask a librarian.');
  }

  function addCardStyles() {
    if (document.getElementById(LCID + '-style')) return;
    var s = document.createElement('style');
    s.id = LCID + '-style';
    s.textContent = `
/* iPhone Safari fills the space behind its own bars with the page's colour:
   the card's while it's up, not the page's teal */
html:has(#${LCID}),html:has(#${LCID}) body{background-color:#080c0d !important;}
#${LCID}{display:flex;align-items:flex-start;padding:24px;box-sizing:border-box;overflow:auto;
  background:rgba(8,12,13,.86);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);color:#f2f2f2;font-family:inherit;}
#${LCID} .nlc-wrap{text-align:center;max-width:100%;margin:auto;}   /* centred, but never off the top of a short screen */
#${LCID} .nlc-hi{font-size:1.15rem;color:rgba(255,255,255,.8);margin:0 0 1.3em;}
#${LCID} .nlc-card{position:relative;width:400px;max-width:calc(100vw - 48px);box-sizing:border-box;margin:0 auto 1.4em;padding:22px 24px 16px;
  background:#efe3c4;border-radius:8px;color:#3b2f1e;font-family:"Courier New",Courier,ui-monospace,monospace;text-align:left;
  box-shadow:0 20px 60px rgba(0,0,0,.5);transform:rotate(-1.2deg);}
#${LCID} .nlc-hole{position:absolute;top:12px;left:50%;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:#141b1d;}
#${LCID} .nlc-hd{text-align:center;font-family:Georgia,"Times New Roman",serif;font-size:1.5rem;color:#5b2333;margin:12px 0 2px;}
#${LCID} .nlc-sub{text-align:center;font-size:.75rem;color:#7a6a50;margin-bottom:12px;letter-spacing:.1em;text-transform:uppercase;}
#${LCID} table{width:100%;border-collapse:collapse;font-size:.9rem;}
#${LCID} td{border-bottom:1px solid #c9b68c;padding:7px 2px;}
#${LCID} td.nlc-k{color:#7a6a50;width:38%;}
#${LCID} .nlc-due{display:inline-block;color:#4b3a8f;border:2px solid #4b3a8f;border-radius:4px;padding:0 8px;transform:rotate(-4deg);font-weight:bold;}
#${LCID} .nlc-left{color:#8a5a00;font-weight:bold;}
#${LCID} .nlc-bar{height:30px;margin-top:12px;}
#${LCID} .nlc-bar svg{display:block;width:100%;height:100%;fill:#3b2f1e;}
#${LCID} .nlc-num{text-align:center;font-size:.75rem;letter-spacing:.25em;margin-top:4px;}
#${LCID} .nlc-x{position:absolute;bottom:30px;right:18px;width:170px;text-align:center;transform:rotate(-10deg);border:4px solid #b3261e;
  color:#b3261e;border-radius:8px;padding:4px 0;font-family:inherit;font-size:1.5rem;font-weight:800;letter-spacing:.15em;
  text-transform:uppercase;background:rgba(239,227,196,.6);}
#${LCID} .nlc-note{font-size:.95rem;color:rgba(255,255,255,.65);margin:0 0 1.4em;}
#${LCID}.is-expired .nlc-note{color:rgba(255,255,255,.88);}
#${LCID} .nlc-mt{font-size:.88rem;line-height:1.4;color:rgba(255,255,255,.65);max-width:640px;margin:-.7em auto 1.4em;}   /* planned maintenance, under the renew line */
#${LCID} .nlc-btn{border:0;border-radius:999px;padding:.75em 2.9em;font:inherit;font-size:1rem;font-weight:600;cursor:pointer;outline:none;
  background:#fff;color:#0b1315;}
#${LCID} .nlc-btn.is-out{background:transparent;color:#ddd;box-shadow:inset 0 0 0 1px rgba(255,255,255,.35);padding:.65em 1.7em;font-weight:500;}
#${LCID} .nlc-btn.is-confirm{background:#8c2a2a;color:#fff;box-shadow:none;}
#${LCID} .nlc-btn:focus-visible{box-shadow:0 0 0 3px var(--now-focus,#19a7a3);}
@media (max-width:800px){
  #${LCID} .nlc-card{padding:20px 16px 14px;}
  #${LCID} table{font-size:.82rem;}
}
@media (max-height:460px){                       /* a phone on its side: closer together */
  #${LCID}{padding-top:10px;padding-bottom:10px;}
  #${LCID} .nlc-hi{margin-bottom:.5em;}
  #${LCID} .nlc-card{padding-top:10px;padding-bottom:8px;margin-bottom:.7em;}
  #${LCID} .nlc-hole{top:8px;width:12px;height:12px;margin-left:-6px;}
  #${LCID} .nlc-hd{margin-top:10px;font-size:1.3rem;}
  #${LCID} .nlc-sub{margin-bottom:2px;}
  #${LCID} td{padding:3px 2px;}
  #${LCID} .nlc-bar{height:20px;margin-top:7px;}
  #${LCID} .nlc-x{bottom:18px;}
  #${LCID} .nlc-note,#${LCID} .nlc-mt{margin-bottom:.7em;}
  #${LCID} .nlc-btn{padding-top:.55em;padding-bottom:.55em;}
}
@media (max-height:460px) and (min-width:600px){   /* and the words beside the card, not above and below */
  #${LCID} .nlc-wrap{display:grid;grid-template-columns:auto minmax(0,260px);grid-template-rows:1fr auto auto auto 1fr;column-gap:32px;}
  #${LCID} .nlc-wrap > *{grid-column:2;}
  #${LCID} .nlc-hi{grid-row:1;align-self:end;}
  #${LCID} .nlc-card{grid-column:1;grid-row:1/-1;margin:0;width:min(400px,50vw);}
  #${LCID} .nlc-note{grid-row:2;} #${LCID} .nlc-mt{grid-row:3;margin-top:0;} #${LCID} .nlc-btn{grid-row:4;justify-self:center;}
}
/* Settings > Library cards (admins) */
#${STID} .nst-panel.is-wide{max-width:900px;width:100%;}
.nlc-admin .nlc-set{display:flex;flex-wrap:wrap;gap:1.4em;margin:1.4em 0 1.6em;}
.nlc-admin label{display:block;font-size:.72rem;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:rgba(255,255,255,.5);margin:0 0 .45em;}
.nlc-admin input,.nlc-admin select{height:2.5em;box-sizing:border-box;padding:0 .7em;border-radius:10px;border:1px solid rgba(255,255,255,.12);
  background:rgba(27,40,44,.8);color:#fff;font:inherit;font-size:.95rem;color-scheme:dark;outline:none;}
.nlc-admin input:focus-visible,.nlc-admin select:focus-visible{border-color:var(--now-focus,#19a7a3);box-shadow:0 0 0 1px var(--now-focus,#19a7a3);}
.nlc-admin .nlc-ask{width:min(280px,100%);}
.nlc-admin .nlc-row{display:grid;grid-template-columns:40px minmax(80px,1fr) 56px 165px minmax(140px,1fr) 92px;align-items:center;gap:.9em;
  padding:.7em .9em;margin:0 0 3px;background:rgba(27,40,44,.6);border-radius:10px;}
.nlc-admin .nlc-row.is-head{background:none;padding-top:0;padding-bottom:.2em;font-size:.72rem;font-weight:700;letter-spacing:.09em;
  text-transform:uppercase;color:rgba(255,255,255,.45);}
#${STID} .nst-panel .nlc-admin .nlc-av{width:38px;height:38px;font-size:1rem;margin:0;}
.nlc-admin .nlc-name{font-size:1rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.nlc-admin .nlc-sw{position:relative;width:2.6em;height:1.45em;border-radius:1em;border:0;padding:0;background:rgba(255,255,255,.25);cursor:pointer;outline:none;}
.nlc-admin .nlc-sw::before{content:"";position:absolute;top:.15em;left:.15em;width:1.15em;height:1.15em;border-radius:50%;background:#fff;transition:transform .15s;}
.nlc-admin .nlc-sw.is-on{background:var(--now-focus,#19a7a3);}
.nlc-admin .nlc-sw.is-on::before{transform:translateX(1.15em);}
.nlc-admin .nlc-sw:focus-visible{box-shadow:0 0 0 3px #fff;}
.nlc-admin input[type=date]:disabled{opacity:.35;}
.nlc-admin .nlc-pill{display:inline-block;padding:.25em .75em;border-radius:999px;font-size:.85rem;white-space:nowrap;}
.nlc-admin .nlc-pill.is-ok{background:rgba(25,167,163,.2);color:#8fdcd8;}
.nlc-admin .nlc-pill.is-soon{background:rgba(232,176,74,.18);color:#f0c77a;}
.nlc-admin .nlc-pill.is-out{background:rgba(226,75,74,.2);color:#f39a99;}
.nlc-admin .nlc-pill.is-none{background:rgba(255,255,255,.07);color:rgba(255,255,255,.5);}
.nlc-admin .nst-btn{height:2.3em;padding:0 1em;}
.nlc-admin .nlc-foot{font-size:.82rem;color:rgba(255,255,255,.5);margin:1.2em 0 0;}
.nlc-admin .nlc-back{display:none;}
@media (max-width:800px){
  #${STID}.is-cards .nst-left{display:none;}
  #${STID}.is-cards .nst-right{display:flex !important;align-items:flex-start;padding:1em 4% 3em;}
  .nlc-admin .nlc-back{display:inline-block;margin:0 0 1em;}
}
/* one line per person needs about 680px. Smaller computers and tablets on
   their side get two lines, upright tablets and phones three */
@media (max-width:1380px){
  .nlc-admin .nlc-row{grid-template-columns:38px 165px 1fr auto;grid-template-areas:"av name name sw" "av date pill renew";}
  .nlc-admin .nlc-row.is-head{display:none;}
  .nlc-admin .nlc-row > :nth-child(1){grid-area:av;} .nlc-admin .nlc-row > :nth-child(2){grid-area:name;}
  .nlc-admin .nlc-row > :nth-child(3){grid-area:sw;justify-self:end;} .nlc-admin .nlc-row > :nth-child(4){grid-area:date;}
  .nlc-admin .nlc-row > :nth-child(5){grid-area:pill;} .nlc-admin .nlc-row > :nth-child(6){grid-area:renew;justify-self:end;}
}
@media (max-width:1040px){
  .nlc-admin .nlc-row{grid-template-columns:38px 1fr auto;grid-template-areas:"av name sw" "date date date" "pill pill renew";}
}`;
    document.head.appendChild(s);
  }

  /* the bits that keep the card on top live on the element itself, so
     removing the stylesheet can't uncover Jellyfin */
  var LC_PIN = 'position:fixed !important;inset:0 !important;z-index:2147483647 !important;display:flex !important;' +
    'visibility:visible !important;opacity:1 !important;transform:none !important;pointer-events:auto !important;' +
    'background-color:rgba(8,12,13,.97) !important;clip-path:none !important;filter:none !important;';

  function lcCached(u) {
    try { return JSON.parse(localStorage.getItem('jellynow-card-' + u) || 'null'); } catch (e) { return null; }
  }
  /* read the card from the server. Again every minute, when the tab comes
     back, and just before anything plays, so a page left open finds out
     when a card runs out or is changed */
  function lcLoad(u) {
    if (LC.loading) return LC.loading;
    var a = api();
    LC.loading = Promise.all([a.getCurrentUser(), a.getDisplayPreferences('jellynow', u, 'emby').catch(function () { return null; })])
      .then(function (r) {
        LC.loading = null;
        LC.loadedAt = Date.now();
        if (LC.key !== u) return;
        var user = r[0] || {}, cp = (r[1] && r[1].CustomPrefs) || {};
        LC.admin = !!(user.Policy && user.Policy.IsAdministrator);
        var card = !LC.admin && lcParse(cp.cardDue)
          ? { due: cp.cardDue, issued: cp.cardIssued || '', ask: cp.cardAsk || '', name: user.Name || '', id: user.Id || u }
          : null;
        var changed = JSON.stringify(card) !== JSON.stringify(LC.card);
        LC.card = card;
        try {
          if (card) localStorage.setItem('jellynow-card-' + u, JSON.stringify(card));
          else localStorage.removeItem('jellynow-card-' + u);
        } catch (e) {}
        /* the card on screen is out of date: draw it again */
        var o = document.getElementById(LCID);
        if (o && changed) { LC.expired = false; o.remove(); LC.shown = false; }
        lcApply();
        maintenanceCheck();                          // the notice waits to hear whether there's a card
      }).catch(function () { LC.loading = null; LC.loadedAt = Date.now(); maintenanceCheck(); });
    return LC.loading;
  }
  function lcFresh() {
    var u = LC.key;
    if (!u || LC.admin) return Promise.resolve();
    return Promise.race([lcLoad(u), new Promise(function (r) { setTimeout(r, 4000); })]);
  }

  function lcCheck() {
    var u = uid();
    if (!u || /^#\/(login|selectserver|startup|wizard)/i.test(location.hash || '')) return;
    lcNet();
    if (LC.key !== u) {
      LC.key = u; LC.shown = false; LC.expired = false; LC.admin = false;
      LC.card = lcCached(u);                       // straight away, so Jellyfin doesn't show first
      lcLoad(u);
    } else if (!LC.admin && Date.now() - LC.loadedAt > 60000) lcLoad(u);
    lcApply();
  }

  function lcApply() {
    var c = LC.card, due = c && lcParse(c.due);
    if (!due) {
      LC.expired = false;
      var o = document.getElementById(LCID); if (o) o.remove();
      return;
    }
    var days = lcDays(due);
    if (days <= 0) {
      LC.expired = true;
      lcGuard();
      lcEnsure();
      lcStopMedia();
      return;
    }
    LC.expired = false;
    if (!LC.shown) { LC.shown = true; lcShow(false); }
  }

  function lcShow(expired) {
    var c = LC.card;
    if (!c) return;
    addCardStyles();
    var old = document.getElementById(LCID);
    if (old) old.remove();
    var due = lcParse(c.due), issued = lcParse(c.issued);
    var name = (c.name || '').charAt(0).toUpperCase() + (c.name || '').slice(1);
    var o = el('div');
    o.id = LCID;
    o.className = expired ? 'is-expired' : '';
    o.setAttribute('role', 'dialog');
    o.setAttribute('aria-modal', 'true');
    o.setAttribute('aria-label', 'Your library card');
    o.style.cssText = LC_PIN;
    LC.css = o.style.cssText;
    var wrap = el('div', 'nlc-wrap');
    wrap.appendChild(el('div', 'nlc-hi', 'Welcome back, ' + name));
    var card = el('div', 'nlc-card');
    card.appendChild(el('i', 'nlc-hole'));
    card.appendChild(el('div', 'nlc-hd', (NAV.name || (api().serverName && api().serverName()) || 'Jellyfin') + ' library'));
    card.appendChild(el('div', 'nlc-sub', 'Borrower’s card'));
    var t = el('table');
    var row = function (k, v) {
      var tr = el('tr'); tr.appendChild(el('td', 'nlc-k', k));
      var td = el('td'); if (typeof v === 'string') td.textContent = v; else td.appendChild(v);
      tr.appendChild(td); t.appendChild(tr);
    };
    row('Borrower', name);
    if (issued) row('Issued', lcNice(issued));
    row('Date due', el('span', 'nlc-due', lcNice(due)));
    row('Days left', expired ? '0' : el('span', 'nlc-left', String(lcDays(due))));
    card.appendChild(t);
    var bars = el('div', 'nlc-bar'); bars.innerHTML = lcBars(c.id);
    card.appendChild(bars);
    card.appendChild(el('div', 'nlc-num', lcNumber(c.id)));
    if (expired) card.appendChild(el('div', 'nlc-x', 'Expired'));
    wrap.appendChild(card);
    wrap.appendChild(el('p', 'nlc-note', lcAskText(c.ask, expired)));
    var btn = el('button', 'nlc-btn' + (expired ? ' is-out' : ''), expired ? 'Sign out' : 'Continue');
    btn.type = 'button';
    btn.addEventListener('click', function () {
      if (!expired) { o.remove(); maintenanceCheck(); return; }   // a maintenance notice was waiting for the card to close
      if (!btn.classList.contains('is-confirm')) {
        btn.classList.add('is-confirm'); btn.textContent = 'Press again to sign out';
        setTimeout(function () { btn.classList.remove('is-confirm'); btn.textContent = 'Sign out'; }, 4000);
        return;
      }
      LC.expired = false;
      try { sessionStorage.setItem('jellynow-sso-off', '1'); } catch (e) {}
      var a = api();
      (a && a.logout ? a.logout() : Promise.resolve()).then(function () { location.hash = '#/login'; location.reload(); });
    });
    wrap.appendChild(btn);
    o.appendChild(wrap);
    document.body.appendChild(o);
    o.addEventListener('keydown', function (e) { if (e.key === 'Tab') { e.preventDefault(); btn.focus(); } e.stopPropagation(); }, true);
    setTimeout(function () { if (btn.isConnected) btn.focus(); }, 0);
    if (expired) maintenanceCheck();               // adds the maintenance line, if any is planned
  }

  /* run out: the card can't be taken away or hidden, and nothing plays */
  function lcEnsure() {
    if (!LC.expired) return;
    if (!document.getElementById(LCID + '-style')) addCardStyles();
    var o = document.getElementById(LCID);
    if (!o || o.parentNode !== document.body || !o.classList.contains('is-expired') || !o.querySelector('.nlc-card .nlc-x') ||
        !o.querySelector('.nlc-btn')) { lcShow(true); return; }
    if (o.style.cssText !== LC.css) o.style.cssText = LC_PIN;
    if (o.hidden) o.hidden = false;
  }
  function lcStopMedia() {
    document.querySelectorAll('video, audio').forEach(function (m) {
      if (!m.paused) { try { m.pause(); } catch (e) {} }
      m.muted = true;
    });
  }
  function lcGuard() {
    if (LC.guard) return;
    LC.guard = true;
    var busy = false;
    new MutationObserver(function () {
      if (!LC.expired || busy) return;
      busy = true;
      try { lcEnsure(); } finally { busy = false; }
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['style', 'class', 'hidden', 'id'] });
    setInterval(function () { if (LC.expired) { lcEnsure(); lcStopMedia(); } }, 1000);
    document.addEventListener('play', function (e) { if (LC.expired && e.target && e.target.pause) e.target.pause(); }, true);
  }
  /* playback and downloads are asked for over fetch/XHR. Starting to play
     checks the card with the server first; with a card that has run out,
     they're refused */
  function lcNet() {
    if (LC.net) return;
    LC.net = true;
    document.addEventListener('visibilitychange', function () { if (!document.hidden && LC.key && !LC.admin) lcLoad(LC.key); });
    var start = /\/(PlaybackInfo|Sessions\/Playing)\b/i;
    var block = /\/(PlaybackInfo|Sessions\/Playing)\b|\/(Videos|Audio)\/[^/?]+\/(stream|master|main|universal|hls|live)|\.m3u8|\/Items\/[^/?]+\/Download|\/Videos\/[^/?]+\/[^/?]+\.(ts|mp4|m4s)/i;
    var f = window.fetch;
    if (f) window.fetch = function (input) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var self = this, args = arguments;
      if (LC.expired && block.test(url)) return Promise.reject(new Error('Library card expired'));
      if (start.test(url) && LC.key && !LC.admin) return lcFresh().then(function () {
        if (LC.expired) throw new Error('Library card expired');
        return f.apply(self, args);
      });
      return f.apply(this, arguments);
    };
    var open = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (m, url) {
      if (LC.expired && block.test(String(url || ''))) throw new Error('Library card expired');
      this._lcStart = start.test(String(url || ''));
      return open.apply(this, arguments);
    };
    /* Jellyfin's player asks to play over XHR: hold the request until the
       card has been checked, and drop it if the card has run out */
    var send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function () {
      var x = this, args = arguments;
      if (!x._lcStart || !LC.key || LC.admin) return send.apply(x, args);
      lcFresh().then(function () {
        if (LC.expired) { try { x.abort(); } catch (e) {} return; }
        send.apply(x, args);
      });
    };
    var setSrc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
    if (setSrc && setSrc.set) Object.defineProperty(HTMLMediaElement.prototype, 'src', {
      configurable: true, get: setSrc.get,
      set: function (v) { if (LC.expired && block.test(String(v || ''))) return; setSrc.set.call(this, v); }
    });
  }

  /* ---- Settings > Library cards (admins): who has a card and until when ---- */
  var LCA = { ask: '', renew: 30 };
  var LC_LENS = [3, 7, 14, 30];                  // the "Renew adds" choices, in days
  function lcPrefs(userId, change) {
    var a = api();
    return a.getDisplayPreferences('jellynow', userId, 'emby').then(function (p) {
      p = p || {};
      p.CustomPrefs = p.CustomPrefs || {};
      change(p.CustomPrefs);
      return a.updateDisplayPreferences('jellynow', p, userId, 'emby');
    });
  }
  function cardsPanel(panel) {
    panel.innerHTML = '';
    addCardStyles();
    var box = el('div', 'nlc-admin');
    box.dataset.form = 'cards';
    var back = el('button', 'nst-btn nlc-back', '‹ Settings');
    back.type = 'button';
    back.addEventListener('click', settingsBack);
    box.appendChild(back);
    box.insertAdjacentHTML('beforeend', svgIcon('cards', 'nst-big is-small'));
    box.appendChild(el('h2', null, 'Library cards'));
    box.appendChild(el('p', null, 'Give someone a card and Jellyfin shows it each time they open it, with the days left on it. ' +
      'When it runs out, they see the expired card instead of Jellyfin.'));
    var set = el('div', 'nlc-set');
    var f1 = el('div'); f1.appendChild(el('label', null, 'Ask for renewals'));
    var ask = el('input', 'nlc-ask'); ask.type = 'text'; ask.placeholder = 'Names, e.g. Sam or Alex'; ask.setAttribute('aria-label', 'Ask for renewals');
    f1.appendChild(ask); set.appendChild(f1);
    var f2 = el('div'); f2.appendChild(el('label', null, 'Renew adds'));
    var len = el('select'); len.setAttribute('aria-label', 'Renew adds');
    LC_LENS.forEach(function (d) { var op = el('option', null, d + ' days'); op.value = d; len.appendChild(op); });
    len.value = String(LCA.renew || 30);
    f2.appendChild(len); set.appendChild(f2);
    box.appendChild(set);
    var list = el('div', 'nlc-list');
    list.appendChild(el('p', 'nst-small', 'Loading…'));
    box.appendChild(list);
    box.appendChild(el('p', 'nlc-foot', 'Admins never get a card, so they aren’t listed. Renew counts from today if a card has run out, otherwise from its due date. ' +
      'This is a screen in JellyNow: Jellyfin’s own apps don’t show it.'));
    panel.appendChild(box);

    var a = api(), me = uid(), rows = [];
    a.getDisplayPreferences('jellynow', me, 'emby').then(function (p) {
      var cp = (p && p.CustomPrefs) || {};
      LCA.ask = cp.cardAsk || '';
      LCA.renew = parseInt(cp.cardRenewDays, 10);
      if (LC_LENS.indexOf(LCA.renew) < 0) LCA.renew = 30;   // not one of the choices (any more)
    }).catch(function () {}).then(function () {
      ask.value = LCA.ask;
      len.value = String(LCA.renew);
      return a.getUsers();
    }).then(function (users) {
      users = (users || []).filter(function (u) { return !(u.Policy && u.Policy.IsAdministrator); })
        .sort(function (x, y) { return x.Name.localeCompare(y.Name); });
      return Promise.all(users.map(function (u) {
        return a.getDisplayPreferences('jellynow', u.Id, 'emby').then(function (p) { return { u: u, cp: (p && p.CustomPrefs) || {} }; })
          .catch(function () { return { u: u, cp: {}, err: true }; });
      }));
    }).then(function (all) {
      if (!box.isConnected) return;
      list.innerHTML = '';
      if (!all.length) { list.appendChild(el('p', 'nst-small', 'There are no users without admin rights yet.')); return; }
      var head = el('div', 'nlc-row is-head');
      ['', 'User', 'Card', 'Due', 'Status', ''].forEach(function (h) { head.appendChild(el('span', null, h)); });
      list.appendChild(head);
      all.forEach(function (x) { rows.push(cardsRow(list, x.u, x.cp)); });
    }).catch(function () {
      list.innerHTML = '';
      list.appendChild(el('p', 'nst-small', 'Couldn’t load the users just now.'));
    });

    var saveMine = function () {
      LCA.ask = ask.value.trim();
      LCA.renew = parseInt(len.value, 10) || 30;
      return lcPrefs(me, function (cp) { cp.cardAsk = LCA.ask; cp.cardRenewDays = String(LCA.renew); });
    };
    ask.addEventListener('change', function () {
      saveMine();
      /* everyone with a card sees the new names */
      rows.forEach(function (r) { if (r.on()) lcPrefs(r.id, function (cp) { cp.cardAsk = LCA.ask; }); });
    });
    len.addEventListener('change', saveMine);
  }

  function cardsRow(list, u, cp) {
    var st = { due: lcParse(cp.cardDue) };
    var r = el('div', 'nlc-row');
    r.appendChild(avatar(u, 'nst-avatar nlc-av'));
    r.appendChild(el('div', 'nlc-name', u.Name));
    var sw = el('button', 'nlc-sw'); sw.type = 'button'; sw.setAttribute('aria-label', 'Library card for ' + u.Name);
    r.appendChild(sw);
    var date = el('input'); date.type = 'date'; date.setAttribute('aria-label', 'Due date for ' + u.Name);
    r.appendChild(date);
    var pill = el('div');
    r.appendChild(pill);
    var renew = el('button', 'nst-btn', 'Renew'); renew.type = 'button';
    var rc = el('div'); rc.appendChild(renew); r.appendChild(rc);
    list.appendChild(r);

    var paint = function () {
      var on = !!st.due;
      sw.classList.toggle('is-on', on);
      sw.setAttribute('aria-pressed', on ? 'true' : 'false');
      date.disabled = !on;
      date.value = on ? lcIso(st.due) : '';
      renew.style.visibility = on ? '' : 'hidden';
      var d = on && lcDays(st.due), p;
      if (!on) p = el('span', 'nlc-pill is-none', 'No card');
      else if (d <= 0) p = el('span', 'nlc-pill is-out', d === 0 ? 'Expired today' : 'Expired ' + lcPlural(-d) + ' ago');
      else p = el('span', 'nlc-pill ' + (d <= 7 ? 'is-soon' : 'is-ok'), lcPlural(d) + ' left');
      pill.innerHTML = ''; pill.appendChild(p);
    };
    var save = function (extra) {
      var due = st.due;
      lcPrefs(u.Id, function (c) {
        c.cardDue = due ? lcIso(due) : '';
        if (extra) extra(c);
        if (!due) { c.cardIssued = ''; c.cardAsk = ''; }
      }).catch(function () { pill.innerHTML = ''; pill.appendChild(el('span', 'nlc-pill is-out', 'Couldn’t save')); });
    };
    var plus = function (from) { return new Date(from.getTime() + (LCA.renew || 30) * 864e5); };
    sw.addEventListener('click', function () {
      st.due = st.due ? null : plus(lcToday());
      paint();
      save(function (c) { if (st.due) { c.cardIssued = lcIso(lcToday()); c.cardAsk = LCA.ask; } });
    });
    date.addEventListener('change', function () {
      var d = lcParse(date.value);
      if (!d) { paint(); return; }
      st.due = d; paint(); save();
    });
    renew.addEventListener('click', function () {
      if (!st.due) return;
      var t = lcToday();
      st.due = plus(st.due <= t ? t : st.due);
      paint(); save(function (c) { c.cardAsk = LCA.ask; });
    });
    paint();
    return { id: u.Id, on: function () { return !!st.due; } };
  }

  /* ---- planned maintenance: a notice along the bottom of every page from
     some hours before the start until the end. An admin sets it in
     Settings > Maintenance, which saves it to every account (in their
     'jellynow' display preferences: mtStart, mtEnd, mtMsg, mtHours), so it
     reaches every device. jellynow.json's "maintenance" is used when
     nothing is set there. The last schedule seen is kept in the browser,
     so the sign-in page shows it too. × hides it for that schedule only.
     Not shown while a video plays; shown on top of a library card. ---- */
  var MT = { key: '', srv: undefined, at: 0, loading: false };
  var MT_HOURS = [[6, '6 hours'], [24, '1 day'], [48, '2 days'], [72, '3 days'], [168, '1 week']];
  function mtWhen(v) {
    if (!v) return null;
    var d = new Date(String(v).length <= 10 ? v + 'T00:00' : v);
    return isNaN(d) ? null : d;
  }
  function mtFmt(d, withDay) {
    var t = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return withDay ? d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + t : t;
  }
  /* the device's own time zone, shortly (GMT, BST, IST, EST, or GMT+5:30),
     so people abroad can see the times are already in their own time */
  function mtZone(d) {
    try {
      var p = new Intl.DateTimeFormat([], { timeZoneName: 'short' }).formatToParts(d)
        .filter(function (x) { return x.type === 'timeZoneName'; })[0];
      var z = p && p.value ? p.value.replace(/^(GMT|UTC)[+-]0(:00)?$/, 'GMT') : '';   // "GMT+0" reads better as GMT
      return z ? ' (' + z + ')' : '';
    } catch (e) { return ''; }
  }
  function mtText(m, a, b, now) {
    var sameDay = a.toDateString() === b.toDateString();
    if (now >= a) return { lead: 'Maintenance under way', rest: (m.message ? m.message + ' ' : '') +
      'Back by ' + mtFmt(b, b.toDateString() !== new Date(now).toDateString()) + mtZone(b) + '.' };
    return { lead: 'Planned maintenance', rest: mtFmt(a, true) + ' to ' + mtFmt(b, !sameDay) + mtZone(a) + '. ' +
      (m.message || 'Jellyfin may be unavailable for a while.') };
  }
  function mtFromPrefs(cp) {
    return cp && cp.mtStart && cp.mtEnd
      ? { start: cp.mtStart, end: cp.mtEnd, message: cp.mtMsg || '', noticeHours: cp.mtHours ? Number(cp.mtHours) : 48 } : null;
  }
  /* the schedule in force: the one an admin set in Settings, else jellynow.json */
  function mtSchedule() {
    if (MT.srv === undefined) {
      try { MT.srv = JSON.parse(localStorage.getItem('jellynow-maint') || 'null'); } catch (e) { MT.srv = null; }
    }
    return MT.srv || CONFIG.maintenance || null;
  }
  function mtLoad() {
    var u = uid();
    if (!u || MT.loading || Date.now() - MT.at < 120000) return;
    MT.loading = true;
    api().getDisplayPreferences('jellynow', u, 'emby').then(function (p) {
      mtSet(mtFromPrefs(p && p.CustomPrefs));
      optsSet(p && p.CustomPrefs && p.CustomPrefs.nowOpts);
    }).catch(function () {}).then(function () { MT.loading = false; MT.at = Date.now(); });
  }
  function mtSet(sched) {
    MT.srv = sched;
    try {
      if (sched) localStorage.setItem('jellynow-maint', JSON.stringify(sched));
      else localStorage.removeItem('jellynow-maint');
    } catch (e) {}
    maintenanceCheck();
  }
  function mtStyles() {
    if (document.getElementById('jn-mt-style')) return;
    var s = document.createElement('style');
    s.id = 'jn-mt-style';
    s.textContent = `
.jn-mt{display:flex;align-items:center;gap:14px;padding:12px 10px 12px 18px;border-radius:12px;box-sizing:border-box;text-align:left;
  background:#0b1315;border:1px solid rgba(25,167,163,.55);box-shadow:0 12px 40px rgba(0,0,0,.5);
  color:#fff;font-family:var(--now-font,sans-serif);font-size:15px;line-height:1.35;}
#jn-mt{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;max-width:min(760px,calc(100vw - 32px));
  animation:jn-mt-in .25s ease-out;}
.jn-mt .jn-mt-dot{flex:none;width:10px;height:10px;border-radius:50%;background:#19a7a3;box-shadow:0 0 0 4px rgba(25,167,163,.2);}
.jn-mt.is-live .jn-mt-dot{background:#f5a623;box-shadow:0 0 0 4px rgba(245,166,35,.22);}
.jn-mt.is-live{border-color:rgba(245,166,35,.6);}
.jn-mt .jn-mt-text{flex:1;min-width:0;}
.jn-mt b{font-weight:600;margin-right:6px;}
.jn-mt .jn-mt-x{flex:none;width:40px;height:40px;border:0;border-radius:50%;background:transparent;color:rgba(255,255,255,.75);
  font-size:24px;line-height:40px;cursor:pointer;padding:0;}
.jn-mt .jn-mt-x:hover,.jn-mt .jn-mt-x:focus{background:rgba(255,255,255,.1);color:#fff;outline:none;}
.jn-mt .jn-mt-x:focus-visible{box-shadow:0 0 0 2px #19a7a3;}
html.jn-mt-music #jn-mt{bottom:96px;}                       /* above the music bar */
@keyframes jn-mt-in{from{opacity:0;transform:translate(-50%,10px);}to{opacity:1;transform:translate(-50%,0);}}
@media (prefers-reduced-motion:reduce){#jn-mt{animation:none;}}
/* Settings > Maintenance (admins) */
.nmt-admin .nlc-set{margin-bottom:1em;}
.nmt-admin .nmt-msg{width:min(520px,100%);}
.nmt-admin .nmt-btns{display:flex;gap:.8em;align-items:center;flex-wrap:wrap;margin:1.4em 0 0;}
.nmt-admin .nst-btn.is-main{background:#fff;color:#0b1315;}
.nmt-admin .nmt-saved{font-size:.88rem;color:rgba(255,255,255,.6);}
/* Settings > Options (admins) */
#${STID}:has(.nop-admin) .nst-foot{display:none;}   /* (the list would run under it) */
.nop-admin .nop-sec{font-size:.72rem;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:rgba(255,255,255,.5);margin:2em 0 .6em;}
.nop-admin .nop-row{display:flex;align-items:center;justify-content:space-between;gap:1.2em;min-height:56px;box-sizing:border-box;
  padding:.5em .9em;margin:0 0 3px;background:rgba(27,40,44,.6);border-radius:10px;transition:opacity .15s;}
.nop-admin .nop-row.is-off{opacity:.4;}
.nop-admin .nop-words{min-width:0;}
.nop-admin .nop-words b{display:block;font-size:1rem;font-weight:500;}
.nop-admin .nop-words small{display:block;font-size:.85rem;color:rgba(255,255,255,.6);margin-top:.1em;}
.nop-admin .nop-row select,.nop-admin .nop-row .nlc-sw{scroll-margin:120px 0;}
.nop-admin .nop-row select{flex:none;width:150px;}
.nop-admin .nop-row .nlc-sw{flex:none;font-size:1.1rem;}
.nop-admin .nop-row .nlc-sw::after{content:"";position:absolute;inset:-10px -14px;}   /* easier to tap */
.nop-admin.is-unsaved .nop-btns{position:sticky;bottom:calc(12px - 12vh);z-index:2;}   /* in reach until it's saved (12vh: the space under the form) */
.nop-admin .nop-btns{margin:1.4em 0 1em;padding:.9em 0;}
.nop-admin.is-unsaved .nop-btns{padding:.9em;border-radius:12px;background:#13242a;box-shadow:0 8px 30px rgba(0,0,0,.45);}
.nmt-admin .nmt-prev{margin:1.8em 0 0;}
.nmt-admin .nmt-prev .jn-mt{max-width:640px;box-shadow:none;}
.nmt-admin .nmt-prev .jn-mt-x{pointer-events:none;}
@media (max-width:800px){
  #jn-mt{left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));transform:none;max-width:none;}
  html.nn-on #jn-mt{bottom:calc(74px + env(safe-area-inset-bottom) + var(--nn-lift,0px));}   /* above the Home / Search / Next Up pill, not over it */
  .jn-mt{font-size:14px;padding:10px 6px 10px 14px;gap:10px;}
  .jn-mt .jn-mt-x{width:44px;height:44px;line-height:44px;}
  .jn-mt b{display:block;margin:0 0 2px;}
  html.nn-on.jn-mt-music #jn-mt{bottom:calc(152px + env(safe-area-inset-bottom) + var(--nn-lift,0px));}
  @keyframes jn-mt-in{from{opacity:0;}to{opacity:1;}}
  .nmt-admin .nlc-set > div{flex:1 1 100%;}
  .nmt-admin input,.nmt-admin select{width:100%;}
  .nop-admin .nop-row select{width:136px;height:44px;}
  .nop-admin .nst-btn{height:44px;}
  .nop-admin.is-unsaved .nop-btns{bottom:calc(84px + env(safe-area-inset-bottom,0px) + var(--nn-lift,0px));}   /* above the menu pill */
}`;
    document.head.appendChild(s);
  }
  /* the notice itself (also drawn as the preview in Settings) */
  function mtBox(t, live) {
    var box = el('div', 'jn-mt');
    box.innerHTML = '<span class="jn-mt-dot" aria-hidden="true"></span><span class="jn-mt-text"><b></b><span></span></span>' +
      '<button type="button" class="jn-mt-x" aria-label="Hide this notice">×</button>';
    mtPaint(box, t, live);
    return box;
  }
  function mtPaint(box, t, live) {
    box.classList.toggle('is-live', !!live);
    box.querySelector('b').textContent = t.lead;
    box.querySelector('.jn-mt-text > span').textContent = t.rest;
  }
  function maintenanceCheck() {
    mtLoad();
    var box = document.getElementById('jn-mt');
    var m = mtSchedule(), a = m && mtWhen(m.start), b = m && mtWhen(m.end), now = Date.now();
    var hrs = m && m.noticeHours != null ? Number(m.noticeHours) : 48;
    var key = a && b ? 'jn-mt-hide:' + a.getTime() + '-' + b.getTime() : '';
    var hidden = false;
    try { hidden = !!key && localStorage.getItem(key) === '1'; } catch (e) {}
    var due = a && b && b > a && now < b.getTime() && now >= a.getTime() - hrs * 3600000;
    /* after the start-up library card, not over it: wait while that card is
       open, and until we know whether this person has one */
    var lc = document.getElementById(LCID);
    var cardFirst = !!lc || (LC.key && !LC.loadedAt) ||
      !!(A2HS && A2HS.el);                                 // and after the "Add to Home Screen" offer, which sits in the same place
    /* a card that has run out never closes: there the maintenance is a line
       of text under "To renew your card…", not a notice on top */
    if (lc && lc.classList.contains('is-expired')) {
      var line = lc.querySelector('.nlc-mt'), ask = lc.querySelector('.nlc-note');
      if (due && ask) {
        var lt = mtText(m, a, b, now), txt = lt.lead + ': ' + lt.rest;
        if (!line) { line = el('p', 'nlc-mt'); ask.parentNode.insertBefore(line, ask.nextSibling); }
        if (line.textContent !== txt) line.textContent = txt;
      } else if (line) line.remove();
    }
    var show = due && !hidden && !cardFirst &&
      !/^#\/video/.test(location.hash) && !document.querySelector('.videoPlayerContainer:not(.hide)');
    if (!show) { if (box) box.remove(); return; }
    var music = document.querySelector('.nowPlayingBar:not(.hide)');
    document.documentElement.classList.toggle('jn-mt-music', !!music && music.offsetHeight > 0);
    var t = mtText(m, a, b, now), live = now >= a.getTime();
    if (box && MT.key === key + live + t.rest) return;
    mtStyles();
    if (!box) {
      box = mtBox(t, live);
      box.id = 'jn-mt';
      box.setAttribute('role', 'status');
      box.querySelector('.jn-mt-x').addEventListener('click', function () {
        try { localStorage.setItem(box.dataset.key, '1'); } catch (e) {}
        box.remove();
      });
      document.body.appendChild(box);
    }
    MT.key = key + live + t.rest;
    box.dataset.key = key;
    mtPaint(box, t, live);
  }

  /* ---- Settings > Maintenance (admins) ---- */
  function mtLocalInput(d) {
    var p = function (n) { return ('0' + n).slice(-2); };
    return d ? d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) : '';
  }
  function maintPanel(panel) {
    panel.innerHTML = '';
    addCardStyles();                               // the shared form look
    mtStyles();
    var box = el('div', 'nlc-admin nmt-admin');
    box.dataset.form = 'maint';
    var back = el('button', 'nst-btn nlc-back', '‹ Settings');
    back.type = 'button';
    back.addEventListener('click', settingsBack);
    box.appendChild(back);
    box.insertAdjacentHTML('beforeend', svgIcon('maint', 'nst-big is-small'));
    box.appendChild(el('h2', null, 'Maintenance'));
    box.appendChild(el('p', null, 'Planning to take the server down? Everyone sees a notice along the bottom of every page ahead of time, ' +
      'then while the work is under way. It goes by itself when the time is up.'));
    var set = el('div', 'nlc-set');
    var field = function (label, input) {
      var f = el('div'); f.appendChild(el('label', null, label)); input.setAttribute('aria-label', label);
      f.appendChild(input); set.appendChild(f); return input;
    };
    var start = el('input'); start.type = 'datetime-local'; field('Starts', start);
    var end = el('input'); end.type = 'datetime-local'; field('Ends', end);
    var ahead = el('select');
    MT_HOURS.forEach(function (h) { var op = el('option', null, h[1] + ' before'); op.value = h[0]; ahead.appendChild(op); });
    field('Show the notice from', ahead);
    box.appendChild(set);
    var set2 = el('div', 'nlc-set');
    var f = el('div'); f.style.flex = '1 1 100%';
    f.appendChild(el('label', null, 'Message (optional)'));
    var msg = el('input', 'nmt-msg'); msg.type = 'text'; msg.maxLength = 140;
    msg.placeholder = 'e.g. Moving to a new server.'; msg.setAttribute('aria-label', 'Message (optional)');
    f.appendChild(msg); set2.appendChild(f); box.appendChild(set2);

    var btns = el('div', 'nmt-btns');
    var save = el('button', 'nst-btn is-main', 'Save'); save.type = 'button';
    var clear = el('button', 'nst-btn', 'Clear'); clear.type = 'button';
    var said = el('span', 'nmt-saved'); said.setAttribute('role', 'status');
    btns.appendChild(save); btns.appendChild(clear); btns.appendChild(said);
    box.appendChild(btns);

    var prev = el('div', 'nmt-prev');
    prev.appendChild(el('label', null, 'Preview'));
    var pv = el('div'); prev.appendChild(pv);
    box.appendChild(prev);
    box.appendChild(el('p', 'nst-small', 'Saved to every account on this server, so it shows on every device that uses JellyNow, the sign-in page included ' +
      '(once a device has seen it). People added later get it the next time you save. Jellyfin’s own apps don’t show it.'));
    panel.appendChild(box);

    var cur = function () {
      var a = start.value ? new Date(start.value) : null, b = end.value ? new Date(end.value) : null;
      return { a: a && !isNaN(a) ? a : null, b: b && !isNaN(b) ? b : null, hrs: Number(ahead.value) || 48, msg: msg.value.trim() };
    };
    var paint = function () {
      var c = cur(), now = Date.now();
      pv.innerHTML = '';
      if (!c.a || !c.b) { pv.appendChild(el('p', 'nst-small', 'Pick when it starts and ends to see the notice.')); return; }
      if (c.b <= c.a) { pv.appendChild(el('p', 'nst-small', 'The end has to be after the start.')); return; }
      var live = now >= c.a.getTime() && now < c.b.getTime();
      pv.appendChild(mtBox(mtText({ message: c.msg }, c.a, c.b, live ? now : Math.min(now, c.a.getTime() - 1)), live));
      var from = new Date(c.a.getTime() - c.hrs * 3600000);
      pv.appendChild(el('p', 'nst-small', now >= c.b.getTime() ? 'This time has already passed, so nobody will see it.'
        : live ? 'Showing now, and until ' + mtFmt(c.b, true) + '.'
        : now >= from.getTime() ? 'Showing now. It turns amber at ' + mtFmt(c.a, true) + '.'
        : 'Shows from ' + mtFmt(from, true) + '.'));
    };
    [start, end, ahead, msg].forEach(function (i) { i.addEventListener('input', function () { said.textContent = ''; paint(); }); });
    ahead.value = '48';

    var a = api();
    var fill = function (s) {
      start.value = mtLocalInput(s && mtWhen(s.start));
      end.value = mtLocalInput(s && mtWhen(s.end));
      ahead.value = String(s && MT_HOURS.some(function (h) { return h[0] === Number(s.noticeHours); }) ? Number(s.noticeHours) : 48);
      msg.value = (s && s.message) || '';
      paint();
    };
    fill(MT.srv);
    a.getDisplayPreferences('jellynow', uid(), 'emby').then(function (p) {
      if (box.isConnected && !said.textContent) { var s = mtFromPrefs(p && p.CustomPrefs); mtSet(s); fill(s); }
    }).catch(function () {});

    /* write it to every account */
    var push = function (sched, done) {
      save.disabled = clear.disabled = true;
      said.textContent = 'Saving…';
      a.getUsers().then(function (users) {
        var bad = 0;
        return Promise.all((users || []).map(function (u) {
          return lcPrefs(u.Id, function (cp) {
            cp.mtStart = sched ? sched.start : ''; cp.mtEnd = sched ? sched.end : '';
            cp.mtMsg = sched ? sched.message : ''; cp.mtHours = sched ? String(sched.noticeHours) : '';
          }).catch(function () { bad++; });
        })).then(function () {
          mtSet(sched);
          said.textContent = bad ? 'Saved, but ' + bad + ' account' + (bad === 1 ? '' : 's') + ' couldn’t be updated.' : done;
        });
      }).catch(function () { said.textContent = 'Couldn’t save just now.'; })
        .then(function () { save.disabled = clear.disabled = false; });
    };
    save.addEventListener('click', function () {
      var c = cur();
      if (!c.a || !c.b || c.b <= c.a) { said.textContent = 'Pick a start, and an end after it.'; return; }
      push({ start: c.a.toISOString(), end: c.b.toISOString(), message: c.msg, noticeHours: c.hrs }, 'Saved for everyone.');
    });
    clear.addEventListener('click', function () {
      fill(null);
      push(null, 'Cleared. Nobody sees a notice now.');
    });
  }
  setInterval(function () { if (!document.hidden) maintenanceCheck(); }, 30000);

  /* ---- Settings > Options (admins): some of jellynow.json's settings, for
     everyone. Like the maintenance notice they're saved to every account (its
     'jellynow' display preferences: nowOpts), and the last ones seen are kept
     in the browser so pages start with them. Only what differs from
     jellynow.json is saved, so the file still decides the rest. Sign-in
     settings aren't here: a wrong one could lock people out. ---- */
  var OPT = { json: null, base: null };
  function optNums(list, one, many) { return list.map(function (n) { return [n, n + ' ' + (n === 1 ? one : many)]; }); }
  var OPTIONS = [
    { sec: 'Banner' },
    { k: 'heroItems', name: 'Titles in the banner', of: optNums([3, 5, 8, 10, 12], 'title', 'titles') },
    { k: 'heroIntervalMs', name: 'Time on each one', of: [6, 9, 12, 15, 20].map(function (n) { return [n * 1000, n + ' seconds']; }) },
    { k: 'heroMaxRating', name: 'Highest age rating', text: 'For people with Family safe on.',
      of: [['GB-U', 'U'], ['GB-PG', 'PG'], ['GB-12', '12'], ['GB-15', '15'], ['GB-18', '18'], ['', 'Any']] },
    { sec: 'Next Up' },
    { k: 'continueInNextUp', name: 'Start with part-watched titles', text: 'Then the next episodes.' },
    { k: 'nextUpMidway', name: 'Part-watched titles, at most', of: optNums([1, 2, 3, 4, 5, 6], 'title', 'titles'), when: function (v) { return v.continueInNextUp; } },
    { k: 'nextUpEpisodes', name: 'Next episodes, at most', of: optNums([3, 5, 8, 10, 12], 'episode', 'episodes') },
    { k: 'nextUpDays', name: 'Shows watched in the last', of: [[30, '30 days'], [90, '3 months'], [180, '6 months'], [365, 'Year'], [0, 'Any time']] },
    { sec: 'Home screen rows' },
    { k: 'rowSize', name: 'Titles in each row', of: optNums([10, 16, 20, 24], 'title', 'titles') },
    { k: 'showNetworks', name: 'Networks' },
    { k: 'collectionRows', name: 'A row for each collection', text: 'Takes the place of Binge Worthy and Classics.' },
    { k: 'collectionRowsMax', name: 'Collection rows, at most', of: optNums([3, 5, 10, 15, 20], 'row', 'rows'), when: function (v) { return v.collectionRows; } },
    { k: 'showBingeRow', name: 'Binge Worthy', text: 'Top-rated shows with episodes left to watch.', when: function (v) { return !v.collectionRows; } },
    { k: 'showClassicsRow', name: 'Classics', text: 'Well-rated older films.', when: function (v) { return !v.collectionRows; } },
    { k: 'showMusicRow', name: 'Music' },
    { sec: 'Menu and search' },
    { k: 'navNetworks', name: 'Networks in the menu', text: 'Computers and tablets.' },
    { k: 'desktopMusic', name: 'Music in the menu', text: 'Computers and tablets. Phones always have it.' },
    { k: 'searchKeyboard', name: 'On-screen keys in Search', text: 'Computers, tablets and TVs.' },
    { sec: 'Everywhere' },
    { k: 'holdToMark', name: 'Press and hold to mark as watched', text: 'Right-click on a computer.' },
    { k: 'holdToEdit', name: 'Admins: press and hold to edit metadata', text: 'Adds “Edit metadata” to that menu. Only admins ever see it.' },
    { k: 'nowPlayer', name: 'JellyNow video player', text: 'Off: Jellyfin’s own, once the page is refreshed.' },
    { k: 'nowMusic', name: 'JellyNow music player', text: 'Off: Jellyfin’s own, once the page is refreshed.' }
  ];
  /* only options from the list above, with a value it offers */
  function optsClean(o) {
    var out = {};
    OPTIONS.forEach(function (x) {
      if (!x.k || !o || !Object.prototype.hasOwnProperty.call(o, x.k)) return;
      var v = o[x.k];
      if (x.of ? x.of.some(function (c) { return c[0] === v; }) : typeof v === 'boolean') out[x.k] = v;
    });
    return out;
  }
  function optsParse(t) { try { return optsClean(JSON.parse(t || '{}')); } catch (e) { return {}; } }
  function optsSaved() {
    try { return optsParse(localStorage.getItem('jellynow-opts')); } catch (e) { return {}; }
  }
  /* new choices (as saved in the account): keep them and show them at once */
  function optsSet(text) {
    var now = JSON.stringify(optsParse(text));
    if (now === JSON.stringify(optsSaved())) return;
    try { localStorage.setItem('jellynow-opts', now); } catch (e) { return; }
    applySettings(OPT.json);
    S.anew = true; S.builtAt = 0;                        // Home is drawn again, banner and all
    var ns = document.getElementById('now-nav-style');
    if (ns) ns.remove();
    if (NAV.el) { NAV.el.remove(); NAV.el = null; }
    if (SR.el) SR.el.classList.toggle('no-kb', CONFIG.searchKeyboard === false);
    runAll();
  }

  function optsPanel(panel) {
    panel.innerHTML = '';
    addCardStyles();                                     // the shared form look
    mtStyles();
    var box = el('div', 'nlc-admin nmt-admin nop-admin');
    box.dataset.form = 'opts';
    var back = el('button', 'nst-btn nlc-back', '‹ Settings');
    back.type = 'button';
    back.addEventListener('click', settingsBack);
    box.appendChild(back);
    box.insertAdjacentHTML('beforeend', svgIcon('opts', 'nst-big is-small'));
    box.appendChild(el('h2', null, 'Options'));
    box.appendChild(el('p', null, 'How JellyNow looks and what it shows, for everyone on this server.'));

    var vals = {}, rows = [];
    OPTIONS.forEach(function (x) {
      if (x.sec) { box.appendChild(el('h3', 'nop-sec', x.sec)); return; }
      var row = el('div', 'nop-row'), words = el('div', 'nop-words'), input;
      words.appendChild(el('b', null, x.name));
      if (x.text) words.appendChild(el('small', null, x.text));
      row.appendChild(words);
      if (x.of) {
        input = el('select');
        var list = x.of, base = OPT.base[x.k];
        /* a value of your own in jellynow.json stays on offer */
        if (!list.some(function (c) { return c[0] === base; })) list = list.concat([[base, base + ' (jellynow.json)']]);
        list.forEach(function (c, i) { var op = el('option', null, c[1]); op.value = i; input.appendChild(op); });
        input.addEventListener('change', function () { vals[x.k] = list[input.value][0]; changed(); });
        rows.push(function () {
          list.forEach(function (c, i) { if (c[0] === vals[x.k]) input.value = i; });
        });
      } else {
        input = el('button', 'nlc-sw');
        input.type = 'button';
        input.addEventListener('click', function () { vals[x.k] = !vals[x.k]; changed(); });
        rows.push(function () {
          input.classList.toggle('is-on', !!vals[x.k]);
          input.setAttribute('aria-pressed', vals[x.k] ? 'true' : 'false');
        });
      }
      input.setAttribute('aria-label', x.name);
      if (x.when) rows.push(function () {
        var off = !x.when(vals);
        input.disabled = off;
        row.classList.toggle('is-off', off);
      });
      row.appendChild(input);
      box.appendChild(row);
    });

    var btns = el('div', 'nmt-btns nop-btns');
    var save = el('button', 'nst-btn is-main', 'Save'); save.type = 'button';
    var reset = el('button', 'nst-btn', 'Reset'); reset.type = 'button';
    var said = el('span', 'nmt-saved'); said.setAttribute('role', 'status');
    btns.appendChild(save); btns.appendChild(reset); btns.appendChild(said);
    box.appendChild(btns);
    box.appendChild(el('p', 'nst-small', 'Saved to every account on this server. Devices that are open pick it up within a couple of minutes. ' +
      'People added later get it the next time you save. Reset goes back to what jellynow.json says.'));
    panel.appendChild(box);

    var diff = function () {                             // what isn't as jellynow.json has it
      var o = {};
      Object.keys(vals).forEach(function (k) { if (vals[k] !== OPT.base[k]) o[k] = vals[k]; });
      return JSON.stringify(optsClean(o));
    };
    var paint = function () { rows.forEach(function (f) { f(); }); };
    var changed = function () {
      var un = diff() !== JSON.stringify(optsSaved());
      box.classList.toggle('is-unsaved', un);
      said.textContent = un ? 'Not saved yet.' : '';
      paint();
    };
    var fill = function (o) {
      OPTIONS.forEach(function (x) { if (x.k) vals[x.k] = Object.prototype.hasOwnProperty.call(o, x.k) ? o[x.k] : OPT.base[x.k]; });
      paint();
    };
    fill(optsSaved());

    save.addEventListener('click', function () {
      var text = diff(), a = api();
      save.disabled = reset.disabled = true;
      said.textContent = 'Saving…';
      a.getUsers().then(function (users) {
        var bad = 0;
        return Promise.all((users || []).map(function (u) {
          return lcPrefs(u.Id, function (cp) { cp.nowOpts = text === '{}' ? '' : text; }).catch(function () { bad++; });
        })).then(function () {
          if (bad && bad === (users || []).length) throw new Error('none saved');
          optsSet(text);
          changed();
          said.textContent = bad ? 'Saved, but ' + bad + ' account' + (bad === 1 ? '' : 's') + ' couldn’t be updated.' : 'Saved for everyone.';
        });
      }).catch(function () { said.textContent = 'Couldn’t save just now.'; })
        .then(function () { save.disabled = reset.disabled = false; });
    });
    reset.addEventListener('click', function () {
      fill({});
      changed();
      if (box.classList.contains('is-unsaved')) said.textContent = 'Press Save to go back to these.';
    });
  }

  function runAll() {
    qualityCap();
    lcCheck();
    check(); placeClock(); placeNav(); browseCheck(); searchCheck();
    if (typeof detailsCheck === 'function') detailsCheck();
    if (typeof settingsCheck === 'function') settingsCheck();
    if (typeof loginCheck === 'function') loginCheck();
    splashCheck();
    a2hsCheck();
    playerCheck();
    musicCheck();
    maintenanceCheck();
  }

  /* ---- music: the mini player along the bottom and the Now Playing page,
     in the same look as the video player (Night, thin teal bar with a white
     dot, a Light Teal play button, white icons that turn teal) ---- */
  function addMusicStyles() {
    if (document.getElementById('jn-music-style')) return;
    var s = document.createElement('style');
    s.id = 'jn-music-style';
    s.textContent = `
/* the mini player */
.nowPlayingBar{background:#0b1315 !important;border-top:1px solid rgba(255,255,255,.06);box-shadow:0 -10px 30px rgba(0,0,0,.35) !important;
  height:76px !important;font-family:var(--now-font) !important;}
.nowPlayingBarTop{height:100% !important;background:transparent !important;align-items:center;padding:0 2% !important;}
.nowPlayingBar .nowPlayingBarPositionContainer{position:absolute !important;left:0 !important;right:0 !important;top:-7px !important;width:auto !important;margin:0 !important;z-index:2;}
.nowPlayingBar .mdl-slider-background-flex{height:3px !important;margin-top:-1.5px !important;background:rgba(255,255,255,.18) !important;}
.nowPlayingBar .mdl-slider-background-upper{background:rgba(255,255,255,.28) !important;}
.nowPlayingBar .nowPlayingBarPositionContainer .mdl-slider-background-lower{background:#19a7a3 !important;}
.nowPlayingBar .nowPlayingBarPositionContainer .mdl-slider::-webkit-slider-thumb{background:#fff !important;opacity:0;transition:opacity .15s;}
.nowPlayingBar:hover .nowPlayingBarPositionContainer .mdl-slider::-webkit-slider-thumb{opacity:1;}
.nowPlayingBar .nowPlayingBarPositionContainer .mdl-slider::-moz-range-thumb{background:#fff !important;border:0 !important;}
.nowPlayingBar .nowPlayingBarVolumeSliderContainer .mdl-slider-background-lower{background:#fff !important;}
.nowPlayingBar .nowPlayingBarVolumeSliderContainer .mdl-slider::-webkit-slider-thumb{background:#fff !important;}
.nowPlayingBar .sliderBubble{background:#13242a !important;color:#fff !important;border-radius:8px !important;}
.nowPlayingBar .nowPlayingImage{width:52px !important;height:52px !important;border-radius:10px !important;box-shadow:0 4px 14px rgba(0,0,0,.4);}
.nowPlayingBar .nowPlayingBarText{font-size:.92rem !important;}
.nowPlayingBar .nowPlayingBarText > div:first-child,.nowPlayingBar .nowPlayingBarText > div:first-child a{color:#fff !important;font-weight:600 !important;}
.nowPlayingBar .nowPlayingBarSecondaryText,.nowPlayingBar .nowPlayingBarSecondaryText a{color:rgba(255,255,255,.6) !important;font-size:.82rem !important;}
.nowPlayingBar .nowPlayingBarCurrentTime{color:rgba(255,255,255,.7) !important;font-size:.82rem !important;font-variant-numeric:tabular-nums;}
.nowPlayingBar .mediaButton{color:rgba(255,255,255,.9) !important;border-radius:50% !important;transition:color .15s,background .15s;}
.nowPlayingBar .mediaButton:hover{color:#22c3be !important;background:transparent !important;}
.nowPlayingBar .stopButton{display:none !important;}
.nowPlayingBar .jn-bar-stop{display:inline-flex !important;align-items:center;justify-content:center;}
.nowPlayingBar .jn-bar-stop svg{width:24px;height:24px;fill:currentColor;}
.nowPlayingBar .playPauseButton{background:#22c3be !important;color:#fff !important;width:46px !important;height:46px !important;
  display:inline-flex !important;align-items:center;justify-content:center;margin:0 .6em !important;}
.nowPlayingBar .playPauseButton:hover{background:#19a7a3 !important;color:#fff !important;}
@media (min-width:801px){.nowPlayingBar .nowPlayingBarRight .playPauseButton{display:none !important;}}
.nowPlayingBar .mediaButton.repeatButton-active,.nowPlayingBar .mediaButton.shuffleQueue-active,.nowPlayingBar .btnShuffleQueue.active,
.nowPlayingBar .toggleRepeatButton.repeatActive{color:#22c3be !important;}
/* while music plays, library pages stop above the bar so nothing sits under it */
@media (min-width:801px){html:has(.nowPlayingBar:not(.hide):not(.nowPlayingBar-hidden)) #${BID}{bottom:76px;}}
/* Now Playing page */
#nowPlayingPage{background:transparent !important;z-index:1;}
.jn-np-bg{position:fixed;inset:-60px;z-index:0;background:#0b1315 center/cover no-repeat;filter:blur(48px) saturate(1.1);opacity:.55;pointer-events:none;}
.jn-np-bg::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,19,21,.55),rgba(11,19,21,.92) 70%);}
#nowPlayingPage .remoteControlContent{padding-top:calc(env(safe-area-inset-top,0px) + 96px) !important;max-width:1180px;margin:0 auto;}
#nowPlayingPage .nowPlayingInfoContainer{align-items:center;gap:3em;}
#nowPlayingPage .nowPlayingPageImageContainer{flex:0 0 auto;width:min(360px,34vw) !important;height:auto !important;margin:0 !important;position:relative;}
#nowPlayingPage .nowPlayingPageImage{position:static !important;display:block;border-radius:16px !important;box-shadow:0 18px 50px rgba(0,0,0,.55) !important;
  width:100% !important;height:auto !important;max-width:none !important;max-height:none !important;}
#nowPlayingPage .nowPlayingInfoControls{flex:1 1 auto;min-width:0;}
#nowPlayingPage .nowPlayingSongName,#nowPlayingPage .nowPlayingSongName a{font-size:clamp(1.6rem,2.6vw,2.4rem) !important;font-weight:700 !important;color:#fff !important;line-height:1.1;letter-spacing:-.01em;}
#nowPlayingPage .nowPlayingArtist,#nowPlayingPage .nowPlayingArtist a{color:#22c3be !important;font-size:1.1rem !important;font-weight:600 !important;}
#nowPlayingPage .nowPlayingAlbum,#nowPlayingPage .nowPlayingAlbum a{color:rgba(255,255,255,.7) !important;font-size:1rem !important;}
#nowPlayingPage .infoContainer .paper-icon-button-light{color:#fff !important;}
#nowPlayingPage .mdl-slider-background-flex{height:4px !important;margin-top:-2px !important;background:rgba(255,255,255,.22) !important;border-radius:2px;}
#nowPlayingPage .mdl-slider-background-upper{background:rgba(255,255,255,.3) !important;}
#nowPlayingPage .nowPlayingInfoControls > .sliderContainer .mdl-slider-background-lower,#nowPlayingPage .nowPlayingPositionSlider ~ * .mdl-slider-background-lower{background:#19a7a3 !important;}
#nowPlayingPage .mdl-slider::-webkit-slider-thumb{background:#fff !important;}
#nowPlayingPage .mdl-slider::-moz-range-thumb{background:#fff !important;border:0 !important;}
#nowPlayingPage .positionTime,#nowPlayingPage .runtime{color:rgba(255,255,255,.75) !important;font-variant-numeric:tabular-nums;font-size:.9rem !important;}
#nowPlayingPage .btnStop,#nowPlayingPage .btnNowPlayingRewind,#nowPlayingPage .btnNowPlayingFastForward{display:none !important;}
#nowPlayingPage .nowPlayingButtonsContainer{align-items:center;flex-wrap:wrap;gap:.4em;}
#nowPlayingPage .nowPlayingButtonsContainer .paper-icon-button-light{color:rgba(255,255,255,.9) !important;border-radius:50% !important;transition:color .15s,background .15s;}
#nowPlayingPage .nowPlayingButtonsContainer .paper-icon-button-light:not(.btnPlayPause):not(.btnPreviousTrack):not(.btnNextTrack):hover{color:#22c3be !important;background:transparent !important;}
#nowPlayingPage .btnPreviousTrack,#nowPlayingPage .btnNextTrack{background:#13242a !important;width:58px !important;height:58px !important;display:inline-flex !important;align-items:center;justify-content:center;}
#nowPlayingPage .btnPreviousTrack:hover,#nowPlayingPage .btnNextTrack:hover{background:#1d3a42 !important;color:#fff !important;}
#nowPlayingPage .btnPlayPause{background:#22c3be !important;color:#fff !important;width:76px !important;height:76px !important;display:inline-flex !important;align-items:center;justify-content:center;}
#nowPlayingPage .btnPlayPause:hover{background:#19a7a3 !important;color:#fff !important;}
#nowPlayingPage .btnPlayPause .material-icons{font-size:2.6rem !important;}
#nowPlayingPage .repeatButton-active,#nowPlayingPage .btnShuffleQueue.active,#nowPlayingPage .btnRepeat.active{color:#22c3be !important;}
#nowPlayingPage .nowPlayingVolumeSliderContainer .mdl-slider-background-lower{background:#fff !important;}
/* the queue */
#nowPlayingPage .playlistSection{margin-top:2.4em;}
#nowPlayingPage .playlistSectionButton .paper-icon-button-light{color:#fff !important;}
#nowPlayingPage .playlist .listItem{border:0 !important;border-radius:10px;padding:.45em .7em !important;transition:background .15s;}
#nowPlayingPage .playlist .listItem:hover{background:rgba(255,255,255,.06) !important;}
#nowPlayingPage .playlist .listItem .listItemImage{border-radius:8px !important;}
#nowPlayingPage .playlist .listItem .listItemBodyText{color:#fff !important;}
#nowPlayingPage .playlist .listItem .secondary{color:rgba(255,255,255,.55) !important;}
#nowPlayingPage .playlist .listItem .paper-icon-button-light{color:rgba(255,255,255,.75) !important;}
#nowPlayingPage .playlist .listItem .paper-icon-button-light:hover{color:#22c3be !important;}
#nowPlayingPage .playlist .listItem.playlistIndexIndicatorImage,#nowPlayingPage .playlist .listItem:has(.playlistIndexIndicatorImage){background:#13242a !important;}
#nowPlayingPage .playlist .listItem:has(.playlistIndexIndicatorImage) .listItemBodyText{color:#22c3be !important;font-weight:600;}
#nowPlayingPage .jn-np-cast{display:inline-flex;align-items:center;justify-content:center;color:rgba(255,255,255,.9) !important;}
#nowPlayingPage .jn-np-cast svg{width:24px;height:24px;fill:currentColor;}
@media (max-width:800px){
  #nowPlayingPage .nowPlayingSecondaryButtons:has(.jn-np-cast) .volumecontrol{display:none !important;}
  html.nn-on #nowPlayingPage{padding-bottom:calc(64px + env(safe-area-inset-bottom,0px)) !important;}   /* clear of the tab bar */
  #nowPlayingPage .remoteControlContent{padding-top:calc(env(safe-area-inset-top,0px) + 70px) !important;}
  #nowPlayingPage .nowPlayingInfoContainer{flex-direction:column;gap:1.4em;}
  #nowPlayingPage .nowPlayingPageImageContainer{width:min(320px,78vw) !important;}
  /* the queue and options buttons: Jellyfin pins them in a solid bar along the
     bottom edge, under our tab bar, and Safari's toolbar takes that bar's grey */
  html.nn-on.layout-mobile{--np-row:calc(74px + env(safe-area-inset-bottom,0px) + var(--nn-lift,0px));}
  html.nn-on.layout-mobile #nowPlayingPage .playlistSectionButton{bottom:var(--np-row) !important;height:48px !important;padding-bottom:0 !important;background:transparent !important;}
  html.nn-on.layout-mobile #nowPlayingPage .remoteControlSection{padding-bottom:calc(var(--np-row) + 60px) !important;}   /* (only when controlling another device) */
  /* the queue opens as a glass card over the cover, between the header and those buttons */
  html.nn-on.layout-mobile #nowPlayingPage .playlistSection :is(.playlist,.contextMenu){position:fixed !important;
    inset:calc(env(safe-area-inset-top,0px) + 62px + var(--nn-drop,0px)) 14px calc(var(--np-row) + 52px) !important;padding:8px !important;box-sizing:border-box;overflow:hidden auto !important;
    border-radius:20px;background:rgba(11,19,21,.9) !important;-webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),0 10px 30px rgba(0,0,0,.4);}
  /* the artwork's blur fades to the same teal as the other pages, which is also
     the plain colour behind it, for Safari's toolbar to take. Only the picture
     is blurred: iOS cuts a blurred layer off at the screen's edge, leaving the edge dark */
  .jn-np-bg{inset:0;background-color:#164c50;background-size:0 0;filter:none;opacity:1;overflow:hidden;}
  .jn-np-bg::before{content:"";position:absolute;inset:-60px;background:inherit;background-size:cover;filter:blur(48px) saturate(1.1);}
  .jn-np-bg::after{background:linear-gradient(180deg,rgba(11,19,21,.75),rgba(11,19,21,.94) 60%,#164c50);}
}
/* held upright, it all fits on one screen: the cover gives way so that every
   button sits above the tab bar */
@media (max-width:800px) and (orientation:portrait){
  /* part of the page, not pinned to the screen, so that it runs on under Safari's
     toolbar (100vh); the player keeps to what shows with the toolbar open (100svh) */
  html.nn-on.layout-mobile main:has(#nowPlayingPage:not(.hide)){position:static !important;}
  html.nn-on.layout-mobile #nowPlayingPage:not(.hide){position:absolute !important;inset:0 0 auto !important;height:100vh;padding:0 !important;}
  html.nn-on.layout-mobile #nowPlayingPage .remoteControlContent{box-sizing:border-box;height:100vh;height:100svh;padding-top:calc(env(safe-area-inset-top,0px) + 64px + var(--nn-drop,0px)) !important;padding-bottom:calc(var(--np-row) + 52px) !important;}
  html.nn-on.layout-mobile #nowPlayingPage .nowPlayingInfoContainer{height:100%;min-height:330px;justify-content:center;gap:1em;}
  html.nn-on.layout-mobile #nowPlayingPage .nowPlayingPageImageContainer{flex:0 1 min(320px,78vw);min-height:90px;width:auto !important;}
  html.nn-on.layout-mobile #nowPlayingPage .nowPlayingPageImage{height:100% !important;width:auto !important;max-width:100% !important;object-fit:contain;}
  html.nn-on.layout-mobile #nowPlayingPage .nowPlayingInfoControls{flex:0 0 auto;}
}
@media (max-width:800px){
  .nowPlayingBar .nowPlayingBarCenter{display:none !important;}
  /* sit on top of our bottom tab bar, not over it */
  /* (its own home-bar padding would show as a grey strip: our tab bar already has it) */
  html.nn-on .appfooter{bottom:calc(74px + env(safe-area-inset-bottom,0px) + var(--nn-lift,0px)) !important;padding-bottom:0 !important;background:transparent !important;}
  /* a floating glass pill, like the tab bar under it */
  html.nn-on .nowPlayingBar{height:60px !important;width:auto !important;margin:0 14px !important;border:0 !important;border-radius:999px !important;
    background:rgba(11,19,21,.62) !important;-webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5);
    box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),inset 0 1px 0 rgba(255,255,255,.16),0 10px 30px rgba(0,0,0,.4) !important;}
  html.nn-on .nowPlayingBarTop{padding:0 8px !important;}
  html.nn-on .nowPlayingBar .nowPlayingBarPositionContainer{left:32px !important;right:32px !important;}   /* between the round ends */
  /* closed, Jellyfin only slides it down out of sight: there it sits behind
     iPhone Safari's toolbar, which then turns as dark as the bar */
  .nowPlayingBar.nowPlayingBar-hidden{display:none !important;}
  /* the page scrolls on under the mini player, so leave room to scroll its end clear of it */
  html.nn-on:has(.nowPlayingBar:not(.hide):not(.nowPlayingBar-hidden)) :is(#${BID},#${SID},#${DID}){padding-bottom:calc(158px + env(safe-area-inset-bottom,0px) + var(--nn-lift,0px));}
  html.nn-on .nowPlayingBar .nowPlayingImage{width:44px !important;height:44px !important;border-radius:50% !important;}
  html.nn-on .nowPlayingBar .playPauseButton{width:40px !important;height:40px !important;}
  .nowPlayingBar .nowPlayingBarRight .mediaButton:not(.btnToggleContextMenu):not(.playPauseButton):not(.jn-bar-stop){display:none !important;}
  .nowPlayingBar .nowPlayingBarVolumeSliderContainer{display:none !important;}
}
`;
    document.head.appendChild(s);
  }

  /* the Now Playing page gets the song's artwork, blurred, behind it */
  /* Now Playing: AirPlay on Apple devices, Cast where Chromecast works.
     On phones it takes the volume's place (the phone's own buttons do volume). */
  function musicCast(page) {
    var box = page.querySelector('.nowPlayingSecondaryButtons');
    if (!box || box.querySelector('.jn-np-cast') || !(CAN_AIRPLAY || CAN_CAST)) return;
    var hb = CAN_CAST && headerButton('Cast to Device');
    if (!CAN_AIRPLAY && !hb) return;
    var b = el('button', 'jn-np-cast paper-icon-button-light');
    b.type = 'button';
    b.title = CAN_AIRPLAY ? 'AirPlay' : 'Cast';
    b.setAttribute('aria-label', b.title);
    if (CAN_AIRPLAY) b.innerHTML = ICON_AIRPLAY;
    else { var svg = hb.querySelector('svg'); if (svg) b.appendChild(svg.cloneNode(true)); }
    b.addEventListener('click', function () {
      if (CAN_AIRPLAY) {
        var a = document.querySelector('audio, video');
        if (a && a.webkitShowPlaybackTargetPicker) { try { a.webkitShowPlaybackTargetPicker(); } catch (e) { /* nothing playing yet */ } }
      } else openHeaderMenu('Cast to Device', b);
    });
    var vol = box.querySelector('.volumecontrol');
    box.insertBefore(b, vol || null);
  }

  /* a close (×) button on the music bar: stops the music and the bar goes away */
  function musicStop() {
    var bar = document.querySelector('.nowPlayingBar');
    var right = bar && bar.querySelector('.nowPlayingBarRight');
    if (!right || right.querySelector('.jn-bar-stop')) return;
    var b = el('button', 'jn-bar-stop mediaButton paper-icon-button-light');
    b.type = 'button';
    b.title = 'Stop';
    b.setAttribute('aria-label', 'Stop');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var st = bar.querySelector('.stopButton');
      if (st) st.click();
    });
    right.appendChild(b);
  }

  function musicCheck() {
    if (!CONFIG.nowMusic) return;
    addMusicStyles();
    musicStop();
    var page = document.getElementById('nowPlayingPage');
    var on = page && !page.classList.contains('hide') && /^#\/(queue|nowplaying)/.test(location.hash);
    var bg = document.querySelector('.jn-np-bg');
    if (!on) { if (bg) bg.remove(); return; }
    musicCast(page);
    if (!bg) { bg = el('div', 'jn-np-bg'); document.body.appendChild(bg); }
    var im = page.querySelector('.nowPlayingPageImage');
    var src = im && im.getAttribute('src');
    if (src && bg.dataset.src !== src) {
      bg.dataset.src = src;
      bg.style.backgroundImage = 'url("' + src.replace(/"/g, '%22') + '")';
    }
  }

  /* ---- the video player, laid out like the NOW/Sky player:
     top band (solid Night): your server's wordmark, and under it the title
       with its age rating and a CC badge; volume, subtitles, audio,
       settings and full screen on the right
     middle: skip back, a big play/pause, skip forward
     bottom band (solid Night): a thin teal bar with a white dot, and
       "0:18 / 51:16" under it.
     These are Jellyfin's own buttons, moved into place with CSS, so every
     one keeps working (and keyboards and remotes still reach them). ---- */
  var PL = { band: null, wait: null, info: null, time: null, video: null, watch: null, osd: null, itemId: null, seq: 0, streams: [], tracks: null, tbtn: null, picked: {} };

  function addPlayerStyles() {
    if (document.getElementById('jn-player-style')) return;
    var s = document.createElement('style');
    s.id = 'jn-player-style';
    s.textContent = `
html.jn-player{--jn-top:calc(env(safe-area-inset-top,0px) + 96px);}
/* the two solid bands */
/* (see-through: the band underneath gives the colour, and the buttons
   moved up there must show through it) */
.osdHeader,.osdHeader.skinHeader-withBackground,.osdHeader.skinHeader-blurred{
  background:transparent !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;box-shadow:none !important;}
.videoOsd-appBar{min-height:96px !important;align-items:center;padding-left:calc(3.3% - 12px) !important;padding-right:3.3% !important;}
.videoOsd-appBar > .MuiTypography-root{visibility:hidden;}          /* our title block takes its place */
.videoOsd-appBar .MuiIconButton-root{color:#fff !important;}
.videoOsd-appBar .MuiIconButton-root:hover{color:#22c3be !important;background:transparent !important;}
.videoOsdBottom{background:#0b1315 !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;
  padding:1.3em 3.3% calc(1em + env(safe-area-inset-bottom,0px)) !important;}
.videoOsdBottom .osdMainTextContainer,.videoOsdBottom .osdSecondaryMediaInfo{display:none !important;}
/* our own top band, shown together with the controls (Jellyfin's top bar
   comes and goes on its own timing) */
/* (layers: video, then this band, then Jellyfin's controls and top bar) */
.jn-osd-band{position:fixed;left:0;right:0;top:0;height:calc(env(safe-area-inset-top,0px) + 96px);z-index:1;background:#0b1315;
  pointer-events:none;opacity:0;transition:opacity .25s ease;}
.jn-osd-band.is-shown{opacity:1;}
.videoOsdBottom{z-index:2 !important;}
.osdHeader{z-index:3 !important;}
/* Jellyfin's top bar stretches across the whole top: let presses through
   to the buttons we moved up there, except on its own icons */
/* (Jellyfin's own rule for that bar, .css-4r8yee{pointer-events:unset !important},
   comes later and outranks a plain .osdHeader, so these are more specific) */
html body .skinHeader.osdHeader,html body .skinHeader.osdHeader .videoOsd-appBar,
html body .skinHeader.osdHeader .videoOsd-appBar > *{pointer-events:none !important;}
html body .skinHeader.osdHeader .videoOsd-appBar button,html body .skinHeader.osdHeader .videoOsd-appBar a,
html body .skinHeader.osdHeader button,html body .skinHeader.osdHeader a{pointer-events:auto !important;}
/* while a video is getting ready: Night and a teal spinner, not Jellyfin's
   own top bar and blue spinner */
.jn-player-wait{position:fixed;inset:0;z-index:99990;background:#0b1315;display:flex;align-items:center;justify-content:center;}
.jn-player-wait i{width:54px;height:54px;border-radius:50%;border:4px solid rgba(25,167,163,.22);border-top-color:#19a7a3;
  animation:jn-spin .9s linear infinite;}
@keyframes jn-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){ .jn-player-wait i{animation-duration:2.5s;} }
/* title block, top left */
.jn-osd-info{position:fixed;top:env(safe-area-inset-top,0px);left:calc(3.3% - 12px);height:96px;z-index:1002;
  display:flex;align-items:center;gap:.7em;pointer-events:none;opacity:0;transition:opacity .25s ease;
  max-width:calc(100% - var(--jn-osd-right-w,420px) - 4%);}
.jn-osd-info .jn-txt{display:flex;flex-direction:column;justify-content:center;gap:.3em;min-width:0;}
/* our own back arrow (Jellyfin doesn't always draw its top bar) */
.jn-osd-back{pointer-events:auto;flex:none;width:44px;height:44px;border:0;border-radius:50%;background:transparent;color:#fff;
  display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;transition:background .15s;}
.jn-osd-back svg{width:26px;height:26px;fill:currentColor;}
.jn-osd-back:hover{background:#19a7a3;}
.jn-osd-back:focus-visible{outline:2px solid #22c3be;outline-offset:2px;}
.jn-osd-info:not(.is-shown) .jn-osd-back{pointer-events:none;}
.videoOsd-appBar > .MuiIconButton-root{visibility:hidden !important;}
/* no SyncPlay (Party) in the player; Cast only where Chromecast works
   (Chrome, Edge, Android), AirPlay on iPhone, iPad and Mac Safari */
.videoOsd-appBar button[aria-label="SyncPlay"],.videoOsd-appBar button[title="SyncPlay"]{display:none !important;}
html.jn-cast-off .videoOsd-appBar button[aria-label="Cast to Device"],html.jn-cast-off .videoOsd-appBar button[title="Cast to Device"]{display:none !important;}
html.jn-airplay .videoOsdBottom .buttons .btnAirPlay{display:inline-flex !important;}
html:not(.jn-airplay) .videoOsdBottom .buttons .btnAirPlay{display:none !important;}     /* Jellyfin's back arrow: ours is in its place */
.jn-osd-info.is-shown{opacity:1;}
.jn-osd-info .jn-w{font-weight:800;font-size:1.6rem;letter-spacing:-.02em;line-height:1;color:#fff;}
.jn-osd-info .jn-t{display:flex;align-items:center;gap:.55em;font-size:1.05rem;color:rgba(255,255,255,.9);white-space:nowrap;min-width:0;}
.jn-osd-info .jn-t span{overflow:hidden;text-overflow:ellipsis;}
.jn-osd-info .jn-b{flex:none;font-size:.7rem;font-weight:700;line-height:1;padding:.4em .55em;border-radius:999px;background:rgba(255,255,255,.14);color:#fff;}
/* the buttons: top right, in the band */
.videoOsdBottom .buttons{position:fixed !important;top:calc(env(safe-area-inset-top,0px) + 24px);right:var(--jn-osd-right,3.3%);
  height:48px;z-index:1002;display:flex !important;align-items:center;gap:.25em;margin:0 !important;padding:0 !important;}
.videoOsdBottom .btnPreviousTrack,.videoOsdBottom .btnNextTrack,
.videoOsdBottom .osdTimeText,.videoOsdBottom .btnUserRating,
.videoOsdBottom .btnRecord,.videoOsdBottom .btnPreviousChapter,.videoOsdBottom .btnNextChapter{display:none !important;}
.videoOsdBottom .volumeButtons{order:-1;display:flex !important;flex-direction:row-reverse;align-items:center;gap:.5em;margin-right:.6em;}
.videoOsdBottom .osdVolumeSliderContainer,.videoOsdBottom .volumeButtons .sliderContainer{width:150px !important;}
.videoOsdBottom .volumeButtons .mdl-slider-background-lower{background:#fff !important;}
/* volume: no number bubble over the slider, and no Jellyfin volume box popping up */
.videoOsdBottom .volumeButtons .sliderBubble,.videoOsdBottom .osdVolumeSliderContainer .sliderBubble{display:none !important;}
.iconOsd.volumeOsd{display:none !important;}
.videoOsdBottom .buttons .paper-icon-button-light{color:#fff !important;width:48px;height:48px;display:inline-flex;align-items:center;justify-content:center;
  border-radius:50%;transition:color .15s,background .15s;}
.videoOsdBottom .buttons .paper-icon-button-light:hover{color:#fff !important;background:#19a7a3 !important;}
.videoOsdBottom .buttons .xlargePaperIconButton{font-size:1.7rem !important;}
/* the middle: skip back, play/pause, skip forward */
.videoOsdBottom .buttons > div:first-child{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);
  display:flex !important;align-items:center;gap:clamp(2.5em,9vw,8em);}
.videoOsdBottom .buttons > div:first-child .paper-icon-button-light{width:88px;height:88px;background:#13242a !important;}  /* Dark Teal, solid */
.videoOsdBottom .buttons > div:first-child .xlargePaperIconButton{font-size:3.2rem !important;}
.videoOsdBottom .buttons .btnPause{width:120px !important;height:120px !important;}
.videoOsdBottom .buttons .btnPause .xlargePaperIconButton{font-size:4.6rem !important;}
.videoOsdBottom .buttons > div:first-child .paper-icon-button-light:hover{background:#1d3a42 !important;}
/* play/pause: solid Light Teal */
.videoOsdBottom .buttons > div:first-child .btnPause.paper-icon-button-light{background:#22c3be !important;color:#fff !important;}
.videoOsdBottom .buttons > div:first-child .btnPause.paper-icon-button-light:hover{background:#19a7a3 !important;}
html.jn-skip-b10 .videoOsdBottom .btnRewind .material-icons::before{content:"\\e059";}
html.jn-skip-b30 .videoOsdBottom .btnRewind .material-icons::before{content:"\\e05a";}
html.jn-skip-b5 .videoOsdBottom .btnRewind .material-icons::before{content:"\\e05b";}
html.jn-skip-f10 .videoOsdBottom .btnFastForward .material-icons::before{content:"\\e056";}
html.jn-skip-f30 .videoOsdBottom .btnFastForward .material-icons::before{content:"\\e057";}
html.jn-skip-f5 .videoOsdBottom .btnFastForward .material-icons::before{content:"\\e058";}
/* the bar: full width, the time under it */
.videoOsdBottom .osdControls > .flex.align-items-center{flex-wrap:wrap;}
.videoOsdBottom .osdControls > .flex.align-items-center > .sliderContainer{order:0;flex:1 0 100% !important;margin:0 !important;}
.videoOsdBottom .osdPositionText,.videoOsdBottom .osdDurationText{display:none !important;}
.jn-osd-time{order:1;margin:.7em 0 0;font-size:1rem;font-variant-numeric:tabular-nums;color:#fff;letter-spacing:.01em;}
.videoOsdBottom .mdl-slider-background-flex{height:4px !important;margin-top:-2px !important;background:rgba(255,255,255,.25) !important;border-radius:2px;}
.videoOsdBottom .mdl-slider-background-upper{background:rgba(255,255,255,.32) !important;}
.videoOsdBottom .sliderContainer:not(.osdVolumeSliderContainer) .mdl-slider-background-lower{background:#19a7a3 !important;}
.videoOsdBottom .mdl-slider::-webkit-slider-thumb{background:#fff !important;width:16px !important;height:16px !important;}
.videoOsdBottom .mdl-slider::-moz-range-thumb{background:#fff !important;border:0 !important;width:16px !important;height:16px !important;}
.videoOsdBottom .mdl-slider:hover::-webkit-slider-thumb,.videoOsdBottom .mdl-slider:focus::-webkit-slider-thumb{box-shadow:0 0 0 7px rgba(255,255,255,.18) !important;}
.videoOsdBottom .sliderMarker{width:2px !important;height:4px !important;background:rgba(11,19,21,.6) !important;transform:translateY(9px) !important;}
#videoOsdPage .sliderBubble, .videoOsdBottom .sliderBubble{background:#13242a !important;color:#fff !important;border-radius:8px !important;box-shadow:0 6px 18px rgba(0,0,0,.5) !important;}
.videoOsdBottom .paper-icon-button-light:focus-visible{outline:2px solid #22c3be !important;outline-offset:2px;}
/* the menus that open from the buttons (settings and its Quality, Playback
   Speed... lists): a drop-down under the settings button, like the
   subtitles and audio panel, not wherever Jellyfin puts them */
html.jn-player.jn-from-settings .dialogContainer .actionSheet{position:fixed !important;top:calc(env(safe-area-inset-top,0px) + 84px) !important;
  left:auto !important;right:var(--jn-sheet-right,3.3%) !important;bottom:auto !important;margin:0 !important;
  min-width:280px;max-width:min(380px,calc(100vw - 24px));max-height:calc(100vh - 200px) !important;
  background:#13242a !important;border-radius:14px !important;box-shadow:0 14px 40px rgba(0,0,0,.55) !important;padding:.5em 0 !important;}
html.jn-player.jn-from-settings .dialogBackdrop{background:transparent !important;}
html.jn-player .actionSheet .actionSheetMenuItem{padding:.75em 1.4em !important;min-height:0 !important;}
html.jn-player .actionSheet .listItemBodyText{font-size:.98rem !important;}
html.jn-player .actionSheet .listItemAside{color:rgba(255,255,255,.6) !important;}
html.jn-player .actionSheet .actionSheetMenuItem:hover .listItemAside{color:#fff !important;}
html.jn-player .actionSheet .actionSheetMenuItem:hover,html.jn-player .actionSheet .actionSheetMenuItem:focus{background:#19a7a3 !important;color:#fff !important;}
html.jn-player .actionSheet .actionsheetMenuItemIcon{color:#22c3be !important;}
.videoOsdBottom .buttons .paper-icon-button-light{opacity:1 !important;}
/* glass, like the rest of JellyNow: no solid bands. The top and bottom fade
   softly into the picture, the buttons up top sit in one glass pill, the
   back button and the middle buttons are glass circles, and the progress
   bar is a rounded track */
.jn-osd-band{background:linear-gradient(180deg,rgba(11,19,21,.7) 0%,rgba(11,19,21,.55) 18%,rgba(11,19,21,.36) 40%,rgba(11,19,21,.18) 62%,rgba(11,19,21,.06) 82%,rgba(11,19,21,0) 100%);height:calc(env(safe-area-inset-top,0px) + 220px);}   /* eased, so there's no visible edge */
.videoOsdBottom{background:linear-gradient(0deg,rgba(11,19,21,.8) 0%,rgba(11,19,21,.62) 22%,rgba(11,19,21,.4) 45%,rgba(11,19,21,.2) 66%,rgba(11,19,21,.07) 85%,rgba(11,19,21,0) 100%) !important;padding-top:5em !important;}
.videoOsdBottom .buttons{padding:0 5px !important;height:54px;border-radius:999px;background:rgba(11,19,21,.55);
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),inset 0 1px 0 rgba(255,255,255,.16),0 8px 24px rgba(0,0,0,.3);}   /* no blur here: it would unpin the middle buttons */
.videoOsdBottom .buttons .paper-icon-button-light{width:44px;height:44px;}
.videoOsdBottom .buttons .paper-icon-button-light:hover{background:rgba(255,255,255,.14) !important;}
.videoOsdBottom .volumeButtons{margin-left:.5em;}
.jn-osd-back{background:rgba(11,19,21,.55);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),inset 0 1px 0 rgba(255,255,255,.16);
  -webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5);}
.jn-osd-back:hover{background:rgba(255,255,255,.18);}
.videoOsd-appBar button[aria-label="Cast to Device"],.videoOsd-appBar button[title="Cast to Device"]{width:44px;height:44px;border-radius:50% !important;
  background:rgba(11,19,21,.55) !important;box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),inset 0 1px 0 rgba(255,255,255,.16);}   /* Cast: its own glass circle beside the pill */
.videoOsdBottom .buttons > div:first-child .paper-icon-button-light{width:88px;height:88px;background:rgba(11,19,21,.5) !important;
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.14),inset 0 1px 0 rgba(255,255,255,.2),0 10px 30px rgba(0,0,0,.35);}
.videoOsdBottom .buttons > div:first-child .paper-icon-button-light:hover{background:rgba(255,255,255,.16) !important;}
.videoOsdBottom .buttons > div:first-child .btnPause.paper-icon-button-light{width:120px;height:120px;background:rgba(34,195,190,.85) !important;
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.22),inset 0 1px 0 rgba(255,255,255,.3),0 12px 36px rgba(0,0,0,.4);}
.videoOsdBottom .buttons > div:first-child .btnPause.paper-icon-button-light:hover{background:#22c3be !important;}
.videoOsdBottom .mdl-slider-background-flex{height:6px !important;margin-top:-3px !important;border-radius:999px !important;overflow:hidden;}
.videoOsdBottom .mdl-slider-background-lower,.videoOsdBottom .mdl-slider-background-upper{border-radius:999px;}
@media (max-width:1100px){ .videoOsdBottom .osdVolumeSliderContainer,.videoOsdBottom .volumeButtons .sliderContainer{width:90px !important;} }
/* phones: a smaller top band, fewer buttons, smaller middle */
@media (max-width:800px){
  html.jn-player{--jn-top:calc(env(safe-area-inset-top,0px) + 76px);}
  .videoOsd-appBar{min-height:76px !important;}
  .jn-osd-info{height:76px;}
  .jn-osd-band{height:calc(env(safe-area-inset-top,0px) + 130px);}   /* room for the fade to taper */
  .jn-osd-info .jn-w{font-size:1.25rem;}
  .jn-osd-info .jn-t{font-size:.9rem;}
  .videoOsdBottom .buttons{top:calc(env(safe-area-inset-top,0px) + 11px);}
  /* Jellyfin's own (hidden) title pushed Cast onto a second line on narrow screens */
  .videoOsd-appBar > .MuiTypography-root{display:none;}
  .videoOsdBottom .volumeButtons,.videoOsdBottom .btnPip{display:none !important;}
  .videoOsdBottom .buttons > div:first-child .paper-icon-button-light{width:64px;height:64px;}
  /* (Jellyfin hides skip back and on below 800px wide; ours fit, so keep them) */
  .videoOsdBottom .buttons > div:first-child .btnRewind,.videoOsdBottom .buttons > div:first-child .btnFastForward{display:inline-flex !important;}
  .videoOsdBottom .buttons > div:first-child .xlargePaperIconButton{font-size:2.4rem !important;}
  .videoOsdBottom .buttons .btnPause{width:88px !important;height:88px !important;}
  .videoOsdBottom .buttons .btnPause .xlargePaperIconButton{font-size:3.4rem !important;}
}
/* Subtitle Offset and Playback Info: panels like the subtitles and audio one */
html.jn-player .subtitleSyncContainer{position:fixed !important;top:calc(env(safe-area-inset-top,0px) + 108px) !important;
  left:50% !important;right:auto !important;bottom:auto !important;transform:translateX(-50%);width:min(560px,92vw) !important;
  height:auto !important;min-width:0 !important;
  margin:0 !important;padding:3.6em 1.6em 1.5em !important;box-sizing:border-box;background:#13242a !important;border-radius:18px !important;
  box-shadow:0 14px 40px rgba(0,0,0,.55) !important;z-index:1003;}
html.jn-player .subtitleSyncContainer::before{content:"Subtitle offset";position:absolute;top:1.15em;left:1.6em;font-size:1rem;font-weight:500;color:#fff;}
html.jn-player .subtitleSyncTextField{top:1.15em !important;left:auto !important;right:4.2em !important;transform:none !important;
  width:auto !important;margin:0 !important;text-align:right !important;
  font-size:1rem !important;font-weight:700 !important;color:#22c3be !important;font-variant-numeric:tabular-nums;}
html.jn-player .subtitleSyncSliderContainer{top:0 !important;width:100% !important;margin:0 !important;}
html.jn-player .subtitleSyncContainer .mdl-slider-background-lower{background:#19a7a3 !important;}
html.jn-player .subtitleSyncContainer .mdl-slider-background-flex{background:rgba(255,255,255,.25) !important;}
html.jn-player .subtitleSyncContainer .mdl-slider::-webkit-slider-thumb{background:#fff !important;}
html.jn-player .subtitleSyncContainer .mdl-slider::-moz-range-thumb{background:#fff !important;border:0 !important;}
html.jn-player .playerStats{position:fixed !important;top:calc(env(safe-area-inset-top,0px) + 108px) !important;left:3.3% !important;right:auto !important;
  z-index:1003;background:#13242a !important;border-radius:14px !important;box-shadow:0 14px 40px rgba(0,0,0,.55) !important;
  max-height:calc(100vh - 240px);overflow:auto;max-width:min(640px,94vw);}
html.jn-player .playerStats-stats{padding:.6em 3.4em 1.2em 1.4em !important;}
html.jn-player .playerStats-stat{margin-left:0 !important;padding:.18em 0;font-size:.95rem;}
html.jn-player .playerStats-stat-header{color:#22c3be !important;font-weight:700 !important;margin-top:.9em;}
html.jn-player .playerStats-stat-label{color:rgba(255,255,255,.6) !important;}
html.jn-player .playerStats-stat-header,html.jn-player .playerStats-stat-header .playerStats-stat-label,
html.jn-player .playerStats-stat-header *{color:#22c3be !important;font-weight:700 !important;}
html.jn-player .subtitleSync-closeButton,html.jn-player .playerStats-closeButton{color:#fff !important;border-radius:50% !important;
  width:40px;height:40px;display:inline-flex !important;align-items:center;justify-content:center;top:.55em !important;right:.6em !important;}
html.jn-player .subtitleSync-closeButton:hover,html.jn-player .playerStats-closeButton:hover{background:#19a7a3 !important;}
/* subtitles and audio together in one panel, like NOW's: Jellyfin's own
   two buttons stay hidden and are pressed for us */
.videoOsdBottom .btnSubtitles,.videoOsdBottom .btnAudio{display:none !important;}
.videoOsdBottom .buttons .jn-btn-tracks.is-on{background:#19a7a3 !important;}
.jn-tracks{position:fixed;top:calc(env(safe-area-inset-top,0px) + 84px);right:var(--jn-tracks-right,3.3%);z-index:1003;
  display:none;gap:2.2em;padding:1.3em 1.6em 1.5em;background:#13242a;border-radius:18px;box-shadow:0 14px 40px rgba(0,0,0,.55);
  max-height:calc(100vh - 200px);overflow:auto;}
.jn-tracks.is-open{display:flex;}
.jn-tracks .jn-col{display:flex;flex-direction:column;gap:.6em;min-width:9.5em;}
.jn-tracks h4{margin:0 0 .4em;font-size:1rem;font-weight:500;color:#fff;text-align:center;}
.jn-tracks button{font:inherit;font-size:.98rem;color:#fff;background:rgba(255,255,255,.08);border:0;border-radius:999px;
  padding:.6em 1.1em;cursor:pointer;white-space:nowrap;text-align:center;max-width:16em;overflow:hidden;text-overflow:ellipsis;
  flex:none;}      /* a long list scrolls the panel; it must not squash the buttons */
.jn-tracks button:hover{background:rgba(255,255,255,.16);}
.jn-tracks button.is-on{background:#19a7a3;}
.jn-tracks button:focus-visible{outline:2px solid #22c3be;outline-offset:2px;}
.jn-tracks .jn-none{color:rgba(255,255,255,.5);font-size:.9rem;text-align:center;padding:.4em 0;}
/* while we press Jellyfin's menu for you, it stays out of sight */
html.jn-picking .dialogContainer,html.jn-picking .dialogBackdrop{opacity:0 !important;}
@media (max-width:800px){ .jn-tracks{top:calc(env(safe-area-inset-top,0px) + 66px);left:12px;right:12px;justify-content:center;gap:1.2em;padding:1em;} .jn-tracks .jn-col{min-width:0;flex:1;} }
/* the "Up Next" card at the end of an episode */
.upNextDialog{background:#0b1315 !important;border-radius:18px !important;box-shadow:0 10px 30px rgba(0,0,0,.6) !important;}
.upNextDialog .btnStartNow{background:#fff !important;color:#0b1315 !important;font-weight:700 !important;border-radius:999px !important;}
.upNextDialog .btnHide{background:rgba(255,255,255,.12) !important;color:#fff !important;border-radius:999px !important;}
.upNextDialog-countdownText{color:#22c3be !important;}
`;
    document.head.appendChild(s);
  }

  /* Jellyfin can keep an old copy of the player page around, hidden, beside
     the one that's showing (both with id videoOsdPage). Always work in the
     one that's showing. */
  function osdPage() {
    var ps = document.querySelectorAll('[id="videoOsdPage"]');
    for (var i = 0; i < ps.length; i++) if (!ps[i].classList.contains('hide')) return ps[i];
    return null;
  }
  function osdEl(sel) {
    var p = osdPage();
    return p ? p.querySelector(sel) : null;
  }

  /* "1:02:03" or "-2:22:31" -> seconds, and back */
  function durSecs(t) {
    var neg = /^\s*-/.test(t || '');
    var n = (t || '').replace(/[^0-9:]/g, '').split(':').reduce(function (a, x) { return a * 60 + (+x || 0); }, 0);
    return neg ? -n : n;
  }
  function durText(n, hours) {
    n = Math.max(0, Math.round(n));
    var h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, sec = n % 60;
    var withH = h || hours;
    return (withH ? h + ':' + (m < 10 ? '0' : '') : (m < 10 ? '0' : '')) + m + ':' + (sec < 10 ? '0' : '') + sec;
  }

  function playerTime() {
    var p = osdEl('.videoOsdBottom .osdPositionText');
    var d = osdEl('.videoOsdBottom .osdDurationText');
    if (!PL.time || !p) return;
    var pos = durSecs(p.textContent), dur = durSecs(d && d.textContent);
    var total = dur < 0 ? pos - dur : dur;       // Jellyfin shows the time left (-) or the length
    var t = durText(pos, total >= 3600) + ' / ' + durText(total);   // "00:18 / 51:16", "0:00:18 / 2:22:31"
    if (PL.time.textContent !== t) PL.time.textContent = t;
  }

  function playerShown() {
    var osd = osdEl('.videoOsdBottom');
    var on = !!(osd && !osd.classList.contains('hide') && !osd.classList.contains('videoOsdBottom-hidden'));
    if (PL.info) PL.info.classList.toggle('is-shown', on);
    if (PL.band) PL.band.classList.toggle('is-shown', on);
    /* (not straight after a choice: pressing Jellyfin's menu for it can
       flicker the controls) */
    if (!on && !document.documentElement.classList.contains('jn-picking') && Date.now() - (PL.pickedAt || 0) > 2500) tracksClose();
  }

  /* where things sit: the title block just right of the back arrow, the
     buttons just left of Jellyfin's own Cast and SyncPlay icons */
  function playerPlace() {
    var bar = document.querySelector('.videoOsd-appBar');      // (not always there)
    var root = document.documentElement;
    var right = bar && bar.querySelector(':scope > .MuiBox-root');
    /* (the box stretches across the bar, so go by the icons inside it) */
    var lefts = right ? [].slice.call(right.querySelectorAll('button')).filter(function (b) { return b.getClientRects().length; })
      .map(function (b) { return b.getBoundingClientRect().left; }) : [];
    var rw = lefts.length ? Math.round(window.innerWidth - Math.min.apply(null, lefts) + 8) : 0;
    root.style.setProperty('--jn-osd-right', rw ? rw + 'px' : '3.3%');
    /* the settings drop-down lines up under the settings button */
    var cog = osdEl('.videoOsdBottom .btnVideoOsdSettings');
    if (cog && cog.getClientRects().length) {
      root.style.setProperty('--jn-sheet-right', Math.max(12, Math.round(window.innerWidth - cog.getBoundingClientRect().right - 40)) + 'px');
    }
    var btns = osdEl('.videoOsdBottom .buttons');
    if (btns) root.style.setProperty('--jn-osd-right-w', Math.round(btns.getBoundingClientRect().width + rw) + 'px');
  }

  /* what's playing on this device: the title line and its badges */
  function playerInfo() {
    if (!PL.info || !api() || !uid()) return;
    var seq = ++PL.seq;
    get('Sessions', { DeviceId: api().deviceId() }).then(function (ss) {
      var now = ss && ss[0] && ss[0].NowPlayingItem;
      if (!now || seq !== PL.seq) return;
      if (now.Id === PL.itemId && PL.info.querySelector('.jn-t')) return;
      PL.itemId = now.Id;
      return get('Users/' + uid() + '/Items/' + now.Id, { Fields: 'MediaStreams' }).then(function (it) {
        if (seq !== PL.seq || !it) return;
        PL.streams = it.MediaStreams || [];
        PL.picked = {};
        var name = it.Type === 'Episode'
          ? (it.SeriesName || '') + (it.ParentIndexNumber != null ? ' S' + it.ParentIndexNumber : '') +
            (it.IndexNumber != null ? ', Ep ' + it.IndexNumber : '') + ' ' + (it.Name || '')
          : (it.Name || '') + (it.ProductionYear ? ' (' + it.ProductionYear + ')' : '');
        var t = el('div', 'jn-t');
        t.appendChild(el('span', null, name.trim()));
        var rating = (it.OfficialRating || '').replace(/^[A-Z]{2}-/, '');
        if (rating) t.appendChild(el('b', 'jn-b', rating));
        var subs = (it.MediaStreams || []).some(function (m) { return m.Type === 'Subtitle'; });
        if (subs) t.appendChild(el('b', 'jn-b', 'CC'));
        var old = PL.info.querySelector('.jn-t');
        if (old) old.replaceWith(t); else (PL.info.querySelector('.jn-txt') || PL.info).appendChild(t);
      });
    }).catch(function () {});
  }

  /* the skip buttons show how far they jump (10s back, 30s on, by default) */
  function playerSkips() {
    if (PL.skips || !api() || !uid()) return;
    PL.skips = api().getDisplayPreferences('usersettings', uid(), 'emby').then(function (p) {
      var c = (p && p.CustomPrefs) || {};
      var b = Math.round((+c.skipBackLength || 10000) / 1000), f = Math.round((+c.skipForwardLength || 30000) / 1000);
      var h = document.documentElement.classList;
      if ([5, 10, 30].indexOf(b) >= 0) h.add('jn-skip-b' + b);
      if ([5, 10, 30].indexOf(f) >= 0) h.add('jn-skip-f' + f);
    }).catch(function () {});
  }

  /* ---- subtitles and audio in one panel ---- */
  var LANGS = { eng: 'en', ger: 'de', deu: 'de', fre: 'fr', fra: 'fr', spa: 'es', ita: 'it', jpn: 'ja', kor: 'ko',
    chi: 'zh', zho: 'zh', por: 'pt', rus: 'ru', dut: 'nl', nld: 'nl', swe: 'sv', nor: 'no', nob: 'nb', dan: 'da',
    fin: 'fi', pol: 'pl', tur: 'tr', ara: 'ar', hin: 'hi', heb: 'he', gre: 'el', ell: 'el', cze: 'cs', ces: 'cs',
    hun: 'hu', tha: 'th', vie: 'vi', ind: 'id', may: 'ms', msa: 'ms', ukr: 'uk', rum: 'ro', ron: 'ro', fil: 'fil',
    tam: 'ta', tel: 'te', mal: 'ml', ben: 'bn', cat: 'ca', ice: 'is', isl: 'is', per: 'fa', fas: 'fa' };
  function langName(code) {
    if (!code || code === 'und') return '';
    var c = LANGS[code.toLowerCase()] || code;
    try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(c) || ''; } catch (e) { return ''; }
  }
  function trackLabel(m) {
    var lang = langName(m.Language);
    var base = m.Title && !/^(default|forced|sdh|stereo|surround|5\.1|7\.1)$/i.test(m.Title) ? m.Title : lang;
    if (!base) base = (m.DisplayTitle || '').split(' - ')[0] || ('Track ' + m.Index);
    if (m.IsHearingImpaired) base += ' (SDH)';
    if (m.IsForced) base += ' (Forced)';
    return base;
  }
  /* labels that come out the same get a little more detail */
  function trackLabels(list) {
    var labels = list.map(trackLabel), seen = {}, plain = {};
    labels.forEach(function (l) { seen[l] = (seen[l] || 0) + 1; });
    /* e.g. "English (External)"; codec names and "Default" left out */
    var extras = list.map(function (m) {
      return (m.DisplayTitle || '').split(' - ').slice(1).filter(function (x) {
        return !/^(default|subrip|srt|ass|ssa|pgs|pgssub|dvdsub|vobsub|webvtt|vtt|mov_text|dvbsub|ttml|aac|ac3|eac3|dts|truehd|flac|opus|mp3|dolby.*|stereo|mono|[0-9.]+)$/i.test(x.trim());
      }).join(', ');
    });
    labels.forEach(function (l, i) { if (seen[l] > 1 && !extras[i]) plain[l] = (plain[l] || 0) + 1; });
    var n = {};
    return labels.map(function (l, i) {
      if (seen[l] < 2) return l;
      if (extras[i]) return l + ' (' + extras[i] + ')';
      if (plain[l] === 1) return l;                   // the only one without anything extra
      n[l] = (n[l] || 0) + 1;
      return l + ' ' + n[l];
    });
  }

  /* press Jellyfin's own menu for this choice, out of sight */
  function pickTrack(kind, index) {
    var jb = osdEl('.videoOsdBottom ' + (kind === 'audio' ? '.btnAudio' : '.btnSubtitles'));
    if (!jb) return Promise.resolve(false);
    var h = document.documentElement.classList;
    h.add('jn-picking');
    jb.click();
    return new Promise(function (done) {
      var tries = 0;
      (function look() {
        var sheet = document.querySelector('.actionSheet.opened') || document.querySelector('.actionSheet');
        var item = sheet && sheet.querySelector('.actionSheetMenuItem[data-id="' + index + '"]');
        if (item) { item.click(); done(true); }
        else if (++tries > 25) {
          /* not there: close the menu by keeping what was on */
          var on = sheet && [].slice.call(sheet.querySelectorAll('.actionSheetMenuItem')).filter(function (b) {
            var i = b.querySelector('.actionsheetMenuItemIcon');
            return i && getComputedStyle(i).visibility === 'visible';
          })[0];
          if (on) on.click();
          done(false);
        } else setTimeout(look, 80);
      })();
    }).then(function (ok) {
      PL.pickedAt = Date.now();
      setTimeout(function () {
        h.remove('jn-picking');
        /* bring the controls back up if Jellyfin dropped them, panel and all */
        if (PL.tracks && PL.tracks.classList.contains('is-open')) {
          document.dispatchEvent(window.PointerEvent
            ? new PointerEvent('pointermove', { bubbles: true, clientX: 60, clientY: 60, pointerType: 'mouse' })
            : new MouseEvent('mousemove', { bubbles: true, clientX: 60, clientY: 60 }));
        }
      }, 450);
      return ok;
    });
  }

  function tracksClose() {
    if (PL.tracks) PL.tracks.classList.remove('is-open');
    if (PL.tbtn) PL.tbtn.classList.remove('is-on');
    clearInterval(PL.awake);
  }

  /* Jellyfin hides its controls after a few seconds without the mouse
     moving; while the panel's open, keep them up */
  function tracksAwake() {
    clearInterval(PL.awake);
    var n = 0;
    PL.awake = setInterval(function () {
      if (!PL.tracks || !PL.tracks.classList.contains('is-open')) { clearInterval(PL.awake); return; }
      n++;
      var at = { bubbles: true, clientX: 10 + (n % 2) * 30, clientY: 10 + (n % 2) * 30, pointerType: 'mouse' };
      document.dispatchEvent(window.PointerEvent ? new PointerEvent('pointermove', at) : new MouseEvent('mousemove', at));
    }, 1500);
  }

  function tracksOpen() {
    if (!PL.tracks) return;
    var panel = PL.tracks;
    get('Sessions', { DeviceId: api().deviceId() }).catch(function () { return null; }).then(function (ss) {
      var ps = (ss && ss[0] && ss[0].PlayState) || {};
      var subs = PL.streams.filter(function (m) { return m.Type === 'Subtitle'; });
      var auds = PL.streams.filter(function (m) { return m.Type === 'Audio'; });
      panel.innerHTML = '';
      var col = function (title, kind, list, current, withOff) {
        var c = el('div', 'jn-col');
        c.appendChild(el('h4', null, title));
        var opts = (withOff ? [{ Index: -1, _label: 'Off' }] : []).concat(list);
        var labels = trackLabels(list);
        opts.forEach(function (m) {
          var b = el('button', m.Index === current ? 'is-on' : null, m._label || labels[list.indexOf(m)]);
          b.type = 'button';
          b.title = m.DisplayTitle || b.textContent;
          b.addEventListener('click', function () {
            [].forEach.call(c.querySelectorAll('button'), function (x) { x.classList.remove('is-on'); });
            b.classList.add('is-on');
            PL.picked[kind] = m.Index;     // the server only hears about it a few seconds later
            pickTrack(kind, m.Index);
          });
          c.appendChild(b);
        });
        if (!opts.length) c.appendChild(el('div', 'jn-none', 'None'));
        panel.appendChild(c);
      };
      col('Subtitles', 'subs', subs, 'subs' in PL.picked ? PL.picked.subs : ps.SubtitleStreamIndex == null ? -1 : ps.SubtitleStreamIndex, true);
      col('Audio', 'audio', auds, 'audio' in PL.picked ? PL.picked.audio : ps.AudioStreamIndex, false);
      /* line it up under the button */
      if (PL.tbtn) {
        var r = PL.tbtn.getBoundingClientRect();
        document.documentElement.style.setProperty('--jn-tracks-right', Math.max(12, Math.round(window.innerWidth - r.right - 40)) + 'px');
      }
      panel.classList.add('is-open');
      if (PL.tbtn) PL.tbtn.classList.add('is-on');
      tracksAwake();
    });
  }

  function playerTracks(page, osd) {
    var right = osd.querySelector('.buttons .btnSubtitles');
    if (!right) return;
    if (!PL.tbtn || !osd.contains(PL.tbtn)) {
      if (PL.tbtn) PL.tbtn.remove();
      var b = el('button', 'jn-btn-tracks autoSize paper-icon-button-light');
      b.type = 'button';
      b.title = 'Subtitles and audio';
      b.setAttribute('aria-label', 'Subtitles and audio');
      b.innerHTML = '<span class="xlargePaperIconButton material-icons closed_caption" aria-hidden="true"></span>';
      /* keep its presses to itself: Jellyfin would hide the controls (and the panel with them) */
      ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'dblclick'].forEach(function (ev) {
        b.addEventListener(ev, function (e) { e.stopPropagation(); });
      });
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (PL.tracks && PL.tracks.classList.contains('is-open')) tracksClose(); else tracksOpen();
      });
      right.parentNode.insertBefore(b, right);
      PL.tbtn = b;
    }
    if (!PL.tracks || !page.contains(PL.tracks)) {
      if (PL.tracks) PL.tracks.remove();
      PL.tracks = el('div', 'jn-tracks');
      ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchend'].forEach(function (ev) {
        PL.tracks.addEventListener(ev, function (e) { e.stopPropagation(); });
      });
      page.appendChild(PL.tracks);
    }
    if (!PL.docBound) {
      PL.docBound = true;
      /* a press anywhere else closes it */
      document.addEventListener('pointerdown', function (e) {
        if (PL.tracks && PL.tracks.classList.contains('is-open') && !PL.tracks.contains(e.target) && PL.tbtn && !PL.tbtn.contains(e.target)) tracksClose();
      }, true);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') tracksClose(); }, true);
    }
  }

  /* AirPlay in the player: Safari's own picker for the video, straight away
     (Jellyfin's button only offers it once it's sure the player can) */
  /* menus opened from the settings button drop down from it; anything
     else Jellyfin asks (resume?, an error) stays in the middle */
  function playerSettingsFlag(osd) {
    var cog = osd.querySelector('.buttons .btnVideoOsdSettings');
    if (cog && !cog.dataset.jn) {
      cog.dataset.jn = '1';
      cog.addEventListener('click', function () {
        PL.settingsAt = Date.now();
        document.documentElement.classList.add('jn-from-settings');
      }, true);
    }
    /* (Jellyfin builds the menu a moment after the press, so give it time) */
    if (!document.querySelector('.dialogContainer .actionSheet') && Date.now() - (PL.settingsAt || 0) > 2000) {
      document.documentElement.classList.remove('jn-from-settings');
    }
  }

  function playerAirPlay(osd) {
    var b = CAN_AIRPLAY && osd.querySelector('.buttons .btnAirPlay');
    if (!b || b.dataset.jn) return;
    b.dataset.jn = '1';
    b.addEventListener('click', function (e) {
      var v = document.querySelector('video.htmlvideoplayer');
      if (v && v.webkitShowPlaybackTargetPicker) {
        e.stopImmediatePropagation();
        try { v.webkitShowPlaybackTargetPicker(); } catch (x) { /* nothing to show it for yet */ }
      }
    }, true);
  }

  /* between pressing Play and the player opening */
  function playerWait(on) {
    if (on && !PL.wait) {
      PL.wait = el('div', 'jn-player-wait');
      PL.wait.appendChild(el('i'));
      document.body.appendChild(PL.wait);
      PL.waitTimer = setInterval(runAll, 400);      // keep checking until the player opens
    } else if (!on && PL.wait) {
      var w = PL.wait;
      PL.wait = null;
      clearInterval(PL.waitTimer);
      w.remove();
    }
  }

  function playerCheck() {
    if (!CONFIG.nowPlayer) { playerWait(false); return; }
    addPlayerStyles();              // ready before any player shows, so Jellyfin's own look never flashes
    playerSkips();
    var page = osdPage();
    var osd = page && page.querySelector('.videoOsdBottom');
    var root = document.documentElement;
    var vp = document.querySelector('.videoPlayerContainer');
    var loading = !!(vp && !vp.classList.contains('hide') && vp.getClientRects().length) &&
      !(osd && !page.classList.contains('hide') && /^#\/video/.test(location.hash)) &&
      !document.querySelector('.dialogContainer .dialog');   // an error or a question from Jellyfin stays in sight
    if (loading && !PL.waitStart) PL.waitStart = Date.now();
    if (!loading) PL.waitStart = 0;
    playerWait(loading && Date.now() - PL.waitStart < 20000);   // (gives up after 20 s, in case the player never opens)
    if (!osd || page.classList.contains('hide')) {
      root.classList.remove('jn-player');
      if (PL.band) { PL.band.remove(); PL.band = null; }
      if (PL.info) { PL.info.remove(); PL.info = null; PL.itemId = null; }
      if (PL.tracks) { PL.tracks.remove(); PL.tracks = null; }
      if (PL.watch) { PL.watch.disconnect(); PL.watch = null; }
      return;
    }
    root.classList.add('jn-player');
    root.classList.toggle('jn-cast-off', !CAN_CAST);
    root.classList.toggle('jn-airplay', CAN_AIRPLAY);
    playerAirPlay(osd);
    playerSettingsFlag(osd);
    playerSkips();
    if (!PL.band || !page.contains(PL.band)) {
      if (PL.band) PL.band.remove();
      PL.band = el('div', 'jn-osd-band');
      page.appendChild(PL.band);
    }
    if (!PL.info || !page.contains(PL.info)) {
      if (PL.info) PL.info.remove();
      PL.info = el('div', 'jn-osd-info');
      var back = el('button', 'jn-osd-back');
      back.type = 'button';
      back.title = 'Back';
      back.setAttribute('aria-label', 'Back');
      back.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>';
      ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'dblclick'].forEach(function (ev) {
        back.addEventListener(ev, function (e) { e.stopPropagation(); });
      });
      /* back, and again if that only closed something left over from a menu
         (Jellyfin's menus can leave a step in the history), up to 3 times */
      back.addEventListener('click', function (e) {
        e.stopPropagation();
        var tries = 0;
        (function step() {
          history.back();
          setTimeout(function () {
            if (++tries < 3 && /^#\/video/.test(location.hash) && osdPage()) step();
          }, 450);
        })();
      });
      PL.info.appendChild(back);
      var txt = el('div', 'jn-txt');
      txt.appendChild(el('div', 'jn-w', NAV.name || 'JellyNow'));
      PL.info.appendChild(txt);
      page.appendChild(PL.info);
      PL.itemId = null;
    }
    var row = osd.querySelector('.osdControls > .flex.align-items-center');
    if (row && (!PL.time || !row.contains(PL.time))) {
      PL.time = el('div', 'jn-osd-time');
      row.appendChild(PL.time);
    }
    var v = document.querySelector('video.htmlvideoplayer');
    if (v && v !== PL.video) {
      PL.video = v;
      v.addEventListener('timeupdate', playerTime);
      v.addEventListener('loadedmetadata', playerInfo);     // the next episode
    }
    if (PL.watch && PL.osd !== osd) { PL.watch.disconnect(); PL.watch = null; }
    if (!PL.watch) {
      PL.osd = osd;
      /* follow Jellyfin showing and hiding its controls, and its clock */
      PL.watch = new MutationObserver(function () { playerShown(); playerTime(); playerPlace(); });
      PL.watch.observe(osd, { attributes: true, attributeFilter: ['class'] });
      var p = osd.querySelector('.osdPositionText');
      if (p) PL.watch.observe(p, { childList: true, characterData: true, subtree: true });
    }
    if (!PL.itemId) playerInfo();
    playerTracks(page, osd);
    playerShown();
    playerTime();
    playerPlace();
  }



  /* ---- "Add to Home Screen": on a phone or iPad in the browser, offer once
     (on Home, after a few seconds) to add JellyNow to the home screen.
     Android's Chrome can install with one tap; iPhone and iPad can't be
     prompted by a page, so it shows the two taps (Share, Add to Home
     Screen). Not shown in the Jellyfin apps, once added, or for 30 days
     after "Not now". ---- */
  var A2HS = { evt: null, shown: false, el: null };
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); A2HS.evt = e; });
  window.addEventListener('appinstalled', function () { a2hsClose(true); });

  function a2hsApple() {
    return /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);   // iPadOS says it's a Mac
  }
  function a2hsWanted() {
    if (!CONFIG.addToHomeScreen || A2HS.shown) return false;
    if (window.NativeShell || window.ExpoAppInfo) return false;             // a Jellyfin app
    if (navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)) return false;
    var touch = (window.matchMedia && matchMedia('(pointer:coarse)').matches) || navigator.maxTouchPoints > 1;
    if (!touch || Math.min(screen.width, screen.height) > 1100) return false;   // phones and tablets only
    if (!a2hsApple() && !A2HS.evt) return false;                            // no way to add here
    try {
      var until = +localStorage.getItem('jellynow-a2hs') || 0;
      if (until && Date.now() < until) return false;
    } catch (e) { /* storage off: just offer */ }
    return true;
  }
  function a2hsCheck() {
    if (!/^#\/(home)?(\?|$)/.test(location.hash) || !uid() || !a2hsWanted()) return;
    A2HS.shown = true;                                    // once per visit
    setTimeout(function () {
      if (/^#\/(home)?(\?|$)/.test(location.hash) && !document.hidden) a2hsShow();   // still on Home
    }, 4000);
  }
  function a2hsClose(forGood) {
    try { localStorage.setItem('jellynow-a2hs', String(forGood ? 8640000000000000 : Date.now() + 30 * 864e5)); } catch (e) { /* fine */ }
    if (!A2HS.el) return;
    var el = A2HS.el; A2HS.el = null;
    el.classList.remove('is-on');
    setTimeout(function () { el.remove(); maintenanceCheck(); }, 300);   // a maintenance notice waits for this to close
  }
  function a2hsShow() {
    if (A2HS.el || document.getElementById('jn-a2hs')) return;
    if (!document.getElementById('jn-a2hs-style')) {
      var st = document.createElement('style');
      st.id = 'jn-a2hs-style';
      st.textContent = `
#jn-a2hs{position:fixed;left:12px;right:12px;bottom:calc(68px + env(safe-area-inset-bottom,0px) + var(--nn-lift,0px));z-index:1300;max-width:460px;margin:0 auto;
  background:#13242a;color:#fff;border-radius:6px;box-shadow:0 14px 40px rgba(0,0,0,.6);padding:16px 16px 14px;
  font-family:var(--now-font,inherit);transform:translateY(20px);opacity:0;transition:opacity .25s ease,transform .25s ease;}
#jn-a2hs.is-on{transform:none;opacity:1;}
#jn-a2hs .a2-top{display:flex;gap:14px;align-items:center;}
#jn-a2hs .a2-icon{width:56px;height:56px;border-radius:13px;flex:none;background:transparent center/cover no-repeat;}
#jn-a2hs h3{margin:0 0 .2em;font-size:1.05rem;font-weight:600;}
#jn-a2hs p{margin:0;font-size:.86rem;line-height:1.4;color:rgba(255,255,255,.75);}
#jn-a2hs ol{margin:.9em 0 0;padding:0;list-style:none;font-size:.9rem;line-height:1.5;}
#jn-a2hs li{display:flex;align-items:center;gap:.5em;margin:.25em 0;}
#jn-a2hs li b{font-weight:600;}
#jn-a2hs .a2-n{width:1.45em;height:1.45em;border-radius:50%;background:var(--now-focus,#19a7a3);color:#0b1315;font-size:.78rem;
  font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex:none;}
#jn-a2hs li svg{width:1.25em;height:1.25em;fill:#fff;flex:none;}
#jn-a2hs .a2-btns{display:flex;justify-content:flex-end;gap:.5em;margin-top:14px;}
#jn-a2hs button{font:inherit;font-size:.9rem;font-weight:600;border:0;border-radius:999px;padding:.6em 1.1em;cursor:pointer;
  background:rgba(255,255,255,.12);color:#fff;}
#jn-a2hs button.is-main{background:#fff;color:#0b1315;}
#jn-a2hs button:focus-visible{box-shadow:0 0 0 3px var(--now-focus,#19a7a3);outline:0;}
@media (min-width:801px){#jn-a2hs{bottom:24px;}}`;
      document.head.appendChild(st);
    }
    var box = el('div');
    box.id = 'jn-a2hs';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Add JellyNow to your Home Screen');
    var top = el('div', 'a2-top');
    var icon = el('div', 'a2-icon');
    icon.style.backgroundImage = 'url("' + SCRIPT_BASE + 'icons/apple-touch-icon.png")';
    top.appendChild(icon);
    var txt = el('div');
    txt.appendChild(el('h3', null, 'Add JellyNow to your Home Screen'));
    txt.appendChild(el('p', null, 'Opens full screen, like an app, straight from your home screen.'));
    top.appendChild(txt);
    box.appendChild(top);
    var btns = el('div', 'a2-btns');
    var later = el('button', null, 'Not now');
    later.type = 'button';
    later.addEventListener('click', function () { a2hsClose(false); });
    btns.appendChild(later);
    if (A2HS.evt) {
      var add = el('button', 'is-main', 'Add');
      add.type = 'button';
      add.addEventListener('click', function () {
        var e = A2HS.evt; A2HS.evt = null;
        e.prompt();
        (e.userChoice || Promise.resolve({})).then(function (c) { a2hsClose(c && c.outcome === 'accepted'); });
      });
      btns.appendChild(add);
    } else {
      var share = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l4.2 4.2-1.4 1.4-1.8-1.8V14h-2V6.3L9.2 8.1 7.8 6.7 12 2.5zM5 10h3v2H6v8h12v-8h-2v-2h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1z"/></svg>';
      var plus = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm0 2v14h14V5H5zm6 3h2v3h3v2h-3v3h-2v-3H8v-2h3V8z"/></svg>';
      var ol = el('ol');
      ol.innerHTML = '<li><span class="a2-n">1</span>Tap ' + share + ' <b>Share</b> in the browser bar</li>' +
                     '<li><span class="a2-n">2</span>Choose ' + plus + ' <b>Add to Home Screen</b></li>';
      box.insertBefore(ol, null);
      var ok = el('button', 'is-main', 'Got it');
      ok.type = 'button';
      ok.addEventListener('click', function () { a2hsClose(false); });
      btns.appendChild(ok);
    }
    box.appendChild(btns);
    document.body.appendChild(box);
    A2HS.el = box;
    maintenanceCheck();                                   // the maintenance notice steps aside until this closes
    requestAnimationFrame(function () { box.classList.add('is-on'); });
  }

  /* the offline page: a tiny service worker (jellynow-sw.js, beside
     Jellyfin's index.html so it covers the whole app) shows it when a page
     can't load. Off in settings: it's removed again. */
  function offlineSetup() {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
    var url = new URL('../jellynow-sw.js', SCRIPT_BASE).href;
    var scope = new URL('../', SCRIPT_BASE).href;
    if (CONFIG.offlinePage) {
      navigator.serviceWorker.register(url, { scope: scope }).catch(function () { /* not installed: fine */ });
    } else {
      navigator.serviceWorker.getRegistrations().then(function (regs) {
        regs.forEach(function (r) {
          var w = r.active || r.waiting || r.installing;
          if (w && w.scriptURL.split('?')[0] === url) r.unregister();
        });
      }).catch(function () { /* fine */ });
    }
  }

  /* ---- press and hold a film, show or episode (right-click on a computer):
     a small menu to mark it watched or unwatched ---- */
  var HOLD = { t: null, x: 0, y: 0, a: null, fired: false, menu: null, watch: null };
  var HOLD_TYPES = { Movie: 1, Series: 1, Season: 1, Episode: 1, Video: 1 };
  var HOLD_AREAS = '#' + ID + ', #' + BID + ', #' + DID + ', #' + SID;

  function holdTarget(t) {
    var song = t && t.closest && t.closest('#' + DID + ' button.nd-track[data-song]');
    if (song) return song;                           // a song: add to a playlist
    if (HOLD.adminFor !== uid()) holdAdmin();
    if (!CONFIG.holdToMark && !(CONFIG.holdToEdit && HOLD.admin)) return null;
    var a = t && t.closest && t.closest('a[href*="#/details?id="]');
    if (!a || !a.closest(HOLD_AREAS)) return null;
    if (a.classList.contains('nh-net') || a.classList.contains('nh-person') || a.classList.contains('is-net')) return null;
    return a;
  }
  /* is this person an admin? Asked once per account, for "Edit metadata" */
  function holdAdmin() {
    var u = uid();
    if (!u || !api().getCurrentUser) return Promise.resolve(false);
    HOLD.adminFor = u; HOLD.admin = false;
    return api().getCurrentUser().then(function (user) {
      if (HOLD.adminFor === u) HOLD.admin = !!(user && user.Policy && user.Policy.IsAdministrator);
      return HOLD.admin;
    }).catch(function () { return false; });
  }
  function holdId(a) { var m = a.getAttribute('href').match(/[?&]id=([^&]+)/); return m ? decodeURIComponent(m[1]) : null; }

  function setupHold() {
    addHoldStyles();
    document.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      var a = holdTarget(e.target);
      if (!a) return;
      clearTimeout(HOLD.t);
      HOLD.a = a; HOLD.x = e.clientX; HOLD.y = e.clientY; HOLD.fired = false;
      HOLD.t = setTimeout(function () {
        HOLD.fired = true;
        if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) { /* fine */ }
        holdMenu(a);
      }, 520);
    }, true);
    var cancel = function () { clearTimeout(HOLD.t); };
    document.addEventListener('pointermove', function (e) {
      if (HOLD.a && (Math.abs(e.clientX - HOLD.x) > 10 || Math.abs(e.clientY - HOLD.y) > 10)) cancel();
    }, true);
    ['pointerup', 'pointercancel', 'scroll'].forEach(function (ev) { document.addEventListener(ev, cancel, true); });
    /* the tap that ends a hold doesn't also open the title */
    document.addEventListener('click', function (e) {
      if (HOLD.fired && holdTarget(e.target) === HOLD.a) { e.preventDefault(); e.stopImmediatePropagation(); HOLD.fired = false; }
    }, true);
    /* right-click on a computer; and the phone's own long-press menu is replaced */
    document.addEventListener('contextmenu', function (e) {
      var a = holdTarget(e.target);
      if (!a) return;
      e.preventDefault();
      clearTimeout(HOLD.t);
      if (!HOLD.fired) holdMenu(a);
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Backspace' && e.target && e.target.tagName === 'INPUT') return;   // typing a playlist's name
      if (HOLD.menu && (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'BrowserBack' || e.key === 'GoBack')) {
        e.preventDefault(); e.stopImmediatePropagation(); holdClose();
      }
    }, true);
    /* the page changed under the menu (Back, where CloseWatcher is missing) */
    window.addEventListener('popstate', function () {
      if (HOLD.menu) { HOLD.a = null; HOLD.fired = false; holdClose(); }
    });
  }

  function holdClose() {
    var m = HOLD.menu, w = HOLD.watch;
    HOLD.menu = HOLD.watch = null;
    if (w) w.destroy();
    if (!m) return;
    m.classList.remove('is-on');
    var island = document.documentElement.classList.contains('jn-island');   // the bubble shrinks back into the pill first
    setTimeout(function () {
      m.remove();
      if (!HOLD.menu) document.documentElement.classList.remove('jn-island');
    }, island ? 340 : 160);
    if (HOLD.a && HOLD.a.isConnected) HOLD.a.focus({ preventScroll: true });
  }

  /* ---- a song: add it to one of your playlists, or to a new one ---- */
  function playlistMenu(b) {
    var song = b.getAttribute('data-song'), u = uid();
    if (!song || !u) return;
    holdClose();
    var m = el('div', 'jn-hold jn-pl');
    var box = el('div', 'jn-hold-box');
    if (wholePage()) {
      /* start exactly where the pill is, whatever its width on this screen */
      var pill = NAV.el && NAV.el.querySelector('.nn-bottom'), pr = pill && pill.getBoundingClientRect();
      if (pr && pr.width) {
        box.style.setProperty('--il', pr.left + 'px');
        box.style.setProperty('--ir', (window.innerWidth - pr.right) + 'px');
        box.style.setProperty('--ib', (window.innerHeight - pr.bottom) + 'px');
        box.style.setProperty('--ih', pr.height + 'px');
      }
      document.documentElement.classList.add('jn-island');
    }
    box.setAttribute('role', 'dialog');
    var title = el('div', 'jn-hold-title', 'Add to playlist');
    var sub = el('div', 'jn-hold-sub', b.title || '');
    box.appendChild(title);
    box.appendChild(sub);
    var list = el('div', 'jn-hold-list');
    box.appendChild(list);
    var fresh = el('button', 'jn-hold-btn is-main', 'New playlist\u2026');
    fresh.type = 'button';
    box.appendChild(fresh);
    var no = el('button', 'jn-hold-btn', 'Cancel');
    no.type = 'button';
    no.addEventListener('click', holdClose);
    box.appendChild(no);
    m.appendChild(box);
    m.addEventListener('click', function (e) { if (e.target === m) holdClose(); });
    document.body.appendChild(m);
    HOLD.menu = m;
    if (window.CloseWatcher) {
      try { HOLD.watch = new CloseWatcher(); HOLD.watch.onclose = holdClose; } catch (e) { HOLD.watch = null; }
    }
    requestAnimationFrame(function () { m.classList.add('is-on'); });
    fresh.focus({ preventScroll: true });

    var done = function (name) {
      if (HOLD.menu !== m) return;
      title.textContent = 'Added to ' + name;
      sub.textContent = '';
      list.remove(); fresh.remove(); no.remove();
      var f = box.querySelector('.jn-hold-new'); if (f) f.remove();
      setTimeout(function () { if (HOLD.menu === m) holdClose(); }, 1100);
    };
    var failed = function (btn, text) { btn.disabled = false; btn.textContent = text; };

    get('Users/' + u + '/Items', { IncludeItemTypes: 'Playlist', Recursive: true, SortBy: 'SortName', SortOrder: 'Ascending' }).then(function (r) {
      if (HOLD.menu !== m) return;
      ((r && r.Items) || []).filter(function (p) { return p.MediaType !== 'Video'; }).forEach(function (p) {
        var pb = el('button', 'jn-hold-btn', p.Name);
        pb.type = 'button';
        pb.addEventListener('click', function () {
          pb.disabled = true;
          api().ajax({ type: 'POST', url: api().getUrl('Playlists/' + p.Id + '/Items', { Ids: song, UserId: u }) })
            .then(function () { done(p.Name); })
            .catch(function () { failed(pb, 'Couldn\u2019t add. Try again'); });
        });
        list.appendChild(pb);
      });
      var first = list.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }).catch(function () { /* the list stays empty: a new playlist still works */ });

    fresh.addEventListener('click', function () {
      var form = el('form', 'jn-hold-new');
      var input = el('input');
      input.type = 'text';
      input.placeholder = 'Playlist name';
      input.maxLength = 80;
      input.setAttribute('aria-label', 'Playlist name');
      var make = el('button', 'jn-hold-btn is-main', 'Create and add');
      make.type = 'submit';
      form.appendChild(input);
      form.appendChild(make);
      box.insertBefore(form, fresh);
      fresh.remove();
      input.focus();
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = input.value.trim();
        if (!name) { input.focus(); return; }
        make.disabled = true;
        api().ajax({ type: 'POST', url: api().getUrl('Playlists'), contentType: 'application/json', dataType: 'json',
          data: JSON.stringify({ Name: name, Ids: [song], UserId: u, MediaType: 'Audio' }) })
          .then(function () { done(name); })
          .catch(function () { failed(make, 'Couldn\u2019t create. Try again'); });
      });
    });
  }

  function holdMenu(a) {
    if (a.matches('button.nd-track')) { playlistMenu(a); return; }
    var id = holdId(a);
    if (!id) return;
    holdClose();
    var m = el('div', 'jn-hold');
    var box = el('div', 'jn-hold-box');
    box.setAttribute('role', 'dialog');
    var title = el('div', 'jn-hold-title', a.title || '');
    box.appendChild(title);
    var btn = el('button', 'jn-hold-btn is-main', '…');
    btn.type = 'button';
    btn.disabled = true;
    box.appendChild(btn);
    var no = el('button', 'jn-hold-btn', 'Cancel');
    no.type = 'button';
    no.addEventListener('click', holdClose);
    box.appendChild(no);
    m.appendChild(box);
    m.addEventListener('click', function (e) { if (e.target === m) holdClose(); });
    document.body.appendChild(m);
    HOLD.menu = m;
    if (window.CloseWatcher) {                       // Android's Back closes the menu and stays on the page
      try { HOLD.watch = new CloseWatcher(); HOLD.watch.onclose = holdClose; } catch (e) { HOLD.watch = null; }
    }
    requestAnimationFrame(function () { m.classList.add('is-on'); });

    var u = uid();
    Promise.all([get('Users/' + u + '/Items/' + id), CONFIG.holdToEdit ? holdAdmin() : false]).then(function (got) {
      var it = got[0];
      if (HOLD.menu !== m) return;
      var canMark = !!(it && HOLD_TYPES[it.Type] && CONFIG.holdToMark);
      var canEdit = !!(it && CONFIG.holdToEdit && HOLD.admin && HOLD.adminFor === u);
      if (!canMark && !canEdit) { holdClose(); return; }
      if (canEdit) {
        /* admins: Jellyfin's own editor, opened on this title */
        var edit = el('button', 'jn-hold-btn', 'Edit metadata');
        edit.type = 'button';
        edit.addEventListener('click', function () {
          HOLD.a = null;                               // the page is about to change: nothing to hand focus back to
          holdClose();
          location.hash = '#/metadata?id=' + encodeURIComponent(id);
        });
        box.insertBefore(edit, no);
        if (!canMark) { btn.remove(); title.textContent = it.Name || ''; edit.focus({ preventScroll: true }); return; }
      }
      var name = it.Type === 'Episode' ? (it.SeriesName ? it.SeriesName + ' · ' : '') +
        'S' + (it.ParentIndexNumber || 0) + ':E' + (it.IndexNumber || 0) + ' ' + (it.Name || '') : it.Name;
      title.textContent = name;
      var played = !!(it.UserData && it.UserData.Played);
      btn.textContent = played ? 'Mark as unwatched' : 'Mark as watched';
      btn.disabled = false;
      btn.focus({ preventScroll: true });
      btn.addEventListener('click', function () {
        btn.disabled = true;
        var call = played ? api().markUnplayed(u, id) : api().markPlayed(u, id, new Date());
        Promise.resolve(call).then(function () {
          holdMarked(a, !played);
          holdClose();
        }).catch(function () { btn.textContent = 'Couldn’t save. Try again'; btn.disabled = false; });
      });
    }).catch(function () { holdClose(); });
  }

  /* show the change straight away, and refresh the rows in the background */
  function holdMarked(a, played) {
    [].forEach.call(a.querySelectorAll('.nh-prog, .nh-fprog, .nb-prog, .nd-seen'), function (n) { n.remove(); });
    if (played && a.classList.contains('nd-ep')) {
      var pic = a.querySelector('.nd-epimg');
      if (pic) { var t = el('span', 'nd-seen'); t.innerHTML = ICON_TICK; pic.appendChild(t); }
    }
    S.builtAt = 0;                                   // the home screen picks up the change next time
    if (S.root && S.root.isConnected && !S.building && uid()) refresh(uid());
  }

  function addHoldStyles() {
    if (document.getElementById('jn-hold-style')) return;
    var s = document.createElement('style');
    s.id = 'jn-hold-style';
    s.textContent = `
#${ID} a.nh-tile,#${BID} a.nb-card,#${DID} a.nd-ep,#${DID} a.nh-tile,#${SID} a.nh-tile{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;}
.jn-hold{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0);
  transition:background .16s;-webkit-tap-highlight-color:transparent;}
.jn-hold.is-on{background:rgba(0,0,0,.55);}
.jn-hold-box{width:min(360px,88vw);background:#13242a;border-radius:18px;padding:1.2em;box-shadow:0 20px 60px rgba(0,0,0,.6);
  display:flex;flex-direction:column;gap:.6em;transform:translateY(10px);opacity:0;transition:transform .16s,opacity .16s;}
.jn-hold.is-on .jn-hold-box{transform:none;opacity:1;}
.jn-hold-title{color:#fff;font-weight:700;font-size:1.05rem;line-height:1.3;margin:0 0 .4em;}
.jn-hold-sub{color:rgba(255,255,255,.6);font-size:.9rem;margin:-.6em 0 .3em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.jn-hold-sub:empty{display:none;}
.jn-hold-list{display:flex;flex-direction:column;gap:.6em;max-height:40vh;overflow-y:auto;scrollbar-width:thin;}
.jn-hold-list:empty{display:none;}
.jn-hold-list .jn-hold-btn{flex:none;padding:0 1.2em;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.jn-hold-new{display:flex;flex-direction:column;gap:.6em;margin:0;}
.jn-hold-new input{height:2.9em;box-sizing:border-box;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.06);color:#fff;
  font:inherit;font-size:1rem;padding:0 1.2em;outline:none;}
.jn-hold-new input:focus{border-color:#22c3be;}
.jn-hold-btn:disabled{opacity:.6;cursor:default;}
.jn-hold-btn{height:2.9em;border:0;border-radius:999px;background:rgba(255,255,255,.12);color:#fff;font:inherit;font-weight:600;font-size:.98rem;cursor:pointer;}
.jn-hold-btn.is-main{background:#22c3be;}
.jn-hold-btn:hover{background:rgba(255,255,255,.2);}
.jn-hold-btn.is-main:hover{background:#19a7a3;}
.jn-hold-btn:focus-visible{outline:none;box-shadow:0 0 0 3px #fff;}
.jn-hold-btn:disabled{opacity:.6;cursor:default;}
@media (max-width:800px){
  .jn-hold{align-items:flex-end;}
  .jn-hold-box{width:100%;border-radius:12px 12px 0 0;padding:1.2em 1.2em calc(1.2em + env(safe-area-inset-bottom,0px));transform:translateY(100%);opacity:1;}
  /* add to playlist: the Home / Search / Next Up pill itself grows into the
     menu and shrinks back, rather than a sheet sliding over it */
  html.jn-island #now-nav .nn-bottom{opacity:0;pointer-events:none;}
  .jn-hold.jn-pl.is-on{background:rgba(0,0,0,.4);}
  .jn-hold.jn-pl .jn-hold-box{position:fixed;left:var(--il,14px);right:var(--ir,14px);bottom:var(--ib,calc(10px + env(safe-area-inset-bottom,0px) + var(--nn-lift,0px)));width:auto;box-sizing:border-box;
    padding:1.1em;border-radius:30px;background:rgba(11,19,21,.95);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),0 14px 40px rgba(0,0,0,.5);
    transform:none;opacity:1;max-height:var(--ih,60px);overflow:hidden;transition:max-height .34s cubic-bezier(.2,.85,.25,1.06),left .3s cubic-bezier(.2,.85,.25,1.06),right .3s cubic-bezier(.2,.85,.25,1.06);}
  .jn-hold.jn-pl.is-on .jn-hold-box{max-height:72vh;left:14px;right:14px;}
  .jn-hold.jn-pl .jn-hold-box > *{opacity:0;transition:opacity .14s;}
  .jn-hold.jn-pl.is-on .jn-hold-box > *{opacity:1;transition:opacity .22s .12s;}
  @media (prefers-reduced-motion:reduce){.jn-hold.jn-pl .jn-hold-box,.jn-hold.jn-pl .jn-hold-box > *{transition:none;}}
}`;
    document.head.appendChild(s);
  }

  /* the phone's bar above the page (Android, and the installed app) matches
     the page. Jellyfin puts its own grey back each time it applies a theme */
  function barColour() {
    var meta = document.getElementById('themeColor');
    if (!meta) return;
    var set = function () {
      var c = getComputedStyle(document.documentElement).getPropertyValue('--now-bg').trim() || '#0b1315';
      if (meta.content !== c) meta.content = c;
    };
    set();
    new MutationObserver(set).observe(meta, { attributes: true, attributeFilter: ['content'] });
  }

  function start() {
    barColour();
    setTimeout(offlineSetup, 3000);                      // after the first page, so it never slows start-up
    if (!CONFIG.replaceJellyfinRows) document.documentElement.classList.remove('nh-replace');
    if (CONFIG.hideFavourites) document.documentElement.classList.add('nh-hide-fav');
    if (typeof setupRemote === 'function') setupRemote();
    setupHold();
    /* watch the page lightly: changes are grouped and checked at most
       every 120 ms, and not at all while the tab is in the background */
    var pending = null;
    new MutationObserver(function () {
      if (pending || document.hidden) return;
      pending = setTimeout(function () { pending = null; runAll(); }, 120);
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    window.addEventListener('hashchange', runAll);
    var solidTick = false;
    document.addEventListener('scroll', function (e) {
      var t = e.target;
      if (t && t.nodeType === 1 && t !== document.documentElement) {
        var home = document.getElementById(ID);
        if (home && t.contains(home)) scrollBox = t;     // (not a row sliding sideways)
      }
      if (solidTick) return;
      solidTick = true;
      requestAnimationFrame(function () { solidTick = false; navSolid(); });
    }, { passive: true, capture: true });
    /* react the moment the address changes. A link click fires popstate
       straight away, but hashchange only after Jellyfin has spent ~0.25 s
       drawing (and showing) its own page, which is what flashed through.
       Jellyfin's own code navigates with pushState, which fires neither. */
    var soon = false;
    function runSoon() {
      if (soon) return;
      soon = true;
      Promise.resolve().then(function () { soon = false; runAll(); });   // still before the next paint
    }
    window.addEventListener('popstate', runSoon);
    ['pushState', 'replaceState'].forEach(function (k) {
      var orig = history[k];
      if (typeof orig !== 'function') return;
      history[k] = function () { var r = orig.apply(this, arguments); runSoon(); return r; };
    });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) runAll(); });
    runAll();
  }

  addFont();
  addStyles();
  document.documentElement.classList.add('nh-replace');   // no flash of Jellyfin's rows while settings load
  var saved = savedSettings();
  if (saved) {
    applySettings(saved);
    splashShow();
    start();
    loadSettings().then(function (user) {
      if (!user || JSON.stringify(user) === JSON.stringify(saved)) return;
      try { localStorage.setItem('jellynow-settings', JSON.stringify(user)); } catch (e) {}
      applySettings(user);
      runAll();
    });
  } else {
    splashShow();
    loadSettings().then(function (user) {
      user = user || {};
      try { localStorage.setItem('jellynow-settings', JSON.stringify(user)); } catch (e) {}
      applySettings(user);
      start();
    });
  }
})();
