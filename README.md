<div align="center">

<img src="thumb.png" width="240" alt="Armory" />

# Armory

### Your library, with the artwork it deserves.

Armory finds, edits and applies game artwork (covers, banners, backgrounds, logos and icons) directly from
Steam Big Picture, with an interface built for your controller. It is part of **Core by Eternal**, the
living-room PC setup built on Eternal Core.

[![GPL-3.0 License](https://img.shields.io/badge/License-GPL--3.0-EA4335?style=for-the-badge&labelColor=111111)](LICENSE)

</div>

Armory is a fork of [Playhub Artworks](https://github.com/LoZazaMastro/Playhub-Artworks) 1.2.0 by
Andrea Sgarro ([LoZazaMastro](https://github.com/LoZazaMastro)), maintained by M2ljay (Eternal). All of the
features below come from Playhub Artworks; the fork renames the plugin, moves it to its own install folder
and repository, and carries your Playhub Artworks settings over.

## Every artwork in its place

Find, compare and apply artwork without returning to the desktop or moving files by hand.

- **Eight sources in one place:** SteamGridDB, PlayStation, Nintendo, Xbox, IGDB, AlphaCoders, iiDB and IGN.
- **Source-aware search:** each service uses its own results and available suggestions. IGDB and AlphaCoders also support exact searches.
- **Every Steam artwork format:** covers, banners, backgrounds, logos and icons, with filters shown only where supported.
- **Portrait or square covers:** apply your preferred shape across Home, Library, game details and collections.
- **Your most recent game as a cover:** replace the wide first tile in Home's recent games with a cover that follows your selected shape.
- **Instant library scrolling:** move between rows without the animated scroll transition. You can also disable the alphabet selector that appears when holding a direction.
- **Perfect Hero and Perfect Banner:** combine a background and logo into one high-resolution image, adjusting position, scale, opacity and shadow with your controller.
- **ZazaMastro heroes:** when creating a Perfect Hero manually, you can also add a logo to heroes published under LoZazaMastro's SteamGridDB nickname.
- **Batch tools:** fill missing artwork, upgrade missing or low-resolution banners to 920 x 430, regenerate covers and restore Steam's original assets.
- **Automatic missing artwork:** fill missing covers, banners, backgrounds, logos and shortcut icons for installed games and newly imported shortcuts. Existing custom and official images are preserved, and covers follow the saved portrait or square preference. This background work uses your SteamGridDB key, exact game associations and a bounded queue that resumes after Steam restarts.
- **Remembered preferences:** shape, sources and filters are saved separately for each artwork type.

## Getting started

Open a game's options and choose **Armory** to edit its artwork. General preferences, your SteamGridDB key
and library-wide tools are in Decky's Quick Access Menu, under **Armory**.

With Core, Armory's Quick Access panel, toasts and focus are drawn with Core's plugin kit, so they look
like the rest of Core; without Core it keeps the same design with its own copy of it.

Batch operations show their progress and respect your exclusions. Use the Steam artwork restore tools to
undo supported changes made through the plugin.

## Requirements

- Windows.
- Steam Big Picture.
- [Decky Loader](https://decky.xyz) 3.x.
- A personal [SteamGridDB API key](https://www.steamgriddb.com/profile/preferences/api) for searches and
  operations that use SteamGridDB.

Your API key is stored locally in Decky's settings folder.

## Installation

1. Download `Eternal-Armory-<version>.zip` from the
   [Armory releases](https://github.com/M2ljay/Eternal-Armory/releases).
2. Enable Decky's developer mode.
3. Open **Decky > Settings > Developer > Install plugin from ZIP** and select the ZIP.

Armory installs into the `eternal-armory` folder. Remove Playhub Artworks after the first start of Armory
(both would patch the same Steam screens).

### Coming from Playhub Artworks

On its first start, Armory copies Playhub Artworks' settings (including your SteamGridDB key), saved
artwork data (Perfect Hero and Perfect Banner sources, cover backups, automatic icons) and logs from the
`Playhub-Artworks` folders in Decky's `settings`, `data` and `logs` folders into its own `eternal-armory`
folders. It only copies: the old folders are left as they are, nothing already in Armory's folders is
overwritten, and the copy runs once (a marker file, `.eternal-armory-migration.json`, records it). If the
copy fails halfway, it is retried on the next start. The result is written to Decky's log for the plugin.

Steam keeps the path of each icon that automatic artwork gave a non-Steam shortcut, so those shortcuts
still read their icon from the old `data/Playhub-Artworks/automatic_icons` folder (Armory does not
replace an icon that is already set). Keep that folder, or apply those icons again from Armory, before
deleting the old folders.

## Development

```bash
pnpm install
pnpm run build
python -m unittest discover -s tests -p "test_*.py"
node tools/test-frontend.cjs
python tools/package-release.py    # release/Eternal-Armory-<version>.zip (+ .sha256), top folder eternal-armory
```

`npm run test:offline` rebuilds the plugin with the frozen dependency runtime (`tools/build-offline.cjs`)
when dependencies cannot be installed; see `tools/vendor/README.md` for its provenance.

The frontend is built into `dist/index.js`. The Python backend and provider integrations are in `main.py`
and `provider_search.py`; the one-time copy from Playhub Artworks is `legacy_migration.py`. Core's plugin kit is
read in `src/kitAccess.ts` and drawn through `src/components/KitParts.tsx`; every toast goes through
`src/utils/notify.tsx`.

Releases for Core: the **Eternal release** workflow (`.github/workflows/eternal-release.yml`, run by hand)
tests, builds and packages `Eternal-Armory-<version>.zip` and its `.sha256`; with *publish_release* ticked it
tags `v<version>` and publishes the release with the matching `CHANGELOG.md` entry as its notes.

## License and credits

Armory is licensed under [GNU GPL-3.0-or-later](LICENSE), like Playhub Artworks, and its complete source
is public in this repository.

- Based on **Playhub Artworks** by Andrea Sgarro ([LoZazaMastro](https://github.com/LoZazaMastro)), who
  created and maintains the original plugin.
- Playhub Artworks is in turn based on [decky-steamgriddb](https://github.com/SteamGridDB/decky-steamgriddb)
  and retains compatible parts of its scaffolding, helpers and translations.

Authors, derived components and dependencies are documented in [NOTICE.md](NOTICE.md).

Artwork belongs to its respective creators and rights holders. Steam and other mentioned trademarks belong
to their respective owners.
