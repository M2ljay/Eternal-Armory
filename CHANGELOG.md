1.3.7

Core's starfield is refreshed to Core 3.4.18's copy.

- `src/utils/coreStarfield.ts` carries Core's current generator: it now also holds Core's
  device-resolution helpers (`backingScale`, `prepareSurface`, `STARFIELD_MAX_DPR`,
  `STARFIELD_MAX_BACKING`). Nothing you see changes: Armory's stars are drawn as in 1.3.6.

1.3.6

Primary buttons follow Core's new rule (the same in Armory, Awesome Mix and The Collector).

- Download and apply and Apply filters no longer sit in crimson at rest: they look like every other
  button (platinum words on the background). Focused, they turn crimson and show a short white line
  underneath (28 x 3 px, centred, 4 px up from the bottom, inside the button). No gradient, no ring.
- Restore Steam artwork in Quick Access keeps its crimson words at rest and takes the same focus.
- The starfield behind every black background is drawn at the screen's full resolution
  (devicePixelRatio), so the stars stay sharp on a 4K TV. It is still Core's own generator.

1.3.5

Armory now looks like Core everywhere, not only in Quick Access (Core's 3.4.15 list, 34).

- Backgrounds: the artwork page, the Perfect Hero / Perfect Banner composer, the logo positioner, the
  filters and the artwork details panel are black with Core's drifting starfield (the same stars as
  Core's own pages; still while a game runs or with reduced motion).
- No large gunmetal boxes: tabs, actions, artwork cards and every Quick Access item sit straight on the
  background under small grey headings. Only the focused item gets Core's grey plate.
- Focus follows Core: the Manage tab's artwork cards and Quick Access's list rows and cover sources show
  the crimson bar at the left, in its own gutter clear of the text; tabs, buttons, choices, checks, move
  arrows and other compact controls a short crimson line underneath, inside the box; search results and
  the logo positioner's stage the same short line inside the art, with no ring or outline. The tab row
  shows one marker: the open tab's, or the focused tab's while you move along it. A chosen option
  (Portrait / Square, Logo / Background, a filter choice) shows the short crimson line instead of a
  coloured fill. Download and apply and Apply filters stay crimson (white line on focus).
- Quick Access: Last played game as cover, Centered Home hero, Instant library navigation and Disable
  alphabetical index are Steam's own toggles instead of No / Yes buttons.
- Colours: Playhub's amber, pink-red and mint green are gone (download progress, tags on artwork, the
  logo guides, error notices); Core's crimson, gunmetal, platinum and muted green and amber replace them.
  Corners and text sizes follow Core (16 / 13.6 / 12 px, headings in small caps).
- Text: Centered Home hero and Perfect Hero mention Core's theme instead of Playhub's, in every language.

1.3.4

- Quick Access: the "Armory" card at the top is gone; the panel's title already says Armory, so the page
  starts with SteamGridDB.
- Get key and Save: the icon sits on the same line as the word.
- Core's look and focus everywhere on the page: gunmetal cards, raised buttons with rounded corners and
  platinum text, crimson for the chosen option, the progress bar and Restore Steam artwork (the amber is
  gone). Focus follows Core: list rows and cover sources show the grey fill with a crimson bar at the
  left; buttons, choices, the move arrows and the key field the grey fill with a crimson line underneath;
  a crimson button keeps its colour and takes a white line. Small text is at least 12 px.

1.3.3

- Quick Access > Artwork: each cover source shows a small dot (filled green when it is used, an empty ring
  when it isn't) instead of the Enabled / Disabled word, so names like "Steam Store" show in full. The
  button still says the source's name and whether it is used to screen readers.

1.3.2

- Quick Access: the coloured banner at the top is now Core's dark header (Armory, a small line under
  it, gunmetal), the same look as The Collector and Forge.

1.3.1

- When SteamGridDB answers with something that isn't usable (an outage page, a busy or failing
  server), Armory no longer shows "The SteamGridDB response could not be read." It checks the
  answer first and says what to do instead: "SteamGridDB didn't answer. Check your key in
  Armory's settings, or try again later.", "SteamGridDB didn't accept your key. Check your key in
  Armory's settings." or "SteamGridDB is busy right now. Try again in a minute." The technical
  detail goes to Armory's log only. Translated in every language Armory speaks; the automatic
  artwork fill uses the same check.

1.3.0

First Eternal release: Playhub Artworks is now Armory, maintained by M2ljay (Eternal) for Core,
based on Playhub Artworks 1.2.0 by LoZazaMastro.

- Shown as Armory in Decky's Quick Access menu, the game menu and notices.
- Installs into the eternal-armory folder; the installer ZIP is Eternal-Armory-<version>.zip.
- On first start, copies settings, saved artwork data and logs from the old Playhub-Artworks
  folders (never moves, deletes or overwrites anything; runs once).
- Repository and release links point to M2ljay/Eternal-Armory.

1.2.0

Automatic artwork now fills missing images for installed games while preserving custom artwork. Improved matching for Standard Edition titles and retried previously incomplete artwork searches. Square covers now also apply to the native achievement page.

1.1.10

Fixed temporary cover overlap and scaling on the Home screen when a game is removed or recent games refresh.

1.1.9

Fixed cleanup of unused Perfect Hero and Perfect Banner source images.

1.1.8

Fixed Steam logo restoration after removing Perfect Hero or Perfect Banner, including bulk Hero regeneration.
The logo stays hidden while another Perfect artwork still includes it.

# 1.1.7

- Fixed local Steam artwork appearing blank in Manage Artworks and failing to load in the Perfect Hero and Perfect Banner editors.
