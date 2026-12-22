// Development audit of the current SOP values in all new Opus drawing receipts.
// Do not infer an action or change the value, even if it looks like punctuation.
import assert from 'node:assert/strict'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {get,perception} from '../../../wireVMTools/common/wires.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {openModel} from '../../../models/common/release.mjs'
const base=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/lookup41/receipts/',import.meta.url)
const out=new URL('../../../tests/lineage/simulation/lookup41/balanced45/symbols.json',import.meta.url)
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const aggregate={},samples={},hashes={},totals={}
const add=(o,k)=>o[k]=(o[k]??0)+1
function tags(s){
  const out=[]
  if(!/[\p{L}\p{N}]/u.test(s))return ['noLetterOrNumber']
  if(!/[\p{P}\p{S}]/u.test(s))return out
  out.push('punctuationOrSymbol')
  if(/(?:[\p{L}\p{N}][\p{S}\p{P}]|[\p{S}\p{P}][\p{L}\p{N}])/u.test(s))out.push('attached')
  if(/(?:^[\p{P}\p{S}]+[\p{L}\p{N}]|[\p{L}\p{N}][\p{P}\p{S}]+$)/u.test(s))out.push('edge')
  if(/[\p{L}\p{N}][-’'][\p{L}\p{N}]/u.test(s))out.push('internalHyphenOrApostrophe')
  if(/(?:[\p{L}\p{N}][,.;:!?()“”"…\[\]{}<>→←=+*/]|[,.;:!?()“”"…\[\]{}<>→←=+*/][\p{L}\p{N}])/u.test(s))out.push('delimiter')
  return out
}
function count(group,id,values){
  const t=totals[group]??={values:0,rows:0,occurrences:{},affected:{}}
  const affected=new Set()
  t.rows++
  for(const v of values){
    t.values++
    for(const k of tags(v)){
      add(t.occurrences,k)
      affected.add(k)
      const items=samples[group+'/'+k]??=[]
      if(items.length<8&&!items.some(x=>x.value===v))items.push({id,value:v})
    }
  }
  for(const k of affected)add(t.affected,k)
}
for(const k of ['plans','controls','compound','neighbours','relative']){
  const raw=readFileSync(new URL(k+'45-opus.jsonl.gz',base))
  hashes[k]=createHash('sha256').update(raw).digest('hex')
  for(const line of gunzipSync(raw).toString().trimEnd().split('\n')){
    const r=JSON.parse(line)
    if(!r.say)continue
    assert.equal(r.writer,'claude-code-opus')
    add(aggregate,'messages')
    if(!r.syntax){add(aggregate,'missingSOP');continue}
    const values=new Map(perception(runtime.host,sentences(r.syntax),1).filter(w=>w.type==='vm.value').map(w=>[w.id,get(w,'text')]))
    count('all',r.id,values.values())
    if(r.accepted){
      count('accepted',r.id,values.values())
      const chosen=r.calls.filter(c=>c.type==='tool.draw-find').map(c=>values.get(c.args.query))
      assert(chosen.every(Boolean))
      if(chosen.length)count('assignedLookup',r.id,chosen)
    }
  }
}
assert.equal(aggregate.messages,35003)
assert.equal(totals.accepted.rows,28989)
const body=JSON.stringify({hashes,aggregate,totals,samples},null,2)+'\n'
if(existsSync(out))assert.equal(readFileSync(out,'utf8'),body)
else writeFileSync(out,body,{flag:'wx'})
console.log(aggregate,totals)
