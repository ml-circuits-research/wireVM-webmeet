# The starting model of the drawing fits

`wireVSS-mass38-repair112-731-joint.zip` is the wireVSS of 23 December 2026, fitted in three passes over 233,128 taught requests
(batch `repair112` of sop-llm-dataset and the ones before it): 5,120,072 numbers, 5 MB, sha256 `732ba778…b210`. Its record is the
`.json` beside it.

`links-registry.json` lists the kinds of links that the same fit knew; the trainer reads it with the model.

It is for a fit from the beginning, with no `START`, and for the sizes tried with `FORM` (`tools/simulation/starts162/whole.py`),
for `fit.py` and for `memorise.py`. A fit that names `START` takes the form, the kinds of links and every weight from that archive
and does not open this one. Before 26 December, 20:38, `whole.py` read this model first and then wrote all the weights of `START`
over it: with random numbers in its place the fit began from the same weights to the byte.

It is the released `candidates/mass38/wireVSS-mass38-repair112-731.zip` without the two tables that were fitted afterwards for the
visitor profile (`current.weight`, `gain.weight`); the other 82 tables are the same to the byte.

It stands in git by decision of the owner (26 December 2026, 20:25), as the one exception to "no intermediate models in git", so
that a fit can be repeated from a clone. Do not replace it: a fit records its sha256.
