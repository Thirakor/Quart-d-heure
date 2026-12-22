#!/usr/bin/env python3
"""Tire le style des écrans du film directement du code de l'appli (../index.html) -> assets/appli.css.

Les mesures restent celles de l'appli, au pixel près : seul un sélecteur « .app » est ajouté devant chaque règle, et ce qui
ne sert pas au film est retiré (mode sombre, animations de l'appli, flou du verre remplacé par les fonds de assets/fonds/).
Usage : python3 outils/appli-css.py
"""
import re, pathlib
VIDEO = pathlib.Path(__file__).resolve().parent.parent
css = re.search(r"<style>(.*?)</style>", (VIDEO.parent / "index.html").read_text("utf8"), re.S).group(1)
css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)

def regles(txt):
    """(sélecteur, corps) de premier niveau, en sautant les blocs @media et @keyframes."""
    i = 0
    while i < len(txt):
        j = txt.find("{", i)
        if j < 0: return
        sel, n, k = txt[i:j].strip(), 1, j + 1
        while n:
            n += {"{": 1, "}": -1}.get(txt[k], 0); k += 1
        yield sel, txt[j + 1:k - 1]
        i = k

GARDE = re.compile(r"^(:root|\*|body|h2|label|input|select|button|\.(glass|brand|logo|avatar|wrap|card|hint|wtop|icon-btn|wlbl|wk-tot|wk-obj|goalt?|days?|tube|dhead|tl|task|sum|btns?|ic|row|chips|seg|fmt-hint|times?|arrow|durp|toggle|dock|toast|sheet|grab|i-)|header|#week)")
RETIRE = re.compile(r"(?:^|;)\s*(?:-webkit-)?(?:backdrop-filter|transition|animation|cursor|will-change|tap-highlight-color|font-smoothing|touch-action|overscroll-behavior|color-scheme|min-height:100vh|z-index)\s*:[^;]*(?=;|$)")
sortie = []
for sel, corps in regles(css):
    if sel.startswith("@") or not GARDE.match(sel) or ":active" in sel or "focus-visible" in sel or "details" in sel: continue
    if "min-height:100vh" in corps: corps = corps.replace("min-height:100vh;", "").replace("background:var(--bg);", "")
    corps = re.sub(r"env\([^)]*\)", "0px", corps)
    corps = corps.replace("max-height:92vh;max-height:92dvh", "max-height:664.24px").replace("position:fixed", "position:absolute").replace("position:sticky", "position:absolute;left:0;right:0")
    corps = re.sub(r"/\*.*?\*/", "", corps)
    corps = RETIRE.sub(lambda m: "", corps).strip().strip(";").replace("\n", "")
    if not corps: continue
    # icônes : l'image va directement dans le masque (le rendu MP4 perd une image passée par une variable)
    m = re.match(r"--i:(url\(.*\))$", corps)
    if m:
        sortie.append(f".app {sel}::before{{-webkit-mask-image:{m[1]};mask-image:{m[1]}}}"); continue
    corps = corps.replace("-webkit-mask:var(--i) center/contain no-repeat;mask:var(--i) center/contain no-repeat", "-webkit-mask-position:center;mask-position:center;-webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat")
    def portee(s):
        s = s.strip()
        s = s.replace(":not([hidden])", "").replace(":focus", ".foc")
        # listes et champs du téléphone : de simples boîtes de texte dans le film, avec le même style
        s = re.sub(r"(?<![\w.#-])select(?![\w-])", ".liste", s); s = re.sub(r"(?<![\w.#-])(input|textarea)(?![\w-])", ".inp", s)
        if s in (":root", "body"): return ".app"
        return ".app " + s
    sels = list(dict.fromkeys(portee(s) for s in re.split(r",(?![^(\[]*[)\]])", sel)))
    sortie.append(",".join(sels) + "{" + corps + "}")
entete = "/* Fabriqué par outils/appli-css.py à partir du style de l'appli (index.html). Ne pas modifier à la main : relancer l'outil. */\n"
(VIDEO / "assets/appli.css").write_text(entete + "\n".join(sortie) + "\n", "utf8")
print(len(sortie), "règles,", len("\n".join(sortie)), "octets")
