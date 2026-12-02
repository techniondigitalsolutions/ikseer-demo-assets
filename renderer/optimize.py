"""Encode Chromium's sRGB screenshots as optimized indexed PNGs."""

import sys
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path

from PIL import Image
from PIL.PngImagePlugin import PngInfo


def encode(image):
    metadata = PngInfo()
    metadata.add(b"sRGB", bytes(1))
    with BytesIO() as buffer:
        image.save(buffer, pnginfo=metadata, optimize=True, format="PNG")
        return buffer.getvalue()


def optimize(source, destination):
    with Image.open(source) as screenshot:
        rgb = screenshot.convert("RGB")
        indexed = rgb.quantize(
            colors=256,
            method=Image.Quantize.MEDIANCUT,
            kmeans=2,
            dither=Image.Dither.NONE,
        )
        base = encode(indexed)
        limit = len(base) * 1.8
        # Diffuse color error where the PNG can still compress it well.
        candidates = (rgb, Image.blend(rgb, indexed.convert("RGB"), .50))
        for candidate in candidates:
            dithered = encode(candidate.quantize(palette=indexed, dither=Image.Dither.FLOYDSTEINBERG))
            if len(dithered) <= limit:
                destination.write_bytes(dithered)
                return
        destination.write_bytes(base)


def main(source_dir, destination_dir):
    sources = sorted(source_dir.glob("*.png"))
    destination_dir.mkdir()
    with ThreadPoolExecutor(max_workers=6) as pool:
        for _ in pool.map(
            lambda source: optimize(source, destination_dir / source.name), sources
        ):
            pass


if __name__ == "__main__":
    main(*(Path(argument) for argument in sys.argv[1:]))
