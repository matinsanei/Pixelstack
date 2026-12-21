#!/usr/bin/env python3
"""
Generate lightweight, crisp, transparent-background animated GIF embroidery hoops
for Sara Studio storefront (zero runtime SVG/filter overhead).

Outputs into platform/apps/web/public/images/embroidery/:
  - wildflowers-hoop.gif
  - lavender-hoop.gif
  - rose-hoop.gif
  - splash-hoop.gif
  - splash-hoop-static.png
"""

from __future__ import annotations

import math
import os
from pathlib import Path
from typing import Callable, List, Tuple

from PIL import Image, ImageDraw

OUT_DIR = (
    Path(__file__).resolve().parent.parent
    / "platform"
    / "apps"
    / "web"
    / "public"
    / "images"
    / "embroidery"
)

# 2x supersampled canvas for silky anti-aliasing
SUP = 2
SIZE = 320 * SUP  # 640px render -> 320px final
FINAL_SIZE = 280
SPLASH_FINAL = 220

CX, CY = SIZE // 2, int(SIZE * 0.525)
HOOP_R = int(SIZE * 0.39)

# Sara Studio botanical thread palette
SAGE_DARK = (95, 111, 82, 255)
SAGE_LEAF = (107, 123, 92, 255)
SAGE_SOFT = (139, 159, 120, 255)
MUSTARD = (212, 160, 55, 255)
MUSTARD_LIGHT = (229, 188, 92, 255)
TERRACOTTA = (196, 107, 73, 255)
DUSTY_ROSE = (200, 125, 135, 255)
DUSTY_ROSE_LIGHT = (222, 162, 170, 255)
DUSTY_ROSE_DEEP = (168, 92, 102, 255)
LAVENDER = (138, 122, 156, 255)
LAVENDER_LIGHT = (176, 162, 192, 255)
LAVENDER_DEEP = (108, 94, 128, 255)
CREAM_PETAL = (250, 245, 234, 255)
LINEN_BASE = (244, 237, 223, 255)
LINEN_WEAVE = (232, 223, 206, 120)
WOOD_DARK = (118, 86, 58, 255)
WOOD_MID = (158, 120, 84, 255)
WOOD_LIGHT = (196, 160, 122, 255)
BRASS = (186, 152, 82, 255)
BRASS_DARK = (132, 104, 52, 255)
NEEDLE_STEEL = (190, 196, 202, 255)
NEEDLE_EDGE = (108, 114, 120, 255)
TRANSPARENT = (0, 0, 0, 0)


def cubic_pts(
    p0: Tuple[float, float],
    p1: Tuple[float, float],
    p2: Tuple[float, float],
    p3: Tuple[float, float],
    n: int = 40,
) -> List[Tuple[float, float]]:
    pts = []
    for i in range(n + 1):
        t = i / n
        mt = 1 - t
        x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


def quad_pts(
    p0: Tuple[float, float],
    p1: Tuple[float, float],
    p2: Tuple[float, float],
    n: int = 24,
) -> List[Tuple[float, float]]:
    pts = []
    for i in range(n + 1):
        t = i / n
        mt = 1 - t
        x = mt**2 * p0[0] + 2 * mt * t * p1[0] + t**2 * p2[0]
        y = mt**2 * p0[1] + 2 * mt * t * p1[1] + t**2 * p2[1]
        pts.append((x, y))
    return pts


def make_hoop_base() -> Tuple[Image.Image, Image.Image]:
    """Return (linen_interior_with_ring_below, hoop_rim_overlay) on transparent canvas."""
    base = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    bd = ImageDraw.Draw(base)

    # Outer soft shadow inside hoop margin
    shadow = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    sd = ImageDraw.Draw(shadow)
    sd.ellipse(
        [CX - HOOP_R - 18, CY - HOOP_R - 12, CX + HOOP_R + 18, CY + HOOP_R + 24],
        fill=(62, 48, 36, 36),
    )
    base.alpha_composite(shadow)

    # Linen cloth circle
    linen = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    ld = ImageDraw.Draw(linen)
    ld.ellipse([CX - HOOP_R + 10, CY - HOOP_R + 10, CX + HOOP_R - 10, CY + HOOP_R - 10], fill=LINEN_BASE)

    # Mask subtle cross-hatch linen weave strictly inside inner circle
    mask = Image.new("L", (SIZE, SIZE), 0)
    ImageDraw.Draw(mask).ellipse(
        [CX - HOOP_R + 14, CY - HOOP_R + 14, CX + HOOP_R - 14, CY + HOOP_R - 14], fill=255
    )
    weave = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    wd = ImageDraw.Draw(weave)
    step = 14
    for x in range(CX - HOOP_R, CX + HOOP_R, step):
        wd.line([(x, CY - HOOP_R), (x, CY + HOOP_R)], fill=LINEN_WEAVE, width=2)
    for y in range(CY - HOOP_R, CY + HOOP_R, step):
        wd.line([(CX - HOOP_R, y), (CX + HOOP_R, y)], fill=LINEN_WEAVE, width=2)
    linen.paste(Image.alpha_composite(linen, weave), (0, 0), mask)

    # Subtle stitched inner dashed ring guide
    inner_r = HOOP_R - 30
    num_dashes = 56
    for i in range(num_dashes):
        a0 = (i / num_dashes) * 2 * math.pi
        a1 = ((i + 0.45) / num_dashes) * 2 * math.pi
        ld.arc(
            [CX - inner_r, CY - inner_r, CX + inner_r, CY + inner_r],
            math.degrees(a0),
            math.degrees(a1),
            fill=(152, 140, 120, 110),
            width=3,
        )

    base.alpha_composite(linen)

    # Wooden hoop rim overlay
    rim = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    rd = ImageDraw.Draw(rim)

    # Brass screw block at top
    clasp_y = CY - HOOP_R - 32
    rd.rectangle([CX - 28, clasp_y + 16, CX - 6, clasp_y + 44], fill=WOOD_DARK)
    rd.rectangle([CX + 6, clasp_y + 16, CX + 28, clasp_y + 44], fill=WOOD_DARK)
    rd.line([(CX - 46, clasp_y + 24), (CX + 46, clasp_y + 24)], fill=BRASS_DARK, width=10)
    rd.line([(CX - 44, clasp_y + 22), (CX + 44, clasp_y + 22)], fill=BRASS, width=6)
    rd.ellipse([CX + 38, clasp_y + 10, CX + 58, clasp_y + 38], fill=BRASS, outline=BRASS_DARK, width=3)
    rd.ellipse([CX - 54, clasp_y + 13, CX - 38, clasp_y + 35], fill=BRASS_DARK)

    # Outer wooden bevel layers
    for dr, col, w in [
        (16, WOOD_DARK, 18),
        (10, WOOD_MID, 14),
        (5, WOOD_LIGHT, 6),
        (-2, WOOD_DARK, 8),
        (-7, (206, 178, 142, 170), 4),
    ]:
        r = HOOP_R + dr - 6
        rd.ellipse([CX - r, CY - r, CX + r, CY + r], outline=col, width=w)

    return base, rim


def draw_polyline_partial(
    draw: ImageDraw.ImageDraw,
    pts: List[Tuple[float, float]],
    frac: float,
    color: Tuple[int, int, int, int],
    width: int,
) -> Tuple[float, float] | None:
    if frac <= 0 or len(pts) < 2:
        return None
    frac = min(1.0, frac)
    total_segs = len(pts) - 1
    end_f = frac * total_segs
    idx = int(end_f)
    sub = end_f - idx
    drawn = list(pts[: idx + 1])
    if idx < total_segs and sub > 0:
        x = pts[idx][0] + (pts[idx + 1][0] - pts[idx][0]) * sub
        y = pts[idx][1] + (pts[idx + 1][1] - pts[idx][1]) * sub
        drawn.append((x, y))
    if len(drawn) >= 2:
        draw.line(drawn, fill=color, width=width, joint="curve")
        # Round endcaps for thread plumpness
        r = width / 2.0
        for px, py in (drawn[0], drawn[-1]):
            draw.ellipse([px - r, py - r, px + r, py + r], fill=color)
        return drawn[-1]
    return None


def make_leaf_strokes(
    bx: float,
    by: float,
    angle_deg: float,
    length: float,
    spread: float,
    outer_col: Tuple[int, int, int, int],
    vein_col: Tuple[int, int, int, int],
) -> List[Tuple[List[Tuple[float, float]], Tuple[int, int, int, int], int]]:
    rad = math.radians(angle_deg)
    perp = rad + math.pi / 2
    tx, ty = bx + math.cos(rad) * length, by + math.sin(rad) * length
    l1 = (bx + math.cos(rad) * length * 0.45 + math.cos(perp) * spread, by + math.sin(rad) * length * 0.45 + math.sin(perp) * spread)
    r1 = (bx + math.cos(rad) * length * 0.45 - math.cos(perp) * spread, by + math.sin(rad) * length * 0.45 - math.sin(perp) * spread)
    mid = (bx + math.cos(rad) * length * 0.88, by + math.sin(rad) * length * 0.88)
    return [
        (quad_pts((bx, by), l1, (tx, ty), 18), outer_col, 9),
        (quad_pts((tx, ty), r1, (bx, by), 18), outer_col, 9),
        ([(bx, by), mid], vein_col, 5),
    ]


def make_petal_strokes(
    cx: float,
    cy: float,
    count: int,
    length: float,
    spread: float,
    color: Tuple[int, int, int, int],
    offset_deg: float = 0,
    width: int = 10,
) -> List[Tuple[List[Tuple[float, float]], Tuple[int, int, int, int], int]]:
    out = []
    for i in range(count):
        ang = offset_deg + i * (360.0 / count)
        rad = math.radians(ang)
        perp = rad + math.pi / 2
        tx = cx + math.cos(rad) * length
        ty = cy + math.sin(rad) * length
        c1 = (cx + math.cos(rad) * length * 0.56 + math.cos(perp) * spread, cy + math.sin(rad) * length * 0.56 + math.sin(perp) * spread)
        c2 = (cx + math.cos(rad) * length * 0.56 - math.cos(perp) * spread, cy + math.sin(rad) * length * 0.56 - math.sin(perp) * spread)
        out.append((quad_pts((cx, cy), c1, (tx, ty), 14), color, width))
        out.append((quad_pts((tx, ty), c2, (cx, cy), 14), color, width))
    return out


def make_french_knot(
    cx: float, cy: float, r: float, color: Tuple[int, int, int, int]
) -> List[Tuple[List[Tuple[float, float]], Tuple[int, int, int, int], int]]:
    pts = []
    for i in range(18):
        t = i / 17.0
        ang = t * 3.0 * math.pi
        rr = r * (0.25 + 0.75 * t)
        pts.append((cx + math.cos(ang) * rr, cy + math.sin(ang) * rr))
    return [(pts, color, int(max(6, r * 0.9)))]


def build_wildflowers() -> List[Tuple[List[Tuple[float, float]], Tuple[int, int, int, int], int]]:
    s: List[Tuple[List[Tuple[float, float]], Tuple[int, int, int, int], int]] = []
    bx, by = CX, CY + 135
    # Stems
    s.append((cubic_pts((bx - 6, by), (bx - 42, by - 62), (bx - 88, by - 122), (bx - 108, by - 196)), SAGE_DARK, 7))
    s.append((cubic_pts((bx - 2, by), (bx - 18, by - 78), (bx - 36, by - 148), (bx - 44, by - 238)), SAGE_LEAF, 7))
    s.append((cubic_pts((bx, by), (bx + 6, by - 92), (bx + 12, by - 168), (bx + 18, by - 262)), SAGE_DARK, 8))
    s.append((cubic_pts((bx + 4, by), (bx + 40, by - 76), (bx + 76, by - 144), (bx + 98, by - 212)), SAGE_LEAF, 7))
    s.append((cubic_pts((bx + 8, by), (bx + 54, by - 46), (bx + 104, by - 92), (bx + 132, by - 148)), SAGE_DARK, 6))
    # Leaves
    s += make_leaf_strokes(bx - 38, by - 58, -148, 62, 16, SAGE_LEAF, SAGE_SOFT)
    s += make_leaf_strokes(bx - 68, by - 118, -128, 52, 14, SAGE_DARK, SAGE_SOFT)
    s += make_leaf_strokes(bx + 14, by - 94, -36, 58, 15, SAGE_DARK, SAGE_SOFT)
    s += make_leaf_strokes(bx + 44, by - 62, -24, 64, 16, SAGE_LEAF, SAGE_SOFT)
    s += make_leaf_strokes(bx + 88, by - 118, -12, 48, 13, SAGE_LEAF, SAGE_SOFT)
    # Chamomile blossom (top center)
    s += make_petal_strokes(bx + 18, by - 262, 8, 42, 12, CREAM_PETAL, 12, 10)
    s += make_french_knot(bx + 18, by - 262, 14, MUSTARD)
    # Dusty rose daisy (left)
    s += make_petal_strokes(bx - 108, by - 196, 6, 36, 13, DUSTY_ROSE, 20, 10)
    s += make_french_knot(bx - 108, by - 196, 11, MUSTARD_LIGHT)
    # Terracotta blossom (right)
    s += make_petal_strokes(bx + 98, by - 212, 6, 38, 13, TERRACOTTA, 8, 10)
    s += make_french_knot(bx + 98, by - 212, 11, CREAM_PETAL)
    # Mustard & rose bud accents
    s += make_french_knot(bx - 44, by - 238, 13, MUSTARD)
    s += make_french_knot(bx - 30, by - 224, 9, MUSTARD_LIGHT)
    s += make_french_knot(bx + 132, by - 148, 12, DUSTY_ROSE_LIGHT)
    s += make_french_knot(bx + 118, by - 134, 9, DUSTY_ROSE_DEEP)
    # Delicate ribbon tie
    s.append((quad_pts((bx - 22, by - 8), (bx, by + 6), (bx + 24, by - 8), 16), TERRACOTTA, 8))
    return s


def build_lavender() -> List[Tuple[List[Tuple[float, float]], Tuple[int, int, int, int], int]]:
    s: List[Tuple[List[Tuple[float, float]], Tuple[int, int, int, int], int]] = []
    bx, by = CX, CY + 148
    stems = [
        (bx - 6, by, bx - 32, by - 100, bx - 74, by - 178, bx - 92, by - 256),
        (bx - 2, by, bx - 14, by - 108, bx - 28, by - 196, bx - 34, by - 286),
        (bx + 2, by, bx + 10, by - 112, bx + 20, by - 204, bx + 28, by - 294),
        (bx + 6, by, bx + 36, by - 96, bx + 68, by - 174, bx + 88, by - 248),
    ]
    for st in stems:
        pts = cubic_pts((st[0], st[1]), (st[2], st[3]), (st[4], st[5]), (st[6], st[7]), 36)
        s.append((pts, SAGE_DARK, 7))
    s += make_leaf_strokes(bx - 22, by - 76, -152, 68, 14, SAGE_LEAF, SAGE_SOFT)
    s += make_leaf_strokes(bx - 4, by - 96, -124, 58, 13, SAGE_DARK, SAGE_SOFT)
    s += make_leaf_strokes(bx + 18, by - 84, -32, 68, 14, SAGE_LEAF, SAGE_SOFT)
    s += make_leaf_strokes(bx + 42, by - 64, -18, 56, 12, SAGE_DARK, SAGE_SOFT)
    # Lavender buds clustered along upper tips
    palette = [LAVENDER_DEEP, LAVENDER, LAVENDER_LIGHT]
    for idx, st in enumerate(stems):
        pts = cubic_pts((st[0], st[1]), (st[2], st[3]), (st[4], st[5]), (st[6], st[7]), 36)
        for k in range(20, 37, 3):
            px, py = pts[k]
            col = palette[(k + idx) % 3]
            r = 12 if k < 34 else 9
            s += make_french_knot(px - 10, py + 4, r, col)
            s += make_french_knot(px + 10, py - 4, r, palette[(k + idx + 1) % 3])
    s.append((quad_pts((bx - 24, by - 14), (bx, by + 2), (bx + 26, by - 14), 16), DUSTY_ROSE, 9))
    return s


def build_rose() -> List[Tuple[List[Tuple[float, float]], Tuple[int, int, int, int], int]]:
    s: List[Tuple[List[Tuple[float, float]], Tuple[int, int, int, int], int]] = []
    # Olive leaves wreathing central rose
    for ang, ln, col in [
        (-155, 118, SAGE_DARK),
        (-125, 102, SAGE_LEAF),
        (-55, 108, SAGE_DARK),
        (-25, 118, SAGE_LEAF),
        (35, 104, SAGE_LEAF),
        (145, 106, SAGE_DARK),
    ]:
        s += make_leaf_strokes(CX, CY + 6, ang, ln, 26, col, SAGE_SOFT)

    # Woven-wheel rose concentric arcs
    s += make_french_knot(CX, CY, 16, DUSTY_ROSE_DEEP)
    rings = [
        (4, 34, DUSTY_ROSE_DEEP, 14, 15),
        (5, 58, DUSTY_ROSE, 16, 40),
        (6, 82, DUSTY_ROSE_LIGHT, 16, 8),
    ]
    for count, rad, col, width, off in rings:
        for i in range(count):
            a0 = math.radians(off + i * (360.0 / count))
            a1 = math.radians(off + i * (360.0 / count) + (300.0 / count))
            am = (a0 + a1) / 2
            p0 = (CX + math.cos(a0) * rad * 0.88, CY + math.sin(a0) * rad * 0.88)
            p2 = (CX + math.cos(a1) * rad * 0.94, CY + math.sin(a1) * rad * 0.94)
            p1 = (CX + math.cos(am) * rad * 1.24, CY + math.sin(am) * rad * 1.24)
            s.append((quad_pts(p0, p1, p2, 16), col, width))

    # Small golden chamomile side buds
    s += make_french_knot(CX - 98, CY - 58, 12, MUSTARD)
    s += make_french_knot(CX + 104, CY - 46, 12, MUSTARD_LIGHT)
    s += make_french_knot(CX - 82, CY + 78, 10, CREAM_PETAL)
    s += make_french_knot(CX + 86, CY + 72, 10, TERRACOTTA)
    return s


def draw_needle(draw: ImageDraw.ImageDraw, tip: Tuple[float, float]) -> None:
    tx, ty = tip
    ang = math.radians(-38)
    length = 78
    ex = tx + math.cos(ang) * length
    ey = ty + math.sin(ang) * length
    # Subtle drop shadow
    draw.line([(tx + 4, ty + 6), (ex + 4, ey + 6)], fill=(60, 48, 36, 60), width=7)
    # Trailing thread curve from needle eye
    tpts = quad_pts((ex, ey), (ex + 34, ey - 18), (ex + 54, ey + 28), 16)
    draw.line(tpts, fill=TERRACOTTA, width=4)
    # Steel needle body
    draw.line([(tx, ty), (ex, ey)], fill=NEEDLE_EDGE, width=8)
    draw.line([(tx, ty), (ex, ey)], fill=NEEDLE_STEEL, width=5)
    # Brass eye glint
    draw.ellipse([ex - 5, ey - 5, ex + 5, ey + 5], fill=(240, 236, 224, 255), outline=NEEDLE_EDGE, width=2)


def rgba_to_gif_frame(img: Image.Image, target_size: int) -> Image.Image:
    """Downsample RGBA image and quantize cleanly with reserved transparency index 0."""
    resized = img.resize((target_size, target_size), Image.Resampling.LANCZOS)
    alpha = resized.getchannel("A")
    # Convert RGB with warm cream matte for anti-aliased edge blending
    bg = Image.new("RGB", (target_size, target_size), (247, 243, 235))
    bg.paste(resized, mask=alpha)
    pal = bg.quantize(colors=63, method=Image.Quantize.MEDIANCUT)
    raw_pal = pal.getpalette() or []
    shifted = Image.new("P", (target_size, target_size), 0)
    get_px = getattr(pal, "get_flattened_data", pal.getdata)
    get_al = getattr(alpha, "get_flattened_data", alpha.getdata)
    shifted_data = [p + 1 for p in get_px()]
    alpha_data = get_al()
    out_data = [0 if a < 110 else px for px, a in zip(shifted_data, alpha_data)]
    shifted.putdata(out_data)
    new_pal = [247, 243, 235] + raw_pal[: 63 * 3]
    new_pal += [0] * (768 - len(new_pal))
    shifted.putpalette(new_pal)
    shifted.info["transparency"] = 0
    return shifted


def render_gif(
    name: str,
    builder: Callable[[], List[Tuple[List[Tuple[float, float]], Tuple[int, int, int, int], int]]],
    final_size: int = FINAL_SIZE,
    anim_frames: int = 16,
    hold_frames: int = 5,
    duration_ms: int = 110,
    save_static: bool = False,
) -> None:
    base, rim = make_hoop_base()
    strokes = builder()
    total_len = len(strokes)

    frames: List[Image.Image] = []
    # Progressive stitch frames
    for fi in range(anim_frames + hold_frames):
        frame = base.copy()
        layer = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
        ld = ImageDraw.Draw(layer)
        tip = None

        if fi < anim_frames:
            progress = (fi + 1) / anim_frames
            exact = progress * total_len
            for si, (pts, col, w) in enumerate(strokes):
                if si < int(exact):
                    tip = draw_polyline_partial(ld, pts, 1.0, col, w)
                elif si == int(exact):
                    tip = draw_polyline_partial(ld, pts, exact - int(exact), col, w)
        else:
            for pts, col, w in strokes:
                draw_polyline_partial(ld, pts, 1.0, col, w)

        frame.alpha_composite(layer)
        frame.alpha_composite(rim)
        if tip is not None and fi < anim_frames:
            nd = ImageDraw.Draw(frame)
            draw_needle(nd, tip)

        if save_static and fi == anim_frames:
            static_png = frame.resize((final_size, final_size), Image.Resampling.LANCZOS)
            static_png.save(OUT_DIR / f"{name}-static.png", optimize=True)

        frames.append(rgba_to_gif_frame(frame, final_size))

    durations = [duration_ms] * anim_frames + [duration_ms * 2] * hold_frames
    out_path = OUT_DIR / f"{name}.gif"
    frames[0].save(
        out_path,
        save_all=True,
        append_images=frames[1:],
        duration=durations,
        loop=0,
        disposal=2,
        transparency=0,
        optimize=True,
    )
    kb = out_path.stat().st_size / 1024.0
    print(f"Generated {out_path.name}: {final_size}x{final_size}, {len(frames)} frames, {kb:.1f} KB")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    render_gif("wildflowers-hoop", build_wildflowers, FINAL_SIZE, anim_frames=16, hold_frames=6, duration_ms=115, save_static=True)
    render_gif("lavender-hoop", build_lavender, FINAL_SIZE, anim_frames=16, hold_frames=6, duration_ms=115, save_static=True)
    render_gif("rose-hoop", build_rose, FINAL_SIZE, anim_frames=16, hold_frames=6, duration_ms=115, save_static=True)
    render_gif(
        "splash-hoop",
        build_wildflowers,
        SPLASH_FINAL,
        anim_frames=14,
        hold_frames=5,
        duration_ms=95,
        save_static=True,
    )


if __name__ == "__main__":
    main()
