"""Rebuild or verify the deterministic source ZIP used by the in-browser bakery tutorial."""
import argparse
from io import BytesIO
from pathlib import Path
from zipfile import ZIP_STORED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "examples" / "bakery"
ASSET = ROOT / "src" / "assets" / "bakery-sample.zip"
FILES = ("index.html", "src/bakery.css", "src/catalog.js")


def build():
    buffer = BytesIO()
    with ZipFile(buffer, "w", compression=ZIP_STORED) as archive:
        for relative in FILES:
            info = ZipInfo(f"daybreak-bakery/{relative}", date_time=(1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            # Normalize checkout-specific line endings to keep the asset reproducible.
            data = (SOURCE / relative).read_text(encoding="utf-8").encode("utf-8")
            archive.writestr(info, data, compress_type=ZIP_STORED)
    return buffer.getvalue()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check without writing the ZIP.")
    check_only = parser.parse_args().check
    result = build()
    if check_only:
        if not ASSET.is_file() or ASSET.read_bytes() != result:
            raise SystemExit("Sample ZIP differs from its source. Run scripts/build-bakery-sample.py.")
    else:
        ASSET.parent.mkdir(parents=True, exist_ok=True)
        ASSET.write_bytes(result)
    print(f"{ASSET.name}: {len(result)} bytes; {len(FILES)} source files")
