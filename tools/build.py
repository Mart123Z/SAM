#!/usr/bin/env python3
"""Assemble les pages du site : src/layout.html + src/pages/*.html -> *.html à la racine.

Lancer depuis la racine du dépôt :  python3 tools/build.py

Jetons utilisables dans les pages :
  {{ico:adm}} {{ico:scr}} {{ico:mie}} {{ico:saim}}   icône d'application (blanc sur couleur)
  {{mark:adm}} ...                                     logo en trait seul, couleur de l'application
  {{brand}}                                            logo SAM (trait en dégradé)
  {{yes}} {{no}} {{check}} {{chev}} {{arrow}}          petits pictos
  {{url:adm}} ...                                      adresse de l'application
"""
import json, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
MARKS = json.loads(re.search(r"MARKS = (\{.*\});", (ROOT / "js/marks.js").read_text(encoding="utf-8"), re.S).group(1))

APPS = {
    "scr": dict(key="scrollib", name="Scrollib", color="#5B3FA0", url="https://mart123z.github.io/Scrollib/"),
    "adm": dict(key="admifreeble", name="Admifreeble", color="#A3172C", url="https://mart123z.github.io/admifreeble/"),
    "mie": dict(key="mieseg", name="Mieseg", color="#1F4E8C", url="https://mart123z.github.io/moyennes-ieseg/"),
    "saim": dict(key="saim", name="SAiM", color=None, url="https://mart123z.github.io/SAiM/"),
}
_uid = [0]


def _g(app, stroke, extra=""):
    """Le trait du logo, par référence au symbole partagé (voir sprite())."""
    m = MARKS[APPS[app]["key"]]
    return (f'<use href="#mk-{app}" x="0" y="0" width="100" height="100" fill="none" stroke="{stroke}" stroke-width="{m["sw"]}" '
            f'stroke-linecap="round" stroke-linejoin="round"{extra}/>')


def sprite():
    out = []
    for app, a in APPS.items():
        m = MARKS[a["key"]]
        t = f' transform="{m["t"]}"' if m["t"] else ""
        out.append(f'<symbol id="mk-{app}" viewBox="0 0 100 100"><g{t}>{m["p"]}</g></symbol>')
    return ('<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">'
            + "".join(out) + "</svg>")


def ico(app):
    _uid[0] += 1
    i = _uid[0]
    if app == "saim":
        bg = (f'<defs><linearGradient id="ib{i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#A3172C"/>'
              f'<stop offset=".5" stop-color="#5B3FA0"/><stop offset="1" stop-color="#1F4E8C"/></linearGradient></defs>'
              f'<rect width="100" height="100" fill="url(#ib{i})"/>')
    else:
        bg = f'<rect width="100" height="100" fill="{APPS[app]["color"]}"/>'
    return (f'<span class="ico"><svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">'
            f'{bg}{_g(app, "#fff")}</svg></span>')


def mark(app, cls=""):
    _uid[0] += 1
    i = _uid[0]
    if app == "saim":
        defs = (f'<defs><linearGradient id="mk{i}" gradientUnits="userSpaceOnUse" x1="13" y1="16" x2="81" y2="90">'
                f'<stop offset="0" style="stop-color:var(--g1)"/><stop offset=".5" style="stop-color:var(--g2)"/>'
                f'<stop offset="1" style="stop-color:var(--g3)"/></linearGradient></defs>')
        return (f'<svg class="{cls}" viewBox="8 8 84 84" aria-hidden="true" focusable="false">{defs}'
                f'{_g(app, f"url(#mk{i})")}</svg>')
    return f'<svg class="{cls}" viewBox="8 8 84 84" aria-hidden="true" focusable="false">{_g(app, "var(--c)")}</svg>'


ICONS = {
    "yes": '<svg class="yes" viewBox="0 0 20 20" role="img" aria-label="Inclus"><path d="M5 10.5l3.2 3.2L15 7"/></svg>',
    "no": '<span class="nope" role="img" aria-label="Non inclus">—</span>',
    "check": '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7"/></svg>',
    "chev": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    "arrow": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>',
}


def render(text):
    text = re.sub(r"\{\{ico:(\w+)\}\}", lambda m: ico(m.group(1)), text)
    text = re.sub(r"\{\{mark:(\w+)(?:\|([\w -]+))?\}\}", lambda m: mark(m.group(1), m.group(2) or ""), text)
    text = re.sub(r"\{\{url:(\w+)\}\}", lambda m: APPS[m.group(1)]["url"], text)
    text = text.replace("{{brand}}", mark("saim"))
    for k, v in ICONS.items():
        text = text.replace("{{" + k + "}}", v)
    return text


def main():
    layout = (ROOT / "src/layout.html").read_text(encoding="utf-8")
    for page in sorted((ROOT / "src/pages").glob("*.html")):
        src = page.read_text(encoding="utf-8")
        meta = dict(re.findall(r"^<!--\s*(\w+):\s*(.*?)\s*-->$", src, re.M))
        body = re.sub(r"^<!--\s*\w+:.*?-->\n", "", src, flags=re.M)
        nav = meta.get("nav", "")
        out = layout
        for k in ("title", "description", "bodyclass"):
            out = out.replace("{{" + k + "}}", meta.get(k, ""))
        out = out.replace("{{content}}", body).replace("{{sprite}}", sprite())
        for n in ("accueil", "abonnements", "questions", "compte"):
            out = out.replace("{{cur:" + n + "}}", ' aria-current="page"' if nav == n else "")
        for n in ("mentions", "confidentialite", "cookies", "cgu", "cgv"):
            out = out.replace("{{lcur:" + n + "}}", ' aria-current="page"' if nav == n else "")
        _uid[0] = 0
        out = render(out)
        (ROOT / page.name).write_text(out, encoding="utf-8")
        print("ok", page.name, len(out))


if __name__ == "__main__":
    main()
