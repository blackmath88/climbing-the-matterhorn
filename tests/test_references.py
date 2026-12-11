from copy import deepcopy
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from references import load_catalog, select_entries, validate_catalog


class ReferenceCatalog(unittest.TestCase):
    def setUp(self):
        self.catalog = load_catalog(ROOT)

    def test_checked_in_catalog_is_valid(self):
        self.assertEqual(validate_catalog(self.catalog), [])
        self.assertGreaterEqual(len(self.catalog['entries']), 10)

    def test_exact_tag_and_text_search_do_not_choose_architecture(self):
        ids = {entry['id'] for entry in select_entries(self.catalog, tag='foldkit')}
        self.assertIn('foldkit', ids)
        self.assertIn('hazel', ids)
        self.assertNotIn('tanstack-start', ids)
        self.assertEqual([e['id'] for e in select_entries(self.catalog, query='nonexistent-label')], [])

    def test_duplicate_ids_and_untrusted_url_are_rejected(self):
        modified = deepcopy(self.catalog)
        modified['entries'][1]['id'] = modified['entries'][0]['id']
        modified['entries'][1]['url'] = 'https://person:secret@github.com/example'
        errors = validate_catalog(modified)
        self.assertTrue(any('duplicate id' in e for e in errors))
        self.assertTrue(any('embedded credentials' in e for e in errors))

    def test_missing_caution_or_invalid_tags_are_rejected(self):
        modified = deepcopy(self.catalog)
        modified['entries'][0]['avoid_when'] = ''
        modified['entries'][0]['tags'] = ['Effect', 'Effect']
        errors = validate_catalog(modified)
        self.assertTrue(any('missing avoid_when' in e for e in errors))
        self.assertTrue(any('tags must be' in e for e in errors))

    def test_schema_and_date_are_checked(self):
        modified = deepcopy(self.catalog)
        modified['schema'] = 'unknown'
        modified['reviewed_on'] = '2026-99-99'
        errors = validate_catalog(modified)
        self.assertTrue(any('schema' in e for e in errors))
        self.assertTrue(any('reviewed_on' in e for e in errors))

    def test_bad_json_types_report_errors_instead_of_crashing(self):
        modified = deepcopy(self.catalog)
        modified['entries'][0]['kind'] = {'unexpected': 'object'}
        modified['entries'][0]['authority'] = []
        modified['entries'][0]['url'] = 'https://[not-a-host/path'
        errors = validate_catalog(modified)
        self.assertTrue(any('unknown kind' in e for e in errors))
        self.assertTrue(any('unknown authority' in e for e in errors))
        self.assertTrue(any('HTTPS URL' in e for e in errors))

if __name__ == '__main__':
    unittest.main()
