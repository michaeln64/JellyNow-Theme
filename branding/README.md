# JellyNow branding

<p align="center"><img src="logo/jellynow-icon-256.png" width="160" alt="JellyNow logo: a white jellyfish in a teal jelly blob, on a near-black background"></p>

The JellyNow logo is a white, hand-drawn jellyfish inside a teal **jelly
blob**: a soft, wibbly-wobbly circle with a glossy shine, on **Night**, the
app's own near-black. It grew out of the "o" in the JellyNow wordmark
sketches. The colours run from dark to light: **Night**, then **JellyNow
Teal**, then **white**.

## Logo files

| File | Use it for |
|---|---|
| [`logo/jellynow-icon.svg`](logo/jellynow-icon.svg) | The main logo, as a square with a Night background (matches the app). App icons, social images, anywhere it sits alone. |
| `logo/jellynow-icon-1024.png`, `-512`, `-256` | The same as PNG pictures. |
| [`logo/jellynow-mark.svg`](logo/jellynow-mark.svg) | The jelly blob and jellyfish only, with no background. For putting on a colour or photo of your own. It works on light and dark backgrounds. |
| `logo/jellynow-mark-1024.png`, `-512`, `-256` | The same as PNG pictures, with a transparent background. |
| [`logo/jellynow-favicon.svg`](logo/jellynow-favicon.svg) | A simpler version for very small sizes (browser tabs, 16–32 px): no shine, fewer and thicker tentacles, and a thin Night rim like the app icon. |

The app installs its own copies from [`web/icons/`](../web/icons). Those are
the home-screen icons (180, 192 and 512 px) and the tab icon.

## Colours

<p><img src="colours/palette.png" width="700" alt="The JellyNow colours: White, JellyNow Teal, Light Teal, Dark Teal and Night"></p>

| Name | Hex | RGB | Where it's used |
|---|---|---|---|
| **White** | `#FFFFFF` | 255, 255, 255 | The jellyfish, text, the Play button |
| **JellyNow Teal** | `#19A7A3` | 25, 167, 163 | The logo's jelly blob, focus outlines, labels, highlights. The main brand colour. |
| **Light Teal** | `#22C3BE` | 34, 195, 190 | A brighter teal for small highlights on dark backgrounds |
| **Dark Teal** | `#13242A` | 19, 36, 42 | Panels and cards in the app |
| **Night** | `#0B1315` | 11, 19, 21 | The app's background, and the logo's background |

In `web/jellynow.css` the teal is `--now-focus` and the background is
`--now-bg`.

## Type

- **Everywhere:** [Figtree](https://fonts.google.com/specimen/Figtree), a free
  font close to the rounded style of the NOW app, on phones, iPads, laptops
  and TVs. If it can't load, the device's own system font (San Francisco,
  Segoe UI, Roboto) stands in. The font files come with the install
  (`web/fonts`, free under the SIL Open Font License, `OFL.txt`), so nothing
  is fetched from the internet, and they're built into the start-up and
  offline pages.
- **Top bar:** links in medium weight (500); the page you're on in bold
  Light Teal `#22C3BE` with a Light Teal underline.
- **Banner titles:** thin capitals (weight 300) with a little extra letter
  spacing.

## Using the logo

- Leave clear space around it of at least a quarter of its width.
- Don't recolour the jellyfish or the blob, stretch the logo, or add shadows
  or outlines. On a background that isn't Night, use the mark on its own:
  the teal blob stands out on light and dark colours.
- Below about 48 px, use the favicon version, since the thin tentacles blur at
  small sizes.
- JellyNow is an independent theme for [Jellyfin](https://jellyfin.org). It's
  inspired by NOW's look, and not made by or connected to Jellyfin or
  NOW/Sky.
