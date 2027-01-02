#!/usr/bin/env python3
"""Misst je PDF einen neuen lokalen Prozess. Rohdaten nicht weitergeben."""
import json
import os
import shutil
import signal
import subprocess
import sys
import time
from collections import Counter
from pathlib import Path


def measure(argv, log):
    start = time.monotonic()
    with log.open("wb") as stream:
        p = subprocess.Popen(argv, stdout=stream, stderr=stream, start_new_session=True)
        while True:
            pid, status, usage = os.wait4(p.pid, os.WNOHANG)
            if pid:
                p.returncode = os.waitstatus_to_exitcode(status)
                return p.returncode, round(time.monotonic() - start, 3), usage.ru_maxrss
            if time.monotonic() - start > 120:
                os.killpg(p.pid, signal.SIGKILL)
                _, status, usage = os.wait4(p.pid, 0)
                p.returncode = os.waitstatus_to_exitcode(status)
                return 124, round(time.monotonic() - start, 3), usage.ru_maxrss
            time.sleep(.025)


def main():
    code, files, results = map(lambda x: Path(x).resolve(), sys.argv[1:4])
    results.mkdir(parents=True, exist_ok=True)
    for fields in (files / "index.tsv").read_text().splitlines():
        ident = fields.split("\t")[0]
        record = results / (ident + ".json")
        if record.exists():
            continue
        out = results / ident
        if out.exists():
            shutil.rmtree(out)
        log = results / (ident + ".log")
        rc, seconds, rss = measure(["node", str(code / "pdf-guide/guide.mjs"),
                                    str(files / (ident + ".pdf")), "--out", str(out),
                                    "--provider", "files"], log)
        row = dict(id=ident, exit=rc, sekunden=seconds, max_rss_kib=rss)
        if (out / "report.json").is_file() and (out / "reader.json").is_file():
            report = json.loads((out / "report.json").read_text())
            outlines = sorted((out / "pakete").glob("*/seite.txt"))
            sizes = [p.stat().st_size for p in outlines]
            row.update(seiten=report["pageCount"], regeln=report["ruleCoverage"],
                       befunde=Counter(x["condition"] for x in report["findings"]),
                       offen=Counter(x["condition"] for x in report["notDecided"]),
                       fragen_offen=Counter(q for p in (out / "pakete").glob("*/packet.json")
                                           for q in json.loads(p.read_text())["questions"]),
                       abrisse=len(sizes), abriss_bytes=sum(sizes), max_abriss_bytes=max(sizes, default=0))
        record.write_text(json.dumps(row, ensure_ascii=False) + "\n")
        print(ident, rc, seconds, rss, row.get("befunde"), flush=True)


if __name__ == "__main__":
    main()
