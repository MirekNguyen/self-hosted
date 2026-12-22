import io
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "charts/bookorbit/files"))
import catalog


class CatalogTests(unittest.TestCase):
    def test_select_texts_and_extract_first_author(self):
        rows = io.StringIO(
            'Text#,Type,Title,Language,Authors\r\n'
            '1,Sound,Recording,en,Reader\r\n'
            '2,Text,,en,Unknown\r\n'
            'bad,Text,Invalid,en,Unknown\r\n'
            '11,Text,"Alice,\r\nillustrated","en, fr","Carroll, Lewis, 1832-1898; Illustrator"\r\n'
        )
        self.assertEqual(list(catalog.books(rows)), [
            {"id": "11", "title": "Alice, illustrated", "author": "Lewis Carroll", "language": "en"},
        ])

    def test_failed_refresh_preserves_previous_catalog(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "books.json"
            output.write_text("previous")
            for remaining in (0, 100):
                response = io.BytesIO(b"Text#,Type,Title,Language,Authors\n11,Text,Alice,en,Carroll\n")
                response.length = remaining
                with patch.object(catalog, "urlopen", return_value=response):
                    with self.assertRaises(ValueError):
                        catalog.refresh(output)
                self.assertEqual(output.read_text(), "previous")


if __name__ == "__main__":
    unittest.main()
