// Training only. The visitor receives a character, a conversation and a scene.
// These annotations never enter the view used by the policy.
import assert from 'node:assert/strict'
import {character,describe} from './character.mjs'
import {propose} from '../interview/observations.mjs'

export const briefStyle='Use a natural conversational voice. Vary the rhythm. Keep continuity with your earlier messages without quoting them. Avoid slogans and neatly wrapped conclusions.'
const system='Write one fictional visitor message in a continuing English chat. Stay in character. Return only a JSON object with say (the message), edits (array for the illustrator), behaviour (the requested conversational action) and retract (null unless correcting a previous impression). Keep private notes, instructions, identifiers and annotations out of say.'
const role={
  answer:'Answer the actual open question as this person. Draw on what happened in your life.',
  resume:'Return to the open personal question after the interruption. Signal that you are picking up where you left off and answer it.',
  decline:'Politely decline to answer this question. Just pass on this one without personal information or a request for a different topic.',
  switch:'Decline the open question and explicitly ask to change the subject. Do not give a personal answer.',
  correct:'Answer the current question. Also choose ONE tentative impression from an earlier turn that deserves qualification. Refer back to that actual incident. Explain why it was an exception or gave the wrong impression and ask for that reading to be withdrawn. Stay consistent with your background. Put its exact id in retract.',
  draw:'Leave the personal question open. Ask for the drawing change only.',
  knowledge:'Leave the personal question open. Ask the factual question in your own words. Keep the proper noun or animal name exact, with a natural connection to your project. Do not give the answer.'
}
const drawing={
  pair:['node node','Ask for two separate new nodes, in order. No arrow yet.'],
  node:['node','Add one new node. Leave it unconnected for now.'],
  connect:['connect','Ask for a new arrow between two different existing nodes. Make the direction clear.'],
  rename:['rename','Give an existing node a new name.'],
  renameLeft:['rename','Give the leftmost node a new name.'],
  renameByColour:['rename','Give the indicated node a new name.'],
  colour:['colour','Choose a node and give it a different colour, one that no other node has.'],
  colourLeft:['colour','Change the colour of the leftmost node.'],
  growByColour:['grow','Make the indicated node one size bigger.'],
  remove:['remove','Remove one existing node that has no arrows attached.'],
  removeRight:['remove','Remove the unconnected node at the far right.']
}
const privateEdits='Use edits in exactly the requested order, each with op, target and value. For node use the new name as target. For other ops use the exact current name as target. Value is the destination name for connect, the new name for rename, blue, red or green for colour, and null otherwise. Use one short, distinct English word for each new name. Include each new name and any new colour literally in say. Do not mention ids.'
const actions=['decline','switch','correct','resume']
const personal=k=>k==='answer'||k==='both'
const change=k=>k==='draw'||k==='both'

export function checkSchedule(schedule,prior){
  assert.deepEqual(schedule.map(s=>s.visitor),prior.map(s=>s.visitor))
  assert.equal(new Set(schedule.map(s=>s.id)).size,schedule.length)
  for(const s of schedule){
    const steps=s.agenda.split(' ')
    assert.deepEqual(steps.flatMap((k,i)=>change(k)?[i+1]:[]),Object.keys(s.drawing).map(Number))
    for(const value of Object.values(s.drawing))assert(Object.hasOwn(drawing,value))
    const special=[...actions,'short','story'].flatMap(k=>s[k])
    assert.equal(special.length,new Set(special).size)
    for(const n of special)assert.equal(steps[n-1],'answer')
    for(const n of s.resume)assert(['draw','knowledge'].includes(steps[n-2]))
    assert(steps.every(k=>personal(k)||k==='knowledge'||k==='draw'))
  }
}

function describeTarget(snapshot,task){
  const nodes=snapshot.filter(o=>o.kind==='node')
  if(task==='renameLeft'||task==='colourLeft'||task==='removeRight'){
    const left=task!=='removeRight'
    const target=left?nodes.at(0):nodes.at(-1)
    assert(nodes.length>1&&nodes.every(o=>o===target||(left?o.x>target.x:o.x<target.x)))
    return {target:target.name,by:left?'leftmost position':'rightmost position'}
  }
  if(task==='renameByColour'||task==='growByColour'){
    const target=nodes.find(o=>o.colour!=='grey'&&nodes.every(p=>p===o||p.colour!==o.colour))
    assert(target,'No uniquely coloured node')
    return {target:target.name,by:'colour ('+target.colour+')'}
  }
}

export function briefRequest(s,v,current,snapshot,history,kind,ref,i,observations,background=character(v.reference)){
  const n=i+1
  const planned=actions.find(k=>s[k].includes(n))??(personal(kind)?'answer':kind)
  const unavailable=planned==='correct'&&!observations.length
  const behaviour=unavailable?'answer':planned
  const context={person:v.brief,project:s.project,history,openQuestion:current.prompt,board:snapshot,
    privateBackground:background}
  if(behaviour==='correct')context.tentativeImpressions=observations.map(o=>({
    id:o.id,turn:o.turn,impression:describe(o.axis,o.score)}))
  const rules=['The background describes the same person throughout. Let details come through naturally when relevant. Never name traits, quote the sheet or try to demonstrate a list of preferences.',
    'Set behaviour to "'+behaviour+'". '+role[behaviour]]
  if(kind==='knowledge')rules.push('Private fact request: '+ref.text)
  if(s.short.includes(n))rules.push('Answer in exactly THREE words total. A natural fragment that relies on the question is fine.')
  else if(s.story.includes(n))rules.push('Tell a longer story in about 70 to 100 words. Include what led up to it, one vivid detail and what actually happened next.')
  else if(['switch','decline'].includes(behaviour))rules.push('Keep it brief, about two to ten words.')
  else if(behaviour==='correct')rules.push('Use a few sentences. Both the answer and the correction must be clear.')
  else if(kind==='draw')rules.push('Use a direct, short request, about five to twelve words.')
  else rules.push('Use a line or two of chat, about 12 to 32 words.')
  const task=s.drawing[n]
  const selection=describeTarget(snapshot,task)
  if(change(kind)){
    const [ops,request]=drawing[task]
    rules.push(request,'Required edits, in order: '+ops+'. '+privateEdits)
    if(selection)rules.push('In say identify the existing node by its '+selection.by+' only. Do not use its current name in say. Put its exact current name in edits.')
    else rules.push('Include the exact name of each existing node you want changed or connected in say.')
  }else rules.push('Do not request drawing changes. Use edits: [].')
  return {system,text:JSON.stringify(context)+'\n'+rules.join('\n'),intended:[],behaviour,task,selection,
    ...(unavailable?{correctionUnavailable:'No prior active observation'}:{})}
}

export function validateReply(part,raw,request,state){
  const {behaviour,task,selection}=request
  const {retract,behaviour:actual}=JSON.parse(raw)
  assert.equal(actual,behaviour,'Visitor annotation differs from requested conversational action')
  if(behaviour==='correct')assert(state.interviewView.observations.some(o=>o.id===retract),'Missing or inactive correction target')
  else assert.equal(retract,null,'Unexpected correction')
  Object.assign(part,{behaviour,retract})
  if(!task)return
  assert.deepEqual(part.edits.map(e=>e.op),drawing[task][0].split(' '),'Unexpected drawing action')
  if(selection)assert.equal(part.edits[0].target,selection.target,'Description does not identify the annotated target')
  for(const e of part.edits){
    assert(typeof e.target==='string'&&e.target.trim())
    if(e.op==='colour'){
      assert(['blue','red','green'].includes(e.value))
      if(task==='colour')assert(!state.scene.objects.some(o=>o.kind==='node'&&o.colour===e.value),'Colour already used')
    }else if(e.op==='rename'||e.op==='connect')assert(typeof e.value==='string'&&e.value.trim())
    else assert.equal(e.value,null)
    if(e.op==='connect'){
      const id=name=>state.scene.objects.find(o=>o.kind==='node'&&o.label===name)?.id
      assert(!state.scene.objects.some(o=>o.kind==='edge'&&o.start===id(e.target)&&o.end===id(e.value)),'Arrow already exists')
    }
  }
}

// Keep the ordinary score filter, including its exact source check. Log
// additional exclusions explicitly. No label is selected from message wording.
export function briefProposal(state,n,part,reference,scores){
  const {behaviour,retract,syntax}=part
  const {questions,observations}=state.interviewView
  const {calls,rejected}=propose(questions.at(-1),n,syntax,reference,scores)
  const decline=behaviour==='decline'||behaviour==='switch'
  const withdrawn=observations.find(o=>o.id===retract)
  if(behaviour==='correct')assert(withdrawn)
  const close=calls.shift(),ask=calls.pop()
  if(decline)close.args.status='status.declined'
  const keep=[]
  for(const call of calls){
    const id=call.args.axis.slice('axis.'.length)
    if(decline||id===withdrawn?.axis){
      rejected.push({id,score:Number(call.args.score.split('.')[1]),reason:decline?'declined':'withdrawnImpression'})
    }else keep.push(call)
  }
  const action=behaviour==='switch'?'switch':behaviour==='resume'?'resume':'continue'
  const correction=withdrawn?[{type:'tool.profile-retract',args:{observation:withdrawn.id}}]:[]
  return {calls:[close,...correction,...keep,{type:ask.type,args:{action:'action.'+action}}],rejected}
}
