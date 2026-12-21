# Source register

The active repositories are wireVM-webmeet (models, tools and checks), sop-llm-dataset (data, schemas and worlds), nlu-demo (browser build and evaluation) and soplang-nlu (syntax).

| Additional source explicitly requested by the owner | Purpose and boundary |
|---|---|
| [sop-wireVM at 37df9e28](https://github.com/ml-circuits-research/sop-wireVM/tree/37df9e28) | One-time recovery of project history, the original evaluation, and four validation tools for steps 1 and 2. No dependency on a legacy checkout for normal builds. |

Use pworker to schedule model jobs. Its job records and temporary build directories are execution infrastructure. Do not take model parameters, training data or benchmark inputs from them. Obtain owner approval before adding another source.
