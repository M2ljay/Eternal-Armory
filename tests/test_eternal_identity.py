"""Armory's identity: shown name, install folder, repository, credits, release contract."""
import hashlib
import importlib.util
import json
import re
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def text(path):
    return (ROOT / path).read_text(encoding='utf-8')


class EternalIdentityTests(unittest.TestCase):
    def test_manifests(self):
        plugin = json.loads(text('plugin.json'))
        package = json.loads(text('package.json'))
        self.assertEqual(plugin['name'], 'Armory')
        self.assertEqual(plugin['author'], 'M2ljay (Eternal), based on Playhub Artworks by LoZazaMastro')
        self.assertEqual(package['name'], 'eternal-armory')
        self.assertEqual(package['license'], 'GPL-3.0-or-later')
        self.assertEqual(package['repository']['url'], 'https://github.com/M2ljay/Eternal-Armory.git')
        self.assertEqual(package['homepage'], 'https://github.com/M2ljay/Eternal-Armory')
        self.assertIn('LoZazaMastro', json.dumps(package['contributors']))
        self.assertEqual(json.loads(text('.playhub-release.json'))['repository'], 'M2ljay/Eternal-Armory')

    def test_no_update_or_release_link_points_at_the_upstream_repository(self):
        for path in ['package.json', 'plugin.json', '.playhub-release.json', 'main.py', 'provider_search.py',
                     '.github/workflows/release.yml', '.github/workflows/pre-release.yml']:
            self.assertNotIn('LoZazaMastro/Playhub-Artworks', text(path), path)
            self.assertNotIn('Playhub-Artworks', text(path).replace('logs/Playhub-Artworks', ''), path)

    def test_shown_name_is_armory(self):
        for path in sorted((ROOT / 'src').rglob('*')):
            if path.is_file() and path.suffix in ('.ts', '.tsx', '.json'):
                source = path.read_text(encoding='utf-8')
                if path.suffix != '.json':
                    # Comments may name the upstream plugin; strings shown to the user may not.
                    source = '\n'.join(re.findall(r'[\'"`>]Playhub Artworks[^\n]*', source))
                self.assertNotIn('Playhub Artworks', source, str(path.relative_to(ROOT)))
        self.assertIn('>Armory</div>', text('src/index.tsx'))

    def test_licence_and_credits_are_kept(self):
        self.assertIn('GNU GENERAL PUBLIC LICENSE', text('LICENSE'))
        self.assertIn('Version 3', text('LICENSE'))
        notice = text('NOTICE.md')
        self.assertIn('Copyright (c) 2026 Andrea Sgarro (LoZazaMastro)', notice)
        self.assertIn('decky-steamgriddb', notice)
        readme = text('README.md')
        self.assertTrue(re.search(r'Playhub Artworks.*LoZazaMastro', readme, re.S))
        self.assertIn('GPL-3.0', readme)


    def test_release_workflow_matches_the_packager(self):
        # The Eternal release workflow's Package step; Core installs Eternal-Armory-X.Y.Z.zip + .sha256
        # with a single eternal-armory folder (Core docs/eternal/PLUGIN-UPDATES.md).
        workflow = text('.github/workflows/eternal-release.yml')
        self.assertIn('python tools/package-release.py --output-dir release --notes release/RELEASE_NOTES.md', workflow)
        self.assertIn('release/Eternal-Armory-$VERSION.zip.sha256', workflow)
        spec = importlib.util.spec_from_file_location('package_release', ROOT / 'tools' / 'package-release.py')
        packager = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(packager)
        self.assertEqual(packager.TOP_FOLDER, 'eternal-armory')
        version = json.loads(text('package.json'))['version']
        notes = packager.release_notes(version)
        self.assertTrue(notes.strip())
        self.assertNotRegex(notes, r'(?m)^\d+\.\d+\.\d+\s*$', 'only this version\'s entry')
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / f'Eternal-Armory-{version}.zip'
            target.write_bytes(b'zip')
            checksum = packager.write_checksum(target)
            self.assertEqual(checksum.name, f'Eternal-Armory-{version}.zip.sha256')
            self.assertEqual(checksum.read_text(encoding='utf-8'),
                             f'{hashlib.sha256(b"zip").hexdigest()}  {target.name}\n')


if __name__ == '__main__':
    unittest.main()
