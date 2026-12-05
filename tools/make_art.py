#!/usr/bin/env python3
"""キャラクター立ち絵と背景のSVGを生成する。
差し替えたい場合は art/chars/<id>-<表情>.svg（またはpng）を置き換えればよい。
使い方: python3 tools/make_art.py
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIN = "#f6d7c3"
SKIN_SHADE = "#e9bfa6"

CHARS = {
    # id: 髪色, 髪型, 服の色, 中の服, 眼鏡, ひげ, ネクタイ
    "hero": dict(hair="#2b2d42", style="short", coat="#22356b", inner="#ffffff", glasses=False, beard=False, tie="#4f9dff"),
    "n":    dict(hair="#6b4423", style="side", coat="#7a7f8c", inner="#e9edf5", glasses=True, beard=False, tie=None),
    "boss": dict(hair="#8d8f96", style="neat", coat="#30343f", inner="#ffffff", glasses=False, beard=False, tie="#b8323a"),
    "exec": dict(hair="#c9cbd1", style="bald", coat="#1d2230", inner="#ffffff", glasses=True, beard=True, tie="#6d3fa6"),
    "sato": dict(hair="#3a2a20", style="long", coat="#2f6f5e", inner="#f5f0e6", glasses=False, beard=False, tie=None),
}

FACES = ["normal", "worried", "happy", "angry", "surprised"]


def hair_back(c):
    h = c["hair"]
    if c["style"] == "long":
        return f'<path d="M95 120 Q90 40 160 38 Q230 40 225 120 L232 250 Q200 262 190 230 L130 230 Q120 262 88 250 Z" fill="{h}"/>'
    return ""


def hair_front(c):
    h = c["hair"]
    s = c["style"]
    if s == "short":
        return f'<path d="M100 118 Q98 48 160 44 Q224 46 222 118 Q206 82 178 78 Q150 96 118 88 Q106 100 100 118 Z" fill="{h}"/>'
    if s == "side":
        return f'<path d="M100 122 Q96 46 162 44 Q226 48 222 112 Q214 86 196 80 Q150 74 128 100 Q112 106 100 122 Z" fill="{h}"/>'
    if s == "neat":
        return f'<path d="M102 112 Q100 52 160 48 Q220 52 218 112 Q210 76 160 72 Q112 76 102 112 Z" fill="{h}"/>'
    if s == "bald":
        return (f'<path d="M100 120 Q102 96 112 92 L114 128 Z" fill="{h}"/>'
                f'<path d="M220 120 Q218 96 208 92 L206 128 Z" fill="{h}"/>')
    if s == "long":
        return f'<path d="M100 124 Q96 44 162 42 Q226 46 222 124 Q212 84 186 76 Q160 96 124 90 Q108 102 100 124 Z" fill="{h}"/>'
    return ""


def face_parts(face, c):
    ink = "#2b2230"
    eyes, brows, mouth, extra = "", "", "", ""
    if face == "happy":
        eyes = (f'<path d="M126 128 Q136 118 146 128" stroke="{ink}" stroke-width="4" fill="none" stroke-linecap="round"/>'
                f'<path d="M174 128 Q184 118 194 128" stroke="{ink}" stroke-width="4" fill="none" stroke-linecap="round"/>')
        mouth = '<path d="M140 160 Q160 182 180 160 Z" fill="#b83a4b"/>'
        extra = '<ellipse cx="124" cy="148" rx="10" ry="6" fill="#ff9aa2" opacity=".5"/><ellipse cx="196" cy="148" rx="10" ry="6" fill="#ff9aa2" opacity=".5"/>'
    else:
        r = 8 if face == "surprised" else 6
        eyes = (f'<ellipse cx="136" cy="128" rx="{r}" ry="{r+2}" fill="{ink}"/><circle cx="138" cy="125" r="2" fill="#fff"/>'
                f'<ellipse cx="184" cy="128" rx="{r}" ry="{r+2}" fill="{ink}"/><circle cx="186" cy="125" r="2" fill="#fff"/>')
    if face == "normal":
        brows = (f'<path d="M124 110 L148 108" stroke="{ink}" stroke-width="4" stroke-linecap="round"/>'
                 f'<path d="M172 108 L196 110" stroke="{ink}" stroke-width="4" stroke-linecap="round"/>')
        mouth = f'<path d="M148 164 Q160 170 172 164" stroke="{ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
    elif face == "worried":
        brows = (f'<path d="M124 112 L148 104" stroke="{ink}" stroke-width="4" stroke-linecap="round"/>'
                 f'<path d="M172 104 L196 112" stroke="{ink}" stroke-width="4" stroke-linecap="round"/>')
        mouth = f'<path d="M146 168 Q160 160 174 168" stroke="{ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
        extra = '<path d="M212 96 Q220 112 212 118 Q204 112 212 96 Z" fill="#8fd3ff"/>'
    elif face == "angry":
        brows = (f'<path d="M124 104 L148 114" stroke="{ink}" stroke-width="5" stroke-linecap="round"/>'
                 f'<path d="M172 114 L196 104" stroke="{ink}" stroke-width="5" stroke-linecap="round"/>')
        mouth = f'<path d="M146 170 Q160 160 174 170" stroke="{ink}" stroke-width="4" fill="none" stroke-linecap="round"/>'
        extra = f'<path d="M200 90 l8 -8 m-4 10 l10 -2 m-12 -4 l2 -10" stroke="#e03a3a" stroke-width="3" stroke-linecap="round"/>'
    elif face == "surprised":
        brows = (f'<path d="M124 104 Q136 98 148 104" stroke="{ink}" stroke-width="4" fill="none" stroke-linecap="round"/>'
                 f'<path d="M172 104 Q184 98 196 104" stroke="{ink}" stroke-width="4" fill="none" stroke-linecap="round"/>')
        mouth = '<ellipse cx="160" cy="166" rx="8" ry="10" fill="#7a2a36"/>'
    elif face == "happy":
        brows = (f'<path d="M124 108 Q136 102 148 108" stroke="{ink}" stroke-width="4" fill="none" stroke-linecap="round"/>'
                 f'<path d="M172 108 Q184 102 196 108" stroke="{ink}" stroke-width="4" fill="none" stroke-linecap="round"/>')
    glasses = ""
    if c["glasses"]:
        glasses = ('<g fill="none" stroke="#2b2230" stroke-width="3"><rect x="118" y="114" width="36" height="28" rx="8"/>'
                   '<rect x="166" y="114" width="36" height="28" rx="8"/><path d="M154 126 L166 126"/></g>')
    beard = ""
    if c["beard"]:
        beard = f'<path d="M140 156 Q160 148 180 156 Q170 160 160 158 Q150 160 140 156 Z" fill="{c["hair"]}"/>'
    return brows + eyes + glasses + beard + mouth + extra


def body(c):
    coat, inner, tie = c["coat"], c["inner"], c["tie"]
    s = f'<path d="M60 320 Q64 236 130 222 L190 222 Q256 236 260 320 Z" fill="{coat}"/>'
    s += f'<path d="M134 222 L160 262 L186 222 Z" fill="{inner}"/>'
    if tie:
        s += f'<path d="M154 232 L166 232 L170 290 L160 302 L150 290 Z" fill="{tie}"/>'
    s += f'<rect x="146" y="190" width="28" height="36" fill="{SKIN_SHADE}"/>'
    return s


def char_svg(cid, face):
    c = CHARS[cid]
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
{hair_back(c)}
{body(c)}
<ellipse cx="160" cy="128" rx="62" ry="72" fill="{SKIN}"/>
<ellipse cx="98" cy="134" rx="8" ry="14" fill="{SKIN_SHADE}"/><ellipse cx="222" cy="134" rx="8" ry="14" fill="{SKIN_SHADE}"/>
{hair_front(c)}
{face_parts(face, c)}
</svg>
'''


BG = {
    "office": '''<rect width="800" height="500" fill="#dfe7f2"/>
<rect x="40" y="40" width="300" height="200" fill="#a9d1f5"/><rect x="40" y="40" width="300" height="200" fill="none" stroke="#fff" stroke-width="10"/><path d="M190 40 V240 M40 140 H340" stroke="#fff" stroke-width="6"/>
<rect x="420" y="40" width="300" height="200" fill="#a9d1f5"/><rect x="420" y="40" width="300" height="200" fill="none" stroke="#fff" stroke-width="10"/><path d="M570 40 V240 M420 140 H720" stroke="#fff" stroke-width="6"/>
<rect x="0" y="330" width="800" height="170" fill="#b9a58c"/>
<rect x="60" y="300" width="300" height="24" fill="#8a6f52"/><rect x="440" y="300" width="300" height="24" fill="#8a6f52"/>
<rect x="110" y="236" width="90" height="62" rx="4" fill="#2b2d42"/><rect x="118" y="244" width="74" height="46" fill="#4f9dff"/>
<rect x="520" y="236" width="90" height="62" rx="4" fill="#2b2d42"/><rect x="528" y="244" width="74" height="46" fill="#4f9dff"/>
<circle cx="740" cy="300" r="28" fill="#4caf72"/><rect x="730" y="300" width="20" height="30" fill="#8a6f52"/>''',
    "soc": '''<rect width="800" height="500" fill="#0c1424"/>
<rect x="30" y="40" width="740" height="230" rx="8" fill="#111d33"/>
<g fill="#0b2a4a" stroke="#2c6bd6" stroke-width="3">
<rect x="50" y="60" width="220" height="190"/><rect x="290" y="60" width="220" height="190"/><rect x="530" y="60" width="220" height="190"/></g>
<path d="M60 220 L100 180 L140 200 L180 120 L220 160 L260 90" stroke="#34c77b" stroke-width="4" fill="none"/>
<g fill="#ff5d5d"><rect x="310" y="80" width="180" height="16"/><rect x="310" y="106" width="120" height="16" opacity=".7"/><rect x="310" y="132" width="150" height="16" opacity=".5"/></g>
<circle cx="640" cy="155" r="70" fill="none" stroke="#4f9dff" stroke-width="3"/><circle cx="640" cy="155" r="40" fill="none" stroke="#4f9dff" stroke-width="2"/><path d="M640 155 L700 120" stroke="#ffb547" stroke-width="4"/>
<rect x="0" y="330" width="800" height="170" fill="#16213a"/><rect x="80" y="310" width="640" height="26" fill="#22304f"/>''',
    "meeting": '''<rect width="800" height="500" fill="#ece6dc"/>
<rect x="220" y="40" width="360" height="200" fill="#ffffff" stroke="#9aa3b5" stroke-width="8"/>
<path d="M250 90 H450 M250 120 H520 M250 150 H400" stroke="#4f9dff" stroke-width="6" stroke-linecap="round"/><path d="M260 200 L320 170 L380 185 L460 140 L540 150" stroke="#e05252" stroke-width="5" fill="none"/>
<rect x="0" y="330" width="800" height="170" fill="#7d6a58"/>
<ellipse cx="400" cy="340" rx="360" ry="40" fill="#5b4636"/>''',
}


def bg_svg(name):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice">{BG[name]}</svg>\n'


def main():
    for cid in CHARS:
        for f in FACES:
            (ROOT / "art" / "chars" / f"{cid}-{f}.svg").write_text(char_svg(cid, f), encoding="utf-8")
    for name in BG:
        (ROOT / "art" / "bg" / f"{name}.svg").write_text(bg_svg(name), encoding="utf-8")
    print("ok")


if __name__ == "__main__":
    main()
