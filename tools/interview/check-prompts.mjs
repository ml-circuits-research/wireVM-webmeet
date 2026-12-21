// Pure audit over the already saved calibration. No endpoint is contacted.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {home,digest,requestFor,definitions} from './sol.mjs'
const folder=join(home,'sol-calibration')
const probes=new Map(definitions.flatMap(a=>[...a.highExamples,...a.lowExamples]).map(s=>[digest(s),s]))
const seen=new Set()
for(const f of await readdir(folder))if(f.endsWith('.jsonl')){
  for(const r of (await readFile(join(folder,f),'utf8')).trim().split('\n').map(JSON.parse)){
    const say=probes.get(r.input)
    const {system,signs}=requestFor(say,r.example)
    assert(!system.includes(say))
    assert.equal(digest(system),r.systemHash)
    assert.deepEqual(Object.keys(signs).filter(k=>signs[k]===1),r.positiveFirst)
    seen.add(r.input)
  }
}
assert.equal(seen.size,216)
console.log('Verified identical prompts and polarities',seen.size)
