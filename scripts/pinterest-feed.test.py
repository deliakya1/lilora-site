"""Check the Pinterest feed against the files GitHub Pages serves."""
import mimetypes
import unittest
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]


class PinterestFeedTest(unittest.TestCase):
    def required_text(self, parent, tag):
        fields = parent.findall(tag)
        self.assertEqual(len(fields), 1, f"Expected one <{tag}> in <{parent.tag}>")
        value = (fields[0].text or "").strip()
        self.assertTrue(value, f"Empty <{tag}> in <{parent.tag}>")
        return value

    def test_rss_channel_and_unique_pinterest_guide_links(self):
        rss = ElementTree.parse(ROOT / "pinterest-feed.xml").getroot()
        self.assertEqual(rss.tag, "rss")
        self.assertEqual(rss.get("version"), "2.0")
        self.assertEqual(len(rss.findall("channel")), 1)
        channel = rss.find("channel")
        self.required_text(channel, "title")
        self.required_text(channel, "description")
        self.assertEqual(self.required_text(channel, "link"), "https://lilora.app/")

        seen = set()
        for item in channel.findall("item"):
            with self.subTest(guide=item.findtext("guid")):
                self.required_text(item, "title")
                self.required_text(item, "description")
                link = urlsplit(self.required_text(item, "link"))
                self.assertEqual((link.scheme, link.netloc), ("https", "lilora.app"))
                self.assertRegex(link.path, r"^/guides/[a-z0-9-]+/$")
                self.assertTrue((ROOT / link.path.lstrip("/") / "index.html").is_file())
                # The destination can carry attribution. The GUID stays canonical.
                guid = self.required_text(item, "guid")
                self.assertEqual(guid, link._replace(query="", fragment="").geturl())
                self.assertNotIn(guid, seen)
                seen.add(guid)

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
