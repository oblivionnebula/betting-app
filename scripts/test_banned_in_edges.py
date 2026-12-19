"""W2l Tester edge cases for football_read.banned_in (same cases as app/test/banned-edges.test.js)."""
import json, os, sys, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import football_read as fr  # noqa: E402

with open(os.path.join(ROOT, "app", "test", "fixtures", "w2l-banned-cases.json")) as f:
    C = json.load(f)


class BannedInEdges(unittest.TestCase):
    def test_real_name_cases(self):
        for t in C["allowed"]:
            self.assertIsNone(fr.banned_in(t, C["real_names"]), repr(t))
        for t in C["caught"]:
            self.assertIsNotNone(fr.banned_in(t, C["real_names"]), repr(t))

    def test_regex_characters_in_names_are_literal(self):
        for t in C["special_allowed"]:
            self.assertIsNone(fr.banned_in(t, C["special_names"]), repr(t))
        for t in C["special_caught"]:
            self.assertIsNotNone(fr.banned_in(t, C["special_names"]), repr(t))

    def test_empty_or_junk_name_lists_exempt_nothing(self):
        for names in ([], (), set(), [None, 5, ""]):
            self.assertEqual(fr.banned_in("Drew Lock starts", names).group(0), "Lock")
            self.assertEqual(fr.banned_in("guaranteed", names).group(0), "guaranteed")


if __name__ == "__main__":
    unittest.main()
