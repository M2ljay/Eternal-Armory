#!/usr/bin/env python3
"""Build the Decky installer ZIP: Eternal-Armory-<version>.zip plus its .sha256.

The ZIP's top folder is "eternal-armory": Decky installs the plugin into a
folder of that name and keys its settings, data and logs by it, so it must
not change. Core (the updater) installs the release asset with this exact
name and checks it against the .sha256 file next to it ("<hex>  <zip name>").
.github/workflows/eternal-release.yml runs this script. Needs a built dist/
(pnpm run build, or npm run build:offline). Standard library only.

    python tools/package-release.py [--output-dir release] [--notes FILE]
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


def read_version() -> str:
    version = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
    # Release tags are v<version>; Core only takes numeric X.Y.Z versions.
    if not re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', version):
        raise SystemExit(f'package.json version {version!r} is not X.Y.Z.')
    return version


def release_notes(version: str) -> str:
    """The CHANGELOG.md section of this version (a line holding only the version starts it)."""
    lines = (ROOT / 'CHANGELOG.md').read_text(encoding='utf-8').splitlines()
    heading = re.compile(r'^#*\s*v?([0-9]+\.[0-9]+\.[0-9]+)\s*$')
    section, inside = [], False
    for line in lines:
        match = heading.match(line.strip())
        if match:
            if inside:
                break
            inside = match.group(1) == version
            continue
        if inside:
            section.append(line)
    if not inside and not section:
        raise SystemExit(f'CHANGELOG.md has no section for {version}.')
    return '\n'.join(section).strip() + '\n'


def build(output_dir: Path) -> Path:
    version = read_version()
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
        if json.loads(archive.read(f'{TOP_FOLDER}/package.json')).get('version') != version:
            raise SystemExit('The packaged package.json does not carry the release version.')
    digest = hashlib.sha256(target.read_bytes()).hexdigest()
    (output_dir / f'{target.name}.sha256').write_text(f'{digest}  {target.name}\n', encoding='ascii', newline='\n')
    return target


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--output-dir', default=str(ROOT / 'release'))
    parser.add_argument('--notes', help='also write the release notes (CHANGELOG section) to this file')
    args = parser.parse_args(argv)
    target = build(Path(args.output_dir))
    if args.notes:
        Path(args.notes).write_text(release_notes(read_version()), encoding='utf-8')
    print(target)
    return 0


if __name__ == '__main__':
    sys.exit(main())
