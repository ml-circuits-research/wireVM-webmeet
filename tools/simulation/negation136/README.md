# Should an edit stop when a clause is negated?

**Recommendation for R100.3. Keep the tool unchanged.** The signal is
sparse on these development panels. More importantly, no stored invocation
contains a direct link between the selected action and its predicate. The
scope of the arguments can sometimes be demonstrated. That gives weaker
evidence than an instruction explicitly prohibiting the action.

## Measurements

The [syntax schema](../../../../soplang-nlu/schemas/syntax/schema.sop)
allows a negation slot on a clause or a relation. The two meanings stay
separate. All observed marks have a matching coordinate on the same wire.
Absence of a slot establishes only that the reader published no mark. We
have no independent labels showing how many semantic negatives the reader
missed. We did not inspect sealed prompts or infer missing negation from a
visitor's words.

| Open panel | Assigned | Read | No mark | Marked clause | Marked relation |
|---|---:|---:|---:|---:|---:|
| order108 near-command remarks | 112 | 112 | 104 | 8 | 0 |
| order108 edits | 2,655 | 2,650 | 2,631 | 18 | 1 |
| paths100 remarks | 499 | 494 | 469 | 24 | 1 |
| paths100 graph requests | 1,808 | 1,776 | 1,724 | 42 | 11 |

Marks overlap on one graph request. The unreadable cases stay in the
allocation counts. For order108 the frozen scorer already locates the
writer's two anchors in the SOP coordinates. On all 18 edit requests with
a marked clause, both anchors fell outside it. Twelve were disconnected
and six connected by another relation or coordination. Of eight marked
remarks, five had anchors elsewhere in a connected clause, one in a
disconnected clause, one across clauses and one on the marked clause.
These anchor counts are retrospective. The tool would not know the writer's
intended references. No equivalent anchors were assumed for paths100.

| Panel and wireVSS option | Erroneous changes | Of those, marked clause anywhere | Single visible edit bound to a marked clause | Correct boards | Correct at risk anywhere | Correct at risk in same part |
|---|---:|---:|---:|---:|---:|---:|
| order108 blend86 joint93 | 61 | 5 | 1 | 1,617 | 12 | 11 |
| order108 blend86 place111 | 68 | 5 | 1 | 1,721 | 12 | 11 |
| order108 repair112 joint93 | 22 | 0 | 0 | 2,296 | 18 | 17 |
| order108 repair112 place111 | 23 | 0 | 0 | 2,303 | 18 | 17 |
| paths100 blend86 joint93 | 244 | 9 | 1 | 343 | 12 | 12 |
| paths100 repair112 joint93 | 90 | 3 | 0 | 274 | 11 | 11 |

Correct boards are the original exactBoard observations. Both panels used
boundary92 with lookup enabled. On order108 the error measure is the
original changed flag. On paths100 it is failure of the original unchanged
test. The two denominators are 112 and 494 observed remarks respectively.
The command observations are 2,648 for blend86 and 2,650 for repair112 on
order108, and 1,776 for both on paths100. Complete results are broken out
separately in the generated report. No hypothetical refusals have been
credited as successes.

No correct board had a visible edit with all relevant parameter anchors on
a single explicitly marked finite clause. No policy had even one erroneous
single edit with two anchored roles on an isolated marked imperative.
Such a rule would affect zero demonstrated cases here. This is no
evidence of its efficacy on the independent negative controls from the
reviewer.

### Concrete traces

- **rectangle108-01969**. The negative clause is w2. The target lookup
  points at w7, the value at w9. Both belong to w6, which is disconnected
  from w2. The editor produced the correct shape. Even an active-part
  check would interrupt a correct operation.
- **rectangle108-05137**, packet 51, offset 11. The sole visible write
  was a scale. The single-object lookup and the verified measurement
  evidence both point to x5, a negated declarative. The assigned remark
  concerned an abandoned size decision. This is the same example for
  both blend86 options.
- **paths100-01567**, packet 15, offset 14. Both endpoint lookups point
  to the marked declarative x3. The model drew the arrow. The predicate
  expressed a reported fact. The model emitted no evidence that its
  chosen action was itself a prohibited command.
- **paths100-06928**. The only additional bound event occurred on an
  already incorrect graph. The policy used one name from a negated
  declarative to create an unrequested node. A single name is insufficient
  to infer an instruction's polarity.

## Scope of the evidence

1. Read the original SOP wires, slot kinds and references. No syntax model,
   generation, policy, language patterns or tool execution is needed. The
   existing value projection is deterministic. Every projected part must
   match the archived source coordinates exactly, including original order.
2. Keep clause boundaries during ownership propagation. A subject,
   complement, nominal coordination or unambiguous nominal relation can
   attach a wire to a clause. Never carry scope through a second predicate.
   A shared dependent, ambiguous attachment, uncertain literal, duplicate
   antecedent or weak correction stays unresolved. Distinguish a marked
   relation from a marked predicate. A projected inheritance without its
   own matching source coordinate does not pass the strict check.
3. A value needs actual typed source wires. A scale may instead have a
   strong, unguessed measurement with recorded consumed coordinates. A
   subject or endpoint needs a unique successful lookup for that ID in
   the same executed part. The drawing receipt must show the corresponding
   object or directed endpoints. Initial scene handles alone give no
   evidence of a textual reference. Earlier failed transactions are kept
   separately.
4. Count only confirmed changed receipts. A linked remark additionally
   needs exactly one active drawing write, and its target must visibly
   differ at the end. Unknown operations cannot qualify. Common ownership
   cannot prove why a policy selected a tool or that a different answer
   would have followed a question. The current subject association is by
   typed ID, with no direct neural dependency edge.

## What an allowed check would require

If a future policy publishes a typed predicate reference on its **own
selected edit**, the selected tool could verify that the reference belongs
to the current validated reading. Require one unambiguous, directly
negated predicate with an explicit origin, and independent local agreement
of its target and supplied edit arguments. Ambiguous coordination, multiple
negations, inherited ellipsis, a marked relation, an unrelated clause or
an absent link cannot authorize a veto. Even an imperative may negate a
different act. First measure direct prohibitions alongside valid commands
with negated side remarks and separately scored scopes. Only after that
evidence should a selected tool be considered for a clarification on a
clear contradiction, with the original hint and checked wire IDs exposed.
It must preserve operation, target and order. No hidden rerouting, added
action or new runtime rule is part of this audit.

## Reproduce

Run from wireVM-webmeet with the four sibling projects. Use the worker for
the recorded job. The input root holds the original order108-full and
networks115 directories. To restore a clean copy in a fresh location, use
the following archived development inputs only.

~~~sh
D=runs/negation136-input
R=../nlu-demo/benchmarks/webmeet/results/context
mkdir "$D" "$D/order108-full" "$D/networks115"
for f in "$R/order108/"*.tar.gz "$R/order108/"*/*.tar.gz
do
  tar -xzf "$f" -C "$D/order108-full"
done
for f in "$R/networks115/cache.tar.gz" "$R/networks115/blend86-joint93/"*.tar.gz "$R/networks115/repair112-joint93/"*.tar.gz
do
  tar -xzf "$f" -C "$D/networks115"
done
node --test tools/simulation/negation136/syntax.test.mjs
node tools/simulation/negation136/audit.mjs "$D" runs/negation136-check
~~~

With an existing worker archive use **runs/rectangle108** as the input
root. Omit the output argument for a stdout-only report. The script pins
the original summary files and verifies packet headers, compressed and
plain contents, IDs, input hashes, scorer and policy signatures, reader,
active deterministic helper hashes and aggregate counts. Different model
runs share no inferred scope. The audit preserves every case status.

**summary.json** holds model and source provenance, counts and case IDs.
**cases.jsonl.gz** records the 5,074 assignments, original packet and
zero-based offset, SOP digest, negation coordinates, typed ownership and
the actual outcomes. The first audited raw stream has SHA-256
527479e053377b7114524b67d4de6e058dd817b810644e253bdd53ce24b1f57a.
**report.md** has the compact comparison. Preserve all three together.

## What could flatter this result?

A strict test can appear safe simply because it fires nowhere. These
panels reuse topics and assignment styles seen during development. They
were never designed to measure all styles of negative speech. Syntax
errors, omitted slots or unresolved links can remove difficult cases from
the conditions of a proposed check. Shared examples between variants
are repeated measurements on the same visitors.
