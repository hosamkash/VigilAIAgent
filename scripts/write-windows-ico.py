"""Write a classic BMP-in-ICO that Windows Explorer and rc.exe can actually show."""
from __future__ import annotations

import struct
import sys
from pathlib import Path

from PIL import Image


def ico_from_png(png_path: Path, ico_path: Path, sizes: tuple[int, ...] = (16, 24, 32, 48, 64)) -> None:
    src = Image.open(png_path).convert("RGBA")
    blobs: list[tuple[int, bytes]] = []
    for size in sizes:
        im = src.resize((size, size), Image.Resampling.LANCZOS)
        pixels = im.load()
        xor = bytearray()
        for y in range(size - 1, -1, -1):
            for x in range(size):
                r, g, b, a = pixels[x, y]
                xor += bytes((b, g, r, a))
        and_row = ((size + 31) // 32) * 4
        and_mask = bytes(and_row * size)
        dib = struct.pack(
            "<IIIHHIIIIII",
            40,
            size,
            size * 2,
            1,
            32,
            0,
            len(xor),
            0,
            0,
            0,
            0,
        )
        blobs.append((size, dib + xor + and_mask))

    count = len(blobs)
    offset = 6 + 16 * count
    out = bytearray()
    out += struct.pack("<HHH", 0, 1, count)
    for size, data in blobs:
        out += struct.pack(
            "<BBBBHHII",
            size if size < 256 else 0,
            size if size < 256 else 0,
            0,
            0,
            1,
            32,
            len(data),
            offset,
        )
        offset += len(data)
    for _, data in blobs:
        out += data
    ico_path.write_bytes(out)


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    png = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "src-tauri" / "icons" / "icon.png"
    ico = Path(sys.argv[2]) if len(sys.argv) > 2 else root / "src-tauri" / "icons" / "icon.ico"
    ico_from_png(png, ico)
    print(f"wrote {ico} ({ico.stat().st_size} bytes)")
