// facts.mjs AUTHORED.jsonl TERMS.json NAMES.jsonl OUT.jsonl COPIES LANE LANES: training rows for questions of fact.
// No fit since 23 December had met one: 0 of 844,934 rows of the model of 26 December call the knowledge tool, and the
// page answered "Hmm, okay." (owner, 26 December, 12:00). Each line of AUTHORED is a question with what it asks:
//   {id,text,kind}            {X}, {XS} stand for a thing of TERMS, another one in each copy
//   {id,text,kind,term}       the thing is named in the text; two copies, on two boards
// kind is a field of the tool, `about` a thing in general, or `unknown`, a thing the tool has no record of.
// The calls are carried out by the real tool on a board with other nodes, or on an empty one. For `about` the fields
// taught are those that the lookup returned, in its order, so the policy asks for what it was shown. A thing without a
// record is looked up and nothing more: the reply then says that there is no answer.
//   --terms OUT.json QUESTIONS.jsonl LANE LANES   writes a share of TERMS: the countries, cities and animals the tool has records of
import {readFileSync,appendFileSync,writeFileSync} from 'node:fs'
import {openModel} from '../../../models/common/release.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {aligned,readReply,close} from '../contrasts74/reader.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {execution,encoder} from '../execution.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {withInitialQuestion} from '../connections86/context.mjs'
import {digest,rng,shuffled} from '../backward31/core.mjs'

const low=s=>String(s??'').toLowerCase(),load=p=>readFileSync(p,'utf8').trim().split('\n').map(JSON.parse)
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'}),run=execution(Number(process.env.WEBMEET_EXECUTION))
Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,composeKnowledge:true},run.host)
if(run.extensions)runtime.host.extensions=true
if(run.setTargets)runtime.host.setTargets=run.setTargets
Object.assign(runtime,{inputCondition:'input4',readReply})
const bank=[...policyConfig.bank],active=await policy(runtime,'frozen',bank)
encoder(run,runtime.host,active.lib.config)
// Which records and which side of a field each question asks for.
const fields={capital:['places','capital','out'],'capital-of':['places','capital','in'],population:['places','population','value'],country:['places','country','out'],
  next:['basics','next','out'],legs:['general','legs','value'],eats:['general','eats','out'],habitat:['general','habitat','value'],sound:['general','sound','value'],baby:['general','baby','value']}
const side=Object.fromEntries(Object.values(fields).filter(f=>f[2]!=='in').map(([,k,d])=>['kb.'+k,d]))
const things={capital:'country',population:'country','capital-of':'capital',country:'city',legs:'animal',eats:'animal',habitat:'animal',sound:'animal',baby:'animal'}
async function records(term,source){
  const x=await aligned('Tell me about '+term+'.'),tx=request(active,start(initial([])),sentences(x.syntax,x.sourceOrder))
  const v=tx.inputWires.filter(w=>w.type==='vm.value').find(w=>low(get(w,'text'))===low(term))
  if(!v)return []
  await tx.step({type:'tool.knowledge-find',args:{query:v.id,source:'knowledge.'+source}})
  return tx.observations.filter(w=>w.type==='knowledge.fact')
}
if(process.argv[2]==='--terms'){
  const [,,,out,from,lane=0,lanes=1]=process.argv,mine=set=>[...set].filter((_,i)=>i%lanes===+lane),said={places:new Set(),general:new Set()}
  for(const {actions} of load(from))for(let i=0;i+1<actions.length;i+=2)
    if(actions[i+1][1]!=='general')said[['population','capital','continent'].includes(actions[i+1][1])?'places':'general'].add(actions[i][1])
  const T={country:new Set(),city:new Set(),capital:new Set(),animal:new Set()}
  for(const term of mine(said.places))for(const w of await records(term,'places')){
    if(get(w,'field')==='kb.population'&&low(get(w,'subject'))===low(term))T.country.add(get(w,'subject'))
    if(get(w,'field')==='kb.capital'&&low(get(w,'subject'))===low(term))T.capital.add(all(w,'value')[0])
    if(get(w,'field')==='kb.country')T.city.add(get(w,'subject'))
  }
  for(const term of mine(said.general))for(const w of await records(term,'general'))if(get(w,'field')==='kb.legs')T.animal.add(get(w,'subject'))
  writeFileSync(out,JSON.stringify(Object.fromEntries(Object.entries(T).map(([k,v])=>[k,[...v].filter(x=>/^[A-Za-z][A-Za-z ]*$/.test(x)).sort()])))+'\n')
  console.log(Object.entries(T).map(([k,v])=>k+' '+v.size).join(', '))
}else{
  const [,,authored,termsFile,namesFile,out,copies,lane,lanes]=process.argv,terms=JSON.parse(readFileSync(termsFile)),names=load(namesFile).flatMap(f=>f.labels)
  const counts={};let n=0
  const irregular={sheep:'sheep',fish:'fish',deer:'deer',mouse:'mice',goose:'geese',wolf:'wolves',calf:'calves',octopus:'octopuses',ox:'oxen',moose:'moose',bison:'bison',squid:'squid'}
  const plural=s=>irregular[s]??(/(s|sh|ch|x)$/.test(s)?s+'es':/[^aeiou]y$/.test(s)?s.slice(0,-1)+'ies':s+'s')
  const items=load(authored).filter((_,i)=>i%lanes===+lane)
  for(const item of items)for(let k=0;k<(item.term?2:copies);k++){
    const key=item.id+'/'+k,r=rng(key),pick=a=>a[r(a.length)]
    const kind=item.kind,thing=item.thing??things[kind],term=item.term??pick(terms[thing]),shown=item.text.includes('{XS}')?plural(term):term
    const say=item.text.replaceAll('{XS}',plural(term)).replaceAll('{X}',term).replace(/^[a-z]/,c=>/^\{X/.test(item.text)?c.toUpperCase():c)
    try{
      const x=await aligned(say)
      // Other nodes on the board in two copies of three. A node of that name would be asked about, not the record.
      const labels=shuffled(names,rng(key+'/board')).filter(l=>!low(say).includes(low(l))&&!low(l).includes(low(term))).slice(0,k%3?1+r(7):0)
      let state=start(initial([...new Map(labels.map(l=>[low(l),[l,'grey']])).values()])),context={}
      bank.splice(0,bank.length,...policyConfig.bank)
      if(r(3)===0){
        const axis=pick(policyConfig.bank).id,{prompt,syntax}=policyConfig.questions.readings.find(v=>v.id===axis)
        bank.splice(0,bank.length,...policyConfig.bank.filter(b=>b.id===axis),...policyConfig.bank.filter(b=>b.id!==axis))
        state=withInitialQuestion(active,state,{axis,prompt,syntax});context={opening:'assistant',openingAxis:axis,initialQuestion:{axis,prompt,syntax}}
      }
      const tx=request(active,state,sentences(x.syntax,x.sourceOrder)),values=tx.inputWires.filter(w=>w.type==='vm.value')
      const query=values.find(w=>low(get(w,'text'))===low(shown))?.id
      if(!query)throw Error('SKIP the thing is not offered')
      const calls=[],targets=[]
      const source='knowledge.'+(kind==='about'?thing==='animal'?'general':'places':kind==='unknown'?'general':fields[kind][0])
      const expectedInput=digest([tx.enc.features])
      let queue=[()=>({type:'tool.knowledge-find',args:{query,source}})]
      const read=enc=>{
        const facts=tx.observations.filter(w=>w.type==='knowledge.fact'),batch=tx.observations.find(w=>w.type==='knowledge.batch')
        const matched=get(batch,'matched'),call=(f,d)=>()=>({type:'tool.knowledge-get',args:{batch:batch.id,field:f,direction:'direction.'+d}})
        if(kind==='unknown'){if(facts.length)throw Error('SKIP the tool has a record');return []}
        if(kind!=='about'){const [,f,d]=fields[kind];return [call('kb.'+f,d)]}
        const own=[...new Set(facts.filter(w=>low(get(w,'subject'))===low(matched)).map(w=>get(w,'field')))].filter(f=>side[f])
        if(!own.length)throw Error('SKIP no record')
        return own.slice(0,3).map(f=>call(f,side[f]))
      }
      const res=await tx.predict({begin:()=>enc=>{
        if(calls.length===1&&calls[0].type==='tool.knowledge-find')queue=read(enc)
        const call=queue.shift()?.()??null
        targets.push(wireTarget(active.lib.config,enc,call));if(call)calls.push(call)
        return call
      }})
      if(kind!=='unknown'&&(res.error||res.partial||res.interrupted||res.receipts?.some(t=>t.issue)))throw Error('SKIP '+String(res.error??res.receipts?.find(t=>t.issue)?.issue).slice(0,60))
      const done=await active.remember(res),after=done.session
      const row={parent:'knowledge163-'+item.id,writer:item.writer,split:'train',say,kind:'fact-'+kind,id:'knowledge163-'+item.id+'-'+k,history:[],syntax:x.syntax,sourceOrder:x.sourceOrder,scene:state.scene,focus:state.focus,
        mentions:state.mentions??[],composeKnowledge:true,...context,expectedInput,calls,reply:done.presentation.text,replySyntax:done.replySyntax,after:after.scene,afterDigest:digest(after.scene),afterFocus:after.focus,targets}
      appendFileSync(out,JSON.stringify(row)+'\n');n++;counts[kind]=(counts[kind]??0)+1
    }catch(e){
      const why=/^SKIP|Rejected reading|unread/i.test(e.message)?e.message.slice(0,70):null
      if(!why)throw Error(key+' '+say+'\n'+e.stack)
      counts[why]=(counts[why]??0)+1
    }
  }
  console.log(JSON.stringify({rows:n,counts}))
}
await runtime.lib.close();await close();process.exit(0)
