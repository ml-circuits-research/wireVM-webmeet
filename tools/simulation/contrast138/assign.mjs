// Prepare a single immutable queue for the three subscription writers.
// Only public descriptions and ordered spans enter each assignment.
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

export const system=`Write 100 original English messages to a diagram editor. Each card is a different person and drawing. Only return {"messages":[{"key":0,"say":"..."}]} with all integer keys 0 to 99 once in order. No extra keys, explanations or markdown. Escape all double quotes inside JSON strings.
Mention the TWO supplied phrases exactly once each in the diagram sentence. Keep each contiguous with exact spelling, case, numbers and spaces, in listed mention order. Use ordinary short natural prose and add words as needed. Keep actual roles even when the arrow destination or a new property comes first. The directed arrow goes from the given from item to the given to item. The outline is the line around a shape, the fill is its interior, a new label replaces the name. All referenced objects already exist. Do not use any other names, edit values, colors, or references to these objects.
For command ask the editor to make exactly this one change now. Use varied formulations, including quiet polite requests and direct instructions. No other edit. All other kinds are remarks. The speaker does not want ANY change made. For reported, pass on another person's preference without adopting it or asking for it. For opinion, describe the speaker's own impression of the possible appearance or how it would read. For hypothetical, imagine the result as a possibility only. For question, ask what the change would imply or how it would look, without requesting it. For negative, explicitly tell the editor NOT to make this particular change. Vary the form and the position of the negation. Make the intent clear even with no earlier conversation. Do not attach stock disclaimers or generic "do nothing" endings.
If opening is affirmative or negative, start with one brief complete, unrelated, personal statement in the specified polarity. Do not use diagram terms or the assigned phrases there. A negative opening must negate a real verb in that personal statement. Separate the opening from the diagram sentence with a single literal |||. If there is no opening, omit the delimiter entirely. Preserve the independent polarity of the diagram sentence.
Use the topic and voice as background only. Keep the messages conversational and varied. Never refer to these cards, their keys or instructions, or pretend to be the assistant.`

const changes={colour:'outline',background:'fill',size:'named size',shape:'shape',rename:'new label',
  arrow:'directed arrow',grow:'grow',shrink:'shrink'}

export function publicBrief(p,key){
  validatePlan(p)
  const {operation,context,goal,kind}=p
  const change=changes[operation]
  assert(change)
  const spans=p.mention.map(span=>{
    const reference=goal.references.find(r=>r.phrase===span)
    if(reference)return {[reference.role]:span}
    assert.equal(span,p.spec.anchor??goal.value)
    return {[p.spec.anchor?'changePhrase':'newValue']:span}
  })
  assert.equal(spans.length,2)
  const category=kind==='edit'?'command':p.spec.hypotheticalQuestion?'question':p.spec.category
  assert(['command','reported','opinion','hypothetical','question','negative'].includes(category))
  const opening=p.spec.aside
  assert(['none','affirmative','negative'].includes(opening))
  assert.equal(opening==='none',p.orderCell.endsWith('0'))
  const card={key,topic:context.topic,voice:context.voice,opening,kind:category,change,spans}
  assert(!JSON.stringify(card).includes('|||'))
  return card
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
