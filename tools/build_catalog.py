"""Build the portfolio, webtoons and sitemap. The legacy moto routes and RSS are independent."""
import json
import re
from collections import defaultdict
from html import escape
from pathlib import Path
from urllib.parse import urljoin
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://rockyversus.github.io/"
SIGNATURE = "vadim.v.stupnikov"
MAX_PROFILE = "https://max.ru/u/f9LHodD0cOIbhEYvxvJa8rJXdcarjG2_3bxZ1BCzIOcfJnWY7x3UOKe7Xhc"


def project_card(item):
    p = {k: escape(v, quote=True) for k, v in item.items() if k != "links"}
    action_url = p.get("action_url", p["url"])
    cover_label = p["action"] if "action_url" in p else f'{p["action"]} — {p["title"]}'
    secondary = ""
    if "secondary_url" in p:
        secondary = f'\n          <a href="{p["secondary_url"]}">{p["secondary_title"]}</a>'
    articles = item.get("links", ())
    article_list = ""
    if articles:
        links = "\n".join(
            f'            <li><a href="{escape(a["url"])}">{escape(a.get("short_title", a["title"]))}</a></li>'
            for a in articles
        )
        label = p.get("links_label", "Статьи мотоблога")
        article_list = f'\n          <ul class="project-articles" aria-label="{label}">\n{links}\n          </ul>'
    return f'''      <article id="{p['id']}" class="project">
        <a class="card-cover" href="{action_url}" aria-label="{cover_label}">
          <img src="{p['image']}" alt="{p['alt']}" width="640" height="400">
        </a>
        <div class="project-copy">
          <p class="meta">{p['format']}</p>
          <h3><a href="{p['url']}">{p['title']}</a></h3>
          <p class="description">{p['description']}</p>{article_list}
          <a class="action" href="{action_url}">{p['action']}</a>{secondary}
        </div>
      </article>'''


def workshop_section(workshop, issue):
    anchor = escape(workshop["id"], quote=True)
    stages = []
    for stage in workshop["stages"]:
        s = {k: escape(v, quote=True) for k, v in stage.items()}
        stages.append(f'''          <figure>
            <img src="{s['image']}" alt="{s['alt']}" loading="lazy" decoding="async">
            <figcaption><strong>{s['title']}</strong><p>{s['description']}</p></figcaption>
          </figure>''')
    figures = "\n".join(stages)
    return f'''      <section class="workshop" id="{anchor}" aria-labelledby="{anchor}-title">
        <h3 id="{anchor}-title">{escape(workshop['title'])}</h3>
        <p class="meta">Из сценария</p>
        <blockquote>«{escape(workshop['script'])}»</blockquote>
        <div class="workshop-stages">
{figures}
        </div>
        <a class="action" href="{issue['url']}">Читать «{issue['title']}»</a>
      </section>'''


def webtoon_card(item):
    w = {k: escape(v, quote=True) for k, v in item.items() if k != "workshop"}
    workshop = "\n" + workshop_section(item["workshop"], w) if "workshop" in item else ""
    return f'''      <article class="issue">
        <a class="issue-cover" href="{w['url']}" aria-label="{w['action']} «{w['title']}»">
          <img src="{w['image']}" width="620" height="245" alt="{w['alt']}">
        </a>
        <div class="issue-copy">
          <p class="meta">{w['byline']} <span>·</span> {w['details']}</p>
          <h3>{w['title']}</h3>
          <p class="description">{w['description']}</p>
          <a class="action" href="{w['url']}">{w['action']}</a>
        </div>
      </article>{workshop}'''


def page(*, title, description, path, preview, preview_alt, content, og_type="website",
         seo_title=None, seo_description=None):
    url = urljoin(SITE, path)
    bookmark = '  <script defer src="/kiselev-place.js"></script>\n' if path == "/" else ""
    page_class = ' class="home"' if path == "/" else ""
    return f'''<!doctype html>
<html lang="ru"{page_class}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#f7f5ee">
  <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48 64x64">
  <link rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
  <title>{escape(seo_title or title)}</title>
  <meta name="description" content="{escape(seo_description or description)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="{url}">
  <link rel="stylesheet" href="/styles.css">
  <meta property="og:type" content="{og_type}">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:url" content="{url}">
  <meta property="og:title" content="{escape(title)}">
  <meta property="og:description" content="{escape(description)}">
  <meta property="og:image" content="{urljoin(SITE, preview)}">
  <meta property="og:image:alt" content="{escape(preview_alt)}">
  <meta name="twitter:card" content="summary_large_image">
  <script defer src="/assets/site-analytics.js"></script>
{bookmark}</head>
<body>
  <a class="skip" href="#main">Перейти к содержанию</a>
  <header class="mast"><div class="shell bar">
    <a class="brand" href="/" aria-label="{SIGNATURE} — на главную"><span class="monogram" aria-hidden="true">ВС</span> {SIGNATURE}</a>
    <nav aria-label="Навигация сайта"><a href="/#projects">Проекты</a><a href="#contacts">Контакты</a></nav>
  </div></header>
  <main class="shell" id="main">
{content}
  </main>
  <footer id="contacts"><div class="shell footer">
    <div><h2>Контакты</h2><p>Вадим Ступников</p></div>
    <nav aria-label="Связаться с Вадимом"><a href="https://t.me/rocky_versus">Telegram</a><a href="mailto:prius@mail.ru">prius@mail.ru</a><a href="{MAX_PROFILE}">MAX</a></nav>
  </div></footer>
</body>
</html>
'''


def home_page(projects):
    cards = "\n".join(project_card(project) for project in projects)
    shortcuts = " ".join(
        f'<a href="{escape(p["url"])}">{escape(p.get("short_title", p["title"]))}</a>'
        for p in projects
    )
    return page(
        title="Вадим Ступников — личные проекты",
        description="Геометрия Киселёва в новой вёрстке, авторская серия вебтунов «Книги в кадрах» и мотоблог «Мото RPG | R&D». Личные проекты Вадима Ступникова.",
        path="/", preview="/assets/projects-preview-20261218.jpg",
        preview_alt="Вадим Ступников. Геометрия Киселёва, Книги в кадрах и Мото RPG | R&D.",
        content=f'''    <section class="intro" id="about" aria-labelledby="name">
      <h1 id="name">Вадим <em>Ступников</em></h1>
      <p class="motto">Умный, красивый, скромный</p>
    </section>
    <section id="projects" class="collection" aria-labelledby="projects-title">
      <h2 id="projects-title" class="section-title">Проекты</h2>
      <nav class="shortcuts" aria-label="Быстрый переход к проекту">{shortcuts}</nav>
      <div class="project-grid">
{cards}
      </div>
    </section>''',
    )


def webtoons_page(webtoons):
    groups = defaultdict(list)
    for item in webtoons:
        groups[item["series"]].append(webtoon_card(item))
    series = []
    for name, cards in groups.items():
        issues = "\n".join(cards)
        series.append(f'''    <section class="collection">
      <h2 class="section-title">{escape(name)}</h2>
      <div class="issues">
{issues}
      </div>
    </section>''')
    return page(
        title="Книги в кадрах — авторские вебтуны Вадима Ступникова",
        description="«Книги в кадрах» — серия авторских вебтунов Вадима Ступникова. Первый выпуск — «Заколдованное место» по повести Николая Гоголя.",
        path="/webtoons/", preview="/assets/gogol-beta-27c2a67572474b29-preview.jpg",
        preview_alt="Два уголька в печи похожи на глаза. Первый кадр вебтуна по Гоголю.",
        content='''    <div class="intro series-intro">
      <a class="back" href="/#projects">Все проекты Вадима Ступникова</a>
      <h1>Книги в кадрах</h1>
      <p class="series-lead">«Говорите, нечистую силу можно перехитрить?» — с этих слов Фомы начинается первый выпуск.</p>
    </div>\n''' + "\n".join(series),
    )


def prepare_readers(reader_seo):
    # Reader HTML is copied from the webtoon source. Keep its standalone/offline
    # behavior, but restore public search metadata and the local consent loader.
    tag = '  <script>if(location.origin==="https://rockyversus.github.io"){const s=document.createElement("script");s.src="/assets/site-analytics.js";s.async=true;document.head.appendChild(s);}</script>\n'
    for name in ("gogol.html", "gogol-en.html"):
        reader = ROOT / name
        original = reader.read_text(encoding="utf-8")
        html = original
        if name in reader_seo:
            head, end, body = html.partition("</head>")
            if not end:
                raise ValueError(f"Missing head in {name}")
            meta = reader_seo[name]
            head, title_count = re.subn(r"<title>.*?</title>",
                                        lambda _: f"<title>{escape(meta['title'])}</title>",
                                        head, flags=re.DOTALL)
            head, desc_count = re.subn(r'<meta name="description" content="[^"]*">',
                                       lambda _: f'<meta name="description" content="{escape(meta["description"])}">',
                                       head)
            if title_count != 1 or desc_count != 1:
                raise ValueError(f"Unexpected search metadata in {name}")
            html = head + end + body
        if "/assets/site-analytics.js" not in html:
            assert html.count("</head>") == 1
            html = html.replace("</head>", tag + "</head>", 1)
        if html != original:
            reader.write_text(html, encoding="utf-8")


def main():
    data = json.loads((ROOT / "content/catalog.json").read_text(encoding="utf-8"))
    prepare_readers(data.get("reader_seo", {}))
    (ROOT / "index.html").write_text(home_page(data["projects"]), encoding="utf-8")
    directory = ROOT / "webtoons"
    directory.mkdir(exist_ok=True)
    (directory / "index.html").write_text(webtoons_page(data["webtoons"]), encoding="utf-8")
    local = [item["url"] for item in data["projects"] + data["webtoons"] if item["url"].startswith("/")]
    dates = data.get("sitemap_extra", {})
    urls = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for path in dict.fromkeys(["/", *local, *dates]):
        if path.startswith("/moto/"):
            raise ValueError("Moved motorcycle pages belong in the motorpg.github.io sitemap")
        entry = ET.SubElement(urls, "url")
        ET.SubElement(entry, "loc").text = urljoin(SITE, path)
        if dates.get(path):
            ET.SubElement(entry, "lastmod").text = dates[path]
    ET.indent(urls, space="  ")
    (ROOT / "sitemap.xml").write_text(ET.tostring(urls, encoding="unicode") + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
