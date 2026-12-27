# starts162

Packing, row building and fitting scripts for the `starts162` policy runs.

| File | Does |
| --- | --- |
| `fit.sh` | submit a `starts162-policy` fit through pworker (`DRY=1` prints the command without submitting) |
| `build.sh` | build rows across resumable lanes with `build.mjs` (or `FRAMES=absent` with `absent.py`), checking for leakage first |
| `pack.sh` | pack a list of row folders via `repack.sh`, write `list.txt`, and when `WORDS=1` build `said.npz` for textVSA |
