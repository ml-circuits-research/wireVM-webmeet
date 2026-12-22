// Visible paired development panel. No example, expected pointer, action,
// description, or grading rule is passed to the policy.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {isDeepStrictEqual as eq} from 'node:util'
import {loadCandidate} from '../load.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {initial,start,add} from '../../../wireVMTools/diagram/scene.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {findObjects} from '../../../wireVMTools/diagram/lookup.mjs'
import book from '../../../wireVMTools/diagram/lookup-book.mjs'
import {readReply,readerHash,closeReader} from '../exchanges/reader.mjs'

const [mode,stage,suite]=process.argv.slice(2)
assert(['wireVSS','toolVSS'].includes(mode)&&['cases','transfer'].includes(suite))
const hash=s=>createHash('sha256').update(s).digest('hex')
const archive=new URL('../../../runs/mass38/'+mode+'-mass38-'+stage+'-731.zip',import.meta.url)
const dir=new URL('../../../tests/lineage/simulation/lookup41/',import.meta.url)
const name=mode+'-'+stage+'-'+suite
const body=readFileSync(new URL(suite+'.jsonl',dir))
if(suite==='cases')assert.equal(hash(body),'97e437be93602c2ca12989399b0665bf3b354c3b5e515161fccd81c4784071ce')
if(suite==='transfer')assert.equal(hash(body),'e4f28023454bf5f6435527a10807325562549fa71e97ec7e54d66d4026b5c170')
const rows=body.toString().trimEnd().split('\n').map(JSON.parse)
const extra=JSON.parse(readFileSync(new URL('../../../../sop-llm-dataset/worlds/diagram/editor/lookup-extension.json',import.meta.url)))
const plus=structuredClone(book)
for(const [field,entries] of Object.entries(extra))if(entries&&typeof entries==='object'){
  for(const key of Object.keys(entries))assert(!Object.hasOwn(plus[field],key))
  Object.assign(plus[field],entries)
}
const {model,runtime}=await loadCandidate(mode,archive,undefined,undefined,{reusePrefix:false,acknowledgement:true})
const configs={base:book,...suite==='cases'?{extended:plus}:{}}
function board(objects){
  const scene=initial(objects.map(o=>[o.label,o.colour]))
  scene.layout.manual=true
  for(const [i,o] of objects.entries())Object.assign(scene.objects[i],o)
  return scene
}
const totals={},log=[]
const same=(a,b)=>eq([...a].sort(),[...b].sort())
function tally(group,flags){
  const g=totals[group]??={n:0}
  g.n++
  for(const [k,v] of Object.entries(flags))g[k]=(g[k]??0)+Number(v)
}
function aliases(r,scene,own,values,c){
  const objects=r.matches.map(i=>scene.objects[i].id)
  const check=obs=>obs&&obs.status===r.status&&same(obs.objects,objects)&&
    r.basis.every(k=>obs.basis.some(b=>b.split(' ').includes(k)))
  const isolated=findObjects(c,scene,r.description)
  const outcome=own.observations.find(w=>w.type==='draw.outcome')
  const first=own.calls[0],last=own.calls.at(-1)
  const lookup=first?.type==='tool.draw-find'
  const actual=lookup&&outcome?{status:get(outcome,'status'),objects:all(outcome,'object'),basis:all(outcome,'basis')}:null
  const query=lookup?values.get(first.args.query):null
  const contains=value=>r.required.every(t=>value?.toLowerCase().split(/[^\p{L}\d-]+/u).includes(t))
  const wanted=structuredClone(scene)
  if(r.status==='found'){
    wanted.objects[r.matches[0]].colour=r.paint
    wanted.revision++
  }
  const ok=!own.error&&eq(own.session.scene,wanted)&&(r.status==='found'?
    !own.session.pending&&last?.type==='tool.draw-set'&&last.args.target===objects[0]:
    !!own.session.pending&&last?.type==='tool.draw-ask'&&same(own.session.pending[2],objects))
  const flags={available:[...values.values()].some(contains),firstLookup:lookup,fullHint:!!query&&contains(query),
    isolated:!!check(isolated),exactLookup:!!check(actual),pass:ok}
  return {flags,actual,query,isolated}
}
function transfer(r,scene,own){
  const final=own.session.scene,expected=structuredClone(scene)
  const id=i=>scene.objects[i].id
  const steps=[]
  for(const g of r.goals){
    const target=id(g.target)
    if(g.action==='arrow'){
      const attrs={start:target,end:id(g.to)}
      const [next]=add(expected,'edge','',attrs)
      Object.assign(expected,next)
      steps.push(final.objects.some(o=>o.start===target&&o.end===attrs.end))
    }else if(g.action==='colour'){
      expected.objects[g.target].colour=g.value
      expected.revision++
      steps.push(final.objects.find(o=>o.id===target)?.colour===g.value)
    }else if(g.action==='inspect'){
      steps.push(own.calls.some(t=>t.type==='tool.draw-inspect'&&t.args.target===target))
    }else{
      assert.equal(g.action,'remark')
      steps.push(own.calls.every(t=>t.type==='tool.dialog-reply'&&t.args.choice==='speech.ack')&&own.calls.length===1)
    }
  }
  const changed=!eq(scene,final)
  const success=!own.error&&!own.session.pending
  return {steps,flags:{pass:success&&steps.every(Boolean)&&eq(final,expected),changed,failed:!!own.error,
    succeeded:success?steps.filter(Boolean).length:0,goals:steps.length}}
}
try{
  for(const r of rows){
    const scene=board(r.objects)
    const rec={id:r.id,parent:r.parent,variant:r.variant,category:r.category}
    log.push(rec)
    let syntax
    try{rec.syntax=await readReply(r.text);syntax=sentences(rec.syntax)}catch(e){rec.error=e.message}
    for(const [key,vocabulary] of Object.entries(configs)){
      const c=runtime.host
      c.lookupBook=vocabulary
      const tx=syntax&&request(runtime,start(scene),syntax)
      const values=new Map((tx?.inputWires??[]).filter(w=>w.type==='vm.value').map(w=>[w.id,get(w,'text')]))
      const input=hash(JSON.stringify([tx?.enc.features,tx?.enc.handles]))
      const own=tx?await tx.predict(model):{calls:[],observations:[],error:rec.error,session:start(scene)}
      const result=suite==='cases'?aliases(r,scene,own,values,c):transfer(r,scene,own)
      rec[key]={...result,input,calls:own.calls,error:own.error,after:own.session.scene,pending:own.session.pending}
      tally(key,result.flags);tally(key+'/'+r.category,result.flags)
      if(r.variant){
        tally(key+'/'+r.variant,result.flags)
        tally(key+'/goals-'+r.goals.length,result.flags)
        if(r.goals.length===1)tally(key+'/single-'+r.goals[0].action,result.flags)
      }
      if(key==='extended'){
        assert.equal(input,rec.base.input)
        assert.deepEqual(own.calls[0],rec.base.calls[0])
        const x=rec.base.flags.pass,y=result.flags.pass
        tally('paired',{gained:!x&&y,lost:x&&!y,retained:x&&y})
      }
    }
  }
}finally{await runtime.lib.close();await closeReader()}
if(suite==='transfer')for(const id of new Set(rows.map(r=>r.parent))){
  const members=log.filter(r=>r.parent===id)
  assert.equal(members.length,3)
  tally('parents',{all:members.every(r=>r.base.flags.pass),some:members.some(r=>r.base.flags.pass)})
}
const raw=log.map(r=>JSON.stringify(r)+'\n').join('')
const summary={mode,stage,suite,acknowledgement:true,weights:hash(readFileSync(archive)),readerHash,fixtures:hash(body),
  script:hash(readFileSync(new URL(import.meta.url))),raw:hash(raw),
  books:Object.fromEntries(Object.entries(configs).map(([k,v])=>[k,hash(JSON.stringify(v))])),totals}
for(const [suffix,bytes] of [['.jsonl.gz',gzipSync(raw)],['.json',Buffer.from(JSON.stringify(summary,null,2)+'\n')]]){
  const path=new URL(name+suffix,dir)
  if(!existsSync(path))writeFileSync(path,bytes,{flag:'wx'})
  assert.equal(hash(readFileSync(path)),hash(bytes))
}
console.log(name,totals)
