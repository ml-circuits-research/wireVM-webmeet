// pack-talk.mjs: encode smallTalk JSONL conversations into textVSA wire arrays + words.jsonl
// using syntacticChunker (no syntax reader). Driven by pack-talk.py.
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {open} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {createInterface} from 'node:readline'
import {resolve,join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import {loadChunker} from '../../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {lemmatiseWord} from '../../../models/common/assets/nlu/morph.mjs'
import {sentenceReadings} from '../../../models/common/chunker-reading.mjs'
import {normalizeTerm} from '../../../wireVMTools/common/knowledge-context.mjs'
import {emptyWorld,view as worldView} from '../../../wireVMTools/profiling/facts.mjs'
import reportBook from '../../../wireVMTools/profiling/report-book.mjs'
import {PLURAL_KNOWLEDGE_REFS} from '../../../wireVMTools/misc/reasoning/explain.mjs'
import {
  drawnValues,talkMenu,talkInputWires,encodeTalkTurn,encodeTalkReading,findLiteralWire,talkCallWires,talkTarget,normalizeTalkCall,
  computeTalkStepOutcome,isStatedInDeclarativeSentence,
  isReasonOp,isKnowledgeOp,knowledgeSources,knowledgeFields,knowledgeDirections,
  reasonRels,reasonModalities,reasonWeights,reasonScopes,reasonKbDomains,reasonOps,reasonOutputs,reasonCalcOps
} from '../../../models/textVSA/smalltalk.mjs'
import {ensureReasonState,applyReasonAssert,applyReasonScope,applyReasonKb} from '../../../wireVMTools/misc/reasoning/solver.mjs'
import {loadCommonsense,setDefaultCommonsense} from '../../../wireVMTools/misc/reasoning/commonsense.mjs'
import {buildWorkingMemory} from '../../../wireVMTools/common/working-memory/index.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {applyTurnBefore} from './talk-before.mjs'
import {encoder} from '../../context/encode.mjs'

const args=process.argv.slice(2)
const opt=(flag,fallback)=>{const i=args.indexOf(flag);return i>=0?args[i+1]:fallback}
const boolFlag=(flag,fallback=false)=>{
  const i=args.indexOf(flag)
  if(i<0)return fallback
  const next=args[i+1]
  if(next===undefined||next.startsWith('--'))return true
  return next==='true'||next==='1'
}
const root=resolve(import.meta.dirname,'../../..')
const labelsPath=resolve(opt('--labels',resolve(root,'../sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json')))
const chunkerPath=resolve(opt('--chunker',resolve(root,'models/textVSA/weights/chunker-i8.sc.gz')))
const csPath=resolve(opt('--commonsense',resolve(root,'models/textVSA/weights/commonsense.json.gz')))
const axesPath=resolve(opt('--axes',resolve(root,'../sop-llm-dataset/worlds/profiling/discovery/axes.json')))
const catalogDir=resolve(opt('--catalog-dir',resolve(root,'../sop-llm-dataset/worlds/common/catalog')))
const auditPath=resolve(opt('--audit'))
const wordsPath=resolve(opt('--words'))
const turnInvariant=boolFlag('--turn-invariant',false)
const perSentence=boolFlag('--per-sentence',false)
const inferredSummary=boolFlag('--inferred-summary',false)

const labels=JSON.parse(readFileSync(labelsPath,'utf8'))
const axes=JSON.parse(readFileSync(axesPath,'utf8'))
const wasm=readFileSync(resolve(root,'models/common/assets/kernels.wasm'))
const chunker=await loadChunker(readFileSync(chunkerPath),{wasm})
const cs=await loadCommonsense(readFileSync(csPath))
setDefaultCommonsense(cs)
const config=await talkMenu(labels,axes,{inferredSummary})
const codec=encoder({lib:{config}})

// Real SQLite catalog.json validator & workingMemory KB provider for parity with Live Chat.
function openCatalogFinder(dir){
  const catPath=join(dir,'catalog.json')
  if(!existsSync(catPath))return {lookup:()=>({total:0,matched:''}),provider:null,close(){}}
  const catalog=JSON.parse(readFileSync(catPath,'utf8'))
  const labelMap=new Map()
  for(const [domain,form,lemma,id] of (catalog.labels??[])){
    const key=JSON.stringify([domain,form])
    if(!labelMap.has(key))labelMap.set(key,new Map())
    labelMap.get(key).set(lemma,id)
  }
  const tmp=mkdtempSync(join(tmpdir(),'wvm-pack-kb-'))
  const dbs=new Map(),stmts=new Map(),memo=new Map()
  const getDb=file=>{
    if(dbs.has(file))return dbs.get(file)
    const dst=join(tmp,file.replaceAll('/','_').replace(/\.gz$/,''))
    const raw=file.endsWith('.gz')?gunzipSync(readFileSync(join(dir,file))):readFileSync(join(dir,file))
    writeFileSync(dst,raw)
    const db=new DatabaseSync(dst,{readOnly:true})
    dbs.set(file,db)
    stmts.set(file,db.prepare('SELECT min(t.priority) AS p, count(DISTINCT f.id) AS cnt FROM term t JOIN fact f ON t.hit=f.rowid WHERE t.key=?'))
    return db
  }
  function lookup(rawQuery,sourceId){
    const domain=String(sourceId??'').startsWith('knowledge.')?String(sourceId).slice(10):String(sourceId??'')
    const cleanRaw=String(rawQuery??'').replace(/^literal\./,'').replace(/_20/g,' ').trim()
    const term=normalizeTerm(cleanRaw)
    if(!term||!domain||!Array.isArray(catalog.domains?.[domain]))return {total:0,matched:''}
    const cacheKey=domain+'|'+term
    if(memo.has(cacheKey))return memo.get(cacheKey)
    const forms=[...new Set([term,...lemmatiseWord(term).map(normalizeTerm)])]
    const variants=new Map(forms.map(f=>[f,'']))
    const declared=labelMap.get(JSON.stringify([domain,term]))
    if(declared?.size===1)for(const [form,id] of declared)if(!variants.has(form))variants.set(form,id)
    let best=Infinity,matched='',bestCount=0
    const countsByForm=new Map()
    for(const item of catalog.domains[domain]){
      if(!existsSync(join(dir,item.file)))continue
      getDb(item.file)
      const st=stmts.get(item.file)
      for(const [form] of variants){
        if(!form)continue
        const row=st.get(form)
        const cnt=Number(row?.cnt??0)
        if(!cnt)continue
        countsByForm.set(form,(countsByForm.get(form)??0)+cnt)
        const rank=Number(row.p)
        if(rank<best||rank===best&&forms.indexOf(form)>=0&&(forms.indexOf(matched)<0||forms.indexOf(form)<forms.indexOf(matched))){
          best=rank;matched=form
        }
      }
    }
    bestCount=matched?(countsByForm.get(matched)??0):0
    const res={total:Math.min(bestCount,catalog.maxFacts??bestCount),matched:bestCount>0?matched:''}
    memo.set(cacheKey,res)
    return res
  }
  const provider={
    domains:Object.keys(catalog.domains??{}),
    lemmatiseWord,
    async queryDomain(domain,sql,params=[],shardIndex=null){
      const items=catalog.domains?.[domain]
      if(!items?.length)return []
      const slice=shardIndex===null?items:(items[shardIndex]?[items[shardIndex]]:[])
      const out=[]
      for(const item of slice){
        if(!existsSync(join(dir,item.file)))continue
        out.push(...getDb(item.file).prepare(sql).all(...params))
      }
      return out
    }
  }
  return {
    lookup,
    provider,
    close(){
      for(const db of dbs.values())try{db.close()}catch{}
      dbs.clear();stmts.clear()
      try{rmSync(tmp,{recursive:true,force:true})}catch{}
    }
  }
}
const catalogFinder=openCatalogFinder(catalogDir)
const wmRuntime=inferredSummary?{
  commonsense:cs,
  host:{groundedContext:true,kbProvider:catalogFinder.provider},
  lib:{knowledgeProvider:catalogFinder.provider,lemmatiseWord}
}:null
const baseEmptyScene=start(initial([]),'').scene

const validActs=new Set(config.labels.act)
const validTopics=new Set(config.labels.topic)
const validTones=new Set(config.labels.tone)
const validMoves=new Set(config.labels.move)
const validFields=new Set(config.labels.field)
const validKinds=new Set(config.labels.kind)
const validAxes=new Set(config.axes.map(a=>a.id))
const validScores=new Set([1,2,3,4,5])
const validReasonRels=new Set(reasonRels)
const validReasonMods=new Set(reasonModalities)
const validReasonWts=new Set(reasonWeights)
const validReasonScopes=new Set(reasonScopes)
const validReasonKb=new Set(reasonKbDomains)
const validReasonOps=new Set(reasonOps)
const validReasonOuts=new Set(reasonOutputs)
const validReasonCalcOps=new Set(reasonCalcOps)
const validKbSources=new Set(knowledgeSources)
const validKbFields=new Set(knowledgeFields)
const validKbDirs=new Set(knowledgeDirections)

const stripPref=(v,p)=>{const s=String(v??'');return s.startsWith(p)?s.slice(p.length):s}

function resolveReasonCalls(rawCalls,wires,reasonState){
  const out=[]
  let rs=ensureReasonState({reason:reasonState})
  let lastVerdictId=null
  const optSlots=config.optional??{}
  for(const [idx,rc] of rawCalls.entries()){
    if(!rc||!isReasonOp(rc.type))continue
    const a=rc.args??{}
    const args={}
    const lit=v=>{
      if(v==null||v==='')return null
      const s=String(v)
      if(wires.some(w=>w.id===s&&w.type==='vm.value'))return s
      const found=findLiteralWire(wires,s)
      return found?found.id:undefined
    }
    const wireText=id=>{
      if(!id)return ''
      const w=wires.find(x=>x.id===id&&x.type==='vm.value')
      return w?String(w.slots?.find(sl=>sl[0]==='text')?.[2]??''):String(id)
    }
    if(rc.type==='tool.reason-assert'){
      const rel=stripPref(a.rel,'rel.'),pol=stripPref(a.polarity,'mod.'),wt=stripPref(a.weight,'wt.')
      if(!validReasonRels.has(rel)||!validReasonMods.has(pol)||!validReasonWts.has(wt))return {error:'invalidLabel'}
      const s=lit(a.subject),o=lit(a.object)
      if(!s||!o)return {error:'missingText'}
      args.rel='rel.'+rel;args.polarity='mod.'+pol;args.weight='wt.'+wt;args.subject=s;args.object=o
      let propText=''
      if(a.prop!=null&&a.prop!==''){
        const pr=lit(a.prop);if(!pr)return {error:'missingText'};args.prop=pr;propText=wireText(pr)
      }
      const subjText=wireText(s),objText=wireText(o)
      const isPronoun=reportBook.knowledgeRef.includes(subjText.trim().toLowerCase())
      rs=applyReasonAssert(rs,{rel:args.rel,polarity:args.polarity,weight:args.weight,subject:subjText,object:objText,...(propText?{prop:propText}:{})},{cs}).reason
      if(subjText&&!isPronoun)rs={...rs,lastSubject:subjText}
    }else if(rc.type==='tool.reason-scope'){
      const mode=stripPref(a.mode,'scope.')
      if(!validReasonScopes.has(mode))return {error:'invalidLabel'}
      args.mode='scope.'+mode
      if(a.agent!=null&&a.agent!==''){
        const ag=lit(a.agent);if(!ag)return {error:'missingText'};args.agent=ag
      }
      if(a.anchor!=null&&a.anchor!==''){
        const an=lit(a.anchor);if(!an)return {error:'missingText'};args.anchor=an
      }
      rs=applyReasonScope(rs,{mode:args.mode,agent:args.agent?wireText(args.agent):null,anchor:args.anchor?wireText(args.anchor):null})
    }else if(rc.type==='tool.reason-kb'){
      const domain=stripPref(a.domain,'kbdom.'),rel=stripPref(a.rel,'rel.')
      if(!validReasonKb.has(domain)||!validReasonRels.has(rel))return {error:'invalidLabel'}
      const s=lit(a.subject);if(!s)return {error:'missingText'}
      args.domain='kbdom.'+domain;args.subject=s;args.rel='rel.'+rel
      const subjText=wireText(s)
      rs=applyReasonKb(rs,{domain:args.domain,subject:subjText,rel:args.rel},{cs}).reason
      if(subjText&&!reportBook.knowledgeRef.includes(subjText.trim().toLowerCase()))rs={...rs,lastSubject:subjText}
    }else if(rc.type==='tool.reason-query'){
      const op=stripPref(a.op,'rop.'),rel=stripPref(a.rel,'rel.')
      if(!validReasonOps.has(op)||!validReasonRels.has(rel))return {error:'invalidLabel'}
      const s=lit(a.subject);if(!s)return {error:'missingText'}
      args.op='rop.'+op;args.rel='rel.'+rel;args.subject=s
      const subjText=wireText(s)
      if(subjText&&!reportBook.knowledgeRef.includes(subjText.trim().toLowerCase()))rs={...rs,lastSubject:subjText}
      if(a.object!=null&&a.object!==''){
        const o=lit(a.object);if(!o)return {error:'missingText'};args.object=o
      }else if(!optSlots['tool.reason-query']?.includes('object')){
        return {error:'missingText'}
      }
      if(a.prop!=null&&a.prop!==''){
        const pr=lit(a.prop);if(!pr)return {error:'missingText'};args.prop=pr
      }
      lastVerdictId='verdict.'+(idx+1)
    }else if(rc.type==='tool.reason-render'){
      const format=stripPref(a.format,'rout.')
      if(!validReasonOuts.has(format))return {error:'invalidLabel'}
      const rawV=a.verdict&&String(a.verdict).startsWith('verdict.')?String(a.verdict):null
      const vIdx=rawV?Number(rawV.slice(8)):NaN
      const validExplicit=Number.isInteger(vIdx)&&vIdx>=1&&vIdx<=idx&&rawCalls[vIdx-1]?.type==='tool.reason-query'
      const verdict=validExplicit?rawV:lastVerdictId
      if(!verdict)return {error:'invalidLabel'}
      args.format='rout.'+format;args.verdict=verdict
      if(a.focus!=null&&a.focus!==''){
        const fo=lit(a.focus);if(!fo)return {error:'missingText'};args.focus=fo
      }
    }else if(rc.type==='tool.reason-calc'){
      const op=stripPref(a.op,'calcop.')
      if(!validReasonCalcOps.has(op))return {error:'invalidLabel'}
      const av=lit(a.a),bv=lit(a.b)
      if(!av||!bv)return {error:'missingText'}
      args.op='calcop.'+op;args.a=av;args.b=bv
    }
    out.push({type:rc.type,args})
  }
  return {calls:out,nextReason:rs}
}

// Normalize either Goal 3 format {id, turns:[...]} or brief format {card, messages:[...]} / {id, segments:[...]}.
function normalizeConversation(row){
  if(row.skip)return {id:String(row.id??row.card??''),turns:[],skipped:true}
  if(Array.isArray(row.turns))return {id:String(row.id),turns:row.turns}
  const convertMsg=m=>{
    const segs=Array.isArray(m.segments)?m.segments:[]
    const say=m.say??m.text??segs.map(s=>s.text).join('')
    const facts=Array.isArray(m.facts)?m.facts:segs.flatMap(s=>(s.facts??[]).map(f=>Array.isArray(f)?f:[f.field,f.value]))
    const traits=Array.isArray(m.traits)?m.traits:segs.flatMap(s=>(s.traits??[]).map(t=>Array.isArray(t)?t:[t.axis,t.score]))
    const sketch=m.sketch!==undefined?m.sketch:(segs.find(s=>s.sketch)?.sketch??null)
    const drawn=m.drawn??m.did??'nothing'
    return {say,facts,traits,sketch,drawn,act:m.act,topic:m.topic,tone:m.tone,move:m.move,field:m.field??null,
      kind:m.kind??null,about:m.about??null,known:m.known,assistantKnown:m.assistantKnown??null,knowledgeFocus:m.knowledgeFocus,
      mentionsBoardNode:Boolean(m.mentionsBoardNode),talk:m.talk,before:m.before,
      calls:m.calls??null,reason:m.reason??null,scene:m.scene??null}
  }
  if(Array.isArray(row.messages))return {id:String(row.id??row.card),turns:row.messages.map(convertMsg)}
  if(Array.isArray(row.segments)||typeof row.text==='string')return {id:String(row.id),turns:[convertMsg(row)]}
  return {id:String(row.id??''),turns:[]}
}

function seedKnown(session,known,subjectKey='user'){
  if(!known||typeof known!=='object')return session
  const journal=[...session.world.journal]
  for(const [field,val] of Object.entries(known)){
    if(val==null||!String(val).trim()||!validFields.has(field))continue
    const exists=journal.some(f=>f.subject===subjectKey&&f.field===field&&f.positive&&f.value===String(val))
    if(!exists)journal.push({subject:subjectKey,category:'person',field,value:String(val),turn:0,speaker:'user',positive:true})
  }
  return {...session,world:{...session.world,journal}}
}

function advanceSession(session,turn,{reasonAlreadyAdvanced=false,reading=null}={}){
  const journal=[...session.world.journal]
  const entities=[...(session.world.entities??[])]
  const ensureEntity=roleName=>{
    const r=String(roleName??'').trim().toLowerCase()
    if(!r)return 'user'
    const existing=entities.find(([,p,role])=>p==='user'&&role===r)
    if(existing)return existing[0]
    let n=entities.length+1
    while(entities.some(([id])=>id==='e'+n))n++
    const key='e'+n
    entities.push([key,'user',r])
    return key
  }
  const seenAdvFacts=new Set()
  for(const pair of (turn.facts??[])){
    const [field,value,role]=Array.isArray(pair)?pair:[pair?.field,pair?.value,pair?.role]
    if(validFields.has(field)&&typeof value==='string'&&value.trim()){
      const roleLow=String(role??'').trim().toLowerCase()
      const sk=roleLow?ensureEntity(roleLow):'user'
      const fk=`${sk}|${roleLow}|${field}|${value.trim().toLowerCase()}`
      if(seenAdvFacts.has(fk))continue
      seenAdvFacts.add(fk)
      journal.push({subject:sk,category:'person',field,value:value.trim(),turn:session.index,speaker:'user',positive:true})
    }
  }
  for(const fc of (Array.isArray(turn.calls)?turn.calls:[])){
    if(fc?.type==='tool.frame-set'&&fc.args?.subject&&fc.args?.field&&fc.args?.value){
      const baseSk=String(fc.args.subject).startsWith('party.')?String(fc.args.subject).slice(6):String(fc.args.subject)
      const roleLow=String(fc.args.role??'').trim().toLowerCase()
      const sk=roleLow?ensureEntity(roleLow):baseSk
      const fn=String(fc.args.field).startsWith('field.')?String(fc.args.field).slice(6):String(fc.args.field)
      const valStr=String(fc.args.value).trim()
      if(validFields.has(fn)&&valStr){
        const fk=`${sk}|${roleLow}|${fn}|${valStr.toLowerCase()}`
        if(seenAdvFacts.has(fk))continue
        seenAdvFacts.add(fk)
        journal.push({subject:sk,category:'person',field:fn,value:valStr,turn:session.index,speaker:'user',positive:true})
      }
    }
  }
  const drawn=turn.drawn??'nothing'
  const prev=session.talk??{}
  const sinceDraw=drawn==='changed'?0:(Number(prev.sinceDraw??0)|0)+1
  const nextIndex=session.index+2
  const askedField=turn.move==='ask'&&validFields.has(turn.field)?turn.field:null
  let kf=turn.knowledgeFocus!==undefined?turn.knowledgeFocus:(session.knowledgeFocus??null)
  let nextLastSubj=session.world?.reason?.lastSubject??null
  let lastFindValid=true
  for(const c of (Array.isArray(turn.calls)?turn.calls:[])){
    if(c?.type==='tool.knowledge-find'&&c.args?.query&&c.args?.source){
      const rawTerm=String(c.args.query).replace(/^literal\./,'').replace(/_20/g,' ').trim()
      const lowTerm=rawTerm.toLowerCase()
      const isAnaphor=reportBook.knowledgeRef.includes(lowTerm)||PLURAL_KNOWLEDGE_REFS.has(lowTerm)
      const queryTerm=isAnaphor&&kf?.term?String(kf.term):rawTerm
      const found=catalogFinder.lookup(queryTerm,String(c.args.source))
      if(found.total>0&&found.matched){
        kf={term:found.matched,source:String(c.args.source),field:null,direction:null,turn:session.index}
        lastFindValid=true
      }else{
        lastFindValid=false
      }
    }else if(c?.type==='tool.knowledge-get'&&kf&&lastFindValid){
      kf={...kf,field:c.args?.field??kf.field,direction:c.args?.direction??kf.direction,turn:session.index}
    }else if((c?.type==='tool.reason-assert'||c?.type==='tool.reason-query'||c?.type==='tool.reason-kb')&&c.args?.subject){
      nextLastSubj=String(c.args.subject)
    }
  }
  let nextReason=session.world?.reason
  if(!reasonAlreadyAdvanced){
    const reasonOps=Array.isArray(turn.reason)&&turn.reason.length?turn.reason:
      (Array.isArray(turn.calls)?turn.calls.filter(c=>isReasonOp(c?.type)):[])
    for(const c of reasonOps){
      if(c?.type==='tool.reason-assert'&&c.args?.subject&&c.args?.object){
        const st=String(c.args.subject).trim()
        nextReason=applyReasonAssert(ensureReasonState(nextReason),c.args,{cs}).reason
        if(st&&!reportBook.knowledgeRef.includes(st.toLowerCase()))nextReason={...nextReason,lastSubject:st}
      }else if(c?.type==='tool.reason-kb'&&c.args?.subject){
        const st=String(c.args.subject).trim()
        nextReason=applyReasonKb(ensureReasonState(nextReason),c.args,{cs}).reason
        if(st&&!reportBook.knowledgeRef.includes(st.toLowerCase()))nextReason={...nextReason,lastSubject:st}
      }else if(c?.type==='tool.reason-query'&&c.args?.subject){
        const st=String(c.args.subject).trim()
        if(st&&!reportBook.knowledgeRef.includes(st.toLowerCase()))nextReason={...(nextReason??{}),lastSubject:st}
      }
    }
  }
  const nextWorld={...session.world,entities,journal,...(nextReason?{reason:nextReason}:{})}
  return {
    ...session,
    index:nextIndex,
    knowledgeFocus:kf,
    world:nextWorld,
    talk:{
      topic:validTopics.has(turn.topic)?turn.topic:(prev.topic??null),
      lastAct:validActs.has(turn.act)?turn.act:(prev.lastAct??null),
      lastMove:validMoves.has(turn.move)?turn.move:(prev.lastMove??null),
      lastField:askedField,
      lastQuestion:askedField,
      askedQuestion:Boolean(askedField),
      askedTurn:askedField?nextIndex:null,
      sinceDraw,
      ...(inferredSummary&&Array.isArray(reading)&&reading.length?{historyReadings:[...(Array.isArray(prev.historyReadings)?prev.historyReadings:[]),reading].slice(-12)}:{})
    }
  }
}

const readingIsQuestion=sRead=>sRead.some(rows=>
  (rows?.sourceOrder??[]).some(p=>p?.ask||p?.value==='?')||
  (rows?.chunks??[]).some(c=>c?.kind==='verb'&&c.form==='interrogative')
)

// Partition a multi-sentence reasoning turn across sentenceReadings() in exact sequential order
// matching live smalltalk.mjs:1354 (advancing subWorld after each sentence). Returns null if calls
// span sentences elliptically and cannot be cleanly partitioned (falling back to whole-turn encoding).
function buildPerSentenceSubTurns(sents,rawReason,session,drawn,turn,workingMemory=null){
  let subWorld=session.world
  let cursor=0
  const subTurns=[]
  for(let si=0;si<sents.length;si++){
    const sRead=sents[si]
    const sEnc=encodeTalkReading(config,{...session,world:subWorld},sRead,drawn,{
      scene:turn.scene??null,
      mentionsBoardNode:Boolean(turn.mentionsBoardNode),
      turnInvariant,
      ...(workingMemory?{workingMemory}:{})
    })
    const isQ=readingIsQuestion(sRead)
    const isLast=si===sents.length-1
    const litInSub=v=>{
      if(v==null||v==='')return null
      const s=String(v)
      if(sEnc.wires.some(w=>w.id===s&&w.type==='vm.value'))return s
      return findLiteralWire(sEnc.wires,s)?.id??null
    }
    const textInSub=id=>{
      const w=sEnc.wires.find(x=>x.id===id&&x.type==='vm.value')
      return w?String(w.slots?.find(sl=>sl[0]==='text')?.[2]??''):String(id??'')
    }
    const slice=[]
    let sawQueryInSlice=false
    while(cursor<rawReason.length){
      const rc=rawReason[cursor]
      const a=rc?.args??{}
      if(rc.type==='tool.reason-scope'){
        if((a.agent!=null&&a.agent!==''&&!litInSub(a.agent))||(a.anchor!=null&&a.anchor!==''&&!litInSub(a.anchor)))break
        slice.push(rc);cursor++;continue
      }
      if(rc.type==='tool.reason-assert'){
        if(isQ&&!isLast)break
        const sid=litInSub(a.subject),oid=litInSub(a.object)
        if(!sid||!oid)break
        if(a.prop!=null&&a.prop!==''&&!litInSub(a.prop))break
        if(!isStatedInDeclarativeSentence(sRead,textInSub(sid),textInSub(oid),sid))break
        slice.push(rc);cursor++;continue
      }
      if(rc.type==='tool.reason-kb'){
        if(!isQ&&!isLast)break
        if(!litInSub(a.subject))break
        slice.push(rc);cursor++;continue
      }
      if(rc.type==='tool.reason-query'){
        if(!isQ&&!isLast)break
        if(!litInSub(a.subject))break
        if(a.object!=null&&a.object!==''&&!litInSub(a.object))break
        if(a.prop!=null&&a.prop!==''&&!litInSub(a.prop))break
        slice.push(rc);sawQueryInSlice=true;cursor++;continue
      }
      if(rc.type==='tool.reason-render'){
        if(!sawQueryInSlice)break
        if(a.focus!=null&&a.focus!==''&&!litInSub(a.focus))break
        slice.push(rc);cursor++;continue
      }
      break
    }
    const resolved=slice.length?resolveReasonCalls(slice,sEnc.wires,subWorld?.reason):{calls:[],nextReason:ensureReasonState(subWorld)}
    if(resolved.error)return null
    subWorld={...subWorld,reason:resolved.nextReason}
    const sSay=sRead.flatMap(rows=>(rows?.sourceOrder??[]).map(o=>o.value)).join(' ')
    subTurns.push({si,say:sSay,encoded:sEnc,calls:resolved.calls,sessionBefore:{...session,world:si===0?session.world:subTurns[si-1].worldAfter},worldAfter:subWorld})
  }
  if(cursor!==rawReason.length)return null
  return subTurns
}

async function emitPackedSample({sampleId,parentId,turnIdx,say,drawn,encoded,calls,sampleSession,workingMemory=null}){
  const liveFacts=worldView(sampleSession.world??emptyWorld()).facts
  let liveReason=ensureReasonState(sampleSession.world)
  const rawKbFacts=workingMemory&&typeof workingMemory.knowledgeFacts==='function'?workingMemory.knowledgeFacts():[]
  const knowledgeFacts=Array.isArray(rawKbFacts)?rawKbFacts.map(f=>({...f,polarity:f?.polarity==='neg'?-1:f?.polarity==='pos'?1:f?.polarity})):[]
  const targets=[]
  for(const [ci,call] of calls.entries()){
    targets.push(talkTarget(config,encoded.enc,call))
    const stepRes=computeTalkStepOutcome(call,{facts:liveFacts,reason:liveReason},{
      wires:encoded.wires,
      reading:encoded.reading,
      cs,
      knowledgeFacts,
      turn:sampleSession.turnIndex??sampleSession.index??0,
      checkDeclarative:true
    })
    if(stepRes.rejected){
      encoded.enc.add(talkCallWires(ci+1,call,stepRes.rejected))
      continue
    }
    liveReason=stepRes.reason
    encoded.enc.add(talkCallWires(ci+1,call,undefined,stepRes.outcome))
  }
  targets.push(talkTarget(config,encoded.enc,null))

  const knownCount=encoded.enc.handles.length-encoded.enc.features.length
  const at=new Map(encoded.enc.handles.map((h,i)=>[h,i-knownCount]).filter(([,i])=>i>=0))
  const wires=[]
  for(const w of encoded.wires){
    if(!at.has(w.id)||w.type!=='vm.value')continue
    const refs=w.slots.filter(s=>s[1]==='ref'&&at.has(s[2])).map(s=>at.get(s[2]))
    wires.push([at.get(w.id),w.type,String(w.slots.find(s=>s[0]==='text')?.[2]??''),refs])
  }
  if(Array.isArray(encoded.summaryWires)){
    for(const w of encoded.summaryWires){
      if(at.has(w.id))wires.push([at.get(w.id),w.type,'',[]])
    }
  }
  wires.sort((a,b)=>a[0]-b[0])
  const wordsEntry={
    id:sampleId,cells:encoded.enc.features.length,world:encoded.enc.worldCount,say,
    ...(config.inferredSummary?{inferredSummary:true}:{}),
    words:encoded.words.map((w,k)=>[w,[],encoded.pauses[k]?1:0]),
    wires
  }
  await wordsFile.writeFile(JSON.stringify(wordsEntry)+'\n')
  await auditFile.writeFile(JSON.stringify({
    id:sampleId,parent:parentId,turn:turnIdx,say,drawn,
    calls:calls.map(normalizeTalkCall)
  })+'\n')
  return {enc:encoded.enc,targets,worldCount:encoded.enc.worldCount}
}

const auditFile=await open(auditPath,'wx')
const wordsFile=await open(wordsPath,'wx')
const output=x=>console.log(JSON.stringify(x))

try{
  output({...codec.header,config:{...codec.header.config,talk:true}})
  for await(const line of createInterface({input:process.stdin})){
    const req=JSON.parse(line)
    if(req.seeds){output(codec.atoms(req.seeds));continue}
    const conv=normalizeConversation(req)
    const dropped={emptyMessage:0,invalidDrawn:0,invalidLabel:0,missingAskField:0,sketchWhenDrawn:0,invalidTrait:0,missingText:0,unreachableAbout:0}
    const kept=[],memories=[]
    let session={world:emptyWorld(),index:0,talk:{sinceDraw:0}}
    for(const [ti,turn] of conv.turns.entries()){
      const rowId=conv.turns.length>1?`${conv.id}-${ti}`:conv.id
      if(turn.known)session=seedKnown(session,turn.known,'user')
      if(turn.assistantKnown)session=seedKnown(session,turn.assistantKnown,'assistant')
      if(turn.knowledgeFocus!==undefined)session={...session,knowledgeFocus:turn.knowledgeFocus}
      if(turn.talk!==undefined)session={...session,talk:{...session.talk,sinceDraw:Number(turn.talk)|0}}
      session=applyTurnBefore(session,turn)
      const say=String(turn.say??'').trim()
      const drawn=turn.drawn??'nothing'
      const rawReason=Array.isArray(turn.reason)&&turn.reason.length?turn.reason:
        Array.isArray(turn.calls)?turn.calls.filter(c=>isReasonOp(c?.type)):[]
      const rawFrameCalls=Array.isArray(turn.calls)?turn.calls.filter(c=>c?.type==='tool.frame-lookup'||c?.type==='tool.frame-confirm'||c?.type==='tool.frame-set'):[]
      const rawKbCalls=Array.isArray(turn.calls)?turn.calls.filter(c=>isKnowledgeOp(c?.type)):[]
      const hasReason=rawReason.length>0
      const hasFrameCalls=rawFrameCalls.length>0
      const hasKbCalls=rawKbCalls.length>0
      const hasSayLabel=turn.act!=null&&turn.topic!=null&&turn.tone!=null&&turn.move!=null
      let dropReason=null
      if(!say)dropReason='emptyMessage'
      else if(!drawnValues.includes(drawn))dropReason='invalidDrawn'
      else if(!hasReason&&!hasFrameCalls&&!hasKbCalls&&(!validActs.has(turn.act)||!validTopics.has(turn.topic)||!validTones.has(turn.tone)||!validMoves.has(turn.move)))dropReason='invalidLabel'
      else if((hasReason||hasFrameCalls||hasKbCalls)&&hasSayLabel&&(!validActs.has(turn.act)||!validTopics.has(turn.topic)||!validTones.has(turn.tone)||!validMoves.has(turn.move)))dropReason='invalidLabel'
      else if(turn.kind!=null&&!validKinds.has(turn.kind))dropReason='invalidLabel'
      else if(!hasReason&&!hasFrameCalls&&!hasKbCalls&&turn.move==='ask'&&!validFields.has(turn.field))dropReason='missingAskField'
      else if(drawn!=='nothing'&&(turn.sketch||turn.sketches?.length))dropReason='sketchWhenDrawn'
      if(dropReason){dropped[dropReason]++;break}

      let turnWm=null
      if(inferredSummary&&wmRuntime){
        const preview=talkInputWires(say,chunker,session?.turnIndex??session?.index??0)
        if(preview.reading?.length){
          const wmState={...session,scene:turn.scene??baseEmptyScene}
          turnWm=await buildWorkingMemory(wmRuntime,wmState,preview.reading)
        }
      }
      const encoded=encodeTalkTurn(config,session,say,drawn,chunker,{
        scene:turn.scene??null,
        mentionsBoardNode:Boolean(turn.mentionsBoardNode),
        turnInvariant,
        ...(turnWm?{workingMemory:turnWm}:{})
      })
      const canSplitPerSentence=perSentence&&hasReason&&!hasKbCalls&&!hasFrameCalls&&!hasSayLabel&&
        !(turn.facts?.length)&&!(turn.traits?.length)&&!turn.sketch&&!(turn.sketches?.length)&&
        !rawReason.some(c=>c?.type==='tool.reason-calc')
      if(canSplitPerSentence){
        const sents=sentenceReadings(encoded.reading)
        if(sents.length>1){
          const subTurns=buildPerSentenceSubTurns(sents,rawReason,session,drawn,turn,turnWm)
          if(subTurns){
            for(const sub of subTurns){
              const packed=await emitPackedSample({
                sampleId:`${rowId}-s${sub.si}`,
                parentId:conv.id,
                turnIdx:ti,
                say:sub.say,
                drawn,
                encoded:sub.encoded,
                calls:sub.calls,
                sampleSession:sub.sessionBefore,
                workingMemory:turnWm
              })
              kept.push({enc:packed.enc,targets:packed.targets})
              memories.push(packed.worldCount)
            }
            const finalReason=subTurns.at(-1)?.worldAfter?.reason??session.world?.reason
            if(finalReason)session={...session,world:{...session.world,reason:finalReason}}
            session=advanceSession(session,turn,{reasonAlreadyAdvanced:Boolean(finalReason),reading:encoded.reading})
            continue
          }
        }
      }
      const calls=[]
      let nextReasonState=session.world?.reason
      if(hasKbCalls){
        let lastBatchId=null
        for(const [ki,kc] of rawKbCalls.entries()){
          const a=kc.args??{}
          if(kc.type==='tool.knowledge-find'){
            if(!validKbSources.has(a.source)){dropReason='invalidLabel';break}
            const qText=String(a.query??'').replace(/^literal\./,'').replace(/_20/g,' ')
            const lit=findLiteralWire(encoded.wires,qText)
            if(!lit){dropReason='missingText';break}
            calls.push({type:'tool.knowledge-find',args:{query:lit.id,source:a.source}})
            lastBatchId='batch.t'+(calls.length)
          }else if(kc.type==='tool.knowledge-get'){
            if(!validKbFields.has(a.field)||!validKbDirs.has(a.direction)||!lastBatchId){dropReason='invalidLabel';break}
            calls.push({type:'tool.knowledge-get',args:{batch:lastBatchId,field:a.field,direction:a.direction}})
          }
        }
        if(dropReason){dropped[dropReason]++;break}
      }
      if(hasReason){
        const r=resolveReasonCalls(rawReason,encoded.wires,session.world?.reason)
        if(r.error){dropped[r.error]=(dropped[r.error]??0)+1;break}
        calls.push(...r.calls)
        nextReasonState=r.nextReason
      }
      const seenFrameSetKeys=new Set()
      if(hasFrameCalls){
        for(const fc of rawFrameCalls){
          const a=fc.args??{}
          const subj=a.subject==='party.assistant'?'party.assistant':a.subject==='party.user'?'party.user':null
          const fn=stripPref(a.field,'field.')
          if(!subj||!validFields.has(fn)){dropReason='invalidLabel';break}
          let roleWireId=null
          const roleLow=String(a.role??'').trim().toLowerCase()
          if(a.role!=null&&a.role!==''){
            const rw=findLiteralWire(encoded.wires,a.role)
            if(!rw){dropReason='missingText';break}
            roleWireId=rw.id
          }
          if(fc.type==='tool.frame-lookup'){
            calls.push({type:'tool.frame-lookup',args:{subject:subj,field:'field.'+fn,...(roleWireId?{role:roleWireId}:{})}})
          }else{
            const lit=findLiteralWire(encoded.wires,a.value)
            if(!lit){dropReason='missingText';break}
            if(fc.type==='tool.frame-set'){
              const fk=`${subj}|${roleLow}|${fn}|${String(a.value).trim().toLowerCase()}`
              if(seenFrameSetKeys.has(fk))continue
              seenFrameSetKeys.add(fk)
            }
            calls.push({type:fc.type,args:{subject:subj,field:'field.'+fn,value:lit.id,...(roleWireId?{role:roleWireId}:{})}})
          }
        }
        if(dropReason){dropped[dropReason]++;break}
      }
      for(const pair of (turn.facts??[])){
        const [field,value,role]=Array.isArray(pair)?pair:[pair?.field,pair?.value,pair?.role]
        if(!validFields.has(field)){dropReason='invalidLabel';break}
        const lit=findLiteralWire(encoded.wires,value)
        if(!lit){dropReason='missingText';break}
        let roleWireId=null
        const roleLow=String(role??'').trim().toLowerCase()
        if(role!=null&&role!==''){
          const rw=findLiteralWire(encoded.wires,role)
          if(!rw){dropReason='missingText';break}
          roleWireId=rw.id
        }
        const fk=`party.user|${roleLow}|${field}|${String(value).trim().toLowerCase()}`
        if(seenFrameSetKeys.has(fk))continue
        seenFrameSetKeys.add(fk)
        calls.push({type:'tool.frame-set',args:{subject:'party.user',field:'field.'+field,value:lit.id,...(roleWireId?{role:roleWireId}:{})}})
      }
      if(!dropReason){
        for(const pair of (turn.traits??[])){
          const [axis,score]=Array.isArray(pair)?pair:[pair?.axis,pair?.score]
          if(!validAxes.has(axis)||!validScores.has(Number(score))){dropReason='invalidTrait';break}
          calls.push({type:'tool.profile-infer',args:{axis:'axis.'+axis,score:'score.'+Number(score)}})
        }
      }
      const sketchList=Array.isArray(turn.sketches)?turn.sketches:(turn.sketch?[turn.sketch]:[])
      if(!dropReason&&sketchList.length){
        const seenSk=new Set()
        for(const sk of sketchList){
          if(!sk||!String(sk).trim())continue
          const lit=findLiteralWire(encoded.wires,sk)
          if(!lit){if(sketchList.length===1)dropReason='missingText';continue}
          if(seenSk.has(lit.id))continue
          seenSk.add(lit.id)
          calls.push({type:'tool.draw-sketch',args:{subject:lit.id}})
        }
      }
      if(dropReason){dropped[dropReason]++;break}

      if((!hasReason&&!hasFrameCalls&&!hasKbCalls)||hasSayLabel){
        const sayArgs={act:'act.'+turn.act,topic:'topic.'+turn.topic,tone:'tone.'+turn.tone,move:'move.'+turn.move}
        if(turn.move==='ask')sayArgs.field='field.'+turn.field
        if(turn.kind!=null){
          sayArgs.kind='kind.'+turn.kind
          if(turn.kind!=='none'){
            const lit=findLiteralWire(encoded.wires,turn.about)
            if(!lit){dropped.unreachableAbout++;break}
            sayArgs.about=lit.id
          }
        }
        calls.push({type:'tool.dialog-say',args:sayArgs})
      }

      const packed=await emitPackedSample({
        sampleId:rowId,
        parentId:conv.id,
        turnIdx:ti,
        say,
        drawn,
        encoded,
        calls,
        sampleSession:session,
        workingMemory:turnWm
      })
      kept.push({enc:packed.enc,targets:packed.targets})
      memories.push(packed.worldCount)
      if(nextReasonState)session={...session,world:{...session.world,reason:nextReasonState}}
      session=advanceSession(session,turn,{reasonAlreadyAdvanced:Boolean(nextReasonState),reading:encoded.reading})
    }
    if(kept.length){
      output({...codec.encode(kept),memory:memories,dropped,turns:conv.turns.length})
    }else{
      output({empty:true,dropped,turns:conv.turns.length})
    }
  }
}finally{
  catalogFinder.close()
  await auditFile.close()
  await wordsFile.close()
}
