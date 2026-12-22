// Compare the same 39 saved SOP readings with and without source coordinates.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {perception,get} from '../../../wireVMTools/common/wires.mjs'
const root=new URL('../../../../soplang-nlu/tests/fixtures/webmeet/',import.meta.url)
const original=readFileSync(new URL('signs-before.json',root))
const control=JSON.parse(original)
const source=JSON.parse(readFileSync(new URL('source-order.json',root)))
assert.equal(createHash('sha256').update(original).digest('hex'),source.inputs)
const cfg=(await openModel('wireVSS',{weights:false,observer:'typed'})).runtime
cfg.host.nominalSpans=true
const rows=[]
try{
 for(const [index,r] of control.rows.entries()){
   const {text,sourceOrder}=source.rows[index]
   assert.equal(text,r.text)
   const values=flag=>perception({...cfg.host,sourceOrder:flag},sentences(r.sop,sourceOrder),1)
     .filter(w=>w.type==='vm.value').map(w=>get(w,'text'))
   const before=values(false),after=values(true)
   const test=values=>r.values.filter(v=>!values.includes(v))
   rows.push({index,text,expected:r.values,before,after,missingBefore:test(before),missingAfter:test(after)})
 }
}finally{await cfg.lib.close()}
const summary={labels:rows.reduce((s,r)=>s+r.expected.length,0),before:rows.reduce((s,r)=>s+r.missingBefore.length,0),
 after:rows.reduce((s,r)=>s+r.missingAfter.length,0)}
const out=new URL('../../../tests/lineage/simulation/coverage74/'+(process.argv[2]??'coordinates')+'.json',import.meta.url)
const result={summary,model:source.model,bundle:source.bundle,inputs:source.inputs,rows}
if(!existsSync(out))writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'})
assert.deepEqual(JSON.parse(readFileSync(out)),result)
console.log(summary)
console.log(rows.filter(r=>r.missingAfter.length).map(r=>[r.index,r.missingAfter]))
