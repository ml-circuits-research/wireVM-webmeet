# Rebuilding the two isolated review sessions

Tested from exports of the following tracked inputs. There were no local training
folders, model caches or historical repositories in the exported workspace.

| Repository | Commit | Paths |
|---|---|---|
| soplang-nlu | 0db871e9 | entire source tree |
| wireVM-webmeet | 696e623 | models, wireVMTools, tests/lineage/simulation/reading77/schedule.json |
| nlu-demo | 11e1dea5 | docs, benchmarks/webmeet/scripts/context |
| sop-llm-dataset | f4b2ea49 | schemas, worlds |

Run from the common parent of the four checkouts. Node 22.23.2, esbuild 0.25.12.
The test used the offline npm cache for the locked dependencies. The static
review directories must be new. Nothing here writes to the public demo.

```sh
npm ci --prefix soplang-nlu/portableLib
npm run build --prefix soplang-nlu/portableLib -- --bundle-only
sha256sum soplang-nlu/portableLib/dist/soplang-nlu.mjs
node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-reading77-731 reading77-proof lead
WEBMEET_REVIEW_PARAMETERS=name,arrow,property,lookup node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-prefix73-731 prefix73-proof lead
```

Both trees used 0ebcc5f74057f06b59b13b179a419dd2e52aab478b070652a4f1ce0e428cd93e.
The two pworker jobs in jobs.json ran smoke-review.mjs with the respective
directory name. See the adjacent JSONL files for the real predictions. These
three familiar inputs test integration, not generalisation.
