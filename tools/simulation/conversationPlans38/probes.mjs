// No visitor examples here. Isolated slot values are read by the real syntax reader.
import {suite,contract,folder,op,ask,close,score,retract,find,answer,knowledge} from './run.mjs'
import {literal} from '../backward31/core.mjs'
import {join,read,put,hash,assert,digest,readFile} from '../profile31/common.mjs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {writeFile} from 'node:fs/promises'
const check=process.argv.includes('--check')
const t=(say,...calls)=>({say,calls})
const placeholder=(...calls)=>t('1',...calls)
const begin=placeholder(ask())
const end=placeholder(close())
const cancel=op('draw-cancel',{source:'user'})
const node=s=>op('draw-node',{name:literal(s)})
const set=(target,s)=>op('draw-set',{target,property:'p.colour',value:literal(s)})
const link=(field,anchor='obj1')=>op('draw-ask-link',{problem:'issue.'+field,anchor})
const complete=choice=>op('draw-complete-link',{choice})
const lookup=s=>op('draw-find',{query:literal(s)})
const askDraw=field=>op('draw-ask',{problem:'issue.'+field})
const alpha=t('Alpha',node('Alpha')),beta=t('Beta',node('Beta')),delta=t('Delta',node('Delta'))
const fact={source:'knowledge.places',term:'France',field:'kb.capital',direction:'direction.out'}
const geo=t(fact.term,...knowledge(fact))
const plans=[]
function add(family,label,steps,axis){
  const question=axis?contract.bank.find(b=>b.id===axis).question:undefined
  plans.push({id:family+'.'+label,parent:family,kind:'probe',axis,question,steps})
}
for(const {axis,method,score:n,id} of contract.profiles){
  add(method,id,[begin,t(String(n),close(),score(method,axis,n),ask())],axis)
}
const baseScore=score('infer','lead',4)
const known=[begin,placeholder(close(),baseScore,ask())]
for(const action of contract.actions){
  const k=action.split('.')[1]
  add('opener',k,[placeholder(ask(k))])
  for(const {id} of contract.bank){
    add('openingTie',k+'.'+id,[placeholder(ask(k))],id)
  }
  for(const status of contract.statuses)add('closeAndAsk',status+'.'+k,[begin,placeholder(close(status.split('.')[1]),ask(k))])
  add('unclosedQuestion',k,[begin,placeholder(ask(k))])
  add('interruptDrawing',k,[begin,alpha,t('4',close(),baseScore,ask(k))])
  add('interruptKnowledge',k,[begin,geo,t('4',close(),baseScore,ask(k))])
}
for(const status of contract.statuses)add('closeOnly',status,[begin,placeholder(close(status.split('.')[1]))])
for(const {id} of contract.bank){
  const prior=[begin,placeholder(close(),score('infer',id,4),ask())]
  add('retract',id,[...prior,placeholder(retract())],id)
  add('correct',id,[...prior,t('2',retract(),score('observe',id,2))],id)
}
for(const {id,source,field,direction} of contract.knowledge){
  const term=({'kb.legs':'hen','kb.eats':direction==='direction.in'?'krill':'hen',
    'kb.habitat':direction==='direction.in'?'meadow':'hen','kb.sound':'hen','kb.baby':'hen',
    'kb.population':'France','kb.capital':direction==='direction.in'?'Paris':'France',
    'kb.country':'Madrid','kb.next':'Monday'})[field]
  add('knowledge',id,[t(term,...knowledge({term,source,field,direction}))])
}
add('knowledgeBoundary','unpublished',[t('France',answer(fact))])
add('knowledgeBoundary','findAlone',[t('France',find(fact))])
add('knowledgeBoundary','noEvidence',[t('ZQX',...knowledge({...fact,term:'ZQX'}))])
add('knowledgeBoundary','compound',[t('France',...knowledge(fact),answer({...fact,field:'kb.population',direction:'direction.value'}))])
add('knowledgeBoundary','drawFirst',[t('France',node('France'),...knowledge(fact))])
add('knowledgeBoundary','drawAfter',[t('France',...knowledge(fact),node('France'))])
add('knowledgeBoundary','profileAfter',[t('France',...knowledge(fact),ask())])
add('knowledgeBoundary','profileFirst',[t('France',ask(),...knowledge(fact))])
for(const field of Object.keys(contract.issues)){
  add('clarify',field,[alpha,beta,placeholder(askDraw(field))])
  add('clarifyLink',field,[alpha,beta,placeholder(link(field)),placeholder(complete('obj2'))])
}
for(const [count,q] of [['one','Beta'],['many','grey'],['none','ZQX']]){
  add('selection',count,[alpha,beta,t(q,lookup(q),askDraw('which')),t('red',set('obj2','red'))])
  add('findThenCancel',count,[alpha,beta,t(q,lookup(q),askDraw('which')),placeholder(cancel)])
  for(const field of ['to','from']){
    add('findThenLink',field+'.'+count,[alpha,beta,delta,t(q,lookup(q),link(field)),placeholder(complete('obj2'))])
  }
}
add('clarifyBoundary','withoutQuestion',[alpha,beta,placeholder(complete('obj2'))])
add('clarifyBoundary','cancelThenAnswer',[alpha,beta,placeholder(link('to')),placeholder(cancel),placeholder(complete('obj2'))])
add('clarifyBoundary','interruption',[alpha,beta,placeholder(link('from')),geo,placeholder(complete('obj2'))])
add('prior','byFocus',[alpha,beta,t('red',set('obj2','red'))])
add('prior','bySelection',[alpha,beta,placeholder(op('draw-select',{target:'obj1'})),t('red',set('obj1','red'))])
add('prior','afterKnowledge',[alpha,beta,geo,t('red',set('obj2','red'))])
add('prior','afterProfile',[alpha,beta,begin,t('red',set('obj2','red'))])
add('prior','missing',[t('red',set('obj1','red'))])
add('prior','deleted',[alpha,placeholder(op('draw-delete',{target:'obj1'})),t('red',set('obj1','red'))])
add('refusal','scope',[placeholder(op('dialog-reply',{choice:'speech.scope',source:'user'}))])
add('refusal','stopAlone',[placeholder()])
add('refusal','cancel',[alpha,beta,placeholder(link('to')),placeholder(cancel)])
add('profileBoundary','repeatScore',[placeholder(baseScore,baseScore)])
add('profileBoundary','multiAxis',[placeholder(baseScore,score('infer','team',2),ask())])
add('profileBoundary','repeatAsk',[placeholder(ask(),ask())])
add('profileBoundary','invalidQuestion',[placeholder(close('answered','profile.question.1.0'))])
add('profileBoundary','doubleClose',[begin,end,placeholder(close('answered','profile.question.1.0'))])
add('profileBoundary','doubleRetract',[...known,placeholder(retract()),placeholder(retract('profile.observation.2.1'))])
add('profileBoundary','staleEvidence',[placeholder(score('observe','lead',1)),
  placeholder(op('profile-observe',{axis:'axis.team',score:'score.1',source:'source.1.u0.x0'}))])
add('profileBoundary','unknownObservation',[placeholder(retract('profile.observation.1.0'))])
add('profileBoundary','blankInfer',[placeholder(baseScore,ask())])
add('profileBoundary','declineAndScore',[begin,placeholder(close('declined'),baseScore,ask())])
assert.equal(new Set(plans.map(p=>p.id)).size,plans.length)
const file=join(folder,'probes.jsonl')
const data=plans.map(p=>JSON.stringify(p)).join('\n')+'\n'
if(check)assert.equal(digest(await readFile(file)),digest(data))
else await writeFile(file,data,{flag:'wx'})
const {run,close:stop}=await suite()
try{
  const rows=[],summary={}
  for(const plan of plans){
    const doc=await run(plan)
    const b=summary[plan.parent]??={plans:0,committed:0,noBadPointer:0,spokenAndAddressable:0,errors:{}}
    b.plans++
    if(doc.committed)b.committed++
    if(doc.reachable)b.noBadPointer++
    if(doc.accepted)b.spokenAndAddressable++
    if(doc.failure){
      const key=doc.failure.stage+' '+doc.failure.error.split('\n')[0].slice(0,150)
      b.errors[key]=(b.errors[key]??0)+1
    }
    const {accepted,...rest}=doc
    rows.push(JSON.stringify({...rest,split:'audit',typedAndSpoken:accepted}))
    if(rows.length%250===0)console.log('probes',rows.length)
  }
  const path=join(folder,'receipts.jsonl.gz')
  const report=join(folder,'audit.json')
  const body=rows.join('\n')+'\n'
  const result={product:hash(contract),source:digest(data),uncompressed:digest(body),rows:rows.length,summary}
  if(check){
    assert.deepEqual(result,await read(report))
    assert.equal(digest(gunzipSync(await readFile(path))),digest(body))
  }else{
    await writeFile(path,gzipSync(body,{level:6}),{flag:'wx'})
    await put(report,result)
  }
  console.log('mechanical',check?'verified':'written',plans.length,hash(result))
}finally{await stop()}
