// Offline, training only. No candidate selection and no changes to perception.
// Count which descriptions survive the reader and where the loss occurs.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {get,all,perception} from '../../../wireVMTools/common/wires.mjs'
import {policy} from '../arms.mjs'
const output=new URL('../../../tests/lineage/simulation/lookup41/balanced45/',import.meta.url)
const input=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/lookup41/',import.meta.url)
const hashes={}
function load(root,name){
  const bytes=readFileSync(new URL(name,root))
  hashes[name]=createHash('sha256').update(bytes).digest('hex')
  return gunzipSync(bytes).toString().trimEnd().split('\n').map(JSON.parse)
}
const empty=new Set(load(output,'coverage.jsonl.gz').filter(r=>!r.opus.rows&&!r.agent.rows&&!r.synthetic.rows).map(r=>r.plan))
const norm=t=>t.toLowerCase().replace(/\s+/gu,' ').trim()
const group=(map,key)=>map[key]??=(Object.create(null))
const inc=(map,key,n=1)=>map[key]=(map[key]??0)+n
// Consider complete consecutive nominal and relation spans within a single
// connected component. A clause can own several sibling attachments. Its
// modifier can account for an intervening token. No word or task tests.
function alternatives(cfg,syntax,base){
  const siblings=new Set(base),modified=new Set(base)
  const {type,parts,head}=cfg.copyGroup
  for(const ws of syntax){
    const pos=new Map(ws.map((w,i)=>[w.id,i]))
    const parents=new Map(ws.map(w=>[w.id,w.id]))
    function root(id){
      while(parents.get(id)!==id)id=parents.get(id)
      return id
    }
    for(const w of ws)for(const [,k,id] of w.slots){
      if(k==='ref'&&pos.has(id))parents.set(root(w.id),root(id))
    }
    const mods=new Map()
    for(const w of ws)if(w.type==='syntax.clause'){
      for(const id of all(w,'complement'))mods.set(id,all(w,'modifier'))
    }
    const noun=w=>[...all(w,parts),get(w,head)]
    for(const [i,first] of ws.entries()){
      if(first.type!==type)continue
      const tokens=noun(first)
      const attach=mods.get(first.id)??[]
      const extended=attach.map(m=>[...tokens,m])
      let at=i
      while(at+2<ws.length){
        const r=ws[at+1],b=ws[at+2]
        if(r.type!=='syntax.relation'||all(r,'negation').length||b.type!==type||
            get(r,'to')!==b.id||!all(r,'marker').length||root(r.id)!==root(first.id))break
        const suffix=[...all(r,'marker'),...noun(b)]
        tokens.push(...suffix)
        siblings.add(norm(tokens.join(' ')))
        for(const variant of extended){
          variant.push(...suffix)
          modified.add(norm(variant.join(' ')))
        }
        at+=2
      }
    }
  }
  return {base,siblings,modifiers:new Set([...siblings,...modified])}
}
function available(p,values){
  return p.hints.every(({phrase})=>{
    const x=norm(phrase)
    return [x,'the '+x,x+' one','the '+x+' one'].some(s=>values.has(s))
  })
}
const totals={},parents=new Map(),scenarios={}
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
try{
  for(const [source,variants] of [['relative',['opus','0-1']],['relative45',['opus']]]){
    const plans=new Map(load(input,source+'.jsonl.gz').map(p=>[p.id,p]))
    for(const part of variants){
      const key=source+'-'+part
      for(const row of load(input,'receipts/'+key+'.jsonl.gz')){
        const p=plans.get(row.origin)
        assert(p.split==='train'&&p.parent===row.parent)
        const missing=empty.has('relative/'+row.parent)
        const stats=[group(totals,key),group(totals,'all')]
        if(missing){
          if(!parents.has(p.parent))parents.set(p.parent,{scenario:p.scenario})
          stats.push(group(totals,'empty'),parents.get(p.parent))
        }
        for(const table of stats){
          inc(table,'rows')
          inc(table,row.accepted?'accepted':row.error?.split('"')[0].slice(0,45)??'unknown')
        }
        if(!row.syntax)continue
        const syntax=sentences(row.syntax)
        const values=perception(active.lib.config,syntax,1).filter(w=>w.type==='vm.value').map(w=>norm(get(w,'text')))
        const sets=alternatives(active.lib.config,syntax,new Set(values))
        if(row.accepted)assert(available(p,sets.base))
        if(row.error==='unavailable description')assert(!available(p,sets.base))
        for(const [projection,v] of Object.entries(sets)){
          const has=available(p,v)
          for(const table of stats){
            inc(table,projection+'Values',v.size)
            if(has)inc(table,projection+'Covers')
            if(has&&row.error==='unavailable description')inc(table,projection+'Potential')
          }
        }
      }
    }
  }
}finally{await active.lib.close()}
for(const s of parents.values()){
  const [,status,direction,anchor,filter]=s.scenario.split('/')
  for(const k of ['all','status/'+status,'direction/'+direction,'anchor/'+anchor,'filter/'+filter]){
    const g=group(scenarios,k)
    inc(g,'plans')
    if(s.baseCovers)inc(g,'alreadyAvailable')
    if(s.siblingsPotential)inc(g,'siblingsPotential')
    if(s.modifiersPotential)inc(g,'modifiersPotential')
    if(s['unavailable description']===s.rows)inc(g,'allMissingDescription')
  }
}
assert.equal(parents.size,[...empty].filter(k=>k.startsWith('relative/')).length)
const text=JSON.stringify({hashes,totals,scenarios},null,2)+'\n'
const path=new URL('gaps.json',output)
if(existsSync(path))assert.equal(readFileSync(path,'utf8'),text)
else writeFileSync(path,text,{flag:'wx'})
console.log(totals.empty,scenarios.all)
