"""QA-only independent verification across all Chromium PDF pages."""
import json
import re
import sys

import pymupdf

with pymupdf.open(sys.argv[1]) as document:
    texts = [page.get_text() for page in document]
    chrome = re.compile(r"Navigator|Database Master|Properties|Pratinjau Laporan|Cetak\s*/\s*PDF", re.I)
    print(json.dumps({
        "pages": len(texts),
        "hasAmount": any(re.search(r"(?<!\d)790[.\s]?000(?:,00)?(?!\d)", text) for text in texts),
        "chromePages": [i + 1 for i, text in enumerate(texts) if chrome.search(text)],
        "blankPages": [i + 1 for i, text in enumerate(texts) if not text.strip()],
    }))
