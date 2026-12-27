# Three models on the same data

A comparison asked for by the owner on 26 December 2026: wireVSS (the page), toolVSS (frozen on 22 December) and FunctionGemma 270M (called toolLLM in the demo, taken out of the settings), trained on the same rows and measured on the same sets.

## What each model is shown

| | wireVSS and toolVSS | FunctionGemma |
| --- | --- | --- |
| Request | its syntactic reading; the words of names are placeholders | the text as typed |
| Drawing | hidden; learned links say which words of the request are the name of something on it | names and ids of its nodes |
| Tools | 75 outputs, one for each tool and one to stop | the same 74, a line each with the names of the arguments, 602 tokens; the long form, 4,601 tokens, takes 53 seconds to read in a browser |
| Own calls so far | the call and its result | the call and its result: ids, status, reason of a refusal |
| Interview | the open question | the open question and the last score noted |
| Earlier messages | none | none |
| Answers with | a tool and pointers to offered values | one call as text, or the end of its turn |

Two arguments with one legal value, the current revision of the drawing and the visitor as speaker, are not declared to FunctionGemma; `view.mjs` adds them. The parts of a long message come from the same splitter for all three. Nothing repairs a text: what is not a call of a declared tool with offered values ends the part and is counted by its kind (`policy.mjs`).

## Files

| File | Does |
| --- | --- |
| `view.mjs`, `policy.mjs` | the text and the policy of FunctionGemma are in `models/toolLLM` (`text.mjs`, `policy.mjs`), one source for training, measuring and the page; here, the same asked through a server. Names and values come from `models/apiLLM/tool-text.mjs`, shared with the external model |
| `external.mjs`, `menu.mjs` | the external model (`models/apiLLM`) on messages of one's own, and the count and hash of what it is told |
| `convert.sh`, `convert.mjs` | rows of any list of folders to that text, by carrying out the taught calls; the same selection of rows as `starts162/whole.py`; a row whose calls do not read back the same is left out and counted |
| `declarations.mjs` | the tools of a version of execution |
| `functiongemma.py`, `gemma.py` | the fit, `METHOD=full` or `lora`; the declarations are read once in a step |
| `export.py` | a fit as one file for llama.cpp |
| `measure.sh`, `serve.sh`, `table.py` | the sets of wireVSS, for any of the three, and one table |
| `kept.sh` | questions of fact (`knowledge163`), `round17` and `before-round14` (`kept162`) on the path of the page |
| `probes.sh` | `remark-pairs` (`starts162`) and `place` / `all-but-one` (`kept162/probes.jsonl`) on the path of the page |
| `said-wires.mjs` | run single `{say, nodes}` messages on the path of the page and record calls, resulting board and reply |
| `place-check.py` | score `said-wires.mjs` outputs for nodes told by place |
| `hooks.mjs`, `load.mjs`, `reader.mjs`, `texts.mjs` | let the measuring scripts of `starts162` run all three unchanged |
| `jobs/` | the kinds for pworker |

toolVSS needs no converter: `starts162/whole.py` with `MODEL=toolVSS` fits it on the packs of wireVSS, with the same rows and steps.

## A round on another list of folders

1. `LIST` names a folder of rows a line, then the file with replaced conversations where there is one; `SHOWN` is the word list of the packs.
2. `WEBMEET_EXECUTION=20 WEBMEET_SHOWN=SHOWN node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/compare3/declarations.mjs runs/compare/tools-20.json < /dev/null`
3. `WEBMEET_EXECUTION=20 tools/simulation/compare3/convert.sh runs/compare/v38 LIST SHOWN`
4. The kinds `compare3-toolvss`, `compare3-functiongemma`, then `compare3-measure`, and `measure.sh` for the two archives.

## Checked

- The forward pass of `gemma.py` against transformers: relative difference of the whole gradient 0.00002 in 32 bits.
- llama.cpp and transformers read 300 converted rows and the declarations as the same tokens.
- 416 converted rows given back as answers through `measure.sh`'s path: 1,320 texts, none refused as malformed.
- toolVSS after a tiny fit, on 160 trained messages: of 73 with every step right in the trainer, 71 give the declared drawing in the real tools.
- wireVSS gives the same file through `hooks.mjs` as through the usual hooks.
