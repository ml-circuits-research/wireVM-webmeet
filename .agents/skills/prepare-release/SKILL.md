---
name: prepare-release
description: Stage a new build of the WebMeet page in a worktree of nlu-demo, check it in a local headless browser, compare all its public files with the published ones, and write the release text - without publishing. Use when a brief asks to prepare a release of a model or of tools for the page.
---

# Prepare a release

The coordinator gives: the worktree of nlu-demo you work in (beside the other repositories, e.g. `/home/salboaie/work/sopworlds/nlu-demo-NAME`), the commit of wireVM-webmeet to publish (pushed), the archives and their hashes, and the version a visitor will read (major.minor.build, rules in `stage.mjs`). If one is missing, say so and stop.

You never publish: no `--activate-starts162`, no commit, no push, no tag. The coordinator does that with the owner's agreement. `S=/home/salboaie/work/sopworlds`, `N=` your worktree, `STAGE=$S/wireVM-webmeet/runs/page/release-BUILD` (a new folder; it is rebuilt by the commands below).

1. Read `AGENTS.md`, `$S/nlu-demo/README.md` ("Build and verify"), `status.md` and `review.md` of wireVM-webmeet, the newest section of `benchmarks/webmeet/results/context/release162/README.md`, the head of `scripts/starts162/stage.mjs` and `release.mjs`, and `tools/simulation/measures/stage175.sh` in wireVM-webmeet (the script of an earlier release; it edits the main nlu-demo checkout and fetches from GitHub, so do its steps by hand in `$N`). AGENTS.md: publish only after the sealed table in `review.md` and the owner's agreement; say whether that table exists for this build.
2. Pins in `$N/scripts/starts162/stage.mjs`: `base` (the commit whose `docs/` is published now), `policy` (the wireVM-webmeet commit), `archive` (`git -C $S/wireVM-webmeet show POLICY:models/review/candidate.zip | sha256sum`), `shown`, `pages`, and the files of toolVSS and the vector models if they change. Say what each was and is.
3. Portable reader, only if `$S/soplang-nlu/portableLib` has no bundle of the commit the README names (it writes in soplang-nlu; ask first): `npm ci --prefix ../soplang-nlu/portableLib` and `node ../soplang-nlu/portableLib/build.mjs --bundle-only`.
4. Stage and verify, from `$N`, each with `< /dev/null`:
   `node scripts/build.mjs --starts162 $STAGE` (writes `$STAGE/docs` and `$STAGE/stage.json`), then `node scripts/build.mjs --verify $STAGE/docs`.
5. Pins in `$N/scripts/starts162/release.mjs` from `$STAGE/stage.json`: `version` (= `release`), `site` (= `digest`), `sources` (sha256 of the compact JSON of `sources`, as stage175.sh computes it), `baseline` (digest of `before`), `weights`, `toolWeights`, `vectorWeights`, and `previous` if the published build is not the baseline. Then `node scripts/build.mjs --check-starts162 $STAGE`: it compares the stage with the checked-out `docs/` and prints `Preview VERSION N updated files` without changing anything.
6. All public files: `diff -rq $S/nlu-demo/docs $STAGE/docs` (the published site against the stage): list every file added, removed or changed, and explain each group (worker, weights, pages, retired folders). The count of files in `stage.json` `files` is what the coordinator checks after publication with `tools/simulation/measures/public-check.py` of wireVM-webmeet (its stage path is fixed to release-179 and must be given the new one: report it).
7. Headless browser, registered with pworker (`export PWORKER_HOME=$S/.pworker-home`):
   `node $S/external/Ploinky-Worker/bin/pworker.mjs job run --purpose release:browser --name browser-BUILD -- env PLAYWRIGHT_PATH=$S/external-data/wirevm/browser-tools/node_modules/playwright-core/index.mjs CHROMIUM=/usr/bin/chromium node $S/wireVM-webmeet/tools/simulation/measures/replay-run.mjs $STAGE/docs $STAGE/browser.json`
   It plays the demos of the stage with the model the visitor starts with: read every reply; count page errors, lost nodes, refusals; note the seconds per message. Do it for each model of the page whose weights changed (the script loads wireVSS: say what you changed to load another, or that you could not).
   The cases through the staged site, without a browser: `bash tools/simulation/starts162/page-evaluate.sh $STAGE CASES.jsonl|edits OUT` in wireVM-webmeet (its header names the stage of `scripts/candidate/stage.mjs`; if it fails on this one, say so).
8. Tests: `npm test` in wireVM-webmeet; `node --test tests/*.test.mjs` in `$N`. Name each failure and whether it failed before.
9. Release text: a new section at the top of `$N/benchmarks/webmeet/results/context/release162/README.md` in the form of the last one: version, date, build; what changes for a visitor, model by model, with a real example each; the table of measures in percent with its settings (from `status.md` or the skill `measure-a-model`); what is known wrong. Leave the line "published on" and the time to the coordinator. Copy `stage.json` and the browser report beside it as the last release did.

Limits: write only in `$N` and `$STAGE`; nothing in `$S/nlu-demo` itself, nor in `docs/` by hand. No server left running; never stop a program you did not start.

Report, at most 30 lines: the pins old and new; each command and its result; files added, removed, changed; the browser findings with numbers; tests; whether a sealed table exists; what failed or was skipped.
