"""Mirror the published Moto RPG RSS for readers still using the portfolio URL."""
import argparse
from email.utils import parsedate_to_datetime
from pathlib import Path
import re
from xml.etree import ElementTree as ET

SITE = "https://motorpg.github.io/"
ORIGIN = "https://rockyversus.github.io/moto/"
DEST = Path(__file__).resolve().parents[1] / "moto" / "feed.xml"
ATOM = "http://www.w3.org/2005/Atom"
SELF = "{" + ATOM + "}link"
ET.register_namespace("atom", ATOM)


def require(ok, note):
    if not ok:
        raise ValueError(note)


def read_feed(raw, source, *, initial=False):
    require(0 < len(raw) <= 2_000_000 and b"<!" not in raw, "Unexpected XML size or markup")
    rss = ET.fromstring(raw.decode("utf-8"))
    require(rss.tag == "rss" and rss.attrib == {"version": "2.0"} and len(rss) == 1, "Expected RSS 2.0")
    ch = rss.find("channel")
    require(ch is not None and not ch.attrib and ch.findtext("title") == "Мото RPG | R&D", "Wrong feed")
    require(ch.findtext("link") in ([SITE, ORIGIN] if initial else [SITE]), "Channel link")
    require([n.tag for n in ch[:5]] == ["title", "link", "description", "language", SELF], "Channel format")
    require(ch.find(SELF).attrib == {"href":source, "rel":"self", "type":"application/rss+xml"}, "Wrong self URL")
    require(all(not len(n) and (n.tag == SELF or not n.attrib) for n in ch[:5]), "Embedded content")
    entries = {}
    links = set()
    for item in ch[5:]:
        require(item.tag == "item" and not item.attrib, "Unexpected channel extension")
        require([n.tag for n in item] == ["title", "link", "guid", "pubDate", "description"], "Wrong item format")
        require(all(not len(n) and (n.text or "").strip() and
                    n.attrib == ({"isPermaLink":"true"} if n.tag == "guid" else {}) for n in item), "Invalid fields")
        guid, url, date = [item.findtext(t) for t in ("guid", "link", "pubDate")]
        require(guid not in entries and url not in links, "Duplicate ID or link")
        require(any(guid.startswith(host) and re.fullmatch("[a-z0-9-]+/", guid[len(host):])
                    for host in (SITE, ORIGIN)), "Unrecognized GUID")
        expected = ORIGIN if initial and ch.findtext("link") == ORIGIN else SITE
        require(url.startswith(expected) and re.fullmatch("[a-z0-9-]+/", url[len(expected):]), "Unexpected article URL")
        require(parsedate_to_datetime(date).tzinfo is not None, "Missing publication timezone")
        entries[guid] = date
        links.add(url)
    require(entries, "No items")
    return rss, entries


def mirror(incoming, previous):
    rss, entries = read_feed(incoming, SITE + "feed.xml")
    _, published = read_feed(previous, ORIGIN + "feed.xml", initial=True)
    # Keep the last good file if a response is incomplete or changes a published identity.
    require(all(entries.get(key) == day for key, day in published.items()), "An existing GUID or date changed")
    rss.find("channel").find(SELF).set("href", ORIGIN + "feed.xml")
    ET.indent(rss, space="  ")
    return ET.tostring(rss, encoding="utf-8", xml_declaration=True) + b"\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    before = DEST.read_bytes()
    updated = mirror(args.source.read_bytes(), before)
    if before == updated:
        print("The legacy RSS is current.")
        return
    temp = DEST.with_suffix(".xml.tmp")
    temp.write_bytes(updated)
    temp.replace(DEST)
    print("Updated moto/feed.xml")


if __name__ == "__main__":
    main()
