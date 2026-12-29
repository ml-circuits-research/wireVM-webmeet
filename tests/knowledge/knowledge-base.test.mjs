// Tests for the unified knowledgeBase (`kb`) component and canonical grammar.mjs.
// Covers all 5 API families: lexical, measurements/durations, entity lookups,
// high-level semantic queries (queryEntities, isAStatus, canDo, oddOneOut,
// synonymsAmong, diagramAdvice), and grounded-context integration without
// open-class word lists.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'
import {openKnowledgeBase} from '../../wireVMTools/common/knowledge-base/index.mjs'
import * as grammar from '../../wireVMTools/common/knowledge-base/grammar.mjs'
import {prepareGroundedContext} from '../../wireVMTools/common/grounded-context/index.mjs'
import {loadCommonsense,setDefaultCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {emptyWorld} from '../../wireVMTools/profiling/facts.mjs'

const ROOT=resolve(import.meta.dirname,'../..')
const WS=resolve(ROOT,'..')
const wasmBytes=readFileSync(join(ROOT,'models/common/assets/kernels.wasm'))
const chunker=await loadChunker(readFileSync(join(ROOT,'models/textVSA/weights/chunker-i8.sc.gz')),{wasm:wasmBytes})
setDefaultCommonsense(await loadCommonsense(readFileSync(join(ROOT,'models/textVSA/weights/commonsense.json.gz'))))

function makeDiskKbProvider(){
  const candidates=[
    join(ROOT,'dist/build/knowledge'),
    join(WS,'wireVM-webmeet/dist/build/knowledge'),
    join(WS,'..','wireVM-webmeet/dist/build/knowledge')
  ]
  const dir=candidates.find(p=>existsSync(join(p,'catalog.json')))
  if(!dir)return null
  const catalog=JSON.parse(readFileSync(join(dir,'catalog.json'),'utf8'))
  const tmp=mkdtempSync(join(tmpdir(),'wvm-kb-test-'))
  const opened=new Map()
  const getDb=file=>{
    if(opened.has(file))return opened.get(file)
    const dst=join(tmp,file.replaceAll('/','_').replace('.gz',''))
    writeFileSync(dst,gunzipSync(readFileSync(join(dir,file))))
    const db=new DatabaseSync(dst,{readOnly:true})
    opened.set(file,db)
    return db
  }
  return {
    domains:Object.keys(catalog.domains),
    async queryDomain(domain,sql,params=[],shardIndex=null){
      const items=catalog.domains[domain]
      if(!items?.length)return []
      const slice=shardIndex===null?items:(items[shardIndex]?[items[shardIndex]]:[])
      const out=[]
      for(const item of slice)out.push(...getDb(item.file).prepare(sql).all(...params))
      return out
    },
    close(){
      for(const db of opened.values())db.close()
      opened.clear()
      rmSync(tmp,{recursive:true,force:true})
    }
  }
}

const kbProvider=makeDiskKbProvider()
test.after(()=>kbProvider?.close())

const makeRuntime=()=>({host:{groundedContext:true,kbProvider}})
const emptyState=()=>({
  scene:{revision:0,objects:[],bars:[]},
  world:emptyWorld(),
  index:0,
  mentions:[],
  focus:null
})
const readMsg=s=>{
  const r=messageReading(s,chunker.read(s))
  for(const row of r)row.fromChunker=true
  return r
}

test('grammar.mjs exports canonical frozen closed-class sets only',()=>{
  for(const key of [
    'FIRST_PERSON','SECOND_PERSON','FEMALE_PRONOUNS','MALE_PRONOUNS',
    'PLURAL_PRONOUNS','OBJ_PRONOUNS','LOC_PRONOUNS','POSSESSIVES',
    'LEADING_ART','DEMONSTRATIVES','COPULA_VERBS','AUXILIARIES','MODALS',
    'NEGATIONS','WH_WORDS','PREPOSITIONS','CONJUNCTIONS','CLOSED_CLASS_WORDS',
    'NUMBER_WORDS','CORRECTION_CUES'
  ]){
    assert.ok(grammar[key],'missing export '+key)
  }
  assert.ok(grammar.FIRST_PERSON.has('i'))
  assert.ok(grammar.FEMALE_PRONOUNS.has('she'))
  assert.ok(grammar.MALE_PRONOUNS.has('he'))
  assert.ok(grammar.CLOSED_CLASS_WORDS.has('the'))
  assert.equal(grammar.CLOSED_CLASS_WORDS.has('bakery'),false)
  assert.equal(grammar.CLOSED_CLASS_WORDS.has('mentor'),false)
  assert.equal(grammar.NUMBER_WORDS.twelve,12)
})

test('cold-start + lazy language prefetch + kb.wordInfo()',async()=>{
  assert.ok(kbProvider)
  const t0=performance.now()
  const kb=await openKnowledgeBase(makeRuntime())
  const coldMs=performance.now()-t0
  assert.equal(kb.available,true)
  await kb.prefetchTerms(['bakery','restaurant','pharmacy','dentist','airport','sister','mentor','nurse','Irina','Elena','Marco','city','cat'])
  const warmMs=performance.now()-t0
  console.log(`kb cold-open=${coldMs.toFixed(1)}ms cold+prefetch=${warmMs.toFixed(1)}ms`)

  for(const noun of ['bakery','restaurant','pharmacy','dentist','airport']){
    const info=kb.wordInfo(noun)
    assert.equal(info.known,true,noun+' should be known')
    assert.equal(info.isCommonNoun,true,noun+' should be a common noun')
  }
  const sister=kb.wordInfo('sister')
  assert.equal(sister.isPersonRole,true)
  assert.equal(sister.roleGender,'female')
  const mentor=kb.wordInfo('mentor')
  assert.equal(mentor.isPersonRole,true)
  const nurse=kb.wordInfo('nurse')
  assert.equal(nurse.isPersonRole,true)
  assert.equal(kb.wordInfo('Irina').givenNameGender,'female')
  assert.equal(kb.wordInfo('Elena').givenNameGender,'female')
  assert.equal(kb.wordInfo('Marco').givenNameGender,'male')
  assert.equal(kb.wordInfo('city').isPlaceKind,true)
  assert.equal(kb.wordInfo('cat').isAnimalKind,true)
  assert.ok(typeof kb.wordInfo('bakery').frequencyZipf==='number')
})

test('kb.isPluralForm() / kb.singularOf() eliminates PLURAL_STOP',async()=>{
  assert.ok(kbProvider)
  const kb=await openKnowledgeBase(makeRuntime())
  await kb.prefetchTerms(['bakeries','pharmacies','restaurants','cities','cats','lens','news','atlas','alias','basis','axis','crisis','analysis','thesis','status','campus','radius','virus','glass','bus','ostriches'])
  assert.equal(kb.isPluralForm('bakeries'),true)
  assert.equal(kb.singularOf('bakeries'),'bakery')
  assert.equal(kb.isPluralForm('pharmacies'),true)
  assert.equal(kb.singularOf('pharmacies'),'pharmacy')
  assert.equal(kb.isPluralForm('cities'),true)
  assert.equal(kb.singularOf('cities'),'city')
  assert.equal(kb.isPluralForm('ostriches'),true)
  assert.equal(kb.singularOf('ostriches'),'ostrich')
  for(const sing of ['lens','news','atlas','alias','basis','axis','crisis','analysis','thesis','status','campus','radius','virus','glass','bus']){
    assert.equal(kb.isPluralForm(sing),false,sing+' should not look plural')
  }
})

test('kb.comparativeOf(), kb.measureOf(), kb.durationOf()',async()=>{
  assert.ok(kbProvider)
  const kb=await openKnowledgeBase(makeRuntime())
  await kb.prefetchTerms(['earliest','latest','taller','faster','smaller','larger'])
  assert.equal(kb.comparativeOf('largest')?.scale,'size')
  assert.equal(kb.comparativeOf('largest')?.way,'up')
  assert.equal(kb.comparativeOf('largest')?.degree,'superlative')
  assert.equal(kb.comparativeOf('smaller')?.way,'down')
  assert.equal(kb.comparativeOf('further')?.way,'up')
  assert.equal(kb.comparativeOf('lighter')?.way,'down')
  assert.equal(kb.comparativeOf('earliest')?.degree,'superlative')
  assert.equal(kb.comparativeOf('earliest')?.way,'down')

  const km=kb.measureOf(5,'km')
  assert.ok(km)
  assert.equal(km.quantity,'length')
  assert.equal(km.canonicalValue,5000)
  const m=kb.measureOf(800,'m')
  assert.ok(m)
  assert.equal(m.canonicalValue,800)
  assert.equal(kb.measureOf(3,'meters')?.canonicalValue,3)
  assert.equal(kb.measureOf(2,'kg')?.quantity,'mass')
  assert.equal(kb.measureOf(5,'banana'),null)

  assert.equal(kb.durationOf(5,'days')?.days,5)
  assert.equal(kb.durationOf(1,'week')?.days,7)
  assert.equal(kb.durationOf(null,'fortnight')?.days,14)
  assert.equal(kb.durationOf(24,'hours')?.days,1)
})

test('kb.queryEntities(), entities, isAStatus/canDo, oddOneOut, synonymsAmong, diagramAdvice',async()=>{
  assert.ok(kbProvider)
  const kb=await openKnowledgeBase(makeRuntime())
  await kb.prefetchTerms(['bakery','pharmacy','dentist','airport','cat','dog','dolphin','violin','car','big','large','small'])

  const caps=kb.queryEntities({kind:'capitals',scopeName:'Europe',way:'up',limit:5})
  assert.equal(caps.status,'found')
  assert.equal(caps.items.length,5)
  const rivers=kb.queryEntities({kind:'rivers',scopeName:'Malta'})
  assert.equal(rivers.status,'no-records')
  assert.equal(rivers.knownKind,true)
  for(const kind of ['bakery','bakeries','pharmacy','dentist','airport']){
    const res=kb.queryEntities({kind})
    assert.equal(res.status,'no-records',kind)
    assert.equal(res.knownKind,true,kind+' should be knownKind')
  }
  assert.equal(kb.queryEntities({kind:'zxqvkblort'}).status,'unknown-kind')

  assert.equal(kb.lookupCountry('Peru')?.capital,'Lima')
  assert.ok(kb.lookupCity('Cluj-Napoca').length>0||kb.lookupCity('Paris').length>0)
  assert.ok(kb.lookupPerson('Agatha Christie').length>0)
  assert.ok(kb.lookupCurrency('Romania','out').some(c=>c.code==='RON'))
  assert.equal(kb.resolveEntity('Peru')?.label,'Peru')
  assert.ok(kb.factsOf('Peru').some(f=>f.relation==='capital'&&f.value==='Lima'))

  assert.equal(kb.isAStatus('violin','instrument',{includeCommonsense:false}).status,'yes')
  assert.equal(kb.canDo('duck','swim',{includeCommonsense:false}).status,'yes')
  assert.equal(kb.hasHabitat('dolphin','water').status,'yes')
  assert.equal(kb.checkPredicate('dolphin','habitat','water').status,'yes')

  const odd=kb.oddOneOut(['cat','dog','dolphin','violin'])
  assert.equal(odd.odd,'violin')

  const syn=kb.synonymsAmong('big',['large','violin','car'])
  assert.equal(syn.match,'large')

  const advice=kb.diagramAdvice({relationship:'ranking',kind:'flowchart'})
  assert.ok(advice.chartRules.length>0)
  assert.equal(advice.diagramKind?.form,'flowchart')
  assert.equal(advice.expectMake?.diagram,'flowchart')
})

test('open-class generalization via grounded-context pipeline (no ad-hoc lists)',async()=>{
  assert.ok(kbProvider)
  // 1. Unknown public kind beyond old UNKNOWN_PUBLIC_KINDS
  const bake=await prepareGroundedContext(makeRuntime(),emptyState(),readMsg('Draw the best bakeries near me.'))
  assert.ok(bake.nothings.some(n=>n.reason==='no-records'&&n.knownKind==='bakery'),'expected no-records for bakeries')
  const rest=await prepareGroundedContext(makeRuntime(),emptyState(),readMsg('Draw the best restaurants near me.'))
  assert.ok(rest.nothings.some(n=>n.reason==='no-records'&&n.knownKind==='restaurant'),'expected no-records for restaurants')

  // 2. Quantitative verb beyond old QUANT_VERBS ("climbed")
  const climb=await prepareGroundedContext(makeRuntime(),emptyState(),readMsg('Ana climbed 800 m and Ben climbed 1200 m. Who climbed higher?'))
  assert.equal(climb.conclusions.find(c=>c.verdict==='value')?.answer,'Ben')
  const run=await prepareGroundedContext(makeRuntime(),emptyState(),readMsg('Lidia ran 5 km and Marco ran 8 km. Who ran further?'))
  assert.equal(run.conclusions.find(c=>c.verdict==='value')?.answer,'Marco')

  // 3. Role + given name gender beyond old ROLE_WORDS / FEMALE_ROLES ("mentor Elena")
  const mentor=await prepareGroundedContext(makeRuntime(),emptyState(),readMsg('My mentor Elena is a designer. She works in Sibiu.'))
  assert.equal(mentor.forSpan('She').referent?.label,'Elena')
  const elena=mentor.forSubject('Elena')
  assert.ok(elena.facts.some(f=>f.relation==='role'&&f.value==='mentor'))
  assert.ok(elena.graph.edges.some(e=>e.from==='Elena'&&e.to==='Sibiu'))
})
