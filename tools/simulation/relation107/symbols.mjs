// Derive only the optional current inputs, using the same archived SOP and
// live projection as replay. No action, gold arguments or text fields here.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {sentences} from '../../../models/common/training/translate.mjs'
import {seed} from '../../../models/common/encoder.mjs'
import {get,perception} from '../../../wireVMTools/common/wires.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {relationInputs} from './relation.mjs'
import {assets} from './source.mjs'
import {fixtures} from './menu.mjs'

const {host}=await assets()
const put=row=>process.stdout.write(JSON.stringify(row)+'\n')
put(fixtures())
function project([sop,order]){
  if(!order)return null
  assert(typeof sop==='string'&&order.length)
  const reading=sentences(sop,order)
  const rows=perception(host,reading,0)
  const inputs=relationInputs(rows,requestScope(reading))
  const n=rows.filter(w=>w.type.startsWith('syntax.')).length
  const by=new Map(rows.map((w,i)=>[w.id,i]))
  const names=inputs.added.map(w=>get(w,'name'))
  const labels=new Set(names)
  assert.equal(labels.size,names.length)
  const values=[]
  for(const [i,w] of rows.entries()){
    if(w.type!=='vm.value')continue
    const linked=by.get(get(w,'source'))
    assert(linked>=1&&linked<i)
    values.push([i,seed('v'+get(w,'text')),linked,Number(labels.has(w.id))])
  }
  assert.equal(values.filter(v=>v[3]).length,labels.size)
  return [rows.length,n,values]
}
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity}))
  put(JSON.parse(line).map(project))
