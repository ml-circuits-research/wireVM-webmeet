# Equal mass for score supervision

Use consensus-v1 target, five passes, the same order, initialization, optimizer, gold prefixes, score vocabulary, partial labels and all 4,035 rehearsal examples. No new predictor is added at inference. The training harness knows the axis from the open question in the executor record. It does not inspect text or use it to choose a label.

* **target** is the archived unmodified control. Every interview command contributes its operation, every populated argument contributes a pointer loss, and each reply has a STOP. Each decision carries its original weight.
* **allscore** averages that objective with an objective on the score argument of all 1,325 authorized observations. In the added objective each score carries its original weight.
* **askedscore** uses the same total weight for its added objective but only on the 402 observations of the dimension of the open question. Each of these carries equal weight, 201 in each direction. All other actions and extra observations remain supervised by the original half.

Mass is the sum of training coefficients of operations (including each marginalized boundary and STOP) and populated arguments over the entire interview set. Scale the added score coefficients to that mass before averaging objectives. Leave rehearsal coefficients unchanged. This keeps overall coefficients equal, before the existing normalization within each unchanged batch. It does not guarantee equal gradient norms. Loss magnitudes across the three objectives cannot rank policies.

Run both VSS policies with their normal representations. Check all 540 visible scheduled replies, including correct, opposite, missed, other axes, committed final profile after five replies, open question identity and continuity for drawing and knowledge. Keep the 108 matched short/long answers and send all variants for independent review. No change to development inputs, grading, or deployed weights.

Through pworker run `python -Bu tools/simulation/mixed.py runs/balance-v1 MODE ARM CONTEXT` with the two new arms for wireVSS copied and toolVSS sum.
