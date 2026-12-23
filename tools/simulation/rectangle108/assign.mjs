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

export const system=`Write 100 original English messages from visitors chatting with a diagram editor. Every card is an independent person, project and board. Return just one valid JSON object {"messages":[{"key":0,"say":"..."}]} with integer keys 0 to 99 in order. Use straight double quotes for JSON and escape any inside strings. No extra fields, notes, markdown, labels, replies or explanations.
A card with aside true starts with ONE short unrelated statement about everyday life. Give it a subject and a finite verb. End it with sentence punctuation. Put exactly one ||| after this statement. Then write the actual diagram message. The aside must make sense on its own. It must not refer to the diagram or use any words from the supplied names or descriptions. Never put a request in the aside. Vary its topic and openings widely, like someone catching up with a colleague. For aside false give only the actual diagram message, with no separator. Replacing the separator with a space should yield one natural chat message.
Use the two supplied spans once each in the actual diagram message, in exactly their listed order. Keep the words within each span contiguous, preserving spelling, numbers, punctuation and case. Normal sentence capitalization is fine. You may put extra words before, between and after the spans. Do not give any other name or description of the target. It already exists. A pronoun or a selection always refers to the currently selected item. The first span might be a new value or the destination of an arrow. Keep the roles as assigned even then.
For edit, ask for exactly one change. Outline changes the line around an item. Fill changes its interior background. Named size, shape and new label refer only to the indicated target. Grow and shrink mean one relative size change. A directed arrow always starts at from and points to to, regardless of which you mention first. Do not introduce other objects, requests, values or formatting.
For remark, the change describes a topic ONLY. Mention both required spans in order as an observation, recollection of an old version or anecdote, without asking for anything to be drawn or changed. Avoid questions, suggestions and repeated disclaimers.
The topic is background and the voice is a suggestion. Let the message sound natural, specific to a real project and compact. Use your own sentence structures and fresh phrasing. Mix spoken requests, requests for an outcome, fragments, shorthand and indirect phrasing when appropriate. Avoid repetitive constructions, formulaic asides or copying the card's field names.`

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
  const card={key,topic:context.topic,voice:context.voice,aside:p.orderCell.endsWith('1'),kind,change,spans}
  if(kind==='remark')card.idea=context.remark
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
  assert.deepEqual(Object.values(batches).map(v=>v.length),[40,40,40])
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
