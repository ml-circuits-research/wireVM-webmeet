# Partial goal boundaries in drawing requests

This comparison changes the supervision for the structural boundary gate.
It keeps the SOP readings and the wireVSS editor intact. It uses the
boundary92 features, family folds, one seed, layer widths, training length,
optimizer, source order and selection criterion. No model reads benchmark
wording during training. The only new evidence is from the training side.

Split labels require a reproducible assignment to a typed goal. Keep labels
allow a justification or a fragment to remain with that goal. An uncertain
boundary has zero loss and is omitted from exact-message evaluation.
Give every training family total mass one across all its supervised gaps.
Hold out entire parent families in fold zero. Report supervised gaps and
complete versus uncertain messages separately. This is an internal
development fold. It cannot establish how people will use the editor.

Train a linear gate and the same 24-unit tanh gate, 16 epochs, seed 731,
batch 1,024, AdamW at 0.005. Choose the final epoch of the lower
family-weighted cross-entropy on fold zero. Verify every held logit and
decision from the chosen model in portable JavaScript. The gate sees only
structural features of adjacent closed SOP readings. It outputs one binary
comparison per proposed boundary. Only wireVSS predicts operations,
arguments and STOP. No always-split fallback.

Primary end-to-end comparison uses the same archive, parameters and all
three visible decomposition90 groups. Compare boundary92 with goal98 and
joint93 with goallookup98. Preserve the original strict, partial, collateral
and optional visitor interpretations. Also check missed versus spurious
boundaries. One set of weights may be better at predicting the synthetic
boundary task while another produces better drawings. Never use the
author's boundaries as model inputs. All inspected evaluations are
development only.
