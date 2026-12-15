"""Armory 1.4.0 on Core's design brief and Core's plugin kit (Core docs/eternal/PLUGIN-KIT.md)."""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'src'
CODE = ('.ts', '.tsx', '.scss')


def sources(suffixes=CODE):
    return [path for path in sorted(SRC.rglob('*')) if path.is_file() and path.suffix in suffixes]


def text(path):
    return Path(path).read_text(encoding='utf-8')


class CoreLookTests(unittest.TestCase):
    def test_no_gold_and_no_old_accent(self):
        for path in sorted(SRC.rglob('*')):
            if path.is_file():
                self.assertNotRegex(text(path), r'(?i)gold', str(path.relative_to(ROOT)))
        old = re.compile(r'(?i)#f6b928|#f2b526|246,\s*185,\s*40|242,\s*181,\s*38|255,\s*183,\s*24|#171717')
        for path in sources():
            self.assertIsNone(old.search(text(path)), str(path.relative_to(ROOT)))

    def test_no_steam_blue(self):
        blue = re.compile(r'(?i)#1a9fff|#1999ff|#67c1f5|#3d9be9|#2c91ff|26,\s*159,\s*255|44,\s*145,\s*255')
        for path in sources():
            self.assertIsNone(blue.search(text(path)), str(path.relative_to(ROOT)))

    def test_no_relational_or_substring_class_selectors(self):
        for path in sources():
            source = text(path)
            self.assertNotIn(':has(', source, str(path.relative_to(ROOT)))
            self.assertNotRegex(source, r'\[class[*^$]=', str(path.relative_to(ROOT)))

    def test_core_colours(self):
        self.assertIn("crimson: '#E0314A'", text(SRC / 'kitAccess.ts'))
        self.assertIn("focusPlate: '#4B545D'", text(SRC / 'kitAccess.ts'))
        scss = text(SRC / 'styles' / 'style.scss')
        self.assertIn('$accent: #E0314A;', scss)
        self.assertIn('$focusPlate: #4B545D;', scss)

    def test_quick_access_is_drawn_with_the_kit(self):
        qam = text(SRC / 'components' / 'qam-contents' / 'QuickAccessSettings.tsx')
        for part in ('<KitStyle />', '<KitSection', '<KitHint', '<KitPlate', '<KitRow', '<KitToggle'):
            self.assertIn(part, qam)
        # Every setting and action is a kit row or toggle; the only own buttons are the source order arrows.
        self.assertEqual(qam.count('<DialogButton'), 2)
        self.assertEqual(qam.count('className="pa-source-move"'), 2)
        for gone in ('<Field', 'pa-choice', 'pa-card', 'pa-danger', 'pa-intro', 'ToggleField'):
            self.assertNotIn(gone, qam)

    def test_every_toast_goes_through_notify(self):
        for path in sources(('.ts', '.tsx')):
            if path.name == 'notify.tsx':
                continue
            self.assertNotRegex(text(path), r'toaster\.toast\(|import\s*\{[^}]*\btoaster\b', str(path.relative_to(ROOT)))
        self.assertIn('kitToast(options)', text(SRC / 'utils' / 'notify.tsx'))

    def test_kit_access_reads_only_published_globals(self):
        access = text(SRC / 'kitAccess.ts')
        self.assertNotRegex(access, r'(?m)^import ')
        self.assertIn('__eternalKit2', access)
        self.assertIn("KIT_SENDER = 'Armory'", access)

    def test_steam_footer_by_class_map(self):
        scroll = text(SRC / 'patches' / 'instantLibraryScroll.ts')
        self.assertIn("sel(footerClasses, 'BasicFooter')", scroll)
        self.assertIn('export const footerClasses', text(SRC / 'static-classes.ts'))

    def test_no_visible_plumbing_in_shown_strings(self):
        for path in sorted((SRC / 'i18n').glob('*.json')):
            for key, value in json.loads(text(path)).items():
                for word in ('Playhub', 'Decky', 'CSS Loader', 'eternal-armory', 'homebrew'):
                    self.assertNotIn(word, value, f'{path.name} {key}')
        defaults = re.compile(r"""\bt\(\s*'[A-Z_0-9]+'\s*,\s*(['"`])(.*?)\1""")
        for path in sources(('.ts', '.tsx')):
            for match in defaults.finditer(text(path)):
                for word in ('Playhub', 'Decky', 'CSS Loader'):
                    self.assertNotIn(word, match.group(2), str(path.relative_to(ROOT)))

    def test_sgdb_failures_say_what_to_do(self):
        sgdb = text(SRC / 'hooks' / 'useSGDB.tsx')
        self.assertIn('export const sgdbStatusMessage', sgdb)
        for key in ('PA_ERROR_SGDB_KEY_REJECTED', 'PA_ERROR_SGDB_BUSY', 'PA_ERROR_SGDB_TROUBLE'):
            self.assertIn(key, sgdb)
            self.assertIn(key, text(SRC / 'utils' / 'i18n.ts'))
            self.assertIn(key, json.loads(text(SRC / 'i18n' / 'strings.json')))


if __name__ == '__main__':
    unittest.main()
