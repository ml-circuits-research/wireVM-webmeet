// Prepare a single immutable queue for the three subscription writers.
// Only the implied context and two lists of desired edits are shown.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {digest,file,load} from '../backward31/core.mjs'
import {validateAssignments} from '../contrasts74/dispatch.mjs'
import {checksum,sources} from '../pairs96/verify.mjs'
import {campaigns,fold,packets,stage,top,where} from './design.mjs'
import {catalog,own,save} from './plans.mjs'
import {validatePlan} from './verify.mjs'
import {inventory} from './inventory.mjs'

export const system=`Write two consecutive English messages from each visitor to a visual editor. There are 100 unrelated cards. Return only {"messages":[{"key":0,"say":"first message ||| second message"}]} with all integer keys 0 through 99 exactly once in order. Each say is ONE JSON string containing exactly one literal ||| between two nonempty turns. No assistant lines or commentary. Escape any double quotes in JSON.
A diagram already exists. Assume the first edit succeeds before the visitor writes again. Write only the two follow-ups in order. Treat topic as background. Express ALL and ONLY the edits in their assigned turn. Preserve every label exactly including case, spaces, suffixes and digits. Use the new name after a rename. Where it is assigned, the literal lowercase pronoun it stands for the indicated selected item. Write it as the reference and do not substitute the selected name. Avoid other ambiguous pronouns. Refer to an item once when the same phrase clearly serves two edits. Keep the two turns connected without repeating a finished request.
add means create a new named item. A move must place the specified item on the given side of the fixed relativeTo item. Within this relationship, mentionFirst tells you which of the two to refer to first. If you begin with the anchor, make clear it stays put. A nudge moves only one item in the indicated direction. A from-to pair requests a new directed arrow, starting at from and ending at to. Keep this direction unambiguous. For a change say the exact specified value for shape, size or colour, distinguishing outline from fill. For scale request a relative increase or decrease in ordinary language. Never add other edits.
Vary the writing across cards. For concise use brief everyday instructions, for casual sound like a colleague in chat, for planning say how this fits a process, for correction describe a change of mind, for narrative weave in a practical reason. When aside is true include one short unrelated personal remark in either turn before its request. Avoid invented names, fake replies, tool names, repetitive openings and numbered lists. Keep both turns short and natural.`

export function publicBrief(p,key){
  validatePlan(p)
  return {key,topic:p.context.topic,style:p.spec.register,aside:p.spec.aside,
    turns:p.trail.map(t=>({it:t.pronoun?t.selected:undefined,edits:t.goals}))}
}

export function allocate(plans,eligible){
  assert.equal(plans.length,packets*100)
  const batches=Object.fromEntries(campaigns.map(name=>[name,[]]))
  const assignments=[],order=[]
  for(let global=0;global<packets;global++){
    const campaign=campaigns[global%3],part=Math.floor(global/3)
    const rows=plans.slice(global*100,global*100+100)
    assert.equal(new Set(rows.map(r=>r.family)).size,100)
    const cards=rows.map(publicBrief)
    const packet={i:part,ids:rows.map(p=>p.id),body:{system,messages:[{role:'user',content:JSON.stringify(cards)}]}}
    batches[campaign].push(packet)
    for(const p of rows){
      assert(eligible.has(p.family)&&p.fold===fold(p.family))
      assignments.push({id:p.id,key:p.key,family:p.family,campaign,part})
    }
    order.push({campaign,part,request:digest(packet)})
  }
  assert.deepEqual(Object.values(batches).map(v=>v.length),campaigns.map(()=>packets/3))
  assert.equal(validateAssignments(batches,assignments),plans.length)
  return {batches,assignments,order}
}

const rows=items=>items.map(x=>JSON.stringify(x)+'\n').join('')
const bytes=name=>readFileSync(file(top+name))
const read=name=>JSON.parse(bytes(name))
const raw=name=>gunzipSync(bytes(name)).toString()
const decode=text=>text.length?text.trimEnd().split('\n').map(JSON.parse):[]
const relative=name=>name.includes('/')?'subscription/'+name:top+name

function main(){
  assert.equal(process.argv.length,2)
  const manifest=read('manifest.json'),[meta]=load(top+'allocation.json')
  assert(manifest.stage===stage&&manifest.forced&&!manifest.policyInference&&!manifest.preview&&!meta.preview)
  assert(meta.count===100*packets&&meta.packets===packets&&meta.split==='train')
  for(const [name,hash] of Object.entries(manifest.files))assert.equal(checksum(bytes(name)),hash,name)
  assert.deepEqual(manifest.own,own())
  assert.deepEqual(manifest.dependencies,sources())
  const {roster,programs}=catalog()
  assert.deepEqual(roster,read('roster.json'))
  const content=raw('plans.jsonl.gz')
  assert.equal(digest(content),meta.sha256)
  const plans=decode(content),attempts=decode(raw('attempts.jsonl.gz'))
  for(const p of plans)assert(!programs.has(p.key),'Historical program')
  const audited=inventory(plans,attempts,roster)
  assert.deepEqual(audited.summary,manifest.summary)
  assert.deepEqual(audited.families,read('families.json'))
  assert.deepEqual(audited.perPacket,read('packets.json'))
  const {batches,assignments,order}=allocate(plans,new Set(roster.eligible))
  const shared={split:'train',plans:meta.sha256,index:digest(assignments),order:digest(order),
    script:checksum(readFileSync(import.meta.filename)),manifest:checksum(bytes('manifest.json'))}
  const output={'assignments.jsonl':rows(assignments),'order.jsonl':rows(order)}
  const counts={}
  for(const [campaign,items] of Object.entries(batches)){
    const proof={campaign,writer:campaign.split(stage)[0],...shared,inputs:digest(items),n:items.length*100}
    output[campaign+'/inputs.jsonl']=rows(items)
    output[campaign+'/allocation.json']=rows([proof])
    counts[campaign]=items.length
  }
  const files=Object.fromEntries(Object.entries(output).map(([k,v])=>[k,checksum(v)]))
  const proof={...shared,counts,n:plans.length,files}
  const target=file(top+'writers.json')
  if(existsSync(target))assert.deepEqual(read('writers.json'),proof)
  for(const [name,text] of Object.entries(output)){
    const path=file(relative(name))
    if(existsSync(path))assert.equal(checksum(readFileSync(path)),checksum(text),name)
    else{
      const campaign=name.split('/')[0]
      if(campaigns.includes(campaign))for(let i=0;i<packets/3;i++)for(const filename of ['part-'+i+'.jsonl','sent-'+i+'.json'])
        assert(!existsSync(file(where(campaign)+filename)),'Existing claim or receipt')
    }
  }
  for(const [name,text] of Object.entries(output)){
    const path=file(relative(name))
    mkdirSync(dirname(path),{recursive:true})
    assert.equal(save(path,text),files[name])
  }
  save(target,JSON.stringify(proof,null,2)+'\n')
  console.log({counts,packets:order.length,n:plans.length,...shared})
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)main()
