"""Run with python3 tools/test_moto_switch.py. No network or writes."""
from copy import deepcopy
import unittest
from xml.etree import ElementTree as ET

import sync_moto_feed as feed


class LegacyMoto(unittest.TestCase):
    def setUp(self):
        self.current = feed.DEST.read_bytes()
        self.source = ET.fromstring(self.current)
        self.source.find("channel").find(feed.SELF).set("href", feed.SITE + "feed.xml")

    def render(self, previous=None):
        data = ET.tostring(self.source, encoding="utf-8", xml_declaration=True)
        return feed.mirror(data, self.current if previous is None else previous)

    def test_published_ids_and_routes(self):
        self.assertEqual(self.render(), self.current)
        ids = [item.findtext("guid") for item in self.source.iter("item")]
        routes = ["", "search/", "armory/", "armory/build.html", "armory/held-sambia.html",
                  "rs-taichi-rss017/", "helmet-field-of-view/", "held-camelot/",
                  "triumph-speed-triple-riding-position/", "arai-visor/",
                  "five-rfx1/", "five-stunt-evo-2/"]
        for path in routes[5:]:
            self.assertIn(feed.ORIGIN + path, ids)
        for path in routes:
            name = path if path.endswith(".html") else path + "index.html"
            html = (feed.DEST.parent / name).read_text(encoding="utf-8")
            target = feed.SITE + path
            with self.subTest(route=path):
                self.assertIn(f'rel="canonical" href="{target}"', html)
                self.assertIn("location.replace(", html)
                self.assertIn("location.search + location.hash", html)
                if path == "armory/build.html":
                    self.assertIn("moto.armory.draft.v1:", html)
                    self.assertIn('id="transfer-set"', html)
                else:
                    self.assertIn(f'content="0; url={target}"', html)
                    self.assertIn(f'href="{target}"', html)

    def test_next_article_and_stale_response(self):
        channel = self.source.find("channel")
        future = deepcopy(channel.find("item"))
        for field in ("guid", "link"):
            future.find(field).text = feed.SITE + "test-next-post/"
        channel.insert(5, future)
        updated = self.render()
        self.assertEqual(self.render(updated), updated)
        self.assertEqual(len(ET.fromstring(updated).findall("channel/item")), len(channel) - 5)
        channel.remove(future)
        with self.assertRaises(ValueError):
            self.render(updated)

    def test_reject_invalid_id_date_link_and_markup(self):
        first = self.source.find("channel/item")
        for key, value in [("guid", feed.SITE + "changed-guid/"),
                           ("pubDate", "Wed, 01 Jan 2020 00:00:00 GMT"),
                           ("link", "https://example.org/outside/")]:
            elem = first.find(key)
            original, elem.text = elem.text, value
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.render()
            elem.text = original
        for body in (b"", b"<html>error</html>", b"<rss>"):
            with self.assertRaises((ValueError, ET.ParseError)):
                feed.mirror(body, self.current)


if __name__ == "__main__":
    unittest.main()
