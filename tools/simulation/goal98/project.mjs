// Explicit opt-in for the second model in the development harness.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {boundaryModel} from '../boundary92/scorer.mjs'

const files=['tools/simulation/boundary92/features.mjs','tools/simulation/boundary92/scorer.mjs',
  'tests/lineage/simulation/goal98/inputs.json','tests/lineage/simulation/goal98/fit.json',
  'tests/lineage/simulation/goal98/weights.json','models/common/circuits.mjs']
const root=new URL('../../../',import.meta.url)
const bytes=files.map(p=>readFileSync(new URL(p,root)))
const keys=bytes.map(b=>createHash('sha256').update(b).digest('hex'))
export const sources=Object.fromEntries(files.map((p,i)=>[p,keys[i]]))
const inputs=JSON.parse(bytes[2]),fit=JSON.parse(bytes[3]),weights=JSON.parse(bytes[4])
if(keys[0]!==inputs.files[files[0]]||keys[5]!==inputs.files[files[5]]||
  keys[2]!==weights.source||fit.inputs!==keys[2]||fit.weights!==keys[4]||fit.choice!==weights.name)
  throw Error('Wrong boundary model or input contract')
export const {score,project}=boundaryModel(weights)
export default project
