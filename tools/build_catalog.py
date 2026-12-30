"""Build the public catalog, motorcycle articles, RSS feed and sitemap."""
import json
import re
from collections import defaultdict
from datetime import datetime, timezone
from email.utils import format_datetime
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://rockyversus.github.io/"
SIGNATURE = "vadim.v.stupnikov"
MOTO_FEED = "/moto/feed.xml"
MOTO_ARMORY = "/moto/armory/"
MOTO_CHANNEL = "https://t.me/motorpg"
MAX_PROFILE = "https://max.ru/u/f9LHodD0cOIbhEYvxvJa8rJXdcarjG2_3bxZ1BCzIOcfJnWY7x3UOKe7Xhc"


def project_card(item, articles=()):
    p = {k: escape(v, quote=True) for k, v in item.items() if k != "links"}
    action_url = p.get("action_url", p["url"])
    cover_label = p["action"] if "action_url" in p else f'{p["action"]} — {p["title"]}'
    secondary = ""
    if "secondary_url" in p:
        secondary = f'\n          <a href="{p["secondary_url"]}">{p["secondary_title"]}</a>'
    articles = item.get("links", articles)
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
    page_class = {"/": ' class="home"', "/moto/": ' class="moto-index"'}.get(path, "")
    contact_label = "Telegram"
    feed_link = ""
    if path.startswith("/moto/"):
        contact_label = "Личный Telegram"
        feed_link = f'\n  <link rel="alternate" type="application/rss+xml" title="Мото RPG | R&amp;D" href="{urljoin(SITE, MOTO_FEED)}">'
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
  <link rel="canonical" href="{url}">{feed_link}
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
</head>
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
    <nav aria-label="Связаться с Вадимом"><a href="https://t.me/rocky_versus">{contact_label}</a><a href="mailto:prius@mail.ru">prius@mail.ru</a><a href="{MAX_PROFILE}">MAX</a></nav>
  </div></footer>
</body>
</html>
'''


def home_page(projects, articles=()):
    latest = sorted(articles, key=lambda article: article["date"], reverse=True)[:2]
    cards = "\n".join(
        project_card(project, latest if project["id"] == "moto" else ())
        for project in projects
    )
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


def channel_link(label):
    return f'''<a class="moto-channel" href="{MOTO_CHANNEL}">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M2 10.6 20.6 3c1.2-.5 1.8.1 1.6 1.6l-3 15.1c-.2 1.2-1 1.6-2 1l-6.4-4.8c-.6-.4-.6-.9-.1-1.4l7.2-7c.5-.5.1-.8-.5-.4l-9.6 6.1c-.5.3-1 .4-1.6.2l-4.1-1.3c-1.2-.4-1.2-1 0-1.5Z"/>
            </svg>
            {escape(label)}
          </a>'''


def moto_guide(articles):
    """Compile the selected stories. Telegram history is not fetched during the build."""
    topics = json.loads((ROOT / "content/moto-guide.json").read_text(encoding="utf-8"))
    if not topics:
        return ""
    available = {entry["url"]: entry["body"] for entry in articles}
    seen_topics, seen_links, rows = set(), set(), []

    for topic in topics:
        key = topic["id"]
        if not re.fullmatch(r"[a-z0-9-]+", key) or key in seen_topics or not topic["sources"]:
            raise ValueError(f"Invalid or empty topic {key}")
        seen_topics.add(key)
        links = []
        for source in topic["sources"]:
            sid = source["id"]
            if source["published"] is not True:
                raise ValueError(f"Unpublished source {sid}")
            if type(sid) is int and sid > 0:
                href, kind = f"{MOTO_CHANNEL}/{sid}", "Telegram"
            elif isinstance(sid, str) and re.fullmatch(r"[a-z0-9-]+", sid):
                href, kind = f"/moto/{sid}/", "Статья"
                body = f"content/moto/{sid}.html"
                if available.get(href) != body or not (ROOT / body).read_text(encoding="utf-8").strip():
                    raise ValueError(f"Missing article {sid}")
            else:
                raise ValueError(f"Invalid address for {sid}")
            if href in seen_links or not source["label"].strip():
                raise ValueError(f"Duplicate or unnamed source {sid}")
            seen_links.add(href)
            links.append(f'<a href="{escape(href)}">{kind} · {escape(source["label"])}</a>')
        if any(not topic[field].strip() for field in ("short", "title", "desc")):
            raise ValueError(f"Empty heading or description in {key}")
        rows.append(
            f'        <details id="topic-{key}"><summary>{escape(topic["short"])}</summary>'
            f'<article><h3>{escape(topic["title"])}</h3><p>{escape(topic["desc"])}</p>'
            f'{"".join(links)}</article></details>'
        )
    per_column = (len(rows) + 2) // 3
    columns = "\n".join(
        "      <div>\n" + "\n".join(rows[i:i+per_column]) + "\n      </div>"
        for i in range(0, len(rows), per_column)
    )
    return f'''
    <details id="topics">
      <summary>Избранное по темам</summary>
      <div class="topic-columns">
{columns}
      </div>
      <a class="guide-channel" href="{MOTO_CHANNEL}">Все записи в Telegram</a>
    </details>'''


def moto_page(articles):
    cards = []
    for article in articles:
        a = {k: escape(v) for k, v in article.items()}
        cards.append(f'''      <article class="issue ride-card">
        <a class="issue-cover" href="{a['url']}" aria-label="{a['title']}">
          <img src="{a['image']}" alt="{a['alt']}" width="{a['image_width']}" height="{a['image_height']}">
        </a>
        <div class="issue-copy">
          <time class="meta" datetime="{a['date']}">{a['date_label']}</time>
          <h3><a href="{a['url']}">{a['title']}</a></h3>
          <p class="description">{a['description']}</p>
          <a class="action" href="{a['url']}">Читать статью</a>
        </div>
      </article>''')
    intro = f'''    <div class="ride-intro">
      <a class="back" href="/#projects">Все проекты</a>
      <div class="ride-welcome">
        <div>
          <h1>Мото RPG | R&amp;D</h1>
          <p class="series-lead">Я Вадим. Езжу на Triumph Speed Triple 1050R и собираю экипировку, как персонажа в RPG.</p>
          <p class="ride-questions">Почему в Arai советуют мыть визор шлема за 50 тысяч рублей водой с мягким мылом? И зачем японцы сделали розовые мотокеды на семисантиметровой платформе?</p>
          {channel_link("Читать мотоблог в Telegram")}
          <a class="ride-armory" href="{MOTO_ARMORY}">Заглянуть в мою Оружейную</a>
        </div>
        <img src="{MOTO_ARMORY}starter-triumph.webp" width="810" height="573" alt="Белый Triumph Speed Triple 1050 R с красной рамой" fetchpriority="high">
      </div>
    </div>'''
    stories = '\n'.join(cards)
    return page(
        title="Мото RPG | R&D — мотоблог Вадима Ступникова",
        description="Примерки и поездки на Triumph Speed Triple 1050R. Вадим Ступников о том, как ведёт себя мотоэкипировка за рулём.",
        path="/moto/", preview="/assets/moto-arai.webp", preview_alt="Шлем Arai и два распылителя для ухода за визором.",
        content=intro + moto_guide(articles) + f'''
    <section class="collection" aria-labelledby="rides-title">
      <h2 class="section-title" id="rides-title">Статьи</h2>
      <div class="issues">
{stories}
      </div>
      <a class="ride-feed" href="{MOTO_FEED}">Подписаться по RSS</a>
    </section>''',
    )


def moto_article(article):
    a = {k: escape(v) for k, v in article.items()}
    caption = a["caption"]
    if a.get("armory_url"):
        caption += f'<br><a class="action" href="{a["armory_url"]}">У меня такие же</a>'
    body = (ROOT / article["body"]).read_text(encoding="utf-8").strip()
    return page(
        title=article["title"], description=article["description"], path=article["url"],
        seo_title=article.get("seo_title"), seo_description=article.get("seo_description"),
        preview=article["image"], preview_alt=article["alt"], og_type="article",
        content=f'''    <article class="ride">
      <a class="back" href="/moto/">← Мото RPG | R&amp;D</a>
      <header class="ride-header">
        <div>
          <h1>{a['title']}</h1>
          <p class="ride-byline"><a href="/#about" rel="author">Вадим Ступников</a> · <time datetime="{a['date']}">{a['date_label']}</time></p>
        </div>
        <figure>
          <img src="{a['image']}" alt="{a['alt']}" width="{a['image_width']}" height="{a['image_height']}">
          <figcaption>{caption}</figcaption>
        </figure>
      </header>
      <div class="ride-text">
{body}
        <aside class="ride-invite" aria-label="Мотоблог в Telegram">
          <p>В Telegram я выкладываю фото с примерок и рассказываю, что выяснилось за рулём.</p>
          {channel_link("Подписаться в Telegram")}
        </aside>
        <a class="action" href="/moto/">← Все записи мотоблога</a>
      </div>
    </article>''',
    )


class FirstParagraph(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_paragraph = False
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag == "p" and not self.parts:
            self.in_paragraph = True
        elif tag == "br" and self.in_paragraph:
            self.parts.append(" ")

    def handle_endtag(self, tag):
        if tag == "p":
            self.in_paragraph = False

    def handle_data(self, data):
        if self.in_paragraph:
            self.parts.append(data)


def moto_feed(articles):
    rss = ET.Element("rss", version="2.0", attrib={"xmlns:atom": "http://www.w3.org/2005/Atom"})
    channel = ET.SubElement(rss, "channel")
    ET.SubElement(channel, "title").text = "Мото RPG | R&D"
    ET.SubElement(channel, "link").text = urljoin(SITE, "/moto/")
    ET.SubElement(channel, "description").text = "Мотоблог Вадима Ступникова о поездках и экипировке."
    ET.SubElement(channel, "language").text = "ru"
    ET.SubElement(channel, "atom:link", href=urljoin(SITE, MOTO_FEED), rel="self", type="application/rss+xml")
    for article in sorted(articles, key=lambda entry: entry["date"], reverse=True):
        url = urljoin(SITE, article["url"])
        published = datetime.strptime(article["date"], "%Y-%m-%d").replace(tzinfo=timezone.utc)
        lead = FirstParagraph()
        lead.feed((ROOT / article["body"]).read_text(encoding="utf-8"))
        lead.close()
        item = ET.SubElement(channel, "item")
        ET.SubElement(item, "title").text = article["title"]
        ET.SubElement(item, "link").text = url
        ET.SubElement(item, "guid", isPermaLink="true").text = url
        ET.SubElement(item, "pubDate").text = format_datetime(published, usegmt=True)
        ET.SubElement(item, "description").text = escape("".join(lead.parts).strip() or article["description"], quote=False)
    ET.indent(rss, space="  ")
    return ET.tostring(rss, encoding="utf-8", xml_declaration=True) + b"\n"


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
    (ROOT / "index.html").write_text(home_page(data["projects"], data["moto"]), encoding="utf-8")
    directory = ROOT / "webtoons"
    directory.mkdir(exist_ok=True)
    (directory / "index.html").write_text(webtoons_page(data["webtoons"]), encoding="utf-8")
    directory = ROOT / "moto"
    directory.mkdir(exist_ok=True)
    (directory / "index.html").write_text(moto_page(data["moto"]), encoding="utf-8")
    (ROOT / MOTO_FEED.lstrip("/")).write_bytes(moto_feed(data["moto"]))
    for article in data["moto"]:
        directory = ROOT / article["url"].strip("/")
        directory.mkdir(parents=True, exist_ok=True)
        (directory / "index.html").write_text(moto_article(article), encoding="utf-8")
    local = [item["url"] for item in data["projects"] + data["webtoons"] + data["moto"] if item["url"].startswith("/")]
    dates = {a["url"]: a.get("lastmod", a["date"]) for a in data["moto"]}
    extra_pages = data.get("sitemap_extra", {})
    dates.update(extra_pages)
    urls = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for path in dict.fromkeys(["/", *local, MOTO_ARMORY, *extra_pages]):
        entry = ET.SubElement(urls, "url")
        ET.SubElement(entry, "loc").text = urljoin(SITE, path)
        if dates.get(path):
            ET.SubElement(entry, "lastmod").text = dates[path]
    ET.indent(urls, space="  ")
    (ROOT / "sitemap.xml").write_text(ET.tostring(urls, encoding="unicode") + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
