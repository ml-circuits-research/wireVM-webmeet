# Two follow-ups on a committed graph

Each author receives only a topic and two preassigned sets of edits.
The executor restores the actual graph from the verified sketch127 opening.
A key contains the two visitor turns separated by one `|||`. The separator
is removed before reading. Commands inside one
turn share one intact reading, one scene, one focus and one transaction.

## Evidence at each step

1. [replay.mjs](replay.mjs) checks the allocation, family, fold, dispatch,
   requested model, writer receipt, source files, menu and reader.
   Each packet has 100 keys. Missing or repeated keys keep their original
   position and reason. A missing text cannot become a training example.
2. [transaction.mjs](transaction.mjs) authenticates the archived opening
   against its plan. [recorded.mjs](../paths100/recorded.mjs) re-executes its
   original calls. Every target, receipt, scene, focus, displayed reply,
   reply syntax and committed exchange must agree. A mismatch fails the job.
3. Each follow-up goes through the current soplang-nlu reader and
   [teach](../clauses99/transaction.mjs). A lookup can bind its planned hint
   to a current literal or an established equivalent. The executor must find
   the exact assigned object without a guessed result, skipped evidence or
   correction. Every typed argument and STOP must be reachable. The resulting
   scene digest, focus and revision count must agree with the preauthor
   witness. A verified first follow-up enters the history for the second.
4. A failed first follow-up blocks the second. A failed second follow-up
   leaves the successful first available. The raw packet keeps the wording,
   prior exchange hashes, readings and calls reached before failure, plus
   the failing phase. Both steps retain the original family. A malformed
   envelope cannot be split by guessing.
5. The encoder trains on follow-ups only. The opening is a prior exchange
   for both rows. The first follow-up is also an exchange for the second.
   Each prior turn includes both speakers' syntax, the actual editor receipts,
   committed reply and after state. The packer checks the physical labels,
   argument domains, target origins and the equality of every model input
   with the one observed before the supervised transaction.

The original plan supplies supervision. No learned editor is evaluated
here. Passing an exact scene check establishes that the proposed program
works. It cannot establish that a writer's phrasing communicated the
assigned relations unambiguously.

## Reproduction

Use registered CPU jobs through pworker from the wireVM-webmeet root.
The parity check uses the archived 68-row sketch127 training probe.

```sh
node --test tools/simulation/rounds131/replay.test.mjs
python -Bu tools/simulation/rounds131/replay_test.py
python -Bu tools/simulation/rounds131/replay_parity.py
```

The inherited physical index is separate from replay. Build each source
once. For a five-way launch, set LANE to each integer from 0 through 4.
The final command adds the five sketch127 packs after paths100's 132.

```sh
python -Bu tools/simulation/rounds131/replay_exposure.py paths100 "$LANE" 5
python -Bu tools/simulation/rounds131/replay_exposure.py sketch127 132 1
```

An isolated writer packet can exercise the full replay and encoding path.
Choose the first available packet number and a new probe tag. A probe
omits the complete inherited exposure comparison. It cannot authorize a fit.

```sh
node tools/simulation/rounds131/replay.mjs "$PART" 1 "$((PART+1))" probe-first
python -Bu tools/simulation/rounds131/pack.py probe "$PART" first --folder probe-first
```

Use five lanes for the real replay. Repeating the same command validates
finished packets and reads new arrivals. Collect once all 60 are present.
Then run the five family-preserving pack lanes followed by one summary job.

```sh
node tools/simulation/rounds131/replay.mjs "$LANE" 5 60
python -Bu tools/simulation/rounds131/pack.py collect
python -Bu tools/simulation/rounds131/pack.py pack "$LANE" 5
python -Bu tools/simulation/rounds131/pack.py summary
python -Bu tools/simulation/rounds131/pack.py summary --verify
```

## Check overlap without confusing different questions

* The family partition comes from sketch127. A previous campaign may
  already contain the same themes. `priorThemeExposure` reports these
  older rows separately. The development fold tests new continuations
  within this campaign. It cannot establish transfer to unseen themes.
* `lexicalOverlap` counts normalized visitor text repeated across folds.
  It reports opening and follow-up combinations separately and keeps
  matching IDs in the overlap ledger. An identical short request can act
  on different boards. These lexical matches do not reassign a family.
  A public benchmark match still quarantines the family in this addition.
* [replay_exposure.py](replay_exposure.py) indexes all inherited input4
  packs. The first decision position delimits the prefix before any tool
  choice. Each symbol digest covers its type, linked feature triples and
  ordered edges in the packed representation. The prefix digest includes
  world length, input length and the ordered symbol digests. All integers
  are unsigned 32-bit little endian. Each digest is SHA-256. This avoids
  dependence on per-pack dictionary numbering or object identifier strings.
* The comparison requires every eligible training opening to match its
  inherited physical row. A complete prefix shared across new folds or a
  development prefix found in the inherited schedule stops packing after
  saving evidence. No comparison uses sealed cases. Unreadable turns have
  no typed input to compare. Prefix equality cannot detect all semantic
  paraphrases or other effects of prior exposure.

## Files

`rounds131/replay/part-I.json` and `part-I.jsonl.gz` in the simulation
dataset retain the original 100 assignments per packet. The source header
and row digest identify each original opening. `runs/rounds131` contains the
input index, overlap evidence and the per-assignment ledger. The five
`runs/rounds131-I/scene.jsonl` streams contain only training follow-ups.
Their packed arrays and proofs are in `runs/mass38/rounds131-I`.
`tests/lineage/simulation/rounds131/collection.json` and `packs.json`
bind the inputs and results to the control schedule. The count of
supervised turns is `counts.train.followups`. Every such row has history.
