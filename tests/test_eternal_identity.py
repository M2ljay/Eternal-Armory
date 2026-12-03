"""Armory's identity: shown name, install folder, repository, credits."""
import json
import re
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


if __name__ == '__main__':
    unittest.main()
