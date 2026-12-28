# starts162

Packing, row building and fitting scripts for the `starts162` policy runs.

| File | Does |
| --- | --- |
| `fit.sh` | submit a `starts162-policy` fit through pworker (`DRY=1` prints the command without submitting) |
| `build.sh` | build rows across resumable lanes with `build.mjs` (or `FRAMES=absent` with `absent.py`), checking for leakage first |
| `pack.sh` | pack a list of row folders via `repack.sh`, write `list.txt`, and when `WORDS=1` build `said.npz` for textVSA |
| `courtesy.py` | declare `["reply",KIND]` for the pieces of the written conversations that are only a courtesy: `overlay/courtesy.jsonl` of the batch, read by `build.mjs` with `COURTESY_OVERLAY` |
| `courtesy-readings.mjs` | the readings of the courtesy wordings of the reply tool (`worlds/misc/editor/courtesies.json`), then `npm run lookup-book` |
