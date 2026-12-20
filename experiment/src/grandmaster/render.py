"""Stage 2: render every position as an image at three 'glance' levels.

Style: Lichess-like brown board (light #F0D9B5, dark #B58863), standard
Unicode chess glyphs from the bundled DejaVu Sans font (free licence), white
at the bottom, no coordinates. Degradation = downscale -> upscale back to the
original size, Gaussian blur, contrast reduction. The final image is always
the same pixel size, so models receive comparable inputs.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

from .config import CONDITIONS, E, IMAGES, RESULTS, write_json
from .scoring import parse_placement

FONT_PATH = Path(__file__).with_name("DejaVuSans.ttf")
LIGHT, DARK = (240, 217, 181), (181, 136, 99)
# Unicode: outline glyphs (white set) 2654-2659, filled glyphs (black set) 265A-265F
OUTLINE = {"K": "\u2654", "Q": "\u2655", "R": "\u2656", "B": "\u2657", "N": "\u2658", "P": "\u2659"}
FILLED = {"K": "\u265a", "Q": "\u265b", "R": "\u265c", "B": "\u265d", "N": "\u265e", "P": "\u265f"}


def render_clear(placement_fen: str, size: int | None = None) -> Image.Image:
    size = size or E["image_size"]
    sq = size // 8
    img = Image.new("RGB", (size, size), LIGHT)
    d = ImageDraw.Draw(img)
    for r in range(8):
        for f in range(8):
            if (r + f) % 2 == 1:
                d.rectangle([f * sq, r * sq, (f + 1) * sq - 1, (r + 1) * sq - 1], fill=DARK)
    font = ImageFont.truetype(str(FONT_PATH), int(sq * 0.86))
    for square, sym in parse_placement(placement_fen).items():
        file_, rank = square % 8, square // 8
        x = file_ * sq + sq / 2
        y = (7 - rank) * sq + sq / 2 + sq * 0.02
        kind = sym.upper()
        fill = (252, 252, 250) if sym.isupper() else (28, 26, 24)
        # filled glyph in piece colour, then the outline glyph in near-black on top
        d.text((x, y), FILLED[kind], font=font, fill=fill, anchor="mm")
        d.text((x, y), OUTLINE[kind], font=font, fill=(20, 18, 16), anchor="mm")
    return img


def degrade(img: Image.Image, cond: dict) -> Image.Image:
    size = img.size[0]
    out = img
    if cond["downscale_to"] < size:
        out = out.resize((cond["downscale_to"],) * 2, Image.LANCZOS).resize((size, size), Image.BILINEAR)
    if cond["blur"] > 0:
        out = out.filter(ImageFilter.GaussianBlur(cond["blur"]))
    if cond["contrast"] != 1.0:
        out = ImageEnhance.Contrast(out).enhance(cond["contrast"])
    return out


def image_path(pos_id: str, board_type: str, condition: str) -> Path:
    return IMAGES / condition / f"{pos_id}_{board_type}.png"


def render_all(positions: list[dict], force: bool = False) -> None:
    n = 0
    for pos in positions:
        for board_type, fen in (("real", pos["real_fen"]), ("random", pos["random_fen"])):
            clear = None
            for cname, cond in CONDITIONS.items():
                p = image_path(pos["id"], board_type, cname)
                if p.exists() and not force:
                    continue
                p.parent.mkdir(parents=True, exist_ok=True)
                clear = clear or render_clear(fen)
                degrade(clear, cond).save(p, optimize=True)
                n += 1
    write_json(
        RESULTS / "render_settings.json",
        {
            "image_size_px": E["image_size"],
            "board_colours": {"light": "#F0D9B5", "dark": "#B58863"},
            "font": "DejaVu Sans (bundled), Unicode chess glyphs U+2654-265F",
            "orientation": "white at bottom, a1 bottom-left, no coordinates",
            "conditions": CONDITIONS,
            "degradation_pipeline": "LANCZOS downscale -> BILINEAR upscale -> GaussianBlur(radius) -> Contrast(factor)",
        },
    )
    print(f"[render] wrote {n} new images under {IMAGES}")
