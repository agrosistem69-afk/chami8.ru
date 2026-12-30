"""Generate Fu's HTML library and the home page card in the Pages staging directory."""
import datetime
import hashlib
import html
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

ORIGIN = "https://chami8.ru"
TAGS = ("tea", "dream", "love", "life", "friends")
LANGS = ("ru", "en", "es", "ky", "uz")
LANG_LABELS = {"ru": "RU", "en": "EN", "es": "ES", "ky": "KY", "uz": "UZ"}

def esc(s):
    return html.escape(str(s), quote=True)

def safe_json(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")

def url(lang, tag=None):
    return "/wisdoms/" + (lang + "/" if lang != "ru" else "") + (tag + "/" if tag else "")

def tag_of(item):
    return "tea" if item["tag"] == "both" else item["tag"]

def item_url(lang, item):
    return url(lang, tag_of(item)) + "#w-" + str(item["id"])

def belongs(item, tag):
    return item["tag"] == tag or item["tag"] == "both" and tag in ("tea", "dream")

def card(item, lang, labels, heading="h2", anchor=True):
    ident = item["id"]
    source = item.get("source") or ""
    parts = urlsplit(source)
    source_link = (f'<a class="fl-source" href="{esc(source)}" target="_blank" rel="noopener noreferrer">{esc(labels["source"])} ↗</a>'
                   if parts.scheme == "https" and parts.netloc else "")
    item_link = item_url(lang, item)
    return f"""<article class="fl-card" {'id="w-' + str(ident) + '"' if anchor else ''} data-wid="{ident}" data-tag="{esc(tag_of(item))}">
  <{heading} class="fl-small-title"><a class="fl-permalink" href="{item_link}">{esc(labels["wisdom"])} №{ident} · {esc(labels[tag_of(item)])}</a></{heading}>
  <p class="fl-quote">{esc(item["t"][lang])}</p>
  <p class="fl-attribution">{esc(item["s"][lang])}</p>
  <div class="fl-actions">{source_link}<button type="button" data-action="share" hidden>{esc(labels["share"])}</button><button type="button" data-action="card" hidden>{esc(labels["card"])}</button></div>
</article>"""

def topic_nav(lang, tag, labels, items):
    all_current = ' aria-current="page"' if not tag else ""
    links = [f'<a class="fl-chip" href="{url(lang)}"{all_current}>{esc(labels["themes"])}</a>']
    for topic in TAGS:
        current = ' aria-current="page"' if tag == topic else ""
        count = sum(belongs(i, topic) for i in items)
        links.append(f'<a class="fl-chip" href="{url(lang, topic)}"{current}>{esc(labels[topic])} <span>{count}</span></a>')
    return '<nav class="fl-chips" aria-label="' + esc(labels["themes"]) + '">' + "".join(links) + "</nav>"

def page(lang, tag, items, labels, updated, daily, metrika):
    path = url(lang, tag)
    title = labels["khayyam"] + " · " + labels[tag] if tag else labels["library"] + " · " + labels["khayyam"]
    desc = (labels[tag] + ". " if tag else "") + labels["intro"]
    alternates = "".join(f'<link rel="alternate" hreflang="{l}" href="{ORIGIN + url(l, tag)}">\n' for l in LANGS)
    alternates += f'<link rel="alternate" hreflang="x-default" href="{ORIGIN + url("ru", tag)}">\n'
    switches = "".join(f'<a href="{url(l, tag)}" hreflang="{l}" lang="{l}"' + (' aria-current="page"' if l == lang else '') + f'>{LANG_LABELS[l]}</a>' for l in LANGS)
    selected = [i for i in items if belongs(i, tag)] if tag else items[:8]
    cards = "\n".join(card(i, lang, labels) for i in selected)
    daily_html = "" if tag else f'<section class="fl-feature"><div class="fl-feature-label"><span>{esc(labels["day"])}</span><time datetime="{updated}">{updated}</time></div>{card(daily, lang, labels, anchor=False)}</section>'
    state = safe_json({"lang": lang, "tag": tag, "labels": labels, "updated": updated})
    return f"""<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)} | Ча Ми</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{ORIGIN + path}">
{alternates}<meta property="og:type" content="website">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}"><meta property="og:url" content="{ORIGIN + path}">
<meta property="og:image" content="{ORIGIN}/articles/img/photos/skala-pialy-nastoj.webp">
<link rel="stylesheet" href="/wisdoms/library.css?v=1">
{metrika}
<script type="application/json" id="fl-state">{state}</script>
<script src="/wisdoms/library.js?v=1" defer></script>
</head>
<body class="fl-page">
<header class="fl-header"><div class="fl-wrap fl-header-inner">
<a class="fl-brand" href="/"><span class="fl-seal" aria-hidden="true">茶蜜</span><span>Ча Ми</span></a>
<nav class="fl-shop"><a href="/#tea">{esc(labels["shopTea"])}</a><a href="/#honey">{esc(labels["shopHoney"])}</a><a href="{url(lang)}">{esc(labels["library"])}</a></nav>
<nav class="fl-langs" aria-label="Language">{switches}</nav></div></header>
<main class="fl-wrap fl-main">
<div class="fl-hero"><div><a class="fl-back" href="/">{esc(labels["home"])}</a>
<p class="fl-kicker">{esc(labels["count"])} · {len(items)}</p>
<h1>{esc(title)}</h1><p class="fl-intro">{esc(desc)}</p>
<a class="fl-button fl-primary" href="{path}?random=1" data-random>{esc(labels["random"])}</a></div>
<img class="fl-mascot" src="/wisdoms/fu.svg" alt="Fu" width="150" height="180"></div>
{topic_nav(lang, tag, labels, items)}
{daily_html}
<section class="fl-list-section">
<div class="fl-list-head"><h2>{esc(labels[tag] if tag else labels["latest"])}</h2><div class="fl-search" hidden><label for="fl-query">{esc(labels["search"])}</label><input id="fl-query" type="search" autocomplete="off" placeholder="{esc(labels["search"])}"></div></div>
<p id="fl-search-status" class="fl-feedback" aria-live="polite"></p>
<div class="fl-grid" id="fl-entries">{cards}</div>
</section>
<p class="fl-note">{esc(labels["disclaimer"])}</p>
</main>
<footer class="fl-footer"><div class="fl-wrap">茶蜜 · <a href="/">{esc(labels["home"])}</a> · <a href="/#tea">{esc(labels["shopTea"])}</a> · <a href="/#honey">{esc(labels["shopHoney"])}</a></div></footer>
<p class="fl-toast" id="fl-toast" role="status" hidden></p>
</body></html>"""

def generate(out):
    root = Path(out)
    data = json.loads((root / "wisdoms.json").read_text(encoding="utf-8"))
    labels = json.loads((root / "wisdoms" / "locale.json").read_text(encoding="utf-8"))
    items = sorted(data["items"], key=lambda i: i["id"], reverse=True)
    if not items or len({i["id"] for i in items}) != len(items):
        raise ValueError("Invalid or duplicate wisdom IDs")
    updated = datetime.date.fromisoformat(data["updated"])
    date = updated.isoformat()
    # Stable for all visitors and all five languages for each published collection.
    daily = items[int(hashlib.sha256(date.encode()).hexdigest(), 16) % len(items)]
    homepage = root / "index.html"
    home = homepage.read_text(encoding="utf-8")
    metrika_match = re.search(r"<!-- Yandex\.Metrika counter -->.*?<!-- /Yandex\.Metrika counter -->", home, re.S)
    metrika = metrika_match.group(0) if metrika_match else ""
    result = []
    for lang in LANGS:
        for tag in (None, *TAGS):
            path = url(lang, tag)
            target = root / path.strip("/") / "index.html"
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(page(lang, tag, items, labels[lang], date, daily, metrika), encoding="utf-8")
            result.append((ORIGIN + path, updated))
    # The home page is modified only in the staging copy; no changes to shop code.
    ru = labels["ru"]
    home_card = f"""<section class="sec fl-home" id="fu-day"><div class="wrap"><div class="fl-home-card">
<div class="fl-home-art"><img src="/wisdoms/fu.svg" width="110" height="132" alt="Fu"></div>
<div class="fl-home-copy"><p class="fl-kicker" data-fl-label="pause">{esc(ru["pause"])}</p>
<h2 data-fl-label="day">{esc(ru["day"])}</h2><p class="fl-home-count"><time datetime="{date}">{date}</time> · <span data-fl-label="count">{esc(ru["count"])}</span> {len(items)}</p>
<p class="fl-quote" data-fl-daily-text>{esc(daily["t"]["ru"])}</p><p class="fl-attribution" data-fl-daily-source>{esc(daily["s"]["ru"])}</p>
<p class="fl-home-count" data-fl-label="disputed">{esc(ru["disputed"])}</p>\n<div class="fl-home-links"><a class="btn btn-red" href="{url("ru")}" data-fl-library data-fl-label="open">{esc(ru["open"])}</a>
<a class="btn btn-ghost" href="{url("ru")}?random=1" data-fl-random data-fl-label="random">{esc(ru["random"])}</a></div></div></div></div></section>
<script type="application/json" id="fl-home-state">{safe_json({"labels": labels, "daily": daily})}</script>"""
    insertion = '<section class="sec" id="faq">' if '<section class="sec" id="faq">' in home else "</main>"
    if insertion not in home or "</head>" not in home:
        raise ValueError("Missing main or head markup")
    home = home.replace("fu.js?v=9", "fu.js?v=10", 1)
    home = home.replace("</head>", '<link rel="stylesheet" href="/wisdoms/library.css?v=1">\n<script src="/wisdoms/library.js?v=1" defer></script>\n</head>', 1)
    home = home.replace(insertion, home_card + "\n" + insertion, 1)
    home = home.replace('data-i18n="navBlog">Статьи</a>', 'data-i18n="navBlog">Статьи</a><a href="/wisdoms/" data-fl-library data-fl-label="nav">Мудрости Фу</a>', 1)
    homepage.write_text(home, encoding="utf-8")
    print(f"Fu library: {len(items)} wisdoms; {len(result)} HTML pages")
    return result
