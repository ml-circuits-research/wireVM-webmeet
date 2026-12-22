# Refresh verified diagram readings on the live input contract
Run the unchanged neural reader, preserve every original scene and verify its target through the host.
## parameters
```json
{"project":{"type":"path"},"out":{"type":"path"},"first":{"type":"int"},"stride":{"type":"int"}}
```
## command
```bash
node wireVM-webmeet/tools/simulation/contrasts74/refresh.mjs ${out} ${first} ${stride}
```
## resources
```json
{"mode":"cpu","memGiB":5,"stallTimeoutMs":3600000,"priority":"normal","cwd":"${project}","launcher":false}
```
## inputs
```json
{"runner":"wireVM-webmeet/tools/simulation/contrasts74/refresh.mjs","projection":"wireVM-webmeet/wireVMTools/common/source-order.mjs","reader":"wireVM-webmeet/tools/simulation/contrasts74/reader.mjs","executor":"wireVM-webmeet/wireVMTools/common/inference.mjs","schedule":"wireVM-webmeet/tests/lineage/simulation/compose71/schedule.json"}
```
