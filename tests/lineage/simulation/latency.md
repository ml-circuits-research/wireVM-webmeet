# Profile latency and world memory

Follow-up to review 25. Use the first ten replies per visitor on the live tool's actual questions, starting at the first public bank entry. Use all 20 visitors of table group 036, on the training side of the split. This measures runtime and attrition, including partial interviews. Some variants trained on these visitors. Never assign independent correctness to this sample. Do not feed a reply after a missing, closed, unknown or repeated question, or after a rejected transaction. Preserve that failure.

Compare the existing wireVSS interleaved-v1 archive as shipped and with exact causal-prefix reuse, then a new split-policy fit with reuse. Same simulation training data, menu, supervision, order, seed, number of passes and initial checkpoint as interleaved-v1. The world in split supplies attention keys and values at every layer. The evolving sequence attends over the entire world and itself. No rows are removed. Reuse requires exact equality of the causal prefix after the two message-passing rounds. It applies only within a reply. Compare predictions for the two reuse settings, and compare quality on the separate development panels for the newly trained variant.

Run via pworker in wireVM-webmeet with OMP_NUM_THREADS=2, OPENBLAS_NUM_THREADS=1 and the training interpreter.

    python -Bu tools/simulation/mixed.py runs/latency-v1 wireVSS interleaved split

Report wall time over model.run including world encoding and transaction execution. Exclude archive loading and the already recorded syntax reading. Include attempted turns, decision counts, denominators and medians at replies 1, 5 and 10. Log context size, prefix reuse and every failure. Host load and different numbers of survivors make uncontrolled timing comparisons uncertain.
