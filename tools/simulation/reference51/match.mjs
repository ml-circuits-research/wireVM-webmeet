// Paired continuations. Only change the labels for addressable, named, existing nodes.
// The reference for each argument is the assigned object, never a text-based guess.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,createReadStream,mkdirSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {gzipSync} from 'node:zlib'
import {isDeepStrictEqual as same} from 'node:util'
import {join} from 'node:path'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {digest} from '../backward31/core.mjs'
import {policy} from '../arms.mjs'
const [work,worker,total]=process.argv.slice(2)
const audit='tests/lineage/simulation/reference51'
const sources=JSON.parse(readFileSync('tests/lineage/simulation/lookup41/balanced45/similar.json')).ledger
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen'),cfg=active.lib.config
const find='tool.draw-find'
const stats={},ledger=[],streams={mixed51:[],named51:[]}
const reason=k=>stats[k]=(stats[k]??0)+1
async function processRow(source,r){
  assert(r.split==='train')
  if(r.calls.some(c=>c.type===find))return reason('existingLookup')
  if(r.history.length)return reason('history')
  const roles=r.calls.map(c=>Object.entries(c.args).filter(([,ref])=>r.scene.objects.some(o=>o.kind==='node'&&o.id===ref)))
  if(!roles.flat().length)return reason('noExistingNode')
  const tx=request(active,{...start(r.scene),focus:r.focus??''},sentences(r.syntax))
  const offered=new Map(tx.inputWires.filter(w=>w.type==='vm.value').map(w=>[get(w,'text').toLowerCase(),w.id]))
  const plan=[],lookups=[]
  try{
    for(const [index,c] of r.calls.entries()){
      for(const [role,id] of roles[index]){
        const label=r.scene.objects.find(o=>o.id===id).label
        if(!label)continue
        const query=offered.get(label.toLowerCase())
        if(!query)continue
        const search={type:find,args:{query}}
        wireTarget(cfg,tx.enc,search)
        await tx.step(search)
        const result=tx.observations.at(-1)
        if(get(result,'status')!=='found'||get(result,'guessed')||!same(all(result,'object'),[id]))return reason('notUnique')
        plan.push(search)
        lookups.push({index,role,id,query})
      }
      wireTarget(cfg,tx.enc,c)
      await tx.step(c)
      plan.push(c)
    }
    if(!lookups.length)return reason('noWholeLabel')
    wireTarget(cfg,tx.enc,null)
    const finish=tx.finish()
    if(finish.session.pending||!same(finish.session.scene,r.after))return reason('effect')
    if(r.reply&&finish.response!==r.reply)return reason('response')
  }catch(e){return reason('rejected '+e.message)}
  const basic={id:r.id,parent:r.parent,split:r.split,writer:r.writer,history:[],focus:r.focus??'',scene:r.scene,after:r.after,
    say:r.say,syntax:r.syntax,reply:r.reply,replySyntax:r.replySyntax}
  const row={source,id:r.id,parent:r.parent,lookups,nodes:roles.flat().length}
  for(const [key,calls] of [['mixed51',r.calls],['named51',plan]]){
    const text=JSON.stringify({...basic,calls})+'\n'
    row[key]=digest(text)
    streams[key].push(text)
  }
  ledger.push(row)
  reason('paired')
}
try{
  for(const [source,s] of Object.entries(sources)){
    if(source.startsWith('mass38/lookup41-'))continue
    const file='runs/'+source.split('/')[1]+'/scene.jsonl'
    assert.equal(digest(readFileSync(file,'utf8')),s.materialized)
    let i=0
    for await(const line of createInterface({input:createReadStream(file)})){
      if(i++%Number(total)===Number(worker))await processRow(source,JSON.parse(line))
    }
    assert.equal(i,s.rows)
  }
}finally{await runtime.lib.close()}
for(const [key,lines] of Object.entries(streams)){
  const dir=join(work,key+'-'+worker)
  mkdirSync(dir,{recursive:true})
  writeFileSync(join(dir,'scene.jsonl'),lines.join(''),{flag:'wx'})
}
const suffix='-'+worker+'-'+total
writeFileSync(join(audit,'match'+suffix+'.jsonl.gz'),gzipSync(ledger.map(x=>JSON.stringify(x)+'\n').join('')),{flag:'wx'})
writeFileSync(join(audit,'match'+suffix+'.json'),JSON.stringify(stats,null,2)+'\n',{flag:'wx'})
console.log(stats)
