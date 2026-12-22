// All authors see identical synthetic assignments. No answer is generated here.
import {readFileSync,existsSync,linkSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {file,put,load,mk,digest,rng,shuffled} from '../backward31/core.mjs'
const meta=JSON.parse(readFileSync(file('../mixed72/allocation.json')))
const source=gunzipSync(readFileSync(file('../mixed72/plans.jsonl.gz'))).toString()
assert.equal(digest(source),meta.sha256)
const plans=source.trimEnd().split('\n').map(JSON.parse)
const questions=new Map(meta.questions.map(q=>[q.id,q]))
const direction=['','strongly toward A','slightly toward A','balanced','slightly toward B','strongly toward B']
const voices={
  opus:'Use the voice of someone dictating a message while doing something outside. Let details about the surroundings come through.',
  sonnet:'Someone is sending a note after a busy shift. Stay grounded and leave room for uncertainty.',
  haiku:'Write as a speaker in a lively shared project channel, in short turns of phrase and tangents.',
  sol:'Use a reflective style with memories of a surprising incident or a tension between your words and your actions.',
  terra:'Use the voice of people helping a relative with a project. Ground each message in ordinary domestic details.',
  luna:'These are unpolished follow-ups typed on a phone during an interruption. Keep the content clear even if the language is compressed.'
}
const system=`Write a single natural English visitor message for each key. The visitor is sketching a diagram while chatting with an assistant. In the SAME message they answer the actual last question and ask the assistant to make ALL the listed diagram changes, in the order shown. Respect the given placement of the personal reply. Use a tiny scene or memory that fits the requested direction between A and B, without naming the personality label or revealing these instructions. If "rating" is present ONLY, explicitly include its single digit once as the visitor's own self-rating on a five point scale in this direction. Do not use other numerals except inside supplied names. Otherwise never give a numerical rating. Keep the exact spelling, spacing, case and punctuation of object names and new values. Each change has names in order. Arrow goes from the first to the second. Node means add a fresh node with that name. Value for rename means its new label. No other change. Vary how people ask for things and talk about themselves, use concrete details, the occasional correction, contrast, short or long phrasing. Some can relate what they are drawing to their answer, others switch subjects abruptly. Avoid formulaic introductions, templated transitions and jargon about tools. Stay under 65 words per reply. Return JSON {"messages":[{"key":0,"say":"..."},...]} with one item for each key, in order.`
for(const split of ['train','writer-transfer']){
  const held=split!=='train'
  const rows=shuffled(plans.filter(r=>r.split===split),rng('mixed72-v1-'+split))
  const tasks=rows.map(p=>{
    const q=questions.get(p.profile.axis)
    assert.equal(q.opening.reply,q.question)
    return {question:q.opening.reply,A:q.low,B:q.name,direction:direction[p.profile.score],
      ...p.profile.method==='observe'?{rating:p.profile.score}:{},placement:p.layout,
      changes:p.intents.map(v=>({...v.intent,names:v.hints.map(h=>h.phrase)}))}
  })
  let first
  for(const [writer,voice] of Object.entries(voices)){
    const campaign=writer+(held?'mixdev72':'mixed72')
    const dir='subscription/'+campaign+'/'
    const parts=[]
    for(let i=0;i<rows.length;i+=100){
      const block=tasks.slice(i,i+100).map((item,key)=>({key,...item}))
      const body={system:held?system+' '+voice:system,messages:[{role:'user',content:JSON.stringify(block)}]}
      parts.push({i:parts.length,ids:rows.slice(i,i+100).map(r=>r.id),body})
    }
    const stamp={campaign,writer,split,n:rows.length,plans:meta.sha256,inputs:digest(parts)}
    mk(dir)
    if(!existsSync(file(dir+'inputs.jsonl'))){
      if(first&&!held)linkSync(file(first),file(dir+'inputs.jsonl'))
      else put(dir+'inputs.jsonl',parts)
    }
    if(!existsSync(file(dir+'allocation.json')))put(dir+'allocation.json',[stamp])
    assert.equal(digest(load(dir+'inputs.jsonl')),stamp.inputs)
    assert.deepEqual(load(dir+'allocation.json')[0],stamp)
    first=dir+'inputs.jsonl'
    console.log(campaign,rows.length,parts.length,stamp.inputs.slice(0,12))
  }
}
