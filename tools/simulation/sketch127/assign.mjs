// Prepare a single immutable queue for the three subscription writers.
// Only graph descriptions and names enter each assignment.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {digest,file,load} from '../backward31/core.mjs'
import {validateAssignments} from '../contrasts74/dispatch.mjs'
import {checksum,sources} from '../pairs96/verify.mjs'
import {campaigns,fold,packets,stage,top,where} from './design.mjs'
import {catalog,own,save} from './plans.mjs'
import {validatePlan} from '../paths100/verify.mjs'
import {inventory} from './inventory.mjs'

export const system=`Write 100 distinct original English messages from visitors to a visual editor, one per card. Return a JSON object {"messages":[{"key":0,"say":"..."}]} with all integer keys 0 through 99 once, in order. No other fields or commentary. Use straight double quotes for JSON and escape any inside strings.
Each person is starting a fresh picture. The topic is just background. Names are the complete set of NEW items in order of FIRST mention. Write each name exactly, preserving its spelling, case, spaces, punctuation and numbers. Use an opening phrase if a lowercase name would start a sentence. You may mention a name again. Use no other names. Each ordered pair in links means the first name sends to the second, even if the second is mentioned earlier in the message. Include every direction exactly as assigned. Describe distinct paths as separate, never invent an extra link between them. A shared middle item can often be named once. Use fluent prose, common sense and unambiguous pronouns or lists to share it across links. If style is present apply it only to the given item, using the exact value word. Do not request other changes or ask for information.
Use the assigned voice. For workflow describe what happens, with specific verbs for transfers, dependencies or handoffs, as a request to picture a process. Let the actions imply direction without using drawing terminology. For explicit use ordinary spoken requests for boxes and directed lines, varying verbs, syntax and placement of names. For list write a compact brief as a real person might paste or dictate from notes, with intelligible relations, not just names. For conversation give a practical reason to see this, in informal chat, and work the relationships into the explanation. For notation use a natural lead-in and some shorthand for the connections, with plain words where clearer. When aside is true add a short personal detail about the speaker's day before the request. It should not be a second task, use any of the names, or tell the editor how to respond.
Write a single intact message each time. It can span several sentences. Prefer concise realistic language with varied openings and sentence lengths. Avoid canned patterns, numbered instructions, name inventories before the actual request, separator codes, or references to these cards.`

export function publicBrief(p,key){
  validatePlan(p)
  const {voice,aside}=p.spec
  const [{create:names,styles},...relations]=p.goals
  const links=relations.map(({from,to})=>[from,to])
  const brief={key,topic:p.context.topic,names,links,voice,aside}
  if(styles.length){
    const [{label,property,value}]=styles
    brief.style={label,property:({colour:'outline',background:'fill'})[property]??property,value}
  }
  return brief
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
