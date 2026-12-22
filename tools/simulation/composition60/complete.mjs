// Allocate only unanswered development items. Preserve every prior receipt and wording.
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {load,digest,file,mk,put} from '../backward31/core.mjs'
const [input,...writers]=process.argv.slice(2)
for(const writer of writers){
  const base='subscription/'+writer+'dev60/'
  const previous=load(base+'allocation.json')[0],packets=load(base+'inputs.jsonl')
  assert.equal(digest(packets),previous.inputs)
  const replay=JSON.parse(readFileSync(join(input,writer+'.json')))
  const raw=gunzipSync(readFileSync(join(input,writer+'.jsonl.gz'))).toString()
  assert.equal(digest(raw),replay.raw)
  assert.equal(replay.packets,previous.inputs)
  const empty=raw.trimEnd().split('\n').map(JSON.parse).filter(r=>!r.say)
  assert.equal(empty.length,replay.failures['Missing wording']??0)
  if(!empty.length)continue
  const campaign=writer+'fill60',folder='subscription/'+campaign+'/'
  const parts=[]
  for(let i=0;i<empty.length;i+=50){
    const block=empty.slice(i,i+50)
    const tasks=block.map(({packet,index,parent},key)=>{
      assert.equal(packets[packet].ids[index],parent)
      assert.equal(packets[packet].body.system,packets[0].body.system)
      return {...JSON.parse(packets[packet].body.messages[0].content)[index],key}
    })
    parts.push({i:parts.length,ids:block.map(r=>r.parent),body:{system:packets[0].body.system,
      messages:[{role:'user',content:JSON.stringify(tasks)}]}})
  }
  const lock={...previous,campaign,n:empty.length,inputs:digest(parts),previous:previous.inputs,priorReplay:replay.raw}
  mk(folder)
  if(existsSync(file(folder+'allocation.json'))){
    assert.deepEqual(load(folder+'allocation.json')[0],lock)
    assert.deepEqual(load(folder+'inputs.jsonl'),parts)
  }else{
    put(folder+'inputs.jsonl',parts)
    put(folder+'allocation.json',[lock])
  }
  console.log(writer,empty.length,parts.length)
}
