# starts162-fit

Continue the wireVSS policy, calibrate it and measure it, beside the local model server.

## parameters
```json
{"folder":{"type":"path","doc":"holds pack-*, receives the archive and tables"},"name":{"type":"name","doc":"candidate name"}}
```

## command
```
bash tools/simulation/starts162/run.sh ${folder} ${name}
```

## inputs
```json
{"fit":"tools/simulation/starts162/fit.py"}
```

## resources
```json
{"mode":"shared","memGiB":32,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","launcher":false,"stallTimeoutMs":1800000,"progress":"\\d+ (\\d+) (\\d+) 0\\."}
```
