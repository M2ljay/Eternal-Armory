#!/usr/bin/env python3
"""Build the Decky installer ZIP locally: Eternal-Armory-<version>.zip.

The ZIP's top folder is "eternal-armory": Decky installs the plugin into a
folder of that name and keys its settings, data and logs by it, so it must
not change. Same file list as .github/workflows/release.yml. Needs a built
dist/ (pnpm run build, or npm run build:offline). Standard library only.

    python tools/package-release.py [--output-dir release] [--notes release/RELEASE_NOTES.md]

Also writes <zip>.sha256 (the zip's SHA-256 and its name, as Core's release contract asks) and, with --notes,
the release notes: the CHANGELOG.md entry for this version.
"""
import argparse
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TOP_FOLDER = 'eternal-armory'
INCLUDED_FILES = [
    'plugin.json',
    'package.json',
    'main.py',
    'provider_search.py',
    'automatic_artwork.py',
    'legacy_migration.py',
    'unused_assets.py',
    'README.md',
    'LICENSE',
    'NOTICE.md',
    'thumb.png',
]


def build(output_dir: Path) -> Path:
    version = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
    if not (ROOT / 'dist' / 'index.js').is_file():
        raise SystemExit('dist/index.js is missing: build the frontend first.')
    output_dir.mkdir(parents=True, exist_ok=True)
    target = output_dir / f'Eternal-Armory-{version}.zip'
    entries = [(ROOT / name, name) for name in INCLUDED_FILES]
    # defaults/ is copied into the plugin root, like the release workflow does.
    entries += [(path, path.relative_to(ROOT / 'defaults').as_posix())
                for path in sorted((ROOT / 'defaults').rglob('*')) if path.is_file() and '__pycache__' not in path.parts]
    entries += [(path, path.relative_to(ROOT).as_posix())
                for path in sorted((ROOT / 'dist').rglob('*')) if path.is_file()]
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as archive:
        for source, name in entries:
            if not source.is_file():
                raise SystemExit(f'Missing file for the release: {name}')
            archive.write(source, f'{TOP_FOLDER}/{name}')
    with zipfile.ZipFile(target) as archive:
        names = archive.namelist()
        if {name.split('/', 1)[0] for name in names} != {TOP_FOLDER}:
            raise SystemExit('The ZIP must hold a single eternal-armory folder.')
        manifest = json.loads(archive.read(f'{TOP_FOLDER}/plugin.json'))
        if manifest.get('name') != 'Armory':
            raise SystemExit('plugin.json name must be "Armory".')
    return target


def write_checksum(target: Path) -> Path:
    digest = hashlib.sha256(target.read_bytes()).hexdigest()
    checksum = target.with_name(target.name + '.sha256')
    checksum.write_text(f'{digest}  {target.name}\n', encoding='utf-8')
    return checksum


def release_notes(version: str) -> str:
    """The CHANGELOG.md entry for *version*: from its own version line to the next one."""
    lines = (ROOT / 'CHANGELOG.md').read_text(encoding='utf-8').splitlines()
    heading = re.compile(r'^#*\s*(\d+\.\d+\.\d+)\s*$')
    start = next((i for i, line in enumerate(lines) if (m := heading.match(line)) and m.group(1) == version), None)
    if start is None:
        raise SystemExit(f'CHANGELOG.md has no entry for {version}.')
    end = next((i for i in range(start + 1, len(lines)) if heading.match(lines[i])), len(lines))
    notes = '\n'.join(lines[start + 1:end]).strip()
    if not notes:
        raise SystemExit(f'The CHANGELOG.md entry for {version} is empty.')
    return notes + '\n'


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--output-dir', default=str(ROOT / 'release'))
    parser.add_argument('--notes', help='also write the release notes (CHANGELOG.md entry) to this file')
    args = parser.parse_args(argv)
    target = build(Path(args.output_dir))
    print(target)
    print(write_checksum(target))
    if args.notes:
        version = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
        notes = Path(args.notes)
        notes.parent.mkdir(parents=True, exist_ok=True)
        notes.write_text(release_notes(version), encoding='utf-8')
        print(notes)
    return 0


if __name__ == '__main__':
    sys.exit(main())
