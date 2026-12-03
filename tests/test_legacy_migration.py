"""Copy of the Playhub Artworks folders into Armory's folders (legacy_migration.py)."""
import ast
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import legacy_migration as migration  # noqa: E402


class LegacyMigrationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.home = Path(self.temp.name) / 'homebrew'
        self.new = {kind: self.home / kind / 'eternal-armory' for kind in migration.KINDS}
        self.logs = []

    def tearDown(self):
        self.temp.cleanup()

    def old(self, kind, folder='Playhub-Artworks'):
        return self.home / kind / folder

    def write(self, path, text):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding='utf-8')
        return path

    def seed_old(self, folder='Playhub-Artworks'):
        self.write(self.old('settings', folder) / 'playhub_artworks.json', '{"sgdb_key": "secret"}')
        self.write(self.old('settings', folder) / 'playhub_artworks.json.bak', '{}')
        self.write(self.old('data', folder) / 'perfect_sources' / '42_hero.png', 'hero')
        self.write(self.old('data', folder) / 'derived_cover_backups' / '1' / '42' / 'metadata.json', '{}')
        self.write(self.old('data', folder) / 'automatic_icons' / '1-42-abc.png', 'icon')
        self.write(self.old('data', folder) / 'artwork_transfers' / 'stale.bin', 'temp')
        self.write(self.old('logs', folder) / 'playhub-artworks.jsonl', 'old diagnostic')
        self.write(self.old('logs', folder) / '2026-11-01.log', 'old decky log')

    def run_migration(self, **kwargs):
        return migration.migrate_legacy_folders(
            str(self.new['settings']), str(self.new['data']), str(self.new['logs']),
            log=self.logs.append, **kwargs)

    def marker(self):
        return json.loads((self.new['settings'] / migration.MARKER_NAME).read_text(encoding='utf-8'))

    def old_snapshot(self):
        result = {}
        for kind in migration.KINDS:
            for path in sorted(self.home.joinpath(kind).rglob('*')):
                if path.is_file() and 'eternal-armory' not in path.parts:
                    result[str(path)] = (path.read_bytes(), path.stat().st_mtime)
        return result

    def test_fresh_install_without_old_folders_writes_marker_and_copies_nothing(self):
        summary = self.run_migration()
        self.assertEqual(summary['status'], 'none')
        self.assertEqual(self.marker()['status'], 'none')
        self.assertEqual([p.name for p in self.new['settings'].iterdir()], [migration.MARKER_NAME])
        self.assertFalse(self.new['data'].exists())
        self.assertEqual(self.run_migration()['status'], 'already')

    def test_old_folders_are_copied_once_and_left_untouched(self):
        self.seed_old()
        self.write(self.new['logs'] / 'decky-current.log', 'new decky log')
        before = self.old_snapshot()

        summary = self.run_migration()

        self.assertEqual(summary['status'], 'done')
        self.assertEqual(summary['sources'], {'settings': 'Playhub-Artworks', 'data': 'Playhub-Artworks', 'logs': 'Playhub-Artworks'})
        self.assertEqual((self.new['settings'] / 'playhub_artworks.json').read_text(encoding='utf-8'), '{"sgdb_key": "secret"}')
        self.assertTrue((self.new['settings'] / 'playhub_artworks.json.bak').is_file())
        self.assertEqual((self.new['data'] / 'perfect_sources' / '42_hero.png').read_text(encoding='utf-8'), 'hero')
        self.assertTrue((self.new['data'] / 'derived_cover_backups' / '1' / '42' / 'metadata.json').is_file())
        self.assertTrue((self.new['data'] / 'automatic_icons' / '1-42-abc.png').is_file())
        self.assertFalse((self.new['data'] / 'artwork_transfers').exists())
        self.assertEqual((self.new['logs'] / 'playhub-artworks.jsonl').read_text(encoding='utf-8'), 'old diagnostic')
        self.assertEqual((self.new['logs'] / 'decky-current.log').read_text(encoding='utf-8'), 'new decky log')
        self.assertEqual(self.old_snapshot(), before, 'the old folders must not change')
        self.assertEqual(self.marker()['status'], 'done')
        self.assertEqual(summary['copied'], {'settings': 2, 'data': 3, 'logs': 2})
        self.assertTrue(any('copied settings' in line for line in self.logs))
        self.assertFalse(any('secret' in line for line in self.logs), 'file contents are never logged')
        self.assertEqual(list(self.new['settings'].rglob('*' + migration.TEMP_SUFFIX)), [])

        # Runs once: a later change in the old folder is not copied again.
        self.write(self.old('settings') / 'late.json', '{}')
        self.assertEqual(self.run_migration()['status'], 'already')
        self.assertFalse((self.new['settings'] / 'late.json').exists())

    def test_lowercase_and_spaced_legacy_folder_names_are_found(self):
        for folder in ('playhub-artworks', 'Playhub Artworks'):
            with self.subTest(folder=folder):
                self.tearDown(); self.setUp()
                self.seed_old(folder)
                summary = self.run_migration()
                self.assertEqual(summary['status'], 'done')
                self.assertEqual(summary['sources']['settings'], folder)
                self.assertTrue((self.new['settings'] / 'playhub_artworks.json').is_file())

    def test_both_present_keeps_newer_data(self):
        self.seed_old()
        self.write(self.new['settings'] / 'playhub_artworks.json', '{"sgdb_key": "new"}')
        self.write(self.new['data'] / 'perfect_sources' / '7_hero.png', 'new hero')
        self.write(self.new['logs'] / 'playhub-artworks.jsonl', 'new diagnostic')

        summary = self.run_migration()

        self.assertEqual(summary['status'], 'done')
        self.assertEqual(summary['skipped'], {'settings': 'new folder not empty', 'data': 'new folder not empty'})
        self.assertEqual((self.new['settings'] / 'playhub_artworks.json').read_text(encoding='utf-8'), '{"sgdb_key": "new"}')
        self.assertFalse((self.new['settings'] / 'playhub_artworks.json.bak').exists())
        self.assertFalse((self.new['data'] / 'perfect_sources' / '42_hero.png').exists())
        # Logs merge file by file, never overwriting.
        self.assertEqual((self.new['logs'] / 'playhub-artworks.jsonl').read_text(encoding='utf-8'), 'new diagnostic')
        self.assertTrue((self.new['logs'] / '2026-11-01.log').is_file())

    def test_partial_failure_is_retried_without_overwriting(self):
        self.seed_old()
        calls = []

        def failing_data_copy(source, target, skipped):
            calls.append(Path(source).parent.name)
            if Path(source).parent.name == 'data':
                # A file made it across before the failure, plus a stale temp file.
                self.write(Path(target) / 'perfect_sources' / '42_hero.png', 'hero')
                self.write(Path(target) / 'perfect_sources' / ('x.png' + migration.TEMP_SUFFIX), 'trunc')
                raise OSError('disk full')
            return migration._copy_tree_missing(source, target, skipped)

        summary = self.run_migration(copy_tree=failing_data_copy)
        self.assertEqual(summary['status'], 'partial')
        self.assertEqual(summary['errors'], {'data': 'OSError'})
        self.assertEqual(self.marker()['status'], 'partial')
        self.assertTrue((self.new['settings'] / 'playhub_artworks.json').is_file())
        self.assertTrue((self.new['logs'] / 'playhub-artworks.jsonl').is_file())
        self.assertTrue(any('will retry' in line for line in self.logs))

        # The user changes a setting before the next start: it must survive the retry.
        self.write(self.new['settings'] / 'playhub_artworks.json', '{"sgdb_key": "changed"}')

        summary = self.run_migration()
        self.assertEqual(summary['status'], 'done')
        self.assertEqual(summary['copied'], {'data': 2})  # settings and logs are not repeated
        self.assertEqual((self.new['settings'] / 'playhub_artworks.json').read_text(encoding='utf-8'), '{"sgdb_key": "changed"}')
        self.assertTrue((self.new['data'] / 'automatic_icons' / '1-42-abc.png').is_file())
        self.assertTrue((self.new['data'] / 'derived_cover_backups' / '1' / '42' / 'metadata.json').is_file())
        self.assertEqual(list(self.new['data'].rglob('*' + migration.TEMP_SUFFIX)), [])
        self.assertEqual(self.marker()['status'], 'done')

    def test_unexpected_error_never_raises(self):
        self.seed_old()
        (self.home / 'settings' / 'eternal-armory').parent.mkdir(parents=True, exist_ok=True)
        # A file where the new settings folder should be: the marker cannot be written.
        self.write(self.new['settings'], 'not a folder')
        summary = self.run_migration()
        self.assertIn(summary['status'], ('error', 'partial'))

    @unittest.skipIf(os.name == 'nt', 'symbolic links need privileges on Windows')
    def test_symbolic_links_are_not_followed(self):
        self.seed_old()
        outside = self.write(Path(self.temp.name) / 'outside' / 'private.txt', 'private')
        os.symlink(outside.parent, self.old('data') / 'linked')
        os.symlink(outside, self.old('data') / 'linked.txt')
        self.assertEqual(self.run_migration()['status'], 'done')
        self.assertFalse((self.new['data'] / 'linked').exists())
        self.assertFalse((self.new['data'] / 'linked.txt').exists())

    def test_module_imports_only_the_standard_library(self):
        tree = ast.parse((ROOT / 'legacy_migration.py').read_text(encoding='utf-8'))
        modules = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                modules.update(alias.name.split('.')[0] for alias in node.names)
            elif isinstance(node, ast.ImportFrom) and node.module:
                modules.add(node.module.split('.')[0])
        self.assertLessEqual(modules, {'__future__', 'json', 'os', 'shutil', 'time', 'typing'})


if __name__ == '__main__':
    unittest.main()
