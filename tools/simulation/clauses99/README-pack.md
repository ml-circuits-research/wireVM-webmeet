# Clauses99 replay collection and packing

This is supervised training data. The executor receives the planned calls with the writer's SOP readings. No policy chooses the answers here. The checks establish pointer reachability, receipt consistency and agreement with the planned drawing. They cannot prove that an author's words express exactly the intended meaning.

## Inputs

The commands run from the root of `wireVM-webmeet` inside the registered worker environment with Python 3.11 or newer, NumPy, the training environment and Node. Keep assertions enabled. Under `sop-llm-dataset/datasets/common/simulation/batches` they use

- `clauses99/` for the original roster, source hashes, 10,000 programs, retained attempts, choices, allocation, order and assignments
- `backward31/subscription/opusclauses99/` for the writer requests, dispatch claims and original Claude Code receipts
- `clauses99/replay/part-<i>.json` and `.jsonl.gz` for the tool and reader hashes and 100 replay attempts per packet, including errors

The original plan manifest binds the 299 available themes to the inherited 26 family exclusions. The collector validates the theme, seed, initial drawing, intact program hash, ordered arguments and writer identity again. It restores the original message with the receipt parser and checks each successful turn against its typed plan. A found query can point to an equivalent phrase and a set operation can use an equivalent offered value. The selected object, all other arguments, order, resulting drawing digest and next focus must agree with the program. All other attempts remain in the replay archive.

## Probe one packet

```sh
python -B tools/simulation/clauses99/collect.py --probe 0
python -B tools/simulation/clauses99/pack.py probe 0
```

The second command includes the first. The collector saves a diagnostic snapshot in `runs/clauses99/probe-0/` with the two scene files and boundary labels. The encoder verifies both against the original menu in temporary directories. The public overlap check here sees one packet. Its exclusions can grow when another member of a family arrives. A probe fit cannot be an experiment candidate. A disposable smoke fit on the first packet checked serialization and JS/Python agreement before the full set arrived. It never supplies a parent, a decision in the demo, or a benchmark prediction.

## Collect and encode the complete archive

```sh
python -B tools/simulation/clauses99/collect.py
python -B tools/simulation/clauses99/pack.py groups
python -B tools/simulation/clauses99/pack.py check
```

For five workers, run `groups 0 5` through `groups 4 5` instead of the serial groups command. Each worker takes the same shard number from both lanes. Alternatively use ten workers and stride ten. Repeated collection and pack creation verify files that already exist. Use `collect.py --check` and `pack.py check --verify` for verification only. The last check reconstructs all derived scenes from the immutable receipts and checks the per-row and per-shard proofs.

The first eight hexadecimal digits of SHA-256 of the UTF-8 family name, interpreted as an integer modulo five, assign remainder zero to development. The other four remainders are training. The complete visitor message and each standalone step are checked against hashes from `openings86.blend.public_messages()`, including rejected messages. Sealed files are excluded. Any match reserves the whole family across both lanes and the boundary data. The original fold stays in the ledger.

The split holds out families inside this campaign. Earlier training can contain the same themes. The overlap report counts those exposures and exact reused messages across internal folds, including short goals shared across different topics. No public case supplies a target or a word for authorship.

## Outputs

- `runs/clauses99/ledger.jsonl.gz` contains one row for every assigned program with packet and row index, raw record hash, family, fold, quarantine and the three independent verification flags.
- `runs/clauses99/boundaries.jsonl.gz` contains `{id,parent,reading:{say,sourceOrder,syntax},cuts,fold}`. Cuts are cumulative counts of SOP source-order values before each new goal. They are interior gaps. The source values of all verified pieces must concatenate exactly to the complete reading. Single-goal controls have no cuts. The delimiter never enters a reading. Successful steps can teach boundaries even if the intact transaction failed. A failed or uncertain alignment supplies no boundary labels.
- `runs/clauses99/overlap.json` retains file hashes, public collisions by case ID, family reservations, historical exposure and counts of internal text reuse. Part zero means the whole message. Positive indices identify one-based goal positions.
- `runs/clauses99-whole-<0..4>/scene.jsonl` contains one row per verified intact training message. `runs/clauses99-pieces-<0..4>/scene.jsonl` contains all steps of fully verified multi-goal training sequences. A failed sequence supplies no partial prefix. Each later row contains all earlier states, focus, readings, calls, committed assistant replies, reply syntax and exchange hashes in order. The following verified start provides the previous result scene after checking its digest.
- `runs/mass38/clauses99-{whole,pieces}-<0..4>/` holds ordinary joint input4 packs and proofs. The original encoder reconstructs the world and request/reply history, checking the input and result digests. The pack checker compares the original replay targets to the actual NPZ decisions, including every argument address, type mask, position and STOP.
- `tests/lineage/simulation/clauses99/{collection,packs}.json` bind the sources and derived files. The common control is the unchanged pairs96 schedule. The pack index lists the whole and pieces lanes separately and together. Compare whole alone with whole plus pieces. The two representations of one message share an origin and are correlated.

Attempts, verified programs and retained programs count original requests. The pieces lane considers only the 7,500 multi-goal requests. Situations count trajectories, so a request can supply both representations. Turns count actual training rows. Decisions include one final STOP per turn. No sample is weighted, inferred or routed by these scripts.
