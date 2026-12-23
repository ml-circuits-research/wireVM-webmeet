// Research registration. Only released weights score a fresh SOP reading.
// The development labels, human cuts and shape goals remain outside scoring.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {spanModel} from './scorer.mjs'

const root=new URL('../../../',import.meta.url)
const read=p=>readFileSync(new URL(p,root))
const sha=b=>createHash('sha256').update(b).digest('hex')
const prefix='tests/lineage/simulation/span99/'

export function boundaryStudy({mode,features}){
  assert(['tight','shared'].includes(mode))
  assert(['structural','full'].includes(features))
  const pins={}
  function load(p){
    const bytes=read(prefix+p)
    pins[prefix+p]=sha(bytes)
    return JSON.parse(bytes)
  }
  const inputs=load('inputs.json'),folder=features+'/'
  const fit=load(folder+'fit.json'),weights=load(folder+'weights.json'),verified=load(folder+'parity.json')
  const source=pins[prefix+'inputs.json']
  assert.equal(fit.inputs,source)
  assert.equal(weights.inputs,source)
  assert.equal(verified.inputs,source)
  assert.equal(verified.source,inputs.source)
  assert.equal(fit.source,inputs.source)
  assert.equal(verified.weights,fit.weights)
  assert.equal(fit.weights,pins[prefix+folder+'weights.json'])
  assert.equal(verified.lexical,features==='full')
  assert.equal(fit.config.lexical,verified.lexical)
  assert.deepEqual(verified.parity.mismatches,[])
  assert.equal(verified.parity.messages,inputs.byFold.development.messages)
  assert.deepEqual(inputs.files,fit.featureFiles)
  for(const [path,expected] of Object.entries({...inputs.files,...verified.implementation,
    'tools/simulation/span99/train.py':fit.method})){
    assert.equal(sha(read(path)),expected,path)
    pins[path]=expected
  }
  const {project,metadata}=spanModel(weights,{mode})
  return {project,metadata,files:Object.keys(pins),pins}
}
