# Notice and attributions

Armory (Eternal-Armory)
Copyright (c) 2026 M2ljay (Eternal), for the changes made in this fork.

Based on Playhub Artworks
Copyright (c) 2026 Andrea Sgarro (LoZazaMastro)

Licensed under the **GNU General Public License v3.0 or later** (see `LICENSE`).

## Fork notice

Armory is a modified version of Playhub Artworks 1.2.0 by Andrea Sgarro (LoZazaMastro),
<https://github.com/LoZazaMastro/Playhub-Artworks>. It is maintained by M2ljay (Eternal) at
<https://github.com/M2ljay/Eternal-Armory> and distributed under the same GPL-3.0-or-later license, with
its complete source public in that repository.

Changes made in the fork, starting in December 2026:

- renamed to Armory (shown name), with the install folder `eternal-armory`, the installer
  `Eternal-Armory-<version>.zip`, and repository and release links pointing to M2ljay/Eternal-Armory;
- version 1.3.0;
- 1.3.1: SteamGridDB answers are checked (status, content type) before they are read, with plain
  messages for a rejected key, a busy server and an unusable answer (`src/utils/sgdbResponse.ts`);
- 1.3.2: Quick Access opens with Core's dark header instead of the coloured banner;
- 1.3.3: Portrait and other cover sources show a small status dot instead of the Enabled / Disabled
  word, so source names show in full;
- 1.3.4: Quick Access drops the header card that repeated the panel title, aligns the Get key / Save
  icons with their words, and follows Core's colours and focus standard (`src/utils/coreFocus.ts`, a
  copy of Core's);
- 1.3.5: the game page, its panels and Quick Access follow Core's look: black backgrounds with Core's
  drifting starfield (`src/utils/coreStarfield.ts`, a copy of Core's; `src/components/CoreStars.tsx`),
  no large gunmetal boxes, Core's palette and type scale (`src/utils/corePalette.ts`,
  `src/styles/_core.scss`), Core's focus standard with the short line for compact controls and art
  (`src/utils/armoryPageCss.ts`), Steam's own toggles, and "Core" instead of "Playhub" in two
  setting descriptions;
- 1.3.6: primary buttons (Download and apply, Apply filters) rest like the other buttons and turn
  crimson with a short white line only when focused (`focusPrimaryRule` in `src/utils/coreFocus.ts`);
  `src/components/CoreStars.tsx` draws Core's starfield at devicePixelRatio;
- 1.3.7: `src/utils/coreStarfield.ts` refreshed to Core 3.4.18's copy (adds Core's device-resolution
  helpers `backingScale` and `prepareSurface`);
- `legacy_migration.py`: a one-time copy of the Playhub Artworks settings, data and logs into the new
  folders;
- `tools/package-release.py`: a local build of the installer ZIP.

Everything else, below, is the work of the Playhub Artworks authors and keeps its original copyright.

## Derived from decky-steamgriddb

The project started from [`SteamGridDB/decky-steamgriddb`](https://github.com/SteamGridDB/decky-steamgriddb),
Copyright (c) the SteamGridDB contributors, licensed GPL-3.0-or-later.

Parts still derived from that project, at the time of writing:

- the Decky plugin scaffolding: `rollup.config.mjs`, `tsconfig.json`, the eslint configuration
  and the GitHub workflow helpers;
- shared helpers: `src/utils/getAppDetails.ts`, `getAppOverview.ts`, `getCurrentSteamUserId.ts`,
  `getCustomLogoPosition.ts`, `i18n.ts`, `openFilePicker.tsx`, `showRestartConfirm.tsx`,
  `steam-api-language-map.ts`, `src/patches/patchUtils.ts`;
- interface pieces: `src/components/Chips/`, `src/components/FooterGlyph.tsx`,
  `src/components/asset/LazyImage.tsx` and the provider icons in `src/components/Icons/`;
- the translation files in `src/i18n/`.

Everything else that came from that project and had no use here has been removed: the unused
components, the Crowdin configuration, the string-dump tool, the Python type stubs, the commit
hooks, the editor tasks and the loader SVGs.

Those files keep their original copyright and license. They were modified for Playhub Artworks
during 2025 and 2026 by LoZazaMastro, and the changes are covered by the same license.

The complete corresponding source of every release lives in this repository. Release archives
ship a compiled `dist/index.js`; the sources it is built from are the `src/` directory of the
matching release. The standard build is `pnpm install && pnpm run build`.

For the supplied 1.1.4 archives, the shipped bundle was built offline with TypeScript 5.8.3,
using `tools/build-offline.cjs` and the unchanged third-party runtime/CSS snapshot from the
supplied 1.1.3 release. Its provenance is recorded in `tools/vendor/manifest.json` and
`dist/build-info.json`; see `tools/vendor/README.md` and `TESTING_1.1.4.md`. A standard Rollup
build can produce a different binary and was not executed in the delivery environment.

## New in Playhub Artworks

New work by LoZazaMastro, also GPL-3.0-or-later: the Playhub plugin page and Quick Access
interface, the additional artwork providers (PlayStation, Nintendo, Xbox, IGDB, AlphaCoders,
iiDB and IGN) with their search backend, the Perfect Hero and Perfect Banner
composers, the logo positioner, the square library and Home layout patches, the batch jobs, the
diagnostic log and the self-test harness.

## Third-party components

- `defaults/py_modules/vdf`: the `vdf` Python library, under its own license
  (`defaults/py_modules/vdf/LICENSE`).

## Trademarks and content

Artwork returned by SteamGridDB, IGDB, the PlayStation Store, the Nintendo eShop, the Xbox
store, AlphaCoders, iiDB and IGN belongs to its respective owners. Steam is a
trademark of Valve Corporation.
