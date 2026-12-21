# Training a VSS interview

The active browser release is pinned in [release.json](release.json). Each archive contains its original editor and the learned interview outputs, with their versioned contracts and bank in the manifest. At inference the selected strategy takes the soplang-nlu reading and its own session state. It scores the editor, asking, closing, and scoring each dimension. The profile tool validates typed calls, maintains the SOP world, and selects an unused question from the bank. A prediction of direct evidence points to an input wire. A deduction records the turn. Neither is a verified fact.

## Data and jobs

Use the sibling checkouts in the source register and the split in [models/splits.json](../../splits.json). Run all server-side model jobs, even local inference tests, through pworker. The examples below are job bodies from the repository root. Always use new run directories. The frozen ratings and syntax are already in the data repository. No API requests are required to reproduce the fits.

1. `select.py` reads complete visitors and their previously saved syntax. It computes overlap before fitting, validates IDs and keeps train and development visitors separate. `--varied` samples more unrelated editor turns. `--additional` adds the separate interview-v4 training cohort. A broken reading excludes the whole training conversation. Development failures must remain visible.
2. `label.mjs` joins independent ratings by the SHA-256 of the answer. Each retained label agrees in direction with the fictional profile. A direct statement has to map to an actual input wire. The script executes the whole interview using the prompt the agent wrote for, saving typed calls and resulting state. These fixed prompts are used only for label verification. Browser replay chooses questions from the full bank.
3. `encode.mjs` saves the original VSS representations for each reply. The first row is the mean and subsequent rows contain individual wire representations. The same frozen matrices and graph propagation run in the browser.
4. `fit.py` trains the new outputs in PyTorch and appends the quantized tensors to a copy of each original editor. It preserves the parent digest, data digest, seed, selection history and selected epoch. Each reply can yield zero to 54 observations. The original 12-step limit still applies to the editor branch. The original editor outputs and graph encoder are frozen.
5. `candidate.mjs` in nlu-demo copies the published distribution to an isolated folder and loads the two candidate archives using their digests. It records each check separately. Only an explicit release decision changes the public app.

Example for the extended cohort, using a Python environment with NumPy and PyTorch:

```sh
base=models/profiling/interview
dir=runs/interview-preparation
python3 -B "$base/select.py" "$dir" --varied --additional
node "$base/label.mjs" "$dir" --additional
node "$base/encode.mjs" "$dir"
python3 -B "$base/fit.py" "$dir" runs/interview-four
python3 -B "$base/fit.py" "$dir" runs/interview-five --geometric
```

For v1 omit both preparation flags. For v2 and v3 keep only `--varied` on selection. The v3 fit alone uses `--counted`. Set the version, fit directory and new workspace directory as the three positional arguments of the browser candidate runner. It expects Chromium and Playwright Core, with the latter available through PLAYWRIGHT_PATH or ordinary module resolution. The output directory must be new to preserve previous results.

The development replay measures the state after the recorded stories. It does not measure the quality of fresh human responses. Repeating the same seven visible visitors during development can reward overfitting. The reviewer retains the independent material.
