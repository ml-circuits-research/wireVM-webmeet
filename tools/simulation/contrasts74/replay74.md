# Read and replay a partition of training conversations
Run the portable syntax reader and verify annotated calls through the joint executor. No learning or external requests.
## parameters
```json
{"project":{"type":"path"},"source":{"type":"enum:contrasts|opus|sonnet|haiku|luna|terra|sol"},"out":{"type":"path"},"first":{"type":"int"},"stride":{"type":"int"},"end":{"type":"int"}}
```
## command
```bash
node wireVM-webmeet/tools/simulation/contrasts74/replay.mjs ${source} ${out} ${first} ${stride} ${end}
```
## resources
```json
{"mode":"cpu","memGiB":5,"stallTimeoutMs":3000000,"priority":"normal","cwd":"${project}","launcher":false}
```
## inputs
```json
{"runner":"wireVM-webmeet/tools/simulation/contrasts74/replay.mjs","projection":"wireVM-webmeet/wireVMTools/common/source-order.mjs","reader":"wireVM-webmeet/tools/simulation/contrasts74/reader.mjs","repairs":"wireVM-webmeet/tools/simulation/contrasts74/repair.mjs","executor":"wireVM-webmeet/wireVMTools/common/inference.mjs","plans":"sop-llm-dataset/datasets/common/simulation/batches/contrasts74/allocation.json","mixed":"sop-llm-dataset/datasets/common/simulation/batches/mixed72/allocation.json"}
```
