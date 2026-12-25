"""
Procedural 16-bit Pixel-Art Animated GIF Generator:
Sonic & Tails running through Chemical Plant Zone (Sonic the Hedgehog 2)
with full 360-degree Loop-de-Loops, parallax neon skyline, Mega Mack chemical
liquid, spinning golden rings, starpost checkpoints, and speed boosters.

Output: 480x270 (16:9 native 16-bit widescreen) seamless looping GIF.
"""

import math
import os
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

WIDTH = 480
HEIGHT = 270
WORLD_W = 960
N_FRAMES = 144
FRAME_DURATION_MS = 30  # ~33.3 fps -> 4.32s seamless loop

GROUND_Y = 206
LOOP_R = 62
LOOP_CY = GROUND_Y - LOOP_R  # 144 (top of loop at y = 82)
LOOP_CENTERS_X = [260, 740]

# --- 16-bit Chemical Plant Color Palette ---
COL_SKY_BANDS = [
    (6, 6, 30),
    (10, 12, 48),
    (16, 18, 72),
    (22, 24, 96),
    (32, 28, 118),
    (48, 30, 134),
]

# --- Pixel-Art Sprite Builder ---
# We draw Sonic and Tails on high-craft 32x32 / 36x32 RGBA pixel canvases
# so they have recognizable Sonic 2 proportions, quills, eyes, shoes, and twin tails.

def _make_canvas(w, h):
    return Image.new("RGBA", (w, h), (0, 0, 0, 0))


def _px(draw, x, y, color):
    draw.point((x, y), fill=color)


def _rect(draw, x0, y0, x1, y1, color):
    draw.rectangle([x0, y0, x1, y1], fill=color)


def build_sonic_frames():
    """Create 4 crisp 16-bit running frames of Sonic (facing right, 36x36)."""
    BLUE_DARK = (14, 34, 128, 255)
    BLUE_MID = (26, 76, 224, 255)
    BLUE_BRIGHT = (56, 128, 255, 255)
    BLUE_HI = (116, 184, 255, 255)
    PEACH = (248, 200, 144, 255)
    PEACH_SH = (212, 148, 92, 255)
    WHITE = (248, 248, 252, 255)
    BLACK = (12, 14, 28, 255)
    GREEN = (24, 196, 88, 255)
    RED = (232, 28, 36, 255)
    RED_DARK = (156, 16, 24, 255)
    RED_HI = (255, 104, 104, 255)
    GOLD = (248, 216, 40, 255)

    frames = []
    for f in range(4):
        im = _make_canvas(36, 36)
        d = ImageDraw.Draw(im)
        bob = 0 if (f % 2 == 0) else 1

        # --- Back quills (swept horizontally for high-speed run) ---
        # Top quill
        d.polygon([(14, 6 + bob), (3, 9 + bob), (11, 13 + bob)], fill=BLUE_MID, outline=BLUE_DARK)
        d.line([(13, 7 + bob), (6, 9 + bob)], fill=BLUE_HI)
        # Mid quill
        d.polygon([(13, 11 + bob), (1, 15 + bob), (12, 18 + bob)], fill=BLUE_MID, outline=BLUE_DARK)
        d.line([(12, 12 + bob), (4, 15 + bob)], fill=BLUE_BRIGHT)
        # Lower quill
        d.polygon([(14, 16 + bob), (4, 20 + bob), (14, 22 + bob)], fill=BLUE_DARK)
        d.line([(13, 17 + bob), (7, 19 + bob)], fill=BLUE_MID)

        # --- Torso (leaning forward) ---
        d.ellipse([13, 16 + bob, 24, 26 + bob], fill=BLUE_MID, outline=BLUE_DARK)
        # Peach belly
        d.ellipse([17, 18 + bob, 23, 24 + bob], fill=PEACH)
        d.point((18, 23 + bob), fill=PEACH_SH)
        # Back arm (white glove)
        arm_dx = [0, 1, 0, -1][f]
        d.line([(15, 19 + bob), (10 + arm_dx, 22 + bob)], fill=PEACH, width=2)
        d.ellipse([7 + arm_dx, 20 + bob, 11 + arm_dx, 24 + bob], fill=WHITE, outline=BLUE_DARK)

        # --- Head (iconic Sonic silhouette leaning forward) ---
        d.ellipse([14, 5 + bob, 28, 19 + bob], fill=BLUE_MID, outline=BLUE_DARK)
        # Forehead highlight
        d.arc([16, 6 + bob, 26, 15 + bob], 200, 320, fill=BLUE_HI)
        # Ear
        d.polygon([(19, 6 + bob), (22, 2 + bob), (24, 7 + bob)], fill=BLUE_MID, outline=BLUE_DARK)
        d.point((22, 4 + bob), fill=PEACH)
        d.point((22, 5 + bob), fill=PEACH)

        # Connected white eyes
        _rect(d, 21, 8 + bob, 27, 14 + bob, WHITE)
        d.point((21, 8 + bob), fill=BLUE_MID)
        # Pupils (determined Sonic brow)
        _rect(d, 24, 10 + bob, 25, 13 + bob, BLACK)
        _rect(d, 26, 10 + bob, 27, 13 + bob, BLACK)
        d.point((24, 10 + bob), fill=GREEN)
        d.point((26, 10 + bob), fill=GREEN)
        # Brow ridge
        d.line([(21, 8 + bob), (27, 9 + bob)], fill=BLUE_DARK)

        # Muzzle & pointed nose
        d.ellipse([21, 13 + bob, 30, 18 + bob], fill=PEACH, outline=PEACH_SH)
        _rect(d, 29, 13 + bob, 31, 14 + bob, BLACK)
        d.point((30, 13 + bob), fill=WHITE)  # nose specular
        # Confident smirk
        d.line([(24, 16 + bob), (28, 16 + bob)], fill=BLACK)

        # --- Iconic Figure-8 / Peel-out Super-Speed Blur Legs ---
        # Outer red speed ring + white stripe streaks that rotate over 4 frames
        cx, cy = 19, 29
        # Draw figure-8 blur loops (Sonic CD / Sonic 2 high-speed feet!)
        if f == 0:
            d.ellipse([11, 25, 22, 34], fill=RED, outline=RED_DARK)
            d.ellipse([18, 25, 29, 34], fill=RED_HI, outline=RED_DARK)
            d.line([(13, 29), (27, 29)], fill=WHITE, width=2)
            d.ellipse([15, 27, 19, 31], fill=BLUE_BRIGHT)
            d.point((24, 28), fill=GOLD)
        elif f == 1:
            d.ellipse([13, 25, 27, 34], fill=RED, outline=RED_DARK)
            d.ellipse([16, 26, 24, 33], fill=RED_HI)
            d.line([(15, 27), (25, 32)], fill=WHITE, width=2)
            d.line([(15, 32), (25, 27)], fill=WHITE, width=1)
            d.point((20, 29), fill=GOLD)
        elif f == 2:
            d.ellipse([11, 25, 22, 34], fill=RED_HI, outline=RED_DARK)
            d.ellipse([18, 25, 29, 34], fill=RED, outline=RED_DARK)
            d.line([(14, 31), (26, 27)], fill=WHITE, width=2)
            d.ellipse([21, 27, 25, 31], fill=BLUE_BRIGHT)
            d.point((16, 28), fill=GOLD)
        else:
            d.ellipse([12, 26, 28, 34], fill=RED, outline=RED_DARK)
            d.arc([13, 26, 27, 34], 0, 220, fill=WHITE)
            d.arc([15, 27, 25, 33], 180, 360, fill=RED_HI)
            d.point((22, 30), fill=GOLD)

        # Front arm pumping
        d.line([(20, 19 + bob), (25 - arm_dx, 22 + bob)], fill=PEACH, width=2)
        d.ellipse([24 - arm_dx, 20 + bob, 28 - arm_dx, 24 + bob], fill=WHITE, outline=BLUE_DARK)

        frames.append(im)
    return frames


def build_tails_frames():
    """Create 4 crisp 16-bit running frames of Tails with spinning twin tails (40x36)."""
    ORG_DARK = (160, 72, 12, 255)
    ORG_MID = (244, 144, 24, 255)
    ORG_BRIGHT = (255, 188, 56, 255)
    WHITE = (248, 248, 252, 255)
    WHITE_SH = (212, 218, 232, 255)
    BLACK = (16, 16, 28, 255)
    RED = (232, 28, 36, 255)
    RED_DARK = (156, 16, 24, 255)
    BLUE_EYE = (32, 120, 232, 255)

    frames = []
    for f in range(4):
        im = _make_canvas(40, 36)
        d = ImageDraw.Draw(im)
        bob = 0 if (f % 2 == 0) else 1

        # --- Iconic Twin Spinning Tails (propeller blur behind Tails!) ---
        # Draw two alternating fluffy orange/white tails whipping in a circle
        t_phase = f
        if t_phase == 0:
            d.ellipse([1, 14 + bob, 16, 22 + bob], fill=ORG_MID, outline=ORG_DARK)
            d.ellipse([1, 16 + bob, 7, 21 + bob], fill=WHITE)
            d.ellipse([3, 21 + bob, 16, 27 + bob], fill=ORG_BRIGHT, outline=ORG_DARK)
            d.ellipse([3, 22 + bob, 8, 26 + bob], fill=WHITE)
        elif t_phase == 1:
            d.ellipse([2, 16 + bob, 16, 26 + bob], fill=ORG_BRIGHT, outline=ORG_DARK)
            d.line([(3, 20 + bob), (14, 22 + bob)], fill=WHITE, width=3)
            d.line([(4, 18 + bob), (14, 24 + bob)], fill=ORG_MID, width=2)
        elif t_phase == 2:
            d.ellipse([2, 13 + bob, 16, 20 + bob], fill=ORG_BRIGHT, outline=ORG_DARK)
            d.ellipse([2, 14 + bob, 7, 19 + bob], fill=WHITE)
            d.ellipse([1, 20 + bob, 16, 28 + bob], fill=ORG_MID, outline=ORG_DARK)
            d.ellipse([1, 22 + bob, 7, 27 + bob], fill=WHITE)
        else:
            d.ellipse([2, 15 + bob, 16, 27 + bob], fill=ORG_MID, outline=ORG_DARK)
            d.arc([2, 16 + bob, 15, 26 + bob], 30, 260, fill=WHITE)
            d.line([(4, 21 + bob), (15, 21 + bob)], fill=ORG_BRIGHT, width=2)

        # --- Torso ---
        d.ellipse([16, 17 + bob, 27, 27 + bob], fill=ORG_MID, outline=ORG_DARK)
        # White fluffy chest tuft
        d.ellipse([21, 19 + bob, 27, 25 + bob], fill=WHITE)

        # --- Head ---
        d.ellipse([17, 7 + bob, 31, 20 + bob], fill=ORG_MID, outline=ORG_DARK)
        # Big fox ears (orange outer, white inner)
        d.polygon([(19, 9 + bob), (18, 2 + bob), (24, 7 + bob)], fill=ORG_MID, outline=ORG_DARK)
        d.polygon([(20, 8 + bob), (20, 4 + bob), (22, 7 + bob)], fill=WHITE)
        d.polygon([(24, 8 + bob), (27, 2 + bob), (29, 9 + bob)], fill=ORG_MID, outline=ORG_DARK)
        d.polygon([(26, 8 + bob), (27, 4 + bob), (28, 8 + bob)], fill=WHITE)

        # Forehead hair bangs
        d.line([(29, 9 + bob), (33, 8 + bob)], fill=ORG_BRIGHT, width=2)
        d.line([(29, 11 + bob), (32, 11 + bob)], fill=ORG_MID)

        # White muzzle cheeks
        d.ellipse([22, 14 + bob, 33, 20 + bob], fill=WHITE, outline=WHITE_SH)
        # Eyes
        _rect(d, 24, 10 + bob, 29, 15 + bob, WHITE)
        _rect(d, 26, 12 + bob, 27, 14 + bob, BLACK)
        _rect(d, 28, 12 + bob, 29, 14 + bob, BLACK)
        d.point((26, 12 + bob), fill=BLUE_EYE)
        d.point((28, 12 + bob), fill=BLUE_EYE)
        # Cute black fox nose
        _rect(d, 32, 15 + bob, 33, 16 + bob, BLACK)

        # --- Fast Running Shoes (red & white) ---
        if f in (0, 2):
            d.ellipse([15, 26, 25, 34], fill=RED, outline=RED_DARK)
            d.ellipse([22, 26, 32, 34], fill=WHITE, outline=RED_DARK)
            d.rectangle([26, 28, 32, 33], fill=RED)
            d.line([(16, 30), (30, 30)], fill=WHITE, width=2)
        else:
            d.ellipse([17, 26, 30, 34], fill=RED, outline=RED_DARK)
            d.line([(18, 28), (28, 32)], fill=WHITE, width=2)
            d.line([(18, 32), (28, 28)], fill=WHITE, width=2)

        # Gloves
        arm_dx = [0, 1, 0, -1][f]
        d.ellipse([26 + arm_dx, 20 + bob, 30 + arm_dx, 24 + bob], fill=WHITE, outline=ORG_DARK)

        frames.append(im)
    return frames


def build_ring_frames():
    """Create 4 spinning golden ring sprites (14x14)."""
    GOLD_HI = (255, 248, 144, 255)
    GOLD_MID = (248, 200, 32, 255)
    GOLD_DARK = (176, 112, 16, 255)
    frames = []
    widths = [12, 8, 3, 8]
    for w in widths:
        im = _make_canvas(14, 14)
        d = ImageDraw.Draw(im)
        x0 = (14 - w) // 2
        x1 = x0 + w - 1
        d.ellipse([x0, 1, x1, 12], outline=GOLD_DARK, width=2)
        if w >= 6:
            d.ellipse([x0 + 1, 2, x1 - 1, 11], outline=GOLD_MID, width=2)
            d.arc([x0 + 1, 2, x1 - 1, 11], 200, 330, fill=GOLD_HI)
        else:
            d.rectangle([x0, 2, x1, 11], fill=GOLD_MID)
            d.line([(x0 + 1, 2), (x0 + 1, 11)], fill=GOLD_HI)
        frames.append(im)
    return frames


# --- Background & Parallax Layer Generators ---

def build_sky_backdrop():
    """Static deep indigo/violet Chemical Plant night sky with stars."""
    im = Image.new("RGB", (WIDTH, HEIGHT), COL_SKY_BANDS[0])
    d = ImageDraw.Draw(im)
    # Genesis-style horizontal banded gradient
    band_h = 34
    for i, col in enumerate(COL_SKY_BANDS):
        y0 = i * band_h
        y1 = min(HEIGHT, (i + 1) * band_h)
        d.rectangle([0, y0, WIDTH, y1], fill=col)
        # Subtle 1px dithering line between bands
        if i > 0:
            for x in range(0, WIDTH, 2):
                d.point((x, y0), fill=COL_SKY_BANDS[i - 1])
                d.point((x + 1, y0 - 1), fill=col)

    # Lower magenta-indigo horizon glow above Mega Mack
    for y in range(180, HEIGHT):
        t = (y - 180) / float(HEIGHT - 180)
        r = int(48 + t * 56)
        g = int(24 + t * 14)
        b = int(124 + t * 30)
        d.line([(0, y), (WIDTH, y)], fill=(r, g, b))

    # Crisp pixel stars
    rng = np.random.default_rng(1992)  # Sonic 2 release year!
    for _ in range(55):
        sx = int(rng.integers(0, WIDTH))
        sy = int(rng.integers(4, 130))
        bright = int(rng.integers(140, 255))
        c = (bright, bright, 255)
        d.point((sx, sy), fill=c)
        if bright > 225:
            d.point((sx - 1, sy), fill=(110, 130, 210))
            d.point((sx + 1, sy), fill=(110, 130, 210))
    return im


def build_far_skyline_tile():
    """240px wide seamlessly tiling distant Chemical Plant skyline (scrolls at 0.25x)."""
    W = 240
    im = _make_canvas(W, HEIGHT)
    d = ImageDraw.Draw(im)

    SIL_DARK = (16, 20, 62, 255)
    SIL_MID = (24, 32, 86, 255)
    SIL_EDGE = (44, 60, 128, 255)
    WIN_YEL = (248, 224, 88, 255)
    WIN_CYN = (72, 232, 248, 255)
    WIN_PNK = (248, 88, 200, 255)

    # Skyscrapers, domed reactors, and chemical spires
    buildings = [
        (4, 96, 28, 210, "tower"),
        (30, 118, 52, 210, "dome"),
        (54, 78, 84, 210, "spire"),
        (86, 126, 112, 210, "flat"),
        (114, 90, 146, 210, "twin"),
        (148, 110, 174, 210, "dome"),
        (176, 72, 206, 210, "spire"),
        (208, 108, 236, 210, "tower"),
    ]
    for x0, y0, x1, y1, kind in buildings:
        d.rectangle([x0, y0, x1, y1], fill=SIL_DARK)
        d.rectangle([x0, y0, x0 + 3, y1], fill=SIL_EDGE)
        d.line([(x0, y0), (x1, y0)], fill=SIL_EDGE)
        if kind == "spire":
            mx = (x0 + x1) // 2
            d.line([(mx, y0 - 22), (mx, y0)], fill=SIL_EDGE, width=2)
            d.point((mx, y0 - 23), fill=WIN_PNK)
        elif kind == "dome":
            d.chord([x0, y0 - 12, x1, y0 + 12], 180, 360, fill=SIL_MID, outline=SIL_EDGE)
        elif kind == "twin":
            d.rectangle([x0 + 4, y0 - 14, x0 + 11, y0], fill=SIL_MID)
            d.rectangle([x1 - 11, y0 - 14, x1 - 4, y0], fill=SIL_MID)

        # Glowing pixel window grids
        for wy in range(y0 + 6, 196, 7):
            for wx in range(x0 + 5, x1 - 4, 5):
                h = (wx * 31 + wy * 17) % 11
                if h < 4:
                    col = WIN_CYN if h == 0 else (WIN_PNK if h == 1 else WIN_YEL)
                    d.rectangle([wx, wy, wx + 2, wy + 2], fill=col)

    return im


def build_mid_refinery_tile():
    """480px wide seamlessly tiling midground chemical plant pipes, vats & girders (0.5x)."""
    W = 480
    im = _make_canvas(W, HEIGHT)
    d = ImageDraw.Draw(im)

    STEEL_DARK = (26, 40, 84, 255)
    STEEL_MID = (44, 68, 124, 255)
    STEEL_HI = (78, 112, 176, 255)
    GLASS = (48, 136, 180, 175)
    GLASS_HI = (140, 232, 255, 220)
    CHEM_PNK = (232, 56, 176, 230)
    CHEM_HI = (255, 148, 224, 240)
    HAZ_YEL = (240, 204, 32, 255)

    # Horizontal distant truss bridge
    d.rectangle([0, 152, W, 162], fill=STEEL_DARK)
    d.line([(0, 152), (W, 152)], fill=STEEL_HI)
    d.line([(0, 162), (W, 162)], fill=STEEL_MID)
    for x in range(0, W, 16):
        d.line([(x, 152), (x + 8, 162)], fill=STEEL_MID)
        d.line([(x + 8, 162), (x + 16, 152)], fill=STEEL_MID)

    # Giant glass chemical vats with glowing Mega Mack pink liquid
    for vx in [44, 172, 310, 420]:
        # Steel frame
        d.rectangle([vx - 4, 108, vx + 36, 225], fill=STEEL_DARK, outline=STEEL_MID)
        # Glass cylinder
        d.rectangle([vx, 114, vx + 32, 215], fill=GLASS)
        # Pink chemical fill inside
        fill_top = 148 + (vx % 23)
        d.rectangle([vx + 1, fill_top, vx + 31, 214], fill=CHEM_PNK)
        d.line([(vx + 1, fill_top), (vx + 31, fill_top)], fill=CHEM_HI, width=2)
        # Glass specular reflection bar
        d.rectangle([vx + 4, 116, vx + 7, 212], fill=GLASS_HI)
        # Top cap with hazard stripes
        d.rectangle([vx - 6, 102, vx + 38, 110], fill=STEEL_MID, outline=STEEL_HI)
        for sx in range(vx - 4, vx + 36, 8):
            d.rectangle([sx, 104, sx + 3, 108], fill=HAZ_YEL)

    # Criss-crossing cyan/teal chemical pipelines
    for py in [128, 178]:
        d.rectangle([0, py, W, py + 7], fill=(24, 88, 120, 255))
        d.line([(0, py + 1), (W, py + 1)], fill=(92, 220, 240, 255))
        d.line([(0, py + 6), (W, py + 6)], fill=(16, 48, 76, 255))
        # Pipe joints
        for jx in range(0, W, 48):
            d.rectangle([jx, py - 2, jx + 5, py + 9], fill=STEEL_HI, outline=STEEL_DARK)

    return im


def draw_checkered_road_segment(d, x0, x1, y_top):
    """Draw iconic Sonic 2 Chemical Plant blue-checkered steel roadway with hazard stripes."""
    ROAD_H = 38
    DECK_DARK = (24, 34, 72, 255)
    DECK_BLUE1 = (44, 68, 136, 255)
    DECK_BLUE2 = (66, 98, 176, 255)
    DECK_HI = (128, 168, 232, 255)
    CYAN_NEON = (64, 240, 255, 255)
    HAZ_YEL = (248, 216, 32, 255)
    HAZ_BLK = (20, 20, 32, 255)

    # Top metallic rail
    d.rectangle([x0, y_top, x1, y_top + 3], fill=DECK_HI)
    d.line([(x0, y_top), (x1, y_top)], fill=(204, 228, 255, 255))

    # Yellow/black diagonal hazard caution strip (y_top+4 .. y_top+9)
    d.rectangle([x0, y_top + 4, x1, y_top + 9], fill=HAZ_BLK)
    for x in range(x0 - 8, x1 + 8, 12):
        poly = [
            (x, y_top + 9),
            (x + 6, y_top + 9),
            (x + 10, y_top + 4),
            (x + 4, y_top + 4),
        ]
        d.polygon(poly, fill=HAZ_YEL)

    # Glowing cyan neon trim line
    d.rectangle([x0, y_top + 10, x1, y_top + 11], fill=CYAN_NEON)

    # Signature Sonic 2 Chemical Plant blue square checker tiles
    tile = 12
    for ty in range(y_top + 12, y_top + ROAD_H, tile):
        row = (ty - (y_top + 12)) // tile
        for tx in range(x0, x1, tile):
            col = (tx // tile + row) % 2
            c = DECK_BLUE2 if col == 0 else DECK_BLUE1
            d.rectangle([tx, ty, min(tx + tile - 1, x1), min(ty + tile - 1, y_top + ROAD_H)], fill=c)
            # Crisp 16-bit bevel
            d.line([(tx, ty), (min(tx + tile - 1, x1), ty)], fill=DECK_HI if col == 0 else DECK_BLUE2)
            d.line([(tx, min(ty + tile - 1, y_top + ROAD_H)), (min(tx + tile - 1, x1), min(ty + tile - 1, y_top + ROAD_H))], fill=DECK_DARK)


def draw_loop_structure(back_img, front_img, cx, cy, r):
    """
    Draw an authentic Sonic 2 Chemical Plant Loop-de-Loop split into:
      - back_img: drawn BEHIND Sonic & Tails (full ring back-wall + right/top arch)
      - front_img: drawn IN FRONT OF Sonic & Tails (the right-side entrance beam
        that Sonic runs behind as he ascends, giving true 2.5D Sonic 2 loop depth!)
    """
    bd = ImageDraw.Draw(back_img)
    fd = ImageDraw.Draw(front_img)

    OUTER_R = r + 18
    INNER_R = r - 2

    STEEL_DARK = (20, 28, 64, 255)
    STEEL_MID = (48, 74, 144, 255)
    STEEL_BRIGHT = (84, 122, 204, 255)
    STEEL_HI = (156, 198, 255, 255)
    CYAN_NEON = (64, 240, 255, 255)
    HAZ_YEL = (248, 216, 32, 255)
    HAZ_BLK = (18, 18, 30, 255)

    # Support stanchions holding the loop above the Mega Mack
    for sx in [cx - OUTER_R + 6, cx + OUTER_R - 18]:
        bd.rectangle([sx, cy, sx + 12, HEIGHT], fill=STEEL_DARK, outline=STEEL_MID)
        for ry in range(cy + 8, HEIGHT, 16):
            bd.rectangle([sx + 2, ry, sx + 10, ry + 4], fill=STEEL_BRIGHT)

    # Draw the loop ring in 72 crisp angular segments so we get authentic
    # alternating checkered blocks & yellow/black hazard stripes around the 360 curve!
    N_SEG = 72
    for i in range(N_SEG):
        a0 = (2 * math.pi * i) / N_SEG
        a1 = (2 * math.pi * (i + 1)) / N_SEG

        # Outer metallic rim
        p_out0 = (cx + OUTER_R * math.cos(a0), cy + OUTER_R * math.sin(a0))
        p_out1 = (cx + OUTER_R * math.cos(a1), cy + OUTER_R * math.sin(a1))
        p_mid0 = (cx + (r + 8) * math.cos(a0), cy + (r + 8) * math.sin(a0))
        p_mid1 = (cx + (r + 8) * math.cos(a1), cy + (r + 8) * math.sin(a1))
        p_in0 = (cx + INNER_R * math.cos(a0), cy + INNER_R * math.sin(a0))
        p_in1 = (cx + INNER_R * math.cos(a1), cy + INNER_R * math.sin(a1))

        # Checkered metallic outer band
        col_outer = STEEL_BRIGHT if (i % 2 == 0) else STEEL_MID
        bd.polygon([p_out0, p_out1, p_mid1, p_mid0], fill=col_outer, outline=STEEL_DARK)

        # Inner hazard-striped running track band
        col_inner = HAZ_YEL if (i % 2 == 0) else HAZ_BLK
        bd.polygon([p_mid0, p_mid1, p_in1, p_in0], fill=col_inner)

        # Neon cyan accent along the running surface
        bd.line([p_in0, p_in1], fill=CYAN_NEON, width=2)
        # Outer specular highlight
        bd.line([p_out0, p_out1], fill=STEEL_HI, width=1)

    # Draw glowing magenta-pink chemical accent bulbs at 8 cardinal points on outer ring
    for k in range(8):
        ang = k * math.pi / 4.0
        bx = int(cx + (r + 13) * math.cos(ang))
        by = int(cy + (r + 13) * math.sin(ang))
        bd.ellipse([bx - 3, by - 3, bx + 3, by + 3], fill=(248, 64, 184, 255), outline=STEEL_DARK)
        bd.point((bx - 1, by - 1), fill=(255, 200, 240, 255))

    # --- Front-half overlap (2.5D loop foreground girder on the bottom-right entrance) ---
    # Only draw the section cleanly above GROUND_Y so it merges flush with the checkered highway.
    for i in range(6, 14):
        a0 = (2 * math.pi * i) / N_SEG
        a1 = (2 * math.pi * (i + 1)) / N_SEG
        p_out0 = (cx + OUTER_R * math.cos(a0), min(GROUND_Y, cy + OUTER_R * math.sin(a0)))
        p_out1 = (cx + OUTER_R * math.cos(a1), min(GROUND_Y, cy + OUTER_R * math.sin(a1)))
        p_mid0 = (cx + (r + 11) * math.cos(a0), min(GROUND_Y, cy + (r + 11) * math.sin(a0)))
        p_mid1 = (cx + (r + 11) * math.cos(a1), min(GROUND_Y, cy + (r + 11) * math.sin(a1)))
        fd.polygon([p_out0, p_out1, p_mid1, p_mid0], fill=STEEL_BRIGHT if i % 2 == 0 else STEEL_MID, outline=STEEL_DARK)
        fd.line([p_out0, p_out1], fill=STEEL_HI, width=1)


def build_foreground_world():
    """Build 960px wide seamlessly tiling main Chemical Plant roadway + 2 Loops."""
    back = _make_canvas(WORLD_W, HEIGHT)
    front = _make_canvas(WORLD_W, HEIGHT)
    bd = ImageDraw.Draw(back)

    # Vertical steel support columns under the highway
    for px in range(20, WORLD_W, 96):
        bd.rectangle([px, GROUND_Y + 34, px + 18, HEIGHT], fill=(24, 34, 72, 255), outline=(56, 84, 152, 255))
        bd.rectangle([px + 4, GROUND_Y + 38, px + 8, HEIGHT], fill=(44, 68, 136, 255))

    # Draw both full 360-degree Loop-de-Loops!
    for lcx in LOOP_CENTERS_X:
        draw_loop_structure(back, front, lcx, LOOP_CY, LOOP_R)

    # Continuous checkered Chemical Plant highway deck
    draw_checkered_road_segment(bd, 0, WORLD_W - 1, GROUND_Y)

    # Speed Booster Pads right before each loop!
    for lcx in LOOP_CENTERS_X:
        bx = lcx - 110
        bd.rectangle([bx, GROUND_Y - 3, bx + 32, GROUND_Y + 1], fill=(24, 24, 40, 255))
        for k in range(4):
            cx0 = bx + 3 + k * 7
            bd.polygon([(cx0, GROUND_Y - 3), (cx0 + 4, GROUND_Y - 1), (cx0, GROUND_Y + 1)], fill=(255, 224, 32, 255))
            bd.point((cx0 + 4, GROUND_Y - 1), fill=(255, 64, 48, 255))

    # Classic Sonic 2 Checkpoint Starposts between the loops
    for spx in [495, 920]:
        bd.rectangle([spx - 2, GROUND_Y - 32, spx + 2, GROUND_Y], fill=(168, 184, 216, 255), outline=(32, 44, 84, 255))
        bd.rectangle([spx - 5, GROUND_Y - 5, spx + 5, GROUND_Y], fill=(64, 88, 148, 255))
        # Red/blue glowing starpost orb
        bd.ellipse([spx - 5, GROUND_Y - 41, spx + 5, GROUND_Y - 31], fill=(232, 36, 56, 255), outline=(24, 24, 48, 255))
        bd.ellipse([spx - 3, GROUND_Y - 39, spx + 1, GROUND_Y - 35], fill=(255, 168, 180, 255))

    return back, front


# --- Parametric Track & Loop-de-Loop Spline ---

class TrackPath:
    """
    Seamless 960px periodic track with TWO full 360-degree Loop-de-Loops!
    Returns (world_x, world_y, angle_deg, in_loop) for any arc-length s.
    """
    def __init__(self):
        self.segs = []
        cur_s = 0.0
        cur_x = 0.0
        circ = 2.0 * math.pi * LOOP_R

        for lcx in LOOP_CENTERS_X:
            # Straight segment to loop center
            d = lcx - cur_x
            self.segs.append(("line", cur_s, cur_s + d, cur_x, lcx))
            cur_s += d
            # Full 360-degree loop
            self.segs.append(("loop", cur_s, cur_s + circ, lcx, LOOP_CY))
            cur_s += circ
            cur_x = lcx

        # Final straight segment wrapping to WORLD_W
        d_end = WORLD_W - cur_x
        self.segs.append(("line", cur_s, cur_s + d_end, cur_x, WORLD_W))
        cur_s += d_end
        self.total_s = cur_s

    def sample(self, s):
        """Return (unwrapped_x, y, rotation_deg_ccw, in_loop) for arc-length s."""
        cycles = math.floor(s / self.total_s)
        ls = s - cycles * self.total_s
        x_base = cycles * WORLD_W

        for kind, s0, s1, p0, p1 in self.segs:
            if ls <= s1 + 1e-6:
                u = (ls - s0) / max(1e-6, (s1 - s0))
                if kind == "line":
                    x = x_base + p0 + u * (p1 - p0)
                    return x, float(GROUND_Y), 0.0, False
                else:
                    # Counter-clockwise loop starting from bottom (theta = pi/2)
                    # decreasing to -3*pi/2
                    theta = math.pi / 2.0 - u * 2.0 * math.pi
                    x = x_base + p0 + LOOP_R * math.cos(theta)
                    y = p1 + LOOP_R * math.sin(theta)
                    # Rotation angle in PIL (CCW degrees):
                    # At bottom (u=0): 0 deg
                    # At right wall (u=0.25): +90 deg (running straight up!)
                    # At top (u=0.5): +180 deg (upside down!)
                    # At left wall (u=0.75): +270 deg (running straight down!)
                    rot_deg = u * 360.0
                    return x, y, rot_deg, True
        return x_base + WORLD_W, float(GROUND_Y), 0.0, False


def build_ring_positions():
    """Place classic Golden Rings along the highway and inside both Loops!"""
    rings = []
    # Rings inside each loop (around the top & sides of the loop!)
    for lcx in LOOP_CENTERS_X:
        for k in range(7):
            u = 0.20 + k * 0.10  # from right wall across ceiling to left wall
            theta = math.pi / 2.0 - u * 2.0 * math.pi
            rx = lcx + (LOOP_R - 14) * math.cos(theta)
            ry = LOOP_CY + (LOOP_R - 14) * math.sin(theta)
            rings.append((rx, ry))

    # Straight highway ring lines between loops
    for rx in [70, 96, 122, 370, 396, 422, 570, 596, 622, 850, 876]:
        rings.append((float(rx), float(GROUND_Y - 16)))
    return rings


def paste_tiled(dst, tile, scroll_x):
    """Blit a horizontally seamless RGBA tile onto dst with integer pixel scroll."""
    tw = tile.width
    ox = -(int(round(scroll_x)) % tw)
    x = ox
    while x < WIDTH:
        dst.alpha_composite(tile, (x, 0))
        x += tw


def draw_rotated_character(canvas, sprite, world_x, world_y, rot_deg, cam_x, alpha_scale=1.0):
    """
    Place a character sprite so its feet touch (world_x, world_y) along the
    local surface normal (pointing inward toward loop center during loops!).
    """
    # Normal vector pointing away from surface (up when rot=0, left when rot=90, down when rot=180)
    rad = math.radians(rot_deg)
    # PIL rotates counter-clockwise: local "up" (0, -1) rotates to (-sin(rad), -cos(rad))
    nx = -math.sin(rad)
    ny = -math.cos(rad)

    # Character center sits ~15 pixels above the track surface along normal
    cx = (world_x - cam_x) + nx * 15.0
    cy = world_y + ny * 15.0

    # Nearest-neighbor rotation preserves crisp 16-bit pixel art!
    rot_im = sprite.rotate(rot_deg, resample=Image.NEAREST, expand=True)
    if alpha_scale < 0.99:
        r, g, b, a = rot_im.split()
        # Tint blue-cyan for Sonic's high-speed afterimage!
        r = r.point(lambda v: int(v * 0.35))
        g = g.point(lambda v: min(255, int(v * 0.85 + 30)))
        b = b.point(lambda v: min(255, int(v * 1.15 + 50)))
        a = a.point(lambda v: int(v * alpha_scale))
        rot_im = Image.merge("RGBA", (r, g, b, a))

    px = int(round(cx - rot_im.width / 2.0))
    py = int(round(cy - rot_im.height / 2.0))
    canvas.alpha_composite(rot_im, (px, py))


def draw_mega_mack(canvas, frame_idx, cam_x):
    """
    Draw the iconic glowing pink/magenta Chemical Plant 'Mega Mack' liquid
    at the bottom of the screen with animated shimmer waves & rising bubbles.
    """
    d = ImageDraw.Draw(canvas, "RGBA")
    WATER_Y = 244
    phase = (2.0 * math.pi * frame_idx) / N_FRAMES

    # Translucent magenta liquid body
    d.rectangle([0, WATER_Y, WIDTH, HEIGHT], fill=(216, 36, 152, 215))
    d.rectangle([0, WATER_Y + 10, WIDTH, HEIGHT], fill=(168, 22, 128, 235))

    # Animated glowing white-pink surface wave
    for x in range(0, WIDTH, 4):
        wy = WATER_Y + int(round(1.5 * math.sin(phase * 2.0 + (x + cam_x) * 0.07)))
        d.rectangle([x, wy, x + 3, wy + 2], fill=(255, 168, 236, 255))
        if (x // 4 + frame_idx) % 5 == 0:
            d.rectangle([x, wy, x + 2, wy], fill=(255, 240, 252, 255))

    # Rising chemical bubbles (seamlessly periodic in frame_idx!)
    for b_id in range(14):
        bx = int((b_id * 73 - cam_x * 1.0) % WIDTH)
        u = ((frame_idx / float(N_FRAMES)) * 2.0 + b_id * 0.19) % 1.0
        by = int(HEIGHT - 2 - u * 24)
        br = 2 if (b_id % 3 == 0) else 1
        d.ellipse([bx - br, by - br, bx + br, by + br], outline=(255, 196, 244, 220))


def draw_sparkle(d, sx, sy, age):
    """Golden Sonic 2 ring-collection star sparkle (age in 0..5)."""
    col = (255, 252, 168, 255) if age < 3 else (248, 200, 40, 220)
    r = 3 + age * 2
    d.line([(sx - r, sy), (sx + r, sy)], fill=col)
    d.line([(sx, sy - r), (sx, sy + r)], fill=col)
    if age < 4:
        d.point((sx - r // 2, sy - r // 2), fill=(255, 255, 255, 255))
        d.point((sx + r // 2, sy + r // 2), fill=(255, 255, 255, 255))


def generate_gif(out_path: Path):
    print("Building Chemical Plant Zone layers and Sonic/Tails sprites...")
    sky = build_sky_backdrop().convert("RGBA")
    far_skyline = build_far_skyline_tile()
    mid_refinery = build_mid_refinery_tile()
    fg_back, fg_front = build_foreground_world()

    sonic_sprites = build_sonic_frames()
    tails_sprites = build_tails_frames()
    ring_sprites = build_ring_frames()
    ring_positions = build_ring_positions()
    track = TrackPath()

    # Precompute Sonic's trajectory for all N_FRAMES and build a smooth periodic camera
    sonic_xs = []
    for f in range(N_FRAMES):
        s = (f / float(N_FRAMES)) * track.total_s
        sx, _, _, _ = track.sample(s)
        sonic_xs.append(sx)

    # Periodic Gaussian smoothing of camera X so it smoothly centers on loops
    # while still advancing by exactly WORLD_W (960px) per full cycle!
    cam_xs = []
    win = 14
    for f in range(N_FRAMES):
        acc = 0.0
        wsum = 0.0
        for k in range(-win, win + 1):
            idx = f + k
            cyc = idx // N_FRAMES
            wrapped = idx % N_FRAMES
            val = sonic_xs[wrapped] + cyc * WORLD_W
            w = math.exp(-(k * k) / (2.0 * 6.0 * 6.0))
            acc += val * w
            wsum += w
        cam_xs.append(acc / wsum - 210.0)

    # Precompute animated pipe chemical pulses
    frames_pil = []
    print(f"Rendering {N_FRAMES} frames at {WIDTH}x{HEIGHT}...")

    for f in range(N_FRAMES):
        cam_x = cam_xs[f]
        s_sonic = (f / float(N_FRAMES)) * track.total_s
        s_tails = s_sonic - 48.0  # Classic Sonic 2 sidekick trailing distance

        sx, sy, s_rot, s_in_loop = track.sample(s_sonic)
        tx, ty, t_rot, t_in_loop = track.sample(s_tails)

        frame = sky.copy()

        # 1. Far skyline (0.25x parallax -> scrolls 240px per 960px cycle = exact tile!)
        paste_tiled(frame, far_skyline, cam_x * 0.25)

        # 2. Midground refinery & chemical tanks (0.5x parallax -> scrolls 480px = exact tile!)
        paste_tiled(frame, mid_refinery, cam_x * 0.50)

        # Animated glowing pink chemical pulses zipping through mid-layer pipes
        pd = ImageDraw.Draw(frame, "RGBA")
        pulse_u = (f / float(N_FRAMES))
        for py in [130, 180]:
            for k in range(4):
                px_pos = int((pulse_u * 480.0 + k * 120.0 - cam_x * 0.50) % WIDTH)
                pd.rectangle([px_pos, py, px_pos + 18, py + 3], fill=(255, 112, 224, 220))
                pd.rectangle([px_pos + 4, py + 1, px_pos + 14, py + 2], fill=(255, 224, 248, 255))

        # 3. Foreground track & loop back-halves (1.0x)
        paste_tiled(frame, fg_back, cam_x)

        # 4. Spinning Golden Rings (with sparkle feedback when Sonic touches them!)
        ring_im = ring_sprites[(f // 2) % 4]
        rd = ImageDraw.Draw(frame, "RGBA")
        # Check across visible world tiles
        base_tile = int(math.floor(cam_x / WORLD_W))
        for tile_idx in (base_tile, base_tile + 1):
            off_x = tile_idx * WORLD_W
            for rx, ry in ring_positions:
                wx = rx + off_x
                screen_x = wx - cam_x
                if -20 <= screen_x <= WIDTH + 20:
                    # Did Sonic just pass this ring?
                    dist_sq = (wx - sx) ** 2 + (ry - (sy - 14)) ** 2
                    if dist_sq < 24 * 24:
                        draw_sparkle(rd, int(screen_x), int(ry), (f % 4))
                    else:
                        frame.alpha_composite(ring_im, (int(screen_x - 7), int(ry - 7)))

        # 5. Tails (trailing Sonic through the loops!)
        t_sprite = tails_sprites[(f // 2) % 4]
        draw_rotated_character(frame, t_sprite, tx, ty, t_rot, cam_x)

        # 6. Sonic's high-speed cyan afterimages (especially dramatic inside loops!)
        s_sprite = sonic_sprites[f % 4]
        if s_in_loop or (f % 2 == 0):
            for ghost_k, alpha_g in [(2, 0.28), (1, 0.45)]:
                gx, gy, g_rot, _ = track.sample(s_sonic - ghost_k * 10.0)
                draw_rotated_character(frame, s_sprite, gx, gy, g_rot, cam_x, alpha_scale=alpha_g)

        # 7. Sonic himself!
        draw_rotated_character(frame, s_sprite, sx, sy, s_rot, cam_x)

        # 8. Foreground loop entrance overlap (true 2.5D Sonic 2 loop depth!)
        paste_tiled(frame, fg_front, cam_x)

        # 9. Mega Mack glowing pink chemical liquid at the bottom!
        draw_mega_mack(frame, f, cam_x)

        # Convert to 256-color palette cleanly (no noisy Floyd-Steinberg dither so pixel art stays razor sharp!)
        rgb = frame.convert("RGB")
        pal = rgb.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        frames_pil.append(pal)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    frames_pil[0].save(
        out_path,
        save_all=True,
        append_images=frames_pil[1:],
        duration=FRAME_DURATION_MS,
        loop=0,
        optimize=True,
        disposal=2,
    )
    size_kb = out_path.stat().st_size / 1024.0
    print(f"Saved seamless Sonic & Tails Chemical Plant GIF: {out_path} ({size_kb:.1f} KB, {N_FRAMES} frames)")


if __name__ == "__main__":
    out = Path(__file__).parent / "sonic_tails_chemical_plant.gif"
    generate_gif(out)
