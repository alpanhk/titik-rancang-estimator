"""Run with py uji/verify_print4.py on Windows with Excel and PyMuPDF."""
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
SHEETS = {
    "RAB LOG": "RENCANA ANGGARAN BIAYA",
    "COVER EE": "ENGINEER ESTIMATE",
    "Harsat": "DAFTAR HARGA SATUAN UPAH DAN BAHAN",
}


def verify(folder):
    book = folder / "sample.xlsx"
    pdf = folder / "booklet.pdf"
    shutil.copyfile(ROOT / "dist/RC3/Rumah-Latihan.xlsx", book)
    script = (ROOT / "src/booklet.ps1").read_text(encoding="utf-8-sig")
    subprocess.run(
        ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script],
        env=dict(os.environ, TR_BOOK=str(book), TR_OUTPUT=str(pdf),
                 TR_SIZE="8", TR_PAGES="|".join(SHEETS)),
        cwd=folder, timeout=90, check=True,
    )
    order = []
    with pymupdf.open(pdf) as document:
        for i, page in enumerate(document, 1):
            size = sorted((page.rect.width, page.rect.height))
            text = " ".join(page.get_text().upper().split())
            print(i, size, text[:120])
            expected = [mm * 72 / 25.4 for mm in (297, 420)]
            if any(abs(a - b) > 4 for a, b in zip(size, expected)):
                raise AssertionError(f"Page {i} is not A3: {size}")
            for name, heading in SHEETS.items():
                if heading in text and (not order or order[-1] != name):
                    order.append(name)
    if order != list(SHEETS):
        raise AssertionError(f"Unexpected order: {order}")
    print("PASS A3", " -> ".join(order))


if __name__ == "__main__":
    with TemporaryDirectory(dir=ROOT / "uji") as tmp:
        verify(Path(tmp))
