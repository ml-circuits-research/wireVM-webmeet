# WebMeet support assistant

The demo and training worker import the same portable JavaScript tools. The [module list](wireVMTools/index.mjs) enables diagram editing, session profiles and public knowledge. Small talk is available in `misc` and disabled by default.

## Where things belong

Use the same names under `wireVMTools/` here and under `datasets/`, `schemas/` and `worlds/` in the sibling `sop-llm-dataset` checkout.

| Module | Responsibility | Start here |
| --- | --- | --- |
| [common](wireVMTools/common) | Shared SOP graph, transactions, validation, catalog and module registration | [Registry](wireVMTools/common/registry.mjs) |
| [diagram](wireVMTools/diagram) | Board edits, geometry, SVG, direct controls and bulk actions | [Drawing](wireVMTools/diagram/draw.mjs) |
| [profiling](wireVMTools/profiling) | People, facts, corrections, references and clarification | [Profile view](wireVMTools/profiling/index.mjs) |
| [knowledge](wireVMTools/knowledge) | Read-only public questions and cited answers | [Lookup provider](wireVMTools/knowledge/index.mjs) |
| [misc](wireVMTools/misc) | Experimental capabilities without a dedicated module | [Social replies](wireVMTools/misc/reply.mjs) |

Keep one owner per operation. Put reusable infrastructure and cross-module data in common. Move a capability out of misc when its purpose becomes clear.

## Build

Use Node 22.15+ and adjacent checkouts of this project, sop-llm-dataset and nlu-demo. Set SOP_LLM_DATASET to use another dataset checkout. No package installation is needed for the browser build.

```sh
npm test
npm run build
node ../nlu-demo/scripts/build.mjs --webmeet
node --test ../nlu-demo/tests/*.test.mjs
```

The standalone build writes a runtime overlay to dist. The host build stages it again, checks the pinned reader and comparison assets and installs the runtime. The demo owns HTML, CSS, settings, syntax readers, spelling and the historical comparison page. The dataset owns the compressed SQLite shards. [Release](models/release) contains only the two active checkpoints, their fixed menu, observation metadata, small dependencies and checksums. Browser inference uses JavaScript with precompiled WASM for matrix products and SQLite.

## Add or remove a capability

1. Create a module directory under each of the four roots. Give it the same name everywhere. Keep raw examples, development cases and tests separate. Declare its SOP signatures in schemas and its effects, write scopes and constants in worlds.
2. Export a descriptor from the module's index.mjs. Register it once in [wireVMTools/index.mjs](wireVMTools/index.mjs). The descriptor supplies examples, optional session views, instructions and operations. To enable small talk, import the default export of ./misc/index.mjs there and include it in registry. Remove it from the list to disable it.
3. A new API operation needs a typed extension contract and a transaction wrapper. [The counter test](tests/modules.test.mjs) adds a read-only category and executes it without modifying the other providers. [Bulk edits](wireVMTools/diagram/bulk) show a stateful provider. The API strategy uses the enabled menu only and requires explicit opt-in.
4. Rebuild and run the tests. Existing VSS weights retain their exact operation indices. Disabled calls roll back. New operations require compatible examples, new output heads and training before local models can select them. Never relabel an existing checkpoint. The current local state format still includes both a board and session memory.

## Models and training

[models/vss](models/vss) contains the structural encoder and local inference for toolVSS and wireVSS. [models/apiLLM](models/apiLLM) is an optional external policy. [models/training](models/training) contains the paired training code. Only tensor fitting, packing, dataset streaming and export need Python 3.12 with NumPy, PyTorch and safetensors.

```sh
python3 models/training/data.py
python3 models/training/train.py
```

The first command verifies the complete edition and four supplements. The second replays small train and dev samples through the actual JavaScript executor for both models, computes losses on CPU and exports temporary ZIPs. It performs no updates. These losses do not measure the accuracy of deployed models.

For a new round, use the workspace pworker GPU scheduler with the command below as the job payload. Choose a new output directory for each round.

```sh
python3 models/training/train.py --fit --device cuda --epochs 3 --out runs/support-01
```

This is a fresh fit on the enabled source modules. The old augmentation campaigns, selection pipeline, research runs and language model trainer are excluded. The loader preserves episode order and reserved groups, excludes weak evaluation labels, skips sessions requiring disabled operations and never fits on test. Context rows replay without loss. The encoder sees only the current request, committed state and executed prefix. Evaluate autonomous effects on dev before promoting any weights. The build deliberately keeps the pinned release separate from training output.
