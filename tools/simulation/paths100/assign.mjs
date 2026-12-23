// Freeze subscription requests. This script never contacts a writer.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {digest,file,load} from '../backward31/core.mjs'
import {validateAssignments} from '../contrasts74/dispatch.mjs'
import {checksum,sources} from '../pairs96/verify.mjs'
import {inherited} from '../pairs96/roster.mjs'
import {own} from './plans.mjs'
import {validatePlan} from './verify.mjs'
import {archive,initial,top,campaignNames,install} from './unsent.mjs'

const campaign=campaignNames[0]
export const system=`Write 100 original English visitor messages for a chat with a diagram editor. Each card is a different person and project. Return only one valid JSON object {"messages":[{"key":0,"say":"..."}]} with keys 0 through 99 in order. No notes, numbering, headings, assistant replies or code fences.
Each say is ONE coherent chat message. Keep its parts in order. Place exactly one ||| between consecutive parts. A single part has none. Put all commentary and punctuation with the part it belongs to. Replacing each delimiter with one space must restore natural punctuation and flow. Never put a delimiter inside a part. Some longer messages should fit in one sentence. Others can tell a short story over several sentences.
The diagram is the shared setting. Present lists the relevant names already drawn, possibly among unrelated content. Never repeat that list merely to establish context. Keep every supplied label exactly as printed, including capitals, digits, hyphens and internal spaces. Never replace it with a pronoun, shorter form or alternative spelling. You may quote labels. Do not introduce other diagram elements or edits.
For each link part, name BOTH labels in that part, even after an introduction. The arrow starts at from and points to to. Respect mention order without reversing the meaning. Describe the desired flow, handoff, route, dependency or other relationship as a colleague would. A name that has not appeared yet and is absent from present is introduced by this relationship itself. Do not give a separate node-creation command for it. New people and projects should sound different from each other. Vary how requests start, who is speaking, syntax, sentence length and level of formality. Do not simply read back a series of labels and identical linking verbs.
An introduce part means the visitor names all the new elements in the given order in a single natural opening thought. Leave directions between them to the later parts. When a style is assigned, express it in the same part with its exact value and subject. Colour means the outline. Background means the interior fill. Size and shape refer to that exact box. Never invent other formatting.
A remark is a genuine observation about the subject, never an instruction, a question, a suggestion for a change, or an invitation to draw. Mention both exact labels in the specified order. If shown, you can refer to the connection that is already there. Otherwise the two labels are present separately. A real-world relationship, a personal recollection or an old draft can be the subject without suggesting an arrow on the board. Avoid repetitive disclaimers.
Treat topic as background, not a title to copy. The voice and context idea are suggestions. Add context only if it makes the message more credible. Keep the correct directions, exact labels, styles, order and number of parts even when the voice is terse. Avoid exposing the card structure, field names or internal instructions.`

export function publicBrief(plan,key){
  validatePlan(plan)
  const {context,goals}=plan
  const present=context.vertices.filter(v=>v.old).map(v=>v.label).sort()
  const known=new Set(present)
  const parts=goals.map(g=>{
    const styles=g.styles.length?{styles:g.styles}:{}
    if(g.kind==='introduce'){
      assert(g.create.length>0&&context.layout==='grouped')
      for(const label of g.create){
        assert(!known.has(label))
        known.add(label)
      }
      return {introduce:g.create,...styles}
    }
    const {from,to,mention}=g
    assert(from&&to&&from!==to)
    const first=mention==='destination first'?[to,from]:[from,to]
    assert.deepEqual(first.filter(label=>!known.has(label)),g.create)
    known.add(from)
    known.add(to)
    if(g.kind==='remark'){
      assert.equal(goals.length,1)
      return {remark:{from,to,mention,shown:g.shown}}
    }
    assert.equal(g.kind,'relation')
    return {link:{from,to,mention},...styles}
  })
  const card={key,topic:context.topic,present,voice:context.voice,contextIdea:context.reason,parts}
  assert(!JSON.stringify(card).includes('|||'))
  return card
}

export function allocate(plans,eligible){
  assert.equal(plans.length,10000)
  assert.equal(new Set(plans.map(t=>t.semantic)).size,plans.length)
  const drawings=plans.filter(p=>p.context.kind!=='remark')
  assert.equal(drawings.length,8000)
  assert.equal(new Set(drawings.map(t=>t.arguments)).size,drawings.length)
  const assignments=[],packets=[],order=[]
  for(let part=0;part<100;part++){
    const rows=plans.slice(100*part,100*part+100)
    assert.equal(new Set(rows.map(p=>p.family)).size,100)
    for(const [i,p] of rows.entries()){
      assert.equal(p.id,'paths100-'+String(part*100+i).padStart(5,'0'))
      assert(p.split==='train'&&p.zone==='paths100'&&eligible.has(p.family))
      assignments.push({id:p.id,key:p.key,family:p.family,campaign,part})
    }
    const cards=rows.map(publicBrief)
    const packet={i:part,ids:rows.map(p=>p.id),body:{system,messages:[{role:'user',content:JSON.stringify(cards)}]}}
    packets.push(packet)
    order.push({campaign,part,request:digest(packet)})
  }
  assert.equal(validateAssignments({[campaign]:packets},assignments),10000)
  return {assignments,packets,order}
}

export function distribute(dry){
  const batches=Object.fromEntries(campaignNames.map(name=>[name,[]]))
  const assignments=[],order=[]
  for(const [global,original] of dry.packets.entries()){
    const campaign=campaignNames[global%3]
    const part=batches[campaign].length
    const packet={...original,i:part}
    batches[campaign].push(packet)
    for(const row of dry.assignments.slice(global*100,global*100+100)){
      assert.equal(row.part,global)
      assignments.push({...row,campaign,part})
    }
    order.push({campaign,part,request:digest(packet)})
  }
  assert.deepEqual(Object.values(batches).map(p=>p.length),[34,33,33])
  assert.equal(validateAssignments(batches,assignments),10000)
  assert.deepEqual(order.map(({campaign,part},i)=>({...batches[campaign][part],i})),dry.packets)
  return {batches,assignments,order}
}

function main(){
  const [meta]=load(top+'allocation.json')
  const manifest=JSON.parse(readFileSync(file(top+'manifest.json')))
  assert(!meta.preview&&!manifest.preview&&manifest.stage==='paths100'&&meta.split==='train')
  for(const [name,pin] of Object.entries(manifest.files))assert.equal(checksum(readFileSync(file(top+name))),pin,name)
  assert.deepEqual(manifest.own,own())
  assert.deepEqual(manifest.dependencies,sources())
  const roster=JSON.parse(readFileSync(file(top+'roster.json')))
  assert.deepEqual(roster.locks,inherited())
  const eligible=new Set(roster.eligible)
  assert.equal(eligible.size,299)
  assert(roster.locks.excludedParents.every(k=>!eligible.has(k)))
  const raw=gunzipSync(readFileSync(file(top+'plans.jsonl.gz'))).toString()
  assert.equal(digest(raw),meta.sha256)
  const plans=raw.trimEnd().split('\n').map(JSON.parse)
  assert.equal(plans.length,meta.count)
  const dry=allocate(plans,eligible)
  const prior=archive()
  assert.deepEqual(load(initial+'assignments.jsonl'),dry.assignments)
  assert.deepEqual(load(initial+'order.jsonl'),dry.order)
  assert.deepEqual(load(initial+'opuspaths100/inputs.jsonl'),dry.packets)
  const {batches,assignments,order}=distribute(dry)
  const text=rows=>rows.map(r=>JSON.stringify(r)+'\n').join('')
  const output={'assignments.jsonl':text(assignments),'order.jsonl':text(order)}
  const shared={split:'train',plans:meta.sha256,index:digest(assignments),order:digest(order),
    script:checksum(readFileSync(import.meta.filename)),initial:prior}
  const counts={}
  for(const [campaign,packets] of Object.entries(batches)){
    const proof={campaign,writer:campaign.split('paths100')[0],...shared,inputs:digest(packets),n:packets.length*100}
    output[campaign+'/inputs.jsonl']=text(packets)
    output[campaign+'/allocation.json']=text([proof])
    counts[campaign]=packets.length
  }
  const result=install(output,{...shared,counts,n:plans.length})
  console.log({manifest:result,counts,n:plans.length,...shared})
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)main()
