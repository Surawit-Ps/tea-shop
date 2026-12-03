#!/usr/bin/env python3
"""Generate the demo product illustrations (SVG, 800x800) into assets/products/.

Run from the repo root:  python3 scripts/gen_product_images.py
Each file is named <sku-lowercase>.svg to match image_url in the seed data
(internal/adapters/secondary/sqlite/seed.go). Replace them with real photos via
POST /api/v1/admin/products/:id/image whenever you like.
"""
from __future__ import annotations

import math
import os
from html import escape

OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "products")
FONT = "'Sarabun','Noto Sans Thai','Thonburi','Leelawadee UI',sans-serif"

CATEGORIES = {"TEA": "ชาใบ", "RTD": "ชาพร้อมดื่ม", "EQP": "อุปกรณ์ชงชา", "SNK": "ขนมทานคู่ชา", "GFT": "ชุดของขวัญ"}

# sku, name, shape, colours (main, dark, bg1, bg2), tag on the package
PRODUCTS = [
    ("TEA-001", "ชาอู่หลงดอยแม่สลอง", "pouch", ("#c98a2e", "#7a4f12", "#fbe7c2", "#e9b872"), "100g"),
    ("TEA-002", "ชาเขียวมัทฉะ เกรดพิธีชงชา", "tin", ("#4f8a3c", "#24461b", "#e3f1d4", "#9cc982"), "30g"),
    ("TEA-003", "ชาไทยสูตรโบราณ", "pouch", ("#e0701f", "#8c3c08", "#ffe3c9", "#f6a565"), "500g"),
    ("TEA-004", "ชาดำอัสสัม", "tin", ("#8b2f23", "#4a140e", "#f6dcd5", "#d58f80"), "200g"),
    ("TEA-005", "ชาดอกคาโมมายล์", "pouch", ("#e8b923", "#8a6a07", "#fff6d1", "#f3d873"), "50g"),
    ("TEA-006", "ชาขาวไป๋หมู่ตาน", "tin", ("#b9b08f", "#6b6448", "#f7f4ea", "#d9d2b6"), "50g"),
    ("RTD-001", "ชาเขียวน้ำผึ้งมะนาว", "bottle", ("#a9c94a", "#2f6b2a", "#eef7d6", "#bfdc7c"), "350ml"),
    ("RTD-002", "ชาอู่หลงไม่มีน้ำตาล", "bottle", ("#c7832a", "#5b3410", "#fbecd6", "#e5b47a"), "450ml"),
    ("EQP-001", "กาน้ำชาดินเผาอี๋ซิง", "teapot", ("#9a4a2c", "#5e2814", "#f6e1d6", "#d79e85"), ""),
    ("EQP-002", "ชุดถ้วยชาเซรามิก 4 ใบ", "cups", ("#8fb8a6", "#4d7a67", "#e8f3ee", "#a9cfc0"), ""),
    ("EQP-003", "แปรงตีมัทฉะไม้ไผ่", "whisk", ("#e3cc96", "#a9864a", "#eef5e4", "#b9d59d"), ""),
    ("SNK-001", "คุกกี้ชาเขียว", "cookies", ("#9cbf5a", "#58772a", "#f1f7e3", "#c6dc98"), ""),
    ("SNK-002", "ขนมเปี๊ยะไส้ถั่วงา", "mooncake", ("#d9a55a", "#8c5a1c", "#fbefdc", "#e9c48f"), ""),
    ("TEA-007", "ชาผูเอ๋อร์ดิบ แผ่น 357g", "cake", ("#5b6f3a", "#2f3b1c", "#efe9da", "#c7b78f"), "2018"),
    ("TEA-008", "ชาเขียวเซนฉะ", "pouch", ("#5f9e47", "#2c5a1e", "#e6f4dc", "#a8d58e"), "100g"),
    ("TEA-009", "ชาดาร์จีลิ่ง First Flush", "tin", ("#b65d3a", "#6b2c16", "#fbe6dc", "#e6a587"), "100g"),
    ("TEA-010", "ชาเอิร์ลเกรย์", "tin", ("#3d5a8a", "#1d2f4f", "#e1e9f6", "#9db3d8"), "100g"),
    ("TEA-011", "ชาตะไคร้ใบเตย", "carton", ("#7bb661", "#3d6e2a", "#effae6", "#b9e0a5"), "30 ซอง"),
    ("TEA-012", "ชาดอกอัญชันมะนาว", "pouch", ("#3f4fb8", "#1e2766", "#e6e8fb", "#a6aee9"), "50g"),
    ("RTD-003", "ชาไทยพร้อมดื่ม", "bottle", ("#ef8a3c", "#8c4210", "#fff0e2", "#f7bd8a"), "250ml"),
    ("RTD-004", "ชามะลิสกัดเย็น", "bottle", ("#d8d38a", "#5f6b2a", "#fbfbea", "#e3e3a6"), "450ml"),
    ("RTD-005", "คอมบุชาชาเขียว", "bottle", ("#e4b85f", "#7a5a1a", "#fdf3df", "#f0d394"), "330ml"),
    ("EQP-004", "กาแก้วชงชาทนความร้อน", "glasspot", ("#d39a3c", "#7e8a93", "#eaf2f7", "#b6cede"), ""),
    ("EQP-005", "ที่กรองชาสแตนเลสทรงบอล", "infuser", ("#c7cdd4", "#7c8691", "#eef1f4", "#c3ccd6"), ""),
    ("EQP-006", "กระปุกเก็บใบชาสุญญากาศ", "jar", ("#6b7f6a", "#2f3d2f", "#edf1ec", "#b5c4b3"), ""),
    ("SNK-003", "ทองม้วนชาไทย", "rolls", ("#e7a548", "#9a5f12", "#fff1dc", "#f4c789"), ""),
    ("SNK-004", "มาการองเอิร์ลเกรย์ 6 ชิ้น", "macarons", ("#a9b6d9", "#5b6a96", "#eef1fa", "#c3cbe6"), ""),
    ("SNK-005", "อัลมอนด์อบน้ำผึ้ง", "nuts", ("#b07a3e", "#6b4416", "#fbeedd", "#e2bf8e"), "100g"),
    ("GFT-001", "ชุดของขวัญอู่หลง + กาอี๋ซิง", "gift", ("#8c1f2b", "#5a0f18", "#fbe3e5", "#e5a1a8"), "อู่หลง"),
    ("GFT-002", "กล่องชาสะสม 6 รส", "sampler", ("#2f5d50", "#173229", "#e3f0ec", "#9cc6b9"), "6 รส"),
    ("GFT-003", "ชุดเริ่มต้นมัทฉะ", "gift", ("#4f8a3c", "#24461b", "#e8f4df", "#a9d18f"), "มัทฉะ"),
    ("TEA-099", "ชาอู่หลงก้านอ่อน", "pouch", ("#9a9a9a", "#555555", "#efefef", "#cfcfcf"), "100g"),
]


def leaf(cx, cy, s, color, rot=25, vein="#ffffff"):
    return (f'<g transform="translate({cx} {cy}) rotate({rot}) scale({s})">'
            f'<path d="M0 -40 C30 -24 30 24 0 40 C-30 24 -30 -24 0 -40Z" fill="{color}"/>'
            f'<path d="M0 -34 V34 M0 -6 L12 -18 M0 10 L-12 -2" stroke="{vein}" stroke-opacity=".7" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>')


def text(x, y, s, size, fill, weight=700, extra=""):
    return (f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" '
            f'fill="{fill}" text-anchor="middle" {extra}>{escape(s)}</text>')


def steam(x, y):
    return "".join(
        f'<path d="M{x + dx} {y} c-14 -22 14 -36 0 -58 c-12 -18 10 -30 2 -46" stroke="#ffffff" stroke-opacity=".75" '
        f'stroke-width="7" fill="none" stroke-linecap="round"/>' for dx in (-34, 0, 34))


def label_card(cx, cy, w, h, main, dark, tag, icon=None):
    s = f'<rect x="{cx - w / 2}" y="{cy - h / 2}" width="{w}" height="{h}" rx="16" fill="#fffaf0"/>'
    iy = cy - (18 if tag else 0)
    s += icon(cx, iy) if icon else leaf(cx, iy, 0.9, main)
    if tag:
        s += text(cx, cy + h / 2 - 20, tag, 26, dark)
    return s


# ---- shapes: each returns SVG drawn around (400, 340), above the ground line y≈530 ----

def pouch(m, d, tag, icon=None, **_):
    return (f'<path d="M282 182 H518 L532 506 Q532 526 512 526 H288 Q268 526 268 506 Z" fill="{m}"/>'
            f'<rect x="276" y="150" width="248" height="44" rx="10" fill="{d}"/>'
            f'<path d="M290 208 H510" stroke="{d}" stroke-width="4" stroke-dasharray="8 6"/>'
            f'<path d="M296 226 V500" stroke="#fff" stroke-opacity=".22" stroke-width="12" stroke-linecap="round"/>'
            + label_card(400, 360, 180, 200, m, d, tag, icon))


def tin(m, d, tag, **_):
    return (f'<rect x="296" y="210" width="208" height="300" fill="{m}"/>'
            f'<ellipse cx="400" cy="510" rx="104" ry="20" fill="{m}"/>'
            f'<rect x="290" y="172" width="220" height="62" fill="{d}"/>'
            f'<ellipse cx="400" cy="234" rx="110" ry="18" fill="{d}"/>'
            f'<ellipse cx="400" cy="172" rx="110" ry="22" fill="{m}"/>'
            f'<ellipse cx="400" cy="172" rx="92" ry="14" fill="#fff" fill-opacity=".25"/>'
            f'<rect x="296" y="290" width="208" height="150" fill="#fffaf0"/>'
            + leaf(400, 345, 0.85, m) + (text(400, 420, tag, 26, d) if tag else "")
            + f'<path d="M318 250 V495" stroke="#fff" stroke-opacity=".25" stroke-width="14" stroke-linecap="round"/>')


def carton(m, d, tag, **_):
    return (f'<path d="M270 230 L330 190 H540 L480 230 Z" fill="{d}"/>'
            f'<path d="M480 230 L540 190 V480 L480 520 Z" fill="{d}" fill-opacity=".8"/>'
            f'<rect x="270" y="230" width="210" height="290" fill="{m}"/>'
            f'<rect x="292" y="270" width="166" height="190" rx="14" fill="#fffaf0"/>'
            + leaf(355, 330, 0.75, m, 10) + leaf(395, 335, 0.75, d, 40)
            + text(375, 430, tag, 26, d))


def cake(m, d, tag, **_):
    creases = "".join(f'<path d="M400 360 L{x} {y}" stroke="#d6c296" stroke-width="3"/>'
                      for x, y in ((250, 270), (560, 290), (270, 470), (540, 455), (400, 190)))
    return (f'<ellipse cx="400" cy="360" rx="205" ry="170" fill="#efe2c4"/>'
            f'<ellipse cx="400" cy="360" rx="205" ry="170" fill="none" stroke="#d6c296" stroke-width="5"/>'
            + creases +
            f'<ellipse cx="400" cy="360" rx="130" ry="105" fill="none" stroke="{m}" stroke-width="4" stroke-dasharray="10 8"/>'
            f'<rect x="328" y="262" width="144" height="58" rx="6" fill="#b23a2e"/>'
            + text(400, 303, "普洱茶", 34, "#fff8e8")
            + f'<ellipse cx="400" cy="372" rx="20" ry="16" fill="#d6c296"/>'
            + text(400, 440, tag, 30, d))


def bottle(m, d, tag, uid, **_):
    body = ("M366 160 H434 V200 C434 228 492 242 492 290 V505 C492 526 474 534 452 534 H348 "
            "C326 534 308 526 308 505 V290 C308 242 366 228 366 200 Z")
    return (f'<defs><clipPath id="b{uid}"><path d="{body}"/></clipPath></defs>'
            f'<path d="{body}" fill="#ffffff" fill-opacity=".45"/>'
            f'<rect x="300" y="262" width="200" height="280" fill="{m}" clip-path="url(#b{uid})"/>'
            f'<path d="{body}" fill="none" stroke="#ffffff" stroke-opacity=".8" stroke-width="4"/>'
            f'<rect x="358" y="118" width="84" height="48" rx="8" fill="{d}"/>'
            + "".join(f'<path d="M{x} 124 V160" stroke="#000" stroke-opacity=".18" stroke-width="3"/>' for x in range(368, 440, 10))
            + label_card(400, 395, 170, 130, d, d, tag)
            + '<path d="M330 300 V490" stroke="#fff" stroke-opacity=".5" stroke-width="10" stroke-linecap="round"/>')


def teapot(m, d, glass=False, liquid=None, uid="", **_):
    body_fill = f'fill="#ffffff" fill-opacity=".4" stroke="{d}" stroke-width="5"' if glass else f'fill="{m}"'
    part = d if glass else m
    s = (f'<path d="M262 330 C180 330 180 460 262 460" fill="none" stroke="{part}" stroke-width="26" stroke-linecap="round"/>'
         f'<path d="M528 368 C580 356 600 300 626 268 L644 282 C622 326 604 400 538 424 Z" fill="{part}"/>')
    if glass:
        s += (f'<defs><clipPath id="t{uid}"><ellipse cx="400" cy="395" rx="150" ry="120"/></clipPath></defs>'
              f'<rect x="240" y="380" width="320" height="160" fill="{liquid}" fill-opacity=".85" clip-path="url(#t{uid})"/>'
              f'<rect x="372" y="290" width="56" height="150" rx="10" fill="#c7cdd4" fill-opacity=".9"/>')
    s += (f'<ellipse cx="400" cy="395" rx="150" ry="120" {body_fill}/>'
          f'<ellipse cx="400" cy="282" rx="80" ry="20" fill="{d}"/>'
          f'<circle cx="400" cy="256" r="17" fill="{d}"/>'
          f'<path d="M290 360 C330 330 470 330 510 360" stroke="#fff" stroke-opacity=".3" stroke-width="10" fill="none" stroke-linecap="round"/>'
          + steam(400, 225))
    return s


def glasspot(m, d, uid, **_):
    return teapot(m, d, glass=True, liquid=m, uid=uid)


def cup(cx, cy, m, d, tea="#c98a2e", sc=1.0):
    return (f'<g transform="translate({cx} {cy}) scale({sc})">'
            f'<ellipse cx="0" cy="88" rx="130" ry="26" fill="{d}" fill-opacity=".55"/>'
            f'<path d="M-88 -40 H88 C88 50 58 92 0 92 C-58 92 -88 50 -88 -40Z" fill="{m}"/>'
            f'<ellipse cx="0" cy="-40" rx="88" ry="20" fill="#f8f2e6"/>'
            f'<ellipse cx="0" cy="-37" rx="74" ry="14" fill="{tea}"/>'
            f'<path d="M-66 -10 C-60 40 -40 66 -14 76" stroke="#fff" stroke-opacity=".35" stroke-width="9" fill="none" stroke-linecap="round"/></g>')


def cups(m, d, **_):
    return cup(300, 360, m, d, sc=0.9) + cup(500, 400, m, d) + steam(500, 330)


def whisk(m, d, **_):
    tines = "".join(f'<path d="M400 330 Q{400 + (x - 400) * 0.6} 420 {x} 506" stroke="{d}" stroke-width="3" fill="none"/>'
                    for x in range(318, 484, 12))
    return (f'<rect x="378" y="140" width="44" height="190" rx="10" fill="{d}"/>'
            f'<rect x="374" y="250" width="52" height="12" rx="4" fill="#7a5a2a"/>'
            f'<path d="M400 318 C296 330 286 474 320 512 H480 C514 474 504 330 400 318Z" fill="{m}"/>'
            + tines +
            f'<ellipse cx="400" cy="430" rx="38" ry="60" fill="{d}" fill-opacity=".35"/>')


def infuser(m, d, uid, **_):
    return (f'<defs><pattern id="h{uid}" width="18" height="18" patternUnits="userSpaceOnUse">'
            f'<circle cx="9" cy="9" r="4" fill="{d}"/></pattern>'
            f'<clipPath id="c{uid}"><circle cx="400" cy="395" r="120"/></clipPath></defs>'
            f'<path d="M400 150 V275" stroke="{d}" stroke-width="5" stroke-dasharray="10 6"/>'
            f'<circle cx="400" cy="140" r="16" fill="none" stroke="{d}" stroke-width="5"/>'
            f'<circle cx="400" cy="395" r="120" fill="{m}"/>'
            f'<rect x="280" y="275" width="240" height="240" fill="url(#h{uid})" clip-path="url(#c{uid})" opacity=".55"/>'
            f'<path d="M280 395 Q400 425 520 395" stroke="{d}" stroke-width="7" fill="none"/>'
            f'<rect x="388" y="268" width="24" height="16" rx="4" fill="{d}"/>'
            f'<ellipse cx="355" cy="345" rx="34" ry="22" fill="#fff" fill-opacity=".55" transform="rotate(-30 355 345)"/>')


def jar(m, d, **_):
    leaves = "".join(leaf(x, y, 0.32, "#3f6b2a", r, "#a8c98f") for x, y, r in
                     ((350, 350, 20), (395, 330, -30), (440, 360, 60), (365, 405, 80), (420, 410, 0), (390, 445, 40), (445, 440, -50)))
    return (f'<rect x="300" y="235" width="200" height="285" rx="30" fill="{m}"/>'
            f'<rect x="288" y="196" width="224" height="58" rx="16" fill="{d}"/>'
            f'<rect x="356" y="168" width="88" height="34" rx="12" fill="#e2e2e2"/>'
            f'<rect x="330" y="300" width="140" height="180" rx="18" fill="#e9e4d4"/>' + leaves +
            f'<path d="M318 270 V500" stroke="#fff" stroke-opacity=".22" stroke-width="12" stroke-linecap="round"/>')


def plate():
    return '<ellipse cx="400" cy="480" rx="235" ry="56" fill="#ffffff"/><ellipse cx="400" cy="474" rx="190" ry="40" fill="#f3efe7"/>'


def cookie(cx, cy, r, m, d):
    dots = "".join(f'<circle cx="{cx + dx}" cy="{cy + dy}" r="{r * 0.09:.1f}" fill="{d}"/>'
                   for dx, dy in ((-r * .4, -r * .3), (r * .35, -r * .35), (0, r * .1), (-r * .3, r * .45), (r * .4, r * .35)))
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{r}" ry="{r * 0.92}" fill="{m}"/><ellipse cx="{cx}" cy="{cy}" rx="{r * .8}" ry="{r * .72}" fill="#fff" fill-opacity=".12"/>' + dots


def cookies(m, d, **_):
    return plate() + cookie(320, 420, 82, m, d) + cookie(480, 425, 82, m, d) + cookie(400, 330, 88, m, d)


def mooncake(m, d, **_):
    scallops = "".join(
        f'<circle cx="{400 + 140 * math.cos(a):.1f}" cy="{370 + 140 * math.sin(a):.1f}" r="26" fill="{m}"/>'
        for a in (i * 2 * math.pi / 16 for i in range(16)))
    return (plate() + scallops +
            f'<circle cx="400" cy="370" r="140" fill="{m}"/>'
            f'<circle cx="400" cy="370" r="98" fill="none" stroke="{d}" stroke-width="6"/>'
            f'<path d="M400 290 V450 M320 370 H480 M345 315 L455 425 M455 315 L345 425" stroke="{d}" stroke-width="5" stroke-opacity=".6"/>'
            f'<circle cx="400" cy="370" r="34" fill="{d}" fill-opacity=".8"/>')


def rolls(m, d, **_):
    def roll(x, y):
        return (f'<rect x="{x - 120}" y="{y - 26}" width="240" height="52" rx="26" fill="{m}"/>'
                f'<ellipse cx="{x + 104}" cy="{y}" rx="18" ry="24" fill="{d}" fill-opacity=".5"/>'
                f'<ellipse cx="{x + 104}" cy="{y}" rx="9" ry="13" fill="{m}"/>'
                + "".join(f'<path d="M{x + dx} {y - 24} q10 24 0 48" stroke="{d}" stroke-opacity=".35" stroke-width="3" fill="none"/>' for dx in range(-90, 90, 30)))
    return plate() + roll(400, 440) + roll(330, 386) + roll(470, 386) + roll(400, 332)


def macarons(m, d, **_):
    def mac(x, y, c):
        return (f'<ellipse cx="{x}" cy="{y + 22}" rx="70" ry="30" fill="{c}"/>'
                f'<rect x="{x - 62}" y="{y - 6}" width="124" height="22" rx="8" fill="#5b3b2a"/>'
                f'<ellipse cx="{x}" cy="{y - 12}" rx="70" ry="32" fill="{c}"/>'
                f'<ellipse cx="{x - 18}" cy="{y - 22}" rx="26" ry="10" fill="#fff" fill-opacity=".35"/>')
    return plate() + mac(310, 430, m) + mac(490, 430, m) + mac(400, 360, "#c9b8e3") + mac(400, 455, m)


def nuts(m, d, tag, **_):
    pile = "".join(f'<ellipse cx="{x}" cy="{y}" rx="30" ry="18" fill="{m}" transform="rotate({r} {x} {y})"/>'
                   for x, y, r in ((560, 500, 20), (600, 470, -30), (620, 510, 60), (585, 445, 10)))
    def almond(x, y):
        return f'<ellipse cx="{x}" cy="{y}" rx="36" ry="22" fill="{m}" transform="rotate(-20 {x} {y})"/>'
    return pouch("#f1e2c8", d, tag, icon=almond) + pile


def gift(m, d, tag, **_):
    return (f'<rect x="250" y="300" width="300" height="220" fill="{m}"/>'
            f'<rect x="234" y="250" width="332" height="66" rx="6" fill="{d}"/>'
            f'<rect x="384" y="250" width="32" height="270" fill="#e8c35a"/>'
            f'<path d="M400 250 C340 180 300 230 352 250Z M400 250 C460 180 500 230 448 250Z" fill="#e8c35a"/>'
            f'<circle cx="400" cy="248" r="14" fill="#d4a93c"/>'
            f'<g transform="rotate(-8 300 420)"><rect x="262" y="380" width="110" height="64" rx="8" fill="#fffaf0"/>'
            + text(317, 422, tag, 22, d) + '</g>')


def sampler(m, d, tag, **_):
    colours = ("#c98a2e", "#4f8a3c", "#5f9e47", "#3d5a8a", "#e8b923", "#b9b08f")
    cells = "".join(f'<rect x="{282 + (i % 3) * 82}" y="{300 + (i // 3) * 92}" width="72" height="82" rx="8" fill="{c}"/>'
                    + leaf(318 + (i % 3) * 82, 340 + (i // 3) * 92, 0.42, "#fffaf0", 20, c)
                    for i, c in enumerate(colours))
    return (f'<path d="M262 280 L302 220 H538 L498 280Z" fill="{d}"/>'
            f'<rect x="262" y="280" width="276" height="216" rx="8" fill="{m}"/>' + cells
            + f'<rect x="262" y="496" width="276" height="26" fill="{d}"/>' + text(400, 516, tag, 20, "#fffaf0"))


SHAPES = {f.__name__: f for f in (pouch, tin, carton, cake, bottle, teapot, glasspot, cups, whisk, infuser, jar,
                                  cookies, mooncake, rolls, macarons, nuts, gift, sampler)}


def svg(sku, name, shape, colours, tag):
    m, d, bg1, bg2 = colours
    uid = sku.replace("-", "").lower()
    obj = SHAPES[shape](m=m, d=d, tag=tag, uid=uid)
    size = 40 if len(name) <= 22 else 34
    cat = CATEGORIES.get(sku.split("-")[0], "")
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800" role="img" aria-label="{escape(name)}">
<defs><linearGradient id="bg{uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{bg1}"/><stop offset="1" stop-color="{bg2}"/></linearGradient></defs>
<rect width="800" height="800" fill="url(#bg{uid})"/>
<circle cx="400" cy="345" r="255" fill="#ffffff" fill-opacity=".35"/>
{leaf(110, 150, 1.3, d, -30)}{leaf(700, 520, 1.1, d, 40)}
<g opacity=".18">{leaf(690, 130, 0.9, "#ffffff", 70)}</g>
<text x="60" y="78" font-family="{FONT}" font-size="22" font-weight="700" letter-spacing="4" fill="{d}" fill-opacity=".75">BAITOEY TEA HOUSE</text>
<ellipse cx="400" cy="540" rx="210" ry="22" fill="#000" fill-opacity=".12"/>
{obj}
<rect x="60" y="598" width="680" height="148" rx="28" fill="#ffffff" fill-opacity=".93"/>
{text(400, 664, name, size, "#2b2b2b")}
{text(400, 712, f"{cat}  ·  {sku}", 24, "#7a7a7a", 400)}
</svg>
'''


def placeholder():
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800" role="img" aria-label="no image">
<rect width="800" height="800" fill="#f1f1ee"/>
<circle cx="400" cy="360" r="200" fill="#ffffff"/>
{leaf(400, 340, 3.2, "#c9cfc4", 25)}
{text(400, 650, "ยังไม่มีรูปสินค้า", 40, "#9a9a9a")}
{text(400, 700, "No image yet", 26, "#b0b0b0", 400)}
</svg>
'''


def main():
    os.makedirs(OUT, exist_ok=True)
    for sku, name, shape, colours, tag in PRODUCTS:
        with open(os.path.join(OUT, sku.lower() + ".svg"), "w", encoding="utf-8") as f:
            f.write(svg(sku, name, shape, colours, tag))
    with open(os.path.join(OUT, "placeholder.svg"), "w", encoding="utf-8") as f:
        f.write(placeholder())
    print(f"wrote {len(PRODUCTS) + 1} images to {os.path.normpath(OUT)}")


if __name__ == "__main__":
    main()
