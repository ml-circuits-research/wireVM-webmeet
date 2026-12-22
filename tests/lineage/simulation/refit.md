# Fit just the existing current-value projection in the argument decoder

This additional development trial follows the failed change to the relative weights of the joint loss. It asks whether supervised score choices can improve while the layers that select operations remain fixed.

* Starting weights are the two quantized interleaved policies in 9276e4b. Use the same 510 plus 862 training replies with the same interruptions and gold prefixes. Count every approved primary score on the open dimension once (892). Keep all other calls in the prefix. The stored labels are typed tool arguments.
* Freeze the entire original network. Enable its existing zero-initialized pointer projection. It adds a sum of learned 192-component embeddings of the current SOP value IDs to **every** argument query. Both training and inference use the same encoder. No projection reads raw user messages, axis labels or question IDs at inference. No new operation, classifier, runtime branch or threshold.
* Fit that projection to the original cross-entropy over all five score pointers, including strength. The existing logits remain in the loss. Use the summed loss plus half the squared weight norm in logit units. Use the mean squared norm of the centered valid pointer keys after the model's usual scaling to convert units. Only observed feature rows can change. Use CPU full-batch L-BFGS with strong Wolfe line search and the iteration limit and tolerances from the independent SOP value control. This optimizer budget is for fitting only.
* Check zero parity, and verify the fitted logits against a full forward pass on training prefixes. Validate that export retains every original weight. Keep original interleaved as the control. No tuning on development or sealed labels.
* Measure the same visible 540 replies, delayed profile state, interruptions, knowledge, drawing and paired lengths. Report the matched word control, precision and coverage on the new verification separately. Keep failures. A change to other arguments can affect future states, including the chosen operation. Since the same increment is added to all argument queries, the model might harm drawing, over-apply one direction to secondary observations or learn the author's style.

Run both commands through pworker from wireVM-webmeet with one CPU thread per fit.

```sh
python -Bu tools/simulation/refit.py toolVSS
python -Bu tools/simulation/refit.py wireVSS
```
