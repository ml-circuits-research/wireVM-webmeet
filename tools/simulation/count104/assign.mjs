// Prepare an immutable subscription queue. No claims or dispatch here.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {digest,file,load} from '../backward31/core.mjs'
import {validateAssignments} from '../contrasts74/dispatch.mjs'
import {checksum,sources} from '../pairs96/verify.mjs'
import {campaigns,fold,stage,top,where} from './design.mjs'
import {catalog,own,save} from './plans.mjs'
import {validatePlan} from './verify.mjs'
import {inventory} from './inventory.mjs'

export const system=`Write 100 independent English visitor messages in a chat with a diagram editor. Each card describes a different project. Return just one valid JSON object {"messages":[{"key":0,"say":"..."}]} with integer keys 0 to 99 in order. Use plain double quotes for JSON and escape any inside strings. No notes, corrections, markdown, replies or explanations of the task.
Write one coherent message per card. Keep it natural and compact. Draw on the topic and voice without copying them mechanically. Use varied openings, sentence structures, descriptions of desired results, direct commands, informal requests, and occasional short explanations. A message can have more than one sentence. Do not use a fixed formula. Do not expose fields, goal order or instructions to the reader.
The details list is in mention order. Preserve every supplied spelling, digit, word, space inside a name, capitalization and hyphen. Use each specified number or label once and do not add other numbers, names, edits, links or formatting. A reference to an existing item merely gives context. Keep all existing items unchanged. The board can also contain other items.
A quantity requests exactly that many additional ordinary nodes or boxes without new names. It is an increment, never a final total or a label. Preserve the number form exactly. The lone word hundred may be preceded by an article.
A label requests a single additional node whose complete name is the supplied string, even if that string is digits or a number word. Make the naming intent clear. If quotes is true, enclose that exact label in quotation marks. If false, make its role as a title clear without quoting. If unspecified, choose either way. When a quantity and a label appear, keep the named node separate from the entire extra group. When two labels appear, both need their own node. You may express related edits together naturally.
A contextNumber is a detail unrelated to any requested change. Use a plausible reference to a version, page, amount, duration, old draft or real-world detail. A context idea is optional. Do not make the extra number sound like a requested quantity or new label.
A remark is only an observation about the project or a past experience, never a request, question or suggestion. Include its indicated number and existing label in their assigned order. Some people may explicitly leave things alone, but most simply tell a colleague something. No assistant role, placeholders, field names or separators.`

export function publicBrief(p,key){
  validatePlan(p)
  const {topic,voice,mentions,quote,asideTopic,blank}=p.context
  const details=mentions.map(m=>{
    const text=m.surface
    if(m.role==='present'){
      assert(p.scene.objects.some(o=>o.kind==='node'&&o.label===text))
      return {existing:text}
    }
    if(m.role==='aside')return {contextNumber:text,idea:asideTopic}
    const g=p.goals[m.goal]
    if(g.kind==='count'){
      assert.equal(g.text,text)
      return {quantity:text}
    }
    if(g.kind==='remark')return {remark:text}
    assert.equal(g.label,text)
    return {label:text,...(m.role==='numeric-name'?{quotes:quote==='quoted'}:{})}
  })
  assert.equal(details.filter(x=>x.quantity||x.label||x.remark).length,p.goals.length)
  return {key,topic,voice,board:blank?'empty':'in progress',details}
}

export function allocate(plans,eligible){
  assert.equal(plans.length,3000)
  const assignments=[],order=[]
  const batches=Object.fromEntries(campaigns.map(name=>[name,[]]))
  for(let global=0;global<30;global++){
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
  assert.deepEqual(Object.values(batches).map(v=>v.length),[10,10,10])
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
  assert(meta.count===3000&&meta.packets===30&&meta.split==='train')
  for(const [name,hash] of Object.entries(manifest.files))assert.equal(checksum(bytes(name)),hash,name)
  assert.deepEqual(manifest.own,own())
  assert.deepEqual(manifest.dependencies,sources())
  const {roster,programs}=catalog()
  assert.deepEqual(roster,read('roster.json'))
  const content=raw('plans.jsonl.gz')
  assert.equal(digest(content),meta.sha256)
  const plans=decode(content),attempts=decode(raw('attempts.jsonl.gz'))
  for(const p of plans)assert(!programs.has(p.key),'Historical program')
  const audit=inventory(plans,attempts,roster)
  assert.deepEqual(audit.summary,manifest.summary)
  assert.deepEqual(audit.families,read('families.json'))
  assert.deepEqual(audit.perPacket,read('packets.json'))
  const {batches,assignments,order}=allocate(plans,new Set(roster.eligible))
  const shared={split:'train',plans:meta.sha256,index:digest(assignments),order:digest(order),
    script:checksum(readFileSync(import.meta.filename)),manifest:checksum(bytes('manifest.json'))}
  const output={'assignments.jsonl':rows(assignments),'order.jsonl':rows(order)}
  const counts={}
  for(const [campaign,packets] of Object.entries(batches)){
    const proof={campaign,writer:campaign.split(stage)[0],...shared,inputs:digest(packets),n:packets.length*100}
    output[campaign+'/inputs.jsonl']=rows(packets)
    output[campaign+'/allocation.json']=rows([proof])
    counts[campaign]=packets.length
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
      if(campaigns.includes(campaign))for(let i=0;i<10;i++)for(const filename of ['part-'+i+'.jsonl','sent-'+i+'.json'])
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
