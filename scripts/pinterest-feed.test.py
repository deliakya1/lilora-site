"""Check the Pinterest feed against the files GitHub Pages serves."""
import mimetypes
import unittest
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]


class PinterestFeedTest(unittest.TestCase):
    def test_each_pin_has_one_image_in_both_rss_formats(self):
        items = ElementTree.parse(ROOT / "pinterest-feed.xml").findall("./channel/item")
        self.assertTrue(items)
        for item in items:
            with self.subTest(guide=item.findtext("guid")):
                enclosures = item.findall("enclosure")
                media = item.findall("{http://search.yahoo.com/mrss/}content")
                self.assertEqual(len(enclosures), 1)
                self.assertEqual(len(media), 1)
                image = enclosures[0].attrib
                self.assertEqual(image["url"], media[0].get("url"))
                self.assertEqual(image["type"], media[0].get("type"))
                self.assertEqual(media[0].get("medium"), "image")
                url = urlsplit(image["url"])
                self.assertEqual((url.scheme, url.netloc), ("https", "lilora.app"))
                path = ROOT / url.path.lstrip("/")
                self.assertTrue(path.resolve().is_relative_to(ROOT) and path.is_file())
                self.assertTrue(image["type"].startswith("image/"))
                self.assertEqual(image["type"], mimetypes.guess_type(url.path)[0])
                self.assertGreater(path.stat().st_size, 0)
                self.assertEqual(image["length"], str(path.stat().st_size))


if __name__ == "__main__":
    unittest.main()
