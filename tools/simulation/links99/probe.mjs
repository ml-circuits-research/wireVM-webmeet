// Offline, deliberately altered inputs from the already seen training set.
// No policy is run. The candidate never receives expected calls or labels.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {unpack} from '../../../models/common/archive.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {editorExecution} from '../../../models/common/editor-execution.mjs'
import {get,handle,perception} from '../../../wireVMTools/common/wires.mjs'
import {handle as objectHandle} from '../../../wireVMTools/common/state.mjs'
import {lookupObjects} from '../../../wireVMTools/diagram/lookup.mjs'
import {parameters} from '../../../wireVMTools/diagram/parameters/index.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {links99} from './links.mjs'

const root=new URL('../../../',import.meta.url)
const read=name=>readFileSync(new URL(name,root))
const digest=data=>createHash('sha256').update(data).digest('hex')
const bytes=read('models/common/assets/runtime.zip')
const menu=(await unpack(Uint8Array.from(bytes).buffer)).get('menu')
const {host:c}=JSON.parse(new TextDecoder().decode(menu))
Object.assign(c,editorExecution(),{sourceOrder:true,nominalSpans:true})
const receipt=read('tests/lineage/simulation/pairs96/collection.json')
assert.equal(digest(receipt),'2f8f965af9e7196c35ec725355f9849a63f5cfdd068cc2d3ad9fe628f930ce5b')
const emit=process.argv.includes('--rows')
const counts={}
function test(row){
  const {scene,calls,syntax,sourceOrder,focus}=row
  const {type,args}=calls.at(-1)
  const op=type.slice('tool.draw-'.length)
  if(!['arrow','node','rename'].includes(op))return
  assert.equal(row.split,'train')
  const input=sentences(syntax,sourceOrder)
  const wires=perception(c,input,0)
  const mem=new Map([...wires,...scene.objects.map(objectHandle)].map(w=>[w.id,w]))
  const evidence=new Set(wires.map(w=>w.id))
  const scope=requestScope(input)
  for(const find of calls.slice(0,-1)){
    assert.equal(find.type,'tool.draw-find')
    const query=get(mem.get(find.args.query),'text')
    const hit=lookupObjects(c,scene,query,focus)
    assert.equal(hit.status,'found')
    assert.equal(hit.objects.length,1)
    scope.references.push({id:hit.objects[0],query})
  }
  const unpackArgs=h=>op==='arrow'?{...h}:{...h,name:get(mem.get(h.name),'text')}
  const expected=unpackArgs(args)
  function trial(condition,pointers){
    const selected=unpackArgs(pointers)
    const call={type,args:pointers,mem,evidence}
    const run=arm=>{
      const local={...scope,notes:[]}
      try{
        if(arm==='local-v1')return links99({...c,links99:arm},scene,selected,local,call)
        const resolved=parameters(c,scene,op,selected,local)
        return {resolved,resolution:local.notes[0]}
      }catch(error){
        if(!error.resolution)throw error
        return {resolution:error.resolution}
      }
    }
    const prior=run('prior'),local=run('local-v1')
    const key=op+'.'+condition
    const tally=counts[key]??={attempts:0,prior:0,local:0,gained:0,lost:0,priorSubstituted:0,localSubstituted:0}
    const exact=({resolved:r})=>!!r&&Object.keys(expected).every(k=>r[k]===expected[k])
    const changedPair=({resolved:r})=>op==='arrow'&&!!r&&(
      ![selected.from,selected.to].every(id=>[r.from,r.to].includes(id))||
      ![r.from,r.to].every(id=>[selected.from,selected.to].includes(id)))
    tally.attempts++
    tally.prior+=Number(exact(prior))
    tally.local+=Number(exact(local))
    tally.gained+=Number(!exact(prior)&&exact(local))
    tally.lost+=Number(exact(prior)&&!exact(local))
    tally.priorSubstituted+=Number(changedPair(prior))
    tally.localSubstituted+=Number(changedPair(local))
    assert.equal(tally.localSubstituted,0)
    if(emit)console.log(JSON.stringify({id:row.id,key,expected,pointers,selected,prior,local}))
  }
  trial('original',args)
  if(op==='arrow'){
    trial('swapped',{from:args.to,to:args.from})
    trial('duplicate',{from:args.from,to:args.from})
  }else{
    const words=expected.name.split(' ')
    if(words.length<2)return
    for(const [condition,word] of [['first',words[0]],['last',words.at(-1)]]){
      const name='literal.'+handle(word)
      if(evidence.has(name))trial(condition,{...args,name})
    }
  }
}
for(const [slug,shard] of Object.entries(JSON.parse(receipt).shards)){
  const body=read('runs/'+slug+'/scene.jsonl')
  assert.equal(digest(body),shard.accepted)
  for(const line of body.toString().trimEnd().split('\n'))test(JSON.parse(line))
}
if(!emit)console.log(JSON.stringify({control:digest(receipt),runtime:digest(bytes),
  candidate:digest(read('tools/simulation/links99/links.mjs')),counts},null,2))
