"""Replay on CPU under pworker. Split at visitor boundaries and preserve source order."""
from concurrent.futures import ThreadPoolExecutor
from collections import Counter
from pathlib import Path
import json
import subprocess
import sys
from assign import HERE, load, compact, write_gzip, digest, save


def run(folder, workers):
    rows, manifest = load()
    folder.mkdir(parents=True, exist_ok=False)

    def capture(i):
        chunk = rows[i*len(rows)//workers:(i+1)*len(rows)//workers]
        symbols = folder / f"symbols-{i}.jsonl"
        trace = folder / f"replay-{i}.jsonl"
        with trace.open("x") as sink:
            with subprocess.Popen(["node", HERE / "replay.mjs", symbols],
                                  stdin=subprocess.PIPE, stdout=sink, text=True) as child:
                for row in chunk:
                    child.stdin.write(compact(row) + "\n")
                child.stdin.close()
                assert child.wait() == 0
        with trace.open() as source:
            receipts = list(map(json.loads, source))
        assert [r["id"] for r in receipts] == [r["id"] for r in chunk]
        print(i, len(receipts), sum(r["admitted"] for r in receipts), flush=True)
        return receipts

    with ThreadPoolExecutor(workers) as pool:
        receipts = [r for group in pool.map(capture, range(workers)) for r in group]
    audit = folder / "receipts.jsonl.gz"
    write_gzip(audit, receipts)
    admitted = [r for r in receipts if r["admitted"]]
    with (folder / "input4.jsonl").open("x") as trace:
        for record in admitted:
            trace.write(compact(record["trace"]) + "\n")
    summary = dict(assignments=manifest["assignmentsSha256"], attempts=len(receipts),
                   admitted=len(admitted), failures=Counter(r["failure"]["stage"] for r in receipts
                                                          if not r["admitted"]),
                   byKind=Counter(r["kind"] for r in admitted), audit=digest(audit), workers=workers,
                   trace=digest(folder / "input4.jsonl"))
    save(folder / "replay.json", summary)
    print(summary)


if __name__ == "__main__":
    run(Path(sys.argv[1]), int(sys.argv[2]))
