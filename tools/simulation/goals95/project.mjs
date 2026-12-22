// Node-side provenance checks for the optional second model.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {goalGate} from './scorer.mjs'
import {shared93} from '../shared93/project.mjs'
const root=new URL('../../../',import.meta.url)
const path='tests/lineage/simulation/goals95/'
const read=p=>readFileSync(new URL(p,root))
const file=name=>JSON.parse(read(path+name+'.json'))
const meta=file('inputs'),fit=file('fit'),model=file('weights')
const files=[...Object.keys(meta.files),'tools/simulation/goals95/scorer.mjs',
  'tools/simulation/shared93/project.mjs',...['inputs','fit','weights'].map(p=>path+p+'.json')]
export const sources=Object.fromEntries(files.map(k=>[k,createHash('sha256').update(read(k)).digest('hex')]))
if(fit.weights!==sources[path+'weights.json']||model.source!==sources[path+'inputs.json']||
    Object.entries(meta.files).some(([p,v])=>sources[p]!==v))throw Error('Wrong goal gate inputs')
export const {score,project}=goalGate(model)
export const overlapping=goalGate(model,shared93).project
