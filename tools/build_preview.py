"""Render the home share card from the published project names and covers.

Optional, separate from the site build. Run after build_catalog.py using
Playwright with Chromium. Change the preview URL in the catalog builder when
publishing a new image so that existing shared links retain their old card.
"""
from html.parser import HTMLParser
from pathlib import Path
import os
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Preview(HTMLParser):
    path = None

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "meta" and attributes.get("property") == "og:image":
            self.path = urlsplit(attributes["content"]).path


def main():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    share = Preview()
    share.feed(html)
    if not share.path or not share.path.startswith("/assets/projects-preview-") or not share.path.endswith(".jpg"):
        raise ValueError("Check the home page preview URL")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        page = browser.new_page(viewport={"width": 1200, "height": 630})
        page.goto((ROOT / "index.html").as_uri())
        # Render the same markup and cover crops with local files, without a server.
        page.set_content(html.replace('="/', '="' + ROOT.as_uri() + '/'))
        page.evaluate("""() => {
          const cards = [...document.querySelectorAll('.project')];
          if (cards.length !== 3) throw Error('Review share card layout for this catalog');
          const title = document.querySelector('#name'), motto = document.querySelector('.motto');
          const grid = document.createElement('div');
          grid.className = 'covers';
          for (const card of cards) {
            card.replaceChildren(card.querySelector('.card-cover'), card.querySelector('h3'));
            grid.append(card);
          }
          document.body.replaceChildren(title, motto, grid);
        }""")
        page.add_style_tag(content="""
          body {display:block; padding:44px 54px; background:var(--paper)}
          #name {font: 94px/1.1 var(--serif); letter-spacing:-.05em}
          .motto {font:italic 34px/1.2 var(--serif);margin:8px 0 38px}
          .covers {display:grid;grid-template-columns:repeat(3,1fr);gap:24px;
            padding-top:30px; border-top:2px solid var(--rule)}
          .project .card-cover {width:100%;aspect-ratio:1.52}
          .project h3 {font: 38px/1.2 var(--serif);letter-spacing:-.045em;margin-top:10px}
        """)
        page.evaluate("Promise.all([...document.images].map(img => img.decode()))")
        if not page.evaluate("""[...document.querySelectorAll('h3')].every(t =>
            t.offsetHeight < 75 && t.getBoundingClientRect().bottom <= 615)"""):
            raise ValueError("Check title wrapping and margins")
        page.screenshot(path=ROOT / share.path.lstrip("/"), type="jpeg", quality=93)
        browser.close()


if __name__ == "__main__":
    main()
