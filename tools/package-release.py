#!/usr/bin/env python3
"""Build the Decky installer ZIP locally: Eternal-Armory-<version>.zip.

The ZIP's top folder is "eternal-armory": Decky installs the plugin into a
folder of that name and keys its settings, data and logs by it, so it must
not change. Same file list as .github/workflows/release.yml. Needs a built
dist/ (pnpm run build, or npm run build:offline). Standard library only.

    python tools/package-release.py [--output-dir release]
"""
import argparse
import json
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


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--output-dir', default=str(ROOT / 'release'))
    args = parser.parse_args(argv)
    print(build(Path(args.output_dir)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
