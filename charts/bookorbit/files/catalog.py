"""Publish a small local search index from Gutenberg's machine-readable catalogue."""

import csv
import io
import json
import os
from pathlib import Path
import re
import tempfile
from urllib.request import urlopen


FEED = "https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv"
MAX_BYTES = 64 * 1024 * 1024


def books(stream):
    for row in csv.DictReader(stream, strict=True):
        if row["Type"] != "Text" or not row["Text#"].isdecimal():
            continue
        title = " ".join(row["Title"].split())
        if not title:
            continue
        # The first credited person is usually the author; later names include illustrators.
        author = re.sub(r", (?:approximately )?\d{3,4}.*$", "", row["Authors"].split(";")[0])
        author = " ".join(reversed(author.split(", ", 1)))
        yield {
            "id": row["Text#"],
            "title": title,
            "author": author,
            "language": row["Language"].split(",")[0].strip(),
        }


def refresh(destination):
    with urlopen(FEED, timeout=90) as response:
        payload = response.read(MAX_BYTES + 1)
        if len(payload) > MAX_BYTES or (response.length and response.length > 0):
            raise ValueError("Oversized or incomplete Gutenberg feed")
    records = list(books(io.StringIO(payload.decode("utf-8-sig"), newline="")))
    # An error page or a truncated feed must never replace a working catalogue.
    if len(records) < 70_000:
        raise ValueError(f"Only {len(records)} Gutenberg books in feed")

    with tempfile.NamedTemporaryFile(mode="w", dir=destination.parent, delete=False) as tmp:
        try:
            json.dump(records, tmp, ensure_ascii=False, separators=(",", ":"))
            tmp.close()
            os.replace(tmp.name, destination)
        finally:
            Path(tmp.name).unlink(missing_ok=True)
    print(f"Published {len(records)} Gutenberg titles")


if __name__ == "__main__":
    refresh(Path("/catalog/books.json"))
