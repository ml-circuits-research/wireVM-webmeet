---
name: settle-disputes
description: Send the messages on which the syntax readers (spaCy, rVSS, brainVSS) disagree to a language model in large requests through pworker, take the answers back as syntactic-chunk wires and count them. Use when a brief asks for a round of settling, its counts, or labels for syntacticChunker.
---

# Settle disputes

The coordinator gives: the round number N, the source of the messages (packets written by `settle.mjs ask`, usually a file below `rounds/`), how many messages, and the engine (`codex` or `agy`). If one is missing, say so and stop.

Places. `S=/home/salboaie/work/sopworlds`. Code: `$S/soplang-nlu/strategies/syntactic-chunk`; read its `README.md` and the head comment of `settle.mjs`, `send.sh`, `vote.mjs` first. Data: `D=$S/local-data/soplang-nlu/syntactic-chunk`: `plain/` holds `messages.jsonl` (requests that hold names, with plain names) and the readings (`spacy-*`, `rvss-*`, `brainvss-*`); `messages.jsonl` and `read/` the messages without names, whose numbers are in `not-named.json` (`ONLY=` for `settle.mjs ask`); `rounds/all/` every message in dispute; `rounds/N/` one folder a round. Before any pworker command: `export PWORKER_HOME=$S/.pworker-home` (`send.sh` does not set it).

1. Read `AGENTS.md` ($S and the repository). Here they mean: do NOT invoke external `codex` or `agy` CLI processes unless explicitly authorized for this round by the owner; when authorized, requests go only through pworker; each message goes to one model (vote.mjs: one model confirms two readers, 83% right; a second model adds 3 points and costs as much as as many new messages); a message marked `held` is never sent (`settle.mjs ask` skips it, `store.mjs round` stops on it); no evaluation case in any prompt.
2. `agy usage`. Write down the four percents (five-hour and weekly, Gemini and Claude/GPT).
3. Packets, only if the brief asks for new ones. From `$S/soplang-nlu`:
   `node strategies/syntactic-chunk/settle.mjs ask $D/plain/messages.jsonl $D/plain OUT.jsonl 225 LIMIT [EARLIER-PACKETS.jsonl …]`
   It prints `{read, settled, open, asked, packets, characters}`. Only messages where the readers differ are asked; what earlier packets hold is not asked again.
4. One round, from `$S/soplang-nlu`, with `< /dev/null`:
   `ENGINE=codex bash strategies/syntactic-chunk/send.sh $D/rounds/N SOURCE.jsonl MESSAGES`
   or `ENGINE=agy` (model `AGY`, default `agy-file-hydrogen`). Codex gets 225 messages a request, agy 150. The script repacks, submits `pworker job batch`, waits up to 14,000 s, then `settle.mjs take` writes `rounds/N/settled-MODEL.jsonl` and prints `{asked, answered, corrected, refused, unsure, missing}`.
   If it stops or times out, run the same command again: only what has no answer is asked. Never a second round while one runs. Watch with `node $S/external/Ploinky-Worker/bin/pworker.mjs job show ID`; never cancel a job you did not submit.
5. `agy usage` again. The difference is the cost of the round.
6. Counts. The `take` line of each model, in percent of `asked`, with the counts beside. Optional, only when the brief asks:
   - how each kind of dispute ends: `node strategies/syntactic-chunk/kinds.mjs $D/plain $D/rounds/A …` (it needs `settled-codex-terra.jsonl` and `settled-agy-file-hydrogen.jsonl` in every round named, so not the one-engine rounds);
   - right against judged labels: `node strategies/syntactic-chunk/calibrate.mjs FOLDER JUDGED.json CIRCUITS.json VERDICTS.jsonl[,…]` with the files the coordinator names.
7. Read 3 to 5 settled messages (`text`, `chunks` in `settled-MODEL.jsonl`) beside the readings in the packet: is the chosen reading right, word by word? Say which and why. Read one refused and one unsure answer in `answers-MODEL.jsonl`.
8. Storing in the dataset (`node strategies/syntactic-chunk/store.mjs round OUT NAME LIST FOLDER ANSWERS.jsonl …`, home `webmeet-dataset/syntactic-chunk`) only when the brief says so: that folder does not exist yet, and its creation is the coordinator's decision.

Limits: write only in `$D/rounds/N/` (and the packets file you were asked for). No change to the code; no commit or push. A request that fails is reported, not routed to another model by hand. Never stop a program you did not start.

Report, at most 25 lines: round, engine, pworker model, job ids; the `ask` and `take` lines; asked, answered, corrected, refused, unsure, missing in percent with counts; `agy usage` before and after; the examples read and your verdict on each; what failed or was skipped and why.
