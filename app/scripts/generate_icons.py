#!/usr/bin/env python3
"""Generate the Wedge Game PWA home-screen icons from the source artwork.

Reads ``Polished Golf Wedge on Lush Fairway.png`` (1254x1254, project root),
crops away the light border around the motif and writes:

  - ``app/public/icon-192.png``  (192x192, apple-touch-icon / manifest)
  - ``app/public/icon-512.png``  (512x512, manifest / splash fallback)

The motif is stretched to fill the full icon square edge-to-edge (no rounded
corners baked in) so the iOS squircle mask cuts cleanly over the motif.

Requires Pillow: ``pip install Pillow`` (or ``uv pip install Pillow``).

Usage:
    python3 app/scripts/generate_icons.py [--source PATH] [--out-dir PATH]
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

# ---------------------------------------------------------------------------
# Measured crop box (Pillow crop box: left, upper, right, lower; right/lower
# exclusive -> effective x 55..1199, y 61..1190).
#
# Measured with pixel tolerance 240 (a pixel counts as "content" when its
# minimum channel < 240) and re-measured afterwards: row y=1191 is 100 %
# light border, row y=1190 still contains motif. See the change design doc
# (openspec/changes/pwa-home-screen-icon/design.md) for the full measurement.
# ---------------------------------------------------------------------------
CROP_BOX = (55, 61, 1200, 1191)

# Crop box is 1145 x 1130; resampled to a square (stretch of 15 px vertically
# ~ 1.3 %, visually imperceptible) so the motif fills the icon edge-to-edge.
SQUARE_SIZE = 1145

# Pixel tolerance: minimum channel < CONTENT_TOLERANCE counts as "content".
CONTENT_TOLERANCE = 240

# A pixel counts as solid white when every channel >= WHITE_MIN and the
# channel spread (max - min) <= WHITE_SPREAD.
WHITE_MIN = 252
WHITE_SPREAD = 3

# Dynamic crop-box verification: every edge of the box must contain at least
# MIN_EDGE_CONTENT_FRACTION content; a strip OUTSIDE_MARGIN px beyond the box
# must contain at most MAX_OUTSIDE_CONTENT_FRACTION content. Deviation beyond
# MAX_DEVIATION_PX aborts.
MIN_EDGE_CONTENT_FRACTION = 0.50
MAX_OUTSIDE_CONTENT_FRACTION = 0.05
OUTSIDE_MARGIN = 10
MAX_DEVIATION_PX = 5

# Post-crop border check: on each edge of the result, no contiguous run of
# solid-white pixels in the middle 50 % of the edge may exceed this fraction of
# the total edge length. A real light BORDER produces a long continuous white
# strip; the motif's own squircle-rounded corners produce white only at the
# ends of each edge (corner cutouts), and isolated bright motif features
# (clouds) may touch an edge briefly in the middle — both stay well below the
# threshold.
MAX_WHITE_RUN_FRACTION = 0.05
EDGE_CORNER_MARGIN = 0.25  # middle 50 % of each edge is checked

# Target sizes and size corridors (bytes).
# 180 is the classic apple-touch-icon size iOS expects for the home screen;
# 192/512 cover the web manifest.
ICON_SIZES = (180, 192, 512)
SIZE_CORRIDOR = {512: 150 * 1024, 192: 60 * 1024, 180: 80 * 1024}

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SOURCE = REPO_ROOT / "Polished Golf Wedge on Lush Fairway.png"
DEFAULT_OUT_DIR = REPO_ROOT / "app" / "public"


def fail(message: str) -> None:
    print(f"ERROR: {message}", file=sys.stderr)
    sys.exit(1)


def import_pillow():
    try:
        from PIL import Image  # noqa: PLC0415
    except ImportError:
        fail(
            "Pillow is not installed. Install it with "
            "`pip install Pillow` (or `uv pip install Pillow`) and re-run."
        )
    return Image


def is_content(px) -> bool:
    """Pixel counts as motif content when its minimum channel < tolerance."""
    return min(px[:3]) < CONTENT_TOLERANCE


def is_solid_white(px) -> bool:
    """Pixel counts as solid white (border) when all channels >= 252 and
    the channel spread <= 3."""
    r, g, b = px[0], px[1], px[2]
    return r >= WHITE_MIN and g >= WHITE_MIN and b >= WHITE_MIN and (max(r, g, b) - min(r, g, b)) <= WHITE_SPREAD


def verify_crop_box(img) -> None:
    """Dynamically verify CROP_BOX against the source image.

    Every edge of the box must contain >= 50 % content; every edge 10 px
    outside the box must contain <= 5 % content. Deviation > 5 px aborts.
    """
    width, height = img.size
    left, upper, right, lower = CROP_BOX
    if not (0 <= left < right <= width and 0 <= upper < lower <= height):
        fail(f"CROP_BOX {CROP_BOX} does not fit inside {width}x{height} source image.")

    px = img.load()

    def row_content_fraction(y: int, x0: int, x1: int) -> float:
        if x1 <= x0:
            return 0.0
        content = sum(1 for x in range(x0, x1) if is_content(px[x, y]))
        return content / (x1 - x0)

    def col_content_fraction(x: int, y0: int, y1: int) -> float:
        if y1 <= y0:
            return 0.0
        content = sum(1 for y in range(y0, y1) if is_content(px[x, y]))
        return content / (y1 - y0)

    # Edges of the box itself (sampled a few px inside so we measure the
    # motif edge, not the transition pixel).
    inner = 2
    edge_values = {
        "left": col_content_fraction(left + inner, upper, lower),
        "right": col_content_fraction(right - 1 - inner, upper, lower),
        "top": row_content_fraction(upper + inner, left, right),
        "bottom": row_content_fraction(lower - 1 - inner, left, right),
    }
    # Strips 10 px outside the box must be mostly border.
    outside_values = {
        "left": col_content_fraction(max(0, left - OUTSIDE_MARGIN), upper, lower),
        "right": col_content_fraction(min(width, right + OUTSIDE_MARGIN), upper, lower),
        "top": row_content_fraction(max(0, upper - OUTSIDE_MARGIN), left, right),
        "bottom": row_content_fraction(min(height, lower + OUTSIDE_MARGIN), left, right),
    }

    print("Crop-box verification (content fraction per edge):")
    ok = True
    for edge, value in edge_values.items():
        status = "ok" if value >= MIN_EDGE_CONTENT_FRACTION else "FAIL"
        if value < MIN_EDGE_CONTENT_FRACTION:
            ok = False
        print(f"  {edge:>6} edge inside box : {value:6.1%}  (need >= {MIN_EDGE_CONTENT_FRACTION:.0%})  {status}")
    for edge, value in outside_values.items():
        status = "ok" if value <= MAX_OUTSIDE_CONTENT_FRACTION else "FAIL"
        if value > MAX_OUTSIDE_CONTENT_FRACTION:
            ok = False
        print(f"  {edge:>6} strip 10px out  : {value:6.1%}  (need <= {MAX_OUTSIDE_CONTENT_FRACTION:.0%})  {status}")

    if not ok:
        fail(
            f"CROP_BOX {CROP_BOX} failed dynamic verification against the source "
            f"image. Re-measure the motif bounding box (tolerance {CONTENT_TOLERANCE}) "
            "and update CROP_BOX."
        )
    print("Crop-box verification passed.")


def _longest_white_run(px, points, total_len: int) -> float:
    """Return the longest contiguous run of solid-white pixels along `points`
    as a fraction of `total_len`."""
    longest = 0
    current = 0
    for x, y in points:
        if is_solid_white(px[x, y]):
            current += 1
            longest = max(longest, current)
        else:
            current = 0
    return longest / total_len if total_len else 0.0


def check_white_border(img, label: str) -> None:
    """After the crop, no edge of the result may contain a long contiguous
    solid-white run in its middle portion (the light border of the source
    image must be gone). The motif's own squircle-rounded corners produce
    solid-white cutouts at the ends of each edge; those are excluded by
    measuring only the middle 50 % of each edge."""
    width, height = img.size
    px = img.load()

    mx = int(width * EDGE_CORNER_MARGIN)
    my = int(height * EDGE_CORNER_MARGIN)

    edges = {
        "top": ([(x, 0) for x in range(mx, width - mx)], width),
        "bottom": ([(x, height - 1) for x in range(mx, width - mx)], width),
        "left": ([(0, y) for y in range(my, height - my)], height),
        "right": ([(width - 1, y) for y in range(my, height - my)], height),
    }
    print(f"Solid-white border check on {label} (middle {100 - 2 * EDGE_CORNER_MARGIN:.0f}% of each edge, longest white run):")
    ok = True
    for edge, (points, total) in edges.items():
        value = _longest_white_run(px, points, total)
        status = "ok" if value < MAX_WHITE_RUN_FRACTION else "FAIL"
        if value >= MAX_WHITE_RUN_FRACTION:
            ok = False
        print(f"  {edge:>6}: longest white run {value:6.2%} of edge (need < {MAX_WHITE_RUN_FRACTION:.0%})  {status}")
    if not ok:
        fail(f"{label}: solid-white border detected after crop (white run >= {MAX_WHITE_RUN_FRACTION:.0%} of an edge).")


def generate(source: Path, out_dir: Path) -> None:
    Image = import_pillow()

    if not source.is_file():
        fail(f"Source image not found: {source}")

    img = Image.open(source).convert("RGB")
    print(f"Source: {source} ({img.size[0]}x{img.size[1]})")

    verify_crop_box(img)

    cropped = img.crop(CROP_BOX)
    print(f"Cropped to {cropped.size[0]}x{cropped.size[1]} (CROP_BOX {CROP_BOX}).")

    square = cropped.resize((SQUARE_SIZE, SQUARE_SIZE), Image.LANCZOS)
    check_white_border(square, "cropped square")

    out_dir.mkdir(parents=True, exist_ok=True)
    for size in ICON_SIZES:
        icon = square.resize((size, size), Image.LANCZOS)
        # Save as straight RGBA PNG (no palette quantization): iOS home-screen
        # icons are picked up most reliably from full-color RGBA PNGs, and a
        # palette-mode PNG without a tRNS chunk can make iOS render oddly.
        if size == 180:
            # iOS home-screen classic: dedicated apple-touch-icon.png.
            # Straight RGBA (no palette): iOS picks up full-color RGBA PNGs
            # most reliably for the home-screen icon.
            out_path = out_dir / "apple-touch-icon.png"
            icon.convert("RGBA").save(out_path, format="PNG", optimize=True)
        else:
            # Manifest icons: palette PNG keeps them small for the precache.
            icon = icon.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
            out_path = out_dir / f"icon-{size}.png"
            icon.save(out_path, format="PNG", optimize=True)
        nbytes = out_path.stat().st_size
        corridor = SIZE_CORRIDOR[size]
        status = "ok" if nbytes <= corridor else "FAIL"
        print(f"  wrote {out_path} ({size}x{size}, {nbytes / 1024:.1f} KB, corridor <= {corridor / 1024:.0f} KB)  {status}")
        if nbytes > corridor:
            fail(f"icon-{size}.png is {nbytes} bytes, above the {corridor} byte corridor.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE, help="Path to the source artwork PNG (default: project-root motif).")
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR, help="Output directory for the icons (default: app/public).")
    args = parser.parse_args()
    generate(args.source, args.out_dir)


if __name__ == "__main__":
    main()
