// facts-followup.mjs OUT_DIR: generate chunker-mode knowledge rows for:
//  1) "What is {Capital}?" -> kb.capital (in), contrasted with "Where is {City}?" -> kb.country (out)
//  2) 2-turn anaphoric follow-ups after Turn 1 sets s.knowledgeFocus (so draw.history.last has [source:field]
//     and tool.knowledge-find resolves "it" / "its" / "there" to the previous turn's entity)
//  3) Meta-topic checks ("We were talking about {X}, right?") -> tool.dialog-reply(speech.repair)
// Uses ONLY knowledge163/terms.json (which already excludes Paris and Rome).
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {openModel} from '../../../models/common/release.mjs'
import {withCourtesy} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {execution,encoder} from '../execution.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {digest,rng,shuffled} from '../backward31/core.mjs'
import {loadChunker} from '../../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../../models/common/chunker-reading.mjs'
import {serialize} from '../../../wireVMTools/common/wires.mjs'

const outDir=process.argv[2]??'runs/v43/know2'
mkdirSync(outDir,{recursive:true})
const weights=process.env.WEBMEET_CHUNKER??'models/textVSA/weights/chunker-i8.sc.gz'
const wasm=readFileSync(new URL('../../../models/common/assets/kernels.wasm',import.meta.url))
const chunker=await loadChunker(readFileSync(weights),{wasm})

const terms=JSON.parse(readFileSync('../sop-llm-dataset/datasets/common/simulation/batches/knowledge163/terms.json','utf8'))
const names=readFileSync('../sop-llm-dataset/datasets/common/simulation/batches/starts162/names.jsonl','utf8').trim().split('\n').map(l=>JSON.parse(l).labels).flat()
const capitals=terms.capital.filter(x=>!/^(paris|rome)$/i.test(x))
const cities=terms.city.filter(x=>!/^(paris|rome)$/i.test(x))
const countries=terms.country
const animals=terms.animal
const userNames=['Alex','Dana','Mina','Oskar','Toma','Priya','Nora','Ben','Kari','Sora','Felix','Vera','Aron','Iris']

const {runtime}=await openModel('wireVSS',{weights:false,tools:withCourtesy,observer:'typed'})
const run=execution(20)
Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,composeKnowledge:true,syntacticChunker:true},run.host,{extensions:true,setTargets:run.setTargets})
const bank=[...policyConfig.bank]
const active=await policy(runtime,'frozen',bank)
encoder(run,active.lib.config)

const low=s=>String(s??'').toLowerCase()
const readMsg=say=>{
  const reading=messageReading(say,chunker.read(say))
  if(reading.length!==1)throw Error('multi-part')
  const rows=reading[0]
  return {
    rows,
    syntax:rows.map(serialize).join('\n'),
    sourceOrder:rows.sourceOrder,
    chunks:rows.chunks
  }
}
const findVal=(tx,text)=>tx.inputWires.find(w=>w.type==='vm.value'&&low(get(w,'text'))===low(text))?.id

async function runRow(id,kind,state,say,plan,extra={}){
  const r=readMsg(say)
  const tx=request(active,state,[r.rows])
  const expectedStart=digest([tx.enc.features,tx.enc.handles])
  const expectedInput=digest([tx.enc.features])
  const calls=[],targets=[]
  const queue=plan(tx)
  if(!queue)return null
  let step=0
  const res=await tx.predict({begin:()=>enc=>{
    const c=typeof queue[step]==='function'?queue[step](enc,tx):queue[step]
    step++
    targets.push(wireTarget(active.lib.config,enc,c??null))
    if(c)calls.push(c)
    return c??null
  }})
  if(res.error||res.partial||res.interrupted||res.receipts?.some(t=>t.issue))return null
  const row={
    parent:'know2-'+id,writer:'script',split:'train',say,kind,id:'know2-'+id,history:[],
    syntax:r.syntax,sourceOrder:r.sourceOrder,chunks:r.chunks,
    scene:state.scene,focus:state.focus,mentions:state.mentions??[],
    ...(state.last?{last:state.last}:{}),
    ...(state.knowledgeFocus?{knowledgeFocus:state.knowledgeFocus}:{}),
    ...(state.world||state.index?{memory:{...(state.world?{world:state.world,names:state.names}:{}),index:state.index}}:{}),
    composeKnowledge:true,expectedStart,expectedInput,calls,
    reply:res.response??'',replySyntax:'',
    after:res.session.scene,afterDigest:digest(res.session.scene),afterFocus:res.session.focus,targets,
    ...extra
  }
  return {row,session:res.session}
}

const lanes=4,buckets=Array.from({length:lanes},()=>[])
let total=0,skipped=0
const emit=(idx,row)=>{buckets[idx%lanes].push(JSON.stringify(row));total++}

const boardFor=(key,avoid)=>{
  const r=rng(key)
  if(r(3)===0)return start(initial([]))
  const pick=shuffled(names,r).filter(l=>!low(avoid).includes(low(l))).slice(0,1+r(4))
  return start(initial([...new Map(pick.map(l=>[low(l),[l,'grey']])).values()]))
}

const whatCapTemplates=[
  'What is {X}?',
  'what is {X}?',
  'Tell me what {X} is.',
  'What is {X} the capital of?',
  'Which country is {X} the capital of?',
  'What country has {X} as its capital?',
]
const whereCityTemplates=[
  'Where is {X}?',
  'where is {X}?',
  'Which country is {X} in?',
  'What country is {X} located in?',
  'In what country is {X}?',
]
const followNotWhere=[
  'not where, but what it is ?',
  'not where, what is it?',
  'I meant what it is, not where.',
  'No, what is it?',
  'Not where it is, what is it?',
  'what is it the capital of?',
  'which country is it the capital of?',
]
const followWhere=[
  'and where is it?',
  'Where is it?',
  'which country is it in?',
]
const followPop=[
  'how many people live there?',
  'and its population?',
  'What is its population?',
  'what is the population there?',
]
const animalFollow=[
  ['what does it eat?', 'kb.eats', 'direction.out', 'it'],
  ['and what does it eat?', 'kb.eats', 'direction.out', 'it'],
  ['where does it live?', 'kb.habitat', 'direction.value', 'it'],
  ['what is its habitat?', 'kb.habitat', 'direction.value', 'its'],
  ['how many legs does it have?', 'kb.legs', 'direction.value', 'it'],
  ['what sound does it make?', 'kb.sound', 'direction.value', 'it'],
  ['what is its baby called?', 'kb.baby', 'direction.value', 'its'],
]
const metaTemplates=[
  'We were talking about {X}, right?',
  'How {U}? We were talking about {X}, right?',
  'Wait, we were talking about {X}, right?',
  'Not {U}, we were talking about {X}.',
  'I asked about {X}, right?',
]

const R=rng('know2-main')
// 1. Capital "What is X?" -> kb.capital (in), plus Turn 2 after kb.country (out) -> "not where, but what it is ?"
for(let i=0;i<capitals.length;i++){
  const cap=capitals[i]
  for(let k=0;k<4;k++){
    const st=boardFor(`cap-${i}-${k}`,cap)
    const say=whatCapTemplates[(i+k)%whatCapTemplates.length].replace('{X}',cap)
    const res=await runRow(`cap-${i}-${k}`,'fact-capital-in',st,say,tx=>{
      const q=findVal(tx,cap);if(!q)return null
      return [{type:'tool.knowledge-find',args:{query:q,source:'knowledge.places'}},{type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.capital',direction:'direction.in'}}]
    })
    if(res)emit(total,res.row);else skipped++
  }
  // 2-turn: Turn 1 "Where is X?" (country.out) -> Turn 2 "not where, but what it is ?" (capital.in on "it")
  for(let k=0;k<4;k++){
    const st=boardFor(`capf-${i}-${k}`,cap)
    const t1=await runRow(`capf-${i}-${k}-t1`,'fact-country',st,`Where is ${cap}?`,tx=>{
      const q=findVal(tx,cap);if(!q)return null
      return [{type:'tool.knowledge-find',args:{query:q,source:'knowledge.places'}},{type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.country',direction:'direction.out'}}]
    })
    if(!t1){skipped++;continue}
    emit(total,t1.row)
    const fSay=followNotWhere[(i+k)%followNotWhere.length]
    const t2=await runRow(`capf-${i}-${k}-t2`,'fact-followup-capital-in',t1.session,fSay,tx=>{
      const q=findVal(tx,'it');if(!q)return null
      return [{type:'tool.knowledge-find',args:{query:q,source:'knowledge.places'}},{type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.capital',direction:'direction.in'}}]
    })
    if(t2)emit(total,t2.row);else skipped++

    // Meta-topic check (optionally with stored user name)
    if(k<2){
      const uname=userNames[(i+k)%userNames.length]
      let mst=t1.session
      if(k===0){
        const umsg=`My name is ${uname}.`
        const uread=readMsg(umsg)
        const utx=request(active,mst,[uread.rows])
        const uq=findVal(utx,uname)
        if(uq){
          const ures=await utx.predict({begin:()=>{let s=0;return ()=>s++===0?{type:'tool.frame-set',args:{subject:'party.user',field:'field.name',act:'act.write',value:uq}}:null}})
          if(!ures.error)mst={...ures.session,knowledgeFocus:t1.session.knowledgeFocus}
        }
      }
      const mSay=metaTemplates[(i+k)%metaTemplates.length].replace('{X}',cap).replace('{U}',uname)
      const mt=await runRow(`capm-${i}-${k}`,'fact-meta-repair',mst,mSay,()=>[{type:'tool.dialog-reply',args:{choice:'speech.repair',source:'user'}}])
      if(mt)emit(total,mt.row);else skipped++
    }
  }
}

// 2. Cities "Where is X?" -> kb.country (out) for contrast
for(let i=0;i<Math.min(180,cities.length);i++){
  const city=cities[i]
  const st=boardFor(`city-${i}`,city)
  const say=whereCityTemplates[i%whereCityTemplates.length].replace('{X}',city)
  const res=await runRow(`city-${i}`,'fact-country',st,say,tx=>{
    const q=findVal(tx,city);if(!q)return null
    return [{type:'tool.knowledge-find',args:{query:q,source:'knowledge.places'}},{type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.country',direction:'direction.out'}}]
  })
  if(res)emit(total,res.row);else skipped++
}

// 3. Countries: Turn 1 capital -> Turn 2 population ("there"/"its")
for(let i=0;i<countries.length;i++){
  const co=countries[i]
  for(let k=0;k<2;k++){
    const st=boardFor(`co-${i}-${k}`,co)
    const t1=await runRow(`co-${i}-${k}-t1`,'fact-capital',st,`What is the capital of ${co}?`,tx=>{
      const q=findVal(tx,co);if(!q)return null
      return [{type:'tool.knowledge-find',args:{query:q,source:'knowledge.places'}},{type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.capital',direction:'direction.out'}}]
    })
    if(!t1){skipped++;continue}
    emit(total,t1.row)
    const pSay=followPop[(i+k)%followPop.length]
    const pronoun=pSay.includes('there')?'there':'its'
    const t2=await runRow(`co-${i}-${k}-t2`,'fact-followup-pop',t1.session,pSay,tx=>{
      const q=findVal(tx,pronoun);if(!q)return null
      return [{type:'tool.knowledge-find',args:{query:q,source:'knowledge.places'}},{type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.population',direction:'direction.value'}}]
    })
    if(t2)emit(total,t2.row);else skipped++
  }
}

// 4. Animals: Turn 1 legs/eats/habitat -> Turn 2 anaphoric follow-up
for(let i=0;i<animals.length;i++){
  const an=animals[i]
  for(let k=0;k<3;k++){
    const st=boardFor(`an-${i}-${k}`,an)
    const t1=await runRow(`an-${i}-${k}-t1`,'fact-legs',st,`How many legs does a ${an} have?`,tx=>{
      const q=findVal(tx,an);if(!q)return null
      return [{type:'tool.knowledge-find',args:{query:q,source:'knowledge.general'}},{type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.legs',direction:'direction.value'}}]
    })
    if(!t1){skipped++;continue}
    emit(total,t1.row)
    const [fSay,fField,fDir,fPro]=animalFollow[(i+k)%animalFollow.length]
    const t2=await runRow(`an-${i}-${k}-t2`,'fact-followup-animal',t1.session,fSay,tx=>{
      const q=findVal(tx,fPro);if(!q)return null
      return [{type:'tool.knowledge-find',args:{query:q,source:'knowledge.general'}},{type:'tool.knowledge-get',args:{batch:'batch.t1',field:fField,direction:fDir}}]
    })
    if(t2)emit(total,t2.row);else skipped++
  }
}

for(let l=0;l<lanes;l++)writeFileSync(join(outDir,`rows-${l}.jsonl`),buckets[l].join('\n')+'\n')
console.log(JSON.stringify({total,skipped,lanes}))
await runtime.lib.close()
process.exit(0)
