// Offline multi-turn annotations. All visitor lines below and in the adjacent three files are authored by Codex.
import {contract,op,ask,close,score,retract,knowledge,openings} from './run.mjs'
import {literal,file} from '../backward31/core.mjs'
import {assert,read,readFile,digest} from '../profile31/common.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const stories=await read(new URL('stories.json',import.meta.url))
const clarifications=await read(new URL('clarifications.json',import.meta.url))
const rows=[]
const t=(say,...calls)=>({say,calls})
const add=name=>op('draw-node',{name:literal(name)})
const query=key=>op('draw-ask',{problem:'issue.'+key})
const link=(d,anchor)=>op('draw-ask-link',{problem:'issue.'+d,anchor})
const complete=choice=>op('draw-complete-link',{choice})
const cancel=op('draw-cancel',{source:'user'})
const extras=[
  ['Quick one for the fair quiz while I have you. Which city is the capital of France?','France','places','capital','out'],
  ['One of our guests is from Madrid. Which country is that in?','Madrid','places','country','out'],
  ['My little boy is asking what sound an owl makes. Can you tell us?','owl','general','sound','value'],
  ['For a calendar tile, which day comes after Wednesday?','Wednesday','basics','next','out'],
  ['While we wait to dock, what do you call a baby goose?','goose','general','baby','value'],
  ['Travel trivia before I forget. What country has Berlin as its capital?','Berlin','places','capital','in'],
  ['Another thing before we carry on. What figure have you got for the population of Portugal?','Portugal','places','population','value'],
  ['A kid at the desk wants to know what a pigeon eats. Could you help?','pigeon','general','eats','out']
]
const setup=[
  'Draw two boxes for the plan and name them Dock and Gate.',
  'On a blank diagram I need Dock as one node and Gate as another.',
  'Can I have a box labelled Dock and a separate one labelled Gate?',
  'The port map only needs two places so far. Put in Dock and Gate as nodes.',
  'Make a node for Dock. Add another for Gate.',
  'Start my sketch with a Dock box, then one called Gate.',
  'A pair of nodes, Dock and Gate, would get me started.',
  'Add Dock to the canvas along with a second box called Gate.'
]
function emit(parent,i,steps,axis){
  const question=axis?contract.bank.find(b=>b.id===axis).question:undefined
  rows.push({id:'flows38.'+parent+'.'+i,parent,origin:'Codex hand-authored',kind:'plans',axis,question,steps})
}
for(const [i,s] of openings.entries())emit('open',i,[t(s,ask())])
for(const [i,r] of stories.entries()){
  const [message,term,source,field,direction]=extras[i]
  const fact=knowledge({term,source:'knowledge.'+source,field:'kb.'+field,direction:'direction.'+direction})
  const steps=[
    t(r.start,ask()),
    t(r.aside,add(r.first)),
    t(r.answer,close(),score('observe',r.axis,r.rating),ask('resume')),
    t(r.correct,retract(),score('observe',r.axis,r.revised),
      op('draw-set',{target:'obj1',property:'p.colour',value:literal(r.colour)})),
    t(r.drop,retract(),add(r.second)),
    t(r.link,link(r.direction,'obj1')),
    t(message,...fact),
    t(r.complete,complete('obj2')),
    t(r.decline,close('declined'),ask('switch')),
    t(r.uncertain,close(),ask())
  ]
  emit('mixed.'+r.direction,i,steps,r.axis)
}
for(const [i,row] of clarifications.entries()){
  const [which,to,from,source,destination,stop,choice,target,name,data]=row
  const first=t(setup[i],add('Dock'),add('Gate'))
  for(const [key,text] of Object.entries({which:choice,target,name,data})){
    emit('clarify.'+key,i,[...key==='which'||key==='target'?[first]:[],t(text,query(key))])
  }
  const toQuestion=t(to,link('to','obj1')),fromQuestion=t(from,link('from','obj2'))
  emit('clarify.link.to',i,[first,toQuestion,t(destination,complete('obj2'))])
  emit('clarify.link.from',i,[first,fromQuestion,t(source,complete('obj1'))])
  emit('clarify.cancel',i,[first,i%2===0?toQuestion:fromQuestion,t(stop,cancel)])
  emit('clarify.pair',i,[first,t(which,query('which'))])
}
const destination=file('../conversationPlans38/flows')
await mkdir(destination,{recursive:true})
const path=destination+'/source.jsonl'
const source=rows.map(r=>JSON.stringify(r)).join('\n')+'\n'
if(process.argv.includes('--check'))assert.equal(await readFile(path,'utf8'),source)
else await writeFile(path,source,{flag:'wx'})
console.log('flows',rows.length,digest(source))
