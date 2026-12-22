# Refit the existing current-value projection at the decision state

R24 follow-up to the direction-only projection. Start from each quantized interleaved policy. Use the same refit100 training replays and 3,029 primary score choices, including the original 380 command interruptions in their prefixes. Check every score label and input digest against refit100. Preserve each actual world, question and preceding call.

Train the existing `values` projection with a sum of two losses. Count every primary score once with cross-entropy over all five score choices. Count the first operation after closing each answered question once over the whole menu if confirmed. An observation is positive supervision even if it concerns another axis. A direct next question is supervised only on complete annotations. Keep 5,287 such operations, excluding 584 unknown boundaries. Do not condition inference on the type of turn, on the requested axis or on an instruction to score. The same embedding sum changes all operation, argument and STOP decisions. All other tensors are frozen. No deployment changes.

Use full-batch L-BFGS with the existing refit optimizer settings. Penalize half the squared norm in operation logit units, using the mean squared norm of the centered rows of the frozen operation matrix. Unlike pointer-only refitting, the score branch goes through the existing nonlinear query layer. Check the compact loss against full network logits at zero and after fitting. Recheck all original quantized tensors on export.

Report the same visible panels as refit100, especially follow-ups, drawing and knowledge while a question is open, unsupported extra observations and long programs. The training loss provides no direct supervision for later operations or for leaving other modules alone. A damaging change to STOP, other arguments or interruptions is possible. Real abstention requires a separate panel with verified empty answers. Reader diagnostics stay outside training, inference and scoring.

Use pworker on CPU with one thread per job from wireVM-webmeet. Run `python -Bu tools/simulation/state_refit.py toolVSS` and the corresponding `wireVSS` command.
