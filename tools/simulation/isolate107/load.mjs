// Check the isolated gate and the frozen policy contracts independently.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {boundaryModel} from '../boundary92/scorer.mjs'
import {sources as boundarySources} from '../boundary92/project.mjs'

export const root=resolve(import.meta.dirname,'../../..')
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
export function pinned(file,digest){
  const bytes=readFileSync(file)
  assert.equal(sha(bytes),digest,file)
  return bytes
}

export function readGate(folder){
  const dir=resolve(folder),fitDir=join(dir,'fit')
  if(!dir.startsWith(root+'/'))throw Error('Use a source-tree gate')
  const sources={...boundarySources}
  function read(file,key){
    const bytes=key?pinned(file,key):readFileSync(file)
    const label=file.startsWith(root+'/')?file.slice(root.length+1):file
    sources[label]=sha(bytes)
    return JSON.parse(bytes)
  }
  const fit=read(join(fitDir,'fit.json'))
  const meta=read(join(dir,'inputs.json'),fit.source)
  assert.equal(meta.version,'isolate107.v1')
  assert.equal(meta.split,'train')
  assert.equal(meta.stage,'blend86')
  assert.equal(meta.schedule,'919eae928db8458a9fb69a3babed7e6396d143c3b5c7f9bc1136b65fa2b05a46')
  const weights=read(join(fitDir,'weights.json'),fit.weights)
  assert.equal(weights.name,fit.choice)
  assert.equal(weights.source,fit.source)
  assert.equal(weights.version,meta.version)
  const code={...meta.files,'tools/simulation/isolate107/train.py':fit.trainer}
  for(const [file,checksum] of Object.entries(code)){
    pinned(join(root,file),checksum)
    sources[file]=checksum
  }
  for(const file of ['tools/simulation/isolate107/load.mjs','tools/simulation/boundary92/project.mjs','models/common/network.mjs',
             'models/common/circuit-policy.mjs','models/common/circuits.mjs',
             'models/common/exchanges.mjs','wireVMTools/common/policy-contract.mjs',
             'wireVMTools/common/inference.mjs'])
    sources[file]=sha(readFileSync(join(root,file)))
  return {meta,fit,dir,fitDir,sources,weights,score:boundaryModel(weights).score}
}
