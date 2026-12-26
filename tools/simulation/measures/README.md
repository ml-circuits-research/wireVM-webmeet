# Programs that measured, packed, fitted and published the versions up to v39

Copied on 26 December 2026 from temporary folders of one machine, as they ran, so that nothing needed to repeat a figure stands outside git. Many still name the old places (`/tmp/claude-1000/...`, `runs/...`): the test sets they read are now in `nlu-demo/benchmarks/webmeet/cases/context/kept162`, and a program is brought to the new place when it is next used.

- Measures: `before-round14.sh`, `round14.sh`, `absent.sh`, `arrow-ends.sh`, `round17.sh`, `probes.sh`, `kept.sh`, `gemma-kept.sh`, `measure-all.sh`, `measure-wirevss.sh`; tables: `kinds.py`, `steps-all.py`; counts on the data: `taught-deletions.py`, `unread.mjs`, `remarks.py`.
- Data of v39: `v39-build*.sh`, `remarks-back.py`, `v39-pack.sh`, `v39-fit.sh`, `v39-toolvss.sh`. The settings are in the scripts.
- Page: `stage175.sh` builds it, `trial-checks.sh`, `replay-run.mjs` and `gemmapage.mjs` play it in headless Chromium, `public-check.py` compares the published files, `release-text-177.py` writes the notes.
