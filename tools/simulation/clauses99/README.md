# Training on complete drawing goals

This campaign supplies drawing programs before a writer sees any task. The writer marks boundaries between changes inside one visitor message. Those marks belong to the training evidence. Remove them before reading the whole request with soplang-nlu. They must never become inference features, tool arguments, or runtime controls.

## Planned coverage

There are 100 packets. Each packet assigns 100 unique topics to 100 different requests, with 25 requests each of lengths one through four. The 250 edits in a packet contain 31 or 32 of each operation. The surplus rotates so each of rename, node creation, directed arrow, named size, relative scale, outline colour, fill and shape receives 3,125 edits across the 10,000 requests.

The original connections86 themes provide the labels and the family ownership. The pairs96 roster supplies the inherited exclusions. The generator cycles through all 299 eligible themes and assigns the least used available family first, with seeded ordering for ties. Repeated uses of a theme stay in training together. A board can be empty, plain, styled, crowded or already linked.

Some plans create or rename an object and refer to it later. Some change the same subject through a pronoun. Others edit independently addressed objects. The writer receives the exact assigned phrases, including references by selection, number from the left or right, colour, size or shape. Single goals can have several sentences of explanation. Several goals can share one sentence. These are directions to the writer. The distribution of resulting prose must be measured after collection.

## Provenance and verification

* `design.mjs` constructs typed arguments and uses the scene implementation to prepare the next requested state. Graph round trips verify structural equality before computing scene hashes, because the constructor and the SOP projection may serialize object keys in different orders.
* `plans.mjs` checks each candidate through the real editor, first as a complete program and then as consecutive single goals. The shared contrasts74 verifier also checks the equivalent direct edits without lookup calls. Each expected lookup must identify exactly its assigned object without guessing. Intermediate scenes, final scene and focus must agree. Every change must advance the revision. This is a supervised execution with typed controls and no policy or reader inference.
* A program key hashes the entire initial scene, focus and ordered calls. A second signature hashes operation names and sorted typed arguments alone. Both must be unique. The earlier archive inventory in `roster.json` describes the exact deduplication scope. It includes the training plans from lookup41, composition60, mixed72, contrasts74 and its revision, connections86, renames86, twins88, interleave88, pairs96 and contrasts96. This check detects exact repeated programs. It cannot detect semantically similar prose.
* The output retains rejected drafts and reasons in `attempts.jsonl.gz`, accepted seeds in `choices.jsonl.gz`, the original family locks and source digests in `roster.json`, and full plans in `plans.jsonl.gz`. The manifest records coverage, code and file hashes. Existing outputs are compared byte for byte.
* `assign.mjs` verifies the plan archive, membership and single-writer ownership. It writes 100 numbered requests for the existing subscription campaign `opusclauses99`. The command never contacts a writer. The preview cannot be assigned.

## Reproduction

From wireVM-webmeet, the deterministic preview stays under the local runs directory. The first packet uses the same sampling and verification as the full campaign.

```sh
node tools/simulation/clauses99/plans.mjs runs/clauses99-preview-2 --preview
CLAUSES99_VERIFY=runs/clauses99-preview-2 node --test tools/simulation/clauses99/design.test.mjs
```

For a full registered training run use the following commands.

```sh
batch=../sop-llm-dataset/datasets/common/simulation/batches/clauses99
node tools/simulation/clauses99/plans.mjs "$batch"
CLAUSES99_VERIFY="$batch" node --test tools/simulation/clauses99/design.test.mjs
node tools/simulation/clauses99/assign.mjs
```

## Initial failures

The first witness job `gpu-6e6a79dc07f1` exposed serialization order differences. The independent scene is now structurally compared with its graph projection before the digest check. The original successful preview remains in `runs/clauses99-preview`. Use a fresh output directory after a source change.

Job `gpu-361b8d986f5d` exposed a placement difference at zero-based index 173. When two boxes are created together, changing the first one's shape can reposition it after the second. Separate edits preserve its position. Fifteen cells contain this order of operations. Their original draft is tried first. If a retry is needed, the shape change can address the latest creation within the same design cell. The retry keeps the exact action order, and must independently pass both execution checks. Earlier failed drafts and the registered failure logs remain available. The regression check covers all fifteen cells.

## Replay contract

One `plans.jsonl.gz` row owns one request. Its `trail[0]` is the complete ordered program. Each `steps[i]` contains exactly one intent, its lookup dependencies, the editor calls, expected scene hash and focus. `goals[i]` identifies the action, value if present, reference roles and exact phrases, required spans and earlier goal indices on the same object. Indices in `after` are zero-based. They record prior edits to that subject. They do not establish that every descriptive phrase is independent of the rest of the board. `context` records the topic, board class, program structure, reference dependencies, sentence style and voice.

A writer supplies one `say` per numeric key. Split on `|||`, trim each part, check its required mentions and join with one space. Preserve the unmodified receipt. Use fresh readings of the complete message and each separate part. The intact program must reproduce the intended actual state. Replay pieces with the previous committed state, exact assistant responses and history, verifying the recorded intermediate results. Mask uncertain alignments if a source coordinate cannot be assigned consistently. Keep failed and partial attempts. Program verification alone makes no claim about writer compliance, boundary accuracy or a model's ability to execute a request.
