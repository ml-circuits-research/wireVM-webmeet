# One request for a new graph

Each of the 96 packets assigns 100 complete blank-board programs to one
subscription writer. A family keeps its assigned fold across writers.
The reader sees the original intact visitor message. There are no marked
pieces and no requirement to repeat the name of an internal vertex.

## What qualifies for training

1. Check the pre-author witness, immutable assignment, submission claim and
   original receipt. Use the existing verified-packets reader. A packet
   without a receipt stays pending. An invalid receipt keeps its assigned
   IDs and rejection evidence.
2. Read the intact visitor text once with the pinned soplang-nlu reader.
   Every node name must be a reachable current `vm.value` with the exact
   assigned spelling and a direct or shared source linked to the current
   syntax graph. Lowercase and multiword names have the same requirements
   as other names. Existing declarations of a node handle can serve any
   number of later links.
3. Use [the existing teacher](../clauses99/transaction.mjs) to execute the
   assigned calls once against the real editor. Check the initial input
   digest, every name address, all receipts, the complete board digest, final
   focus, decision count and STOP. Preserve the actual committed assistant
   reply, its SOP syntax and the visitor/assistant exchange digest. The
   reader processes the committed reply separately. No policy chooses calls
   during this training-data check.
4. Keep the original family split, old exclusions and a public-message
   overlap audit. A collision excludes the whole family. A newly detected
   normalized message shared by training and development blocks packing
   pending review. Keep a ledger for every attempt. Only verified training
   rows outside quarantine enter the five grouped shards.
5. Re-encode the whole request with the same ordered input4 menu as paths100.
   Compare every physical target, argument domain, operation and STOP with
   the replay. Inspect the packed literal and node label hashes as a second
   check. Every edge or style pointer must address the unique node handle
   published after its assigned creation and before the next choice. The
   row has an empty conversation history because this is the first request.
   Its eventual reply is archived and stays outside the current inputs.

First-mention order is a separate, conservative observation on the SOP
source positions. Assigned, reordered and uncertain cases remain visible.
Overlapping or absent positions count as uncertain. The report also counts
vertices used by more than one edge that have exactly one observable name
span. These counts never replace the actual address check or change a call.

A successful replay proves that the intended graph can be taught with this
reading and the existing executor. It cannot establish that the writer
described each edge direction faithfully. A missing relation can pass if
all required names are present. Opening a name only once can make an
otherwise valid message harder to interpret. Evaluate the learned model's
own choices and final drawing on independent messages before claiming gains.

## Commands

Run from the wireVM-webmeet root using the approved worker and project
Python. These isolated tests require no policy, reader or writer.

```bash
node --test tools/simulation/sketch127/replay.test.mjs
python -B tools/simulation/sketch127/replay-physical.py
```

An isolated probe for the first returned packet uses two new locations.
Choose a new tag if a previous probe exists.

```bash
node tools/simulation/sketch127/replay.mjs 0 1 1 probe-first
python -Bu tools/simulation/sketch127/pack.py probe 0 first --folder probe-first
```

For a production packet already replayed, use `pack.py probe 0 realfirst`.
Probes do not replace the original receipt or populate the training registry.

Submit five independent CPU jobs with `LANE` set to 0, 1, 2, 3 and 4.
Replay skips pending packets and verifies completed raw files on a rerun.

```bash
node tools/simulation/sketch127/replay.mjs "$LANE" 5 96
node tools/simulation/sketch127/submitted.mjs --status
```

Collect once after every receipt and replay exists. Then submit five
independent pack jobs using the same lane numbers. Run the summary after
all five have succeeded. A repeated summary with `--verify` checks the
existing output without replacing it.

```bash
python -Bu tools/simulation/sketch127/pack.py collect
python -Bu tools/simulation/sketch127/pack.py pack "$LANE" 5
python -Bu tools/simulation/sketch127/pack.py summary
python -Bu tools/simulation/sketch127/pack.py summary --verify
```

## Evidence

- The dataset keeps each `sketch127/replay/part-I.json` header and
  `part-I.jsonl.gz` body. The header binds the source, menu, reader, plan,
  writer request, claim and receipt. Each body includes all 100 assignments,
  original text when available, the reading, address evidence, verified
  execution or the failing phase and cause.
- `runs/sketch127` holds the overlap record and full ledger. The five
  `runs/sketch127-I/scene.jsonl` files contain one turn per retained message.
- `runs/mass38/sketch127-I` holds the physical packs and checked proofs.
- `tests/lineage/simulation/sketch127/collection.json` records raw and
  accepted counts by fold, writer, topology, style, order and name use.
  `packs.json` binds the five physical sources to the paths100 schedule.
