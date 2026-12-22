// Offline training diagnostic. Neither generator below is installed in the policy.
// No operation, target, question text, label or expected hint enters the expansion.
import {readFileSync, writeFileSync, existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {openModel,dataset} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {get,all,perception} from '../../../wireVMTools/common/wires.mjs'
import {policy} from '../arms.mjs'

const root=join(dataset,'datasets/common/simulation/batches/lookup41')
const sources={},groups={}
const clean=s=>s.toLowerCase().replace(/\s+/gu,' ').trim()
function read(name){
  const bytes=readFileSync(join(root,name+'.jsonl.gz'))
  sources[name]=createHash('sha256').update(bytes).digest('hex')
  return gunzipSync(bytes).toString().trimEnd().split('\n').map(JSON.parse)
}
function expand(config,syntax){
  const values=perception(config,syntax,1).filter(w=>w.type==='vm.value').map(w=>clean(get(w,'text')))
  const base=new Set(values), ordered=new Set(base),modified=new Set(base)
  const {type,parts,head}=config.copyGroup
  const classic=w=>[...all(w,parts),get(w,head)].join(' ')
  const original=w=>w.slots.filter(([k])=>k===parts||k===head).map(s=>s[2]).join(' ')
  const names=w=>new Set([classic(w),original(w)])
  for(const ws of syntax){
    const ids=new Map(ws.map(w=>[w.id,w]))
    for(const w of ws){
      if(w.type===type)ordered.add(clean(original(w)))
      if(w.type!=='syntax.relation'||all(w,'negation').length)continue
      const parent=ids.get(get(w,'from')), dest=ids.get(get(w,'to')), marker=all(w,'marker')
      if(!parent||!marker.length||dest?.type!==type)continue
      const clause=parent.type==='syntax.clause'
      for(const ref of clause?all(parent,'complement'):[parent.id]){
        const start=ids.get(ref)
        if(start?.type!==type||start===dest)continue
        for(const a of names(start))for(const b of names(dest)){
          ordered.add(clean([a,...marker,b].join(' ')))
          if(clause)for(const mod of all(parent,'modifier')){
            modified.add(clean([a,mod,...marker,b].join(' ')))
          }
        }
      }
    }
  }
  return {base,ordered,modified,union:new Set([...ordered,...modified])}
}
function complete(hints,values){
  return hints.every(x=>[x,'the '+x,x+' one','the '+x+' one'].some(s=>values.has(s)))
}
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
try{
  const plans=new Map(read('relative').map(r=>[r.id,r]))
  for(const part of ['0-1','opus']){
    const report=groups[part]={rows:0,noSyntax:0,rejectedMissing:0,covered:{},recoverable:{},additional:{},rejectedByScenario:{}}
    for(const r of read('receipts/relative-'+part)){
      const p=plans.get(r.origin)
      assert.equal(p.split,'train')
      report.rows++
      if(!r.syntax){report.noSyntax++;continue}
      const sets=expand(active.lib.config,sentences(r.syntax))
      const hints=(p.intents??[p]).flatMap(i=>i.hints.map(h=>clean(h.phrase)))
      const missing=r.error==='unavailable description'
      if(missing){
        report.rejectedMissing++
        const g=report.rejectedByScenario[p.scenario]??={missing:0,union:0}
        g.missing++
        if(complete(hints,sets.union))g.union++
      }
      if(r.accepted)assert(complete(hints,sets.base))
      if(missing)assert(!complete(hints,sets.base))
      for(const [name,set] of Object.entries(sets)){
        const ok=complete(hints,set)
        report.covered[name]=(report.covered[name]??0)+Number(ok)
        report.recoverable[name]=(report.recoverable[name]??0)+Number(ok&&missing)
        report.additional[name]=(report.additional[name]??0)+set.size-sets.base.size
      }
    }
    const {rejectedByScenario,...stats}=report
    console.log(part,stats)
  }
}finally{await active.lib.close()}
const path=new URL('../../../tests/lineage/simulation/lookup41/availability.json',import.meta.url)
const body=JSON.stringify({sources,groups},null,2)+'\n'
if(existsSync(path))assert.equal(body,readFileSync(path,'utf8'))
else writeFileSync(path,body,{flag:'wx'})
