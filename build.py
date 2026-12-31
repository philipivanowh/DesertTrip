"""Builds the website into the folder "abrid-n-tilili-online", ready to upload.

Run it after any change:   python build.py

Words        pages/*.html   English is between the tags, French is in data-fr="..." on the same tag.
             **like this**  highlights the most important words.
Contact      the CONTACT lines just below: change them here once and every page follows.
"""
import html, re, shutil
from pathlib import Path

CONTACT = {
    "whatsapp": "212679916910",
    "phone": "+212 679 916 910",
    "email": "bouzgareneh@gmail.com",
    "instagram": "https://www.instagram.com/Sahraoui.Project",
    "facebook": "https://www.facebook.com/Sahraoui.Project",
}
URL = "https://philipivanowh.github.io/DesertTrip"
TABS = [
    ("index", "Home", "Accueil"),
    ("experience", "The experience", "L'expérience"),
    ("programme", "Programme", "Programme"),
    ("about", "About", "À propos"),
    ("gallery", "Gallery", "Galerie"),
    ("faq", "FAQ", "FAQ"),
    ("contact", "Contact", "Contact"),
]

HERE = Path(__file__).parent
OUT = HERE / "abrid-n-tilili-online"
NBSP = "\u00a0"

ENDING = """<div class="tiles" aria-hidden="true"></div>
<section class="ending">
  <canvas class="stars" aria-hidden="true"></canvas>
  <div class="ending-text">
    <h2 data-fr="Prêt à marcher ?">Ready to walk?</h2>
    <p class="big" data-fr="Les groupes restent petits, **12 personnes au maximum**. Dites-nous quand vous aimeriez venir.">Groups stay small, with **12 people at most**. Tell us when you would like to come.</p>
    <div class="actions"><a class="btn" href="booking.html" data-fr="Demander une place">Ask for a place</a> <a class="btn line" href="contact.html" data-fr="Poser une question">Ask a question</a></div>
  </div>
  <div class="ridge r1" aria-hidden="true"></div><div class="ridge r2" aria-hidden="true"></div><div class="ridge r3" aria-hidden="true"></div>
</section>"""


def french(match):
    v = match.group(2)
    v = re.sub(r"(\d) h\b( \d)?", lambda k: k[1] + NBSP + "h" + (NBSP + k[2][1:] if k[2] else ""), v)
    v = re.sub(r" ([?:!»%;])", NBSP + r"\1", v).replace("« ", "«" + NBSP)
    v = re.sub(r"\*\*(.+?)\*\*", r"&lt;mark&gt;\1&lt;/mark&gt;", v)
    return match.group(1) + v + '"'


def build():
    layout = (HERE / "layout.html").read_text(encoding="utf8")
    (OUT / "img").mkdir(parents=True, exist_ok=True)
    used = {"img/share.jpg", "img/icon.svg"}
    for source in sorted((HERE / "pages").glob("*.html")):
        page = source.stem
        head, main = source.read_text(encoding="utf8").split("---\n", 1)
        info = dict(line.split(": ", 1) for line in head.strip().splitlines())
        here = lambda p: ' aria-current="page"' if p == page else ""
        nav = "\n".join(f'    <a href="{p}.html"{here(p)} data-fr="{fr}">{en}</a>' for p, en, fr in TABS)
        text = layout
        values = {**CONTACT, "nav": nav, "main": main.strip(), "page": page, "url": URL,
                  "path": "" if page == "index" else page + ".html",
                  "ending": "" if page in ("booking", "contact", "404") else ENDING,
                  **{k: html.escape(v) for k, v in info.items()}}
        for key in ("main", "nav", "ending", *values):
            text = text.replace("{{" + key + "}}", values[key])
        text = re.sub(r'(data-fr(?:-\w+)?=")([^"]*)"', french, text)
        text = re.sub(r"\*\*(.+?)\*\*", r"<mark>\1</mark>", text)
        # Netlify rewrites link tags with single quotes, so a plain ' inside one would cut the French label short
        text = re.sub(r"<a [^>]*>", lambda m: m[0].replace("'", "’"), text)
        assert "{{" not in text, f"{page}: unknown placeholder"
        (OUT / f"{page}.html").write_text(text, encoding="utf8", newline="\n")
        used |= set(re.findall(r"img/[\w-]+\.\w+", text))
    for name in ("style.css", "main.js"):
        shutil.copyfile(HERE / name, OUT / name)
        used |= set(re.findall(r"img/[\w-]+\.\w+", (HERE / name).read_text(encoding="utf8")))
    for old in (OUT / "img").iterdir():
        if f"img/{old.name}" not in used:
            old.unlink()
    for name in used:
        shutil.copyfile(HERE / name, OUT / name)
    pages = [URL + "/"] + [f"{URL}/{p}.html" for p in [t[0] for t in TABS[1:]] + ["booking"]]
    (OUT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"  <url><loc>{p}</loc></url>\n" for p in pages) + "</urlset>\n", encoding="utf8")
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {URL}/sitemap.xml\n", encoding="utf8")
    print(f"Built {len(list(OUT.glob('*.html')))} pages into {OUT.name}")


if __name__ == "__main__":
    build()
