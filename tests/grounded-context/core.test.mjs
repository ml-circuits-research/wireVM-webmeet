// End-to-end tests for syntactic-chunk attachment enrichment and the 3-stage
// grounded-context pipeline (local-context -> kb-context -> inferred-context).
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,writeFileSync,rmSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'
import {chunkCandidates} from '../../wireVMTools/common/chunker-input.mjs'
import {APPROVED_CATALOG_DIGESTS} from '../../wireVMTools/common/restore-menu.mjs'
import {prepareGroundedContext,getCachedGroundedContext} from '../../wireVMTools/common/grounded-context/index.mjs'
import {loadKbContext} from '../../wireVMTools/common/grounded-context/kb.mjs'
import {emptyCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {get,all} from '../../wireVMTools/common/wires.mjs'
import {emptyWorld} from '../../wireVMTools/profiling/facts.mjs'

const wasm=readFileSync(new URL('../../models/common/assets/kernels.wasm',import.meta.url))
const weights=readFileSync(new URL('../../models/textVSA/weights/chunker-i8.sc.gz',import.meta.url))
const chunker=await loadChunker(weights,{wasm})

const readMsg=s=>messageReading(s,chunker.read(s))

function makeNodeKbProvider(){
  const candidates=[
    new URL('../../dist/build/knowledge',import.meta.url).pathname,
    new URL('../../../../wireVM-webmeet/dist/build/knowledge',import.meta.url).pathname,
    new URL('../../../wireVM-webmeet/dist/build/knowledge',import.meta.url).pathname
  ]
  const dir=candidates.find(p=>existsSync(join(p,'catalog.json')))
  if(!dir)return null
  const catalog=JSON.parse(readFileSync(join(dir,'catalog.json'),'utf8'))
  const tmp=mkdtempSync(join(tmpdir(),'wvm-gc-kb-'))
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
      for(const item of slice){
        const db=getDb(item.file)
        out.push(...db.prepare(sql).all(...params))
      }
      return out
    },
    close(){
      for(const db of opened.values())db.close()
      opened.clear()
      rmSync(tmp,{recursive:true,force:true})
    }
  }
}

const kbProvider=makeNodeKbProvider()
test.after(()=>kbProvider?.close())

const makeRuntime=(groundedContext=true)=>({
  host:{groundedContext},
  commonsense:emptyCommonsense(),
  ...(kbProvider?{lib:{knowledgeProvider:kbProvider}}:{})
})

const emptyState=(extra={})=>({
  scene:{revision:0,objects:[],bars:[]},
  world:emptyWorld(),
  index:0,
  mentions:[],
  focus:null,
  ...extra
})

test('chunker-reading repairs nominal PP attachment, preserves x0..xN order, and populates chunk.meta',()=>{
  const r1=readMsg('Draw the five largest capitals of Europe.')
  const rows1=r1[0]
  const xs1=rows1.filter(w=>w.id.startsWith('x')).map(w=>w.id)
  assert.deepEqual(xs1,xs1.map((_,i)=>'x'+i))
  const rel1=rows1.find(w=>w.type==='syntax.relation'&&get(w,'marker')==='of')
  assert.ok(rel1,'missing of-relation')
  assert.equal(get(rel1,'from'),'x1','of Europe should attach to capitals (x1), not verb (x0)')
  const capChunk=rows1.chunks.find(c=>c.wire==='x1')
  assert.equal(capChunk?.meta?.quantifier,5)
  assert.equal(capChunk?.meta?.comparative?.degree,'superlative')
  const eurChunk=rows1.chunks.find(c=>c.wire==='x2')
  assert.equal(eurChunk?.meta?.clauseKind,'pp')

  const r2=readMsg('Draw the rivers of Malta.')
  const rel2=r2[0].find(w=>w.type==='syntax.relation'&&get(w,'marker')==='of')
  assert.equal(get(rel2,'from'),'x1','of Malta should attach to rivers (x1)')

  const r3=readMsg('Draw a timeline of when Newton, Darwin and Einstein were born.')
  const rel3=r3[0].find(w=>w.type==='syntax.relation'&&get(w,'marker')==='of')
  assert.equal(get(rel3,'from'),'x1','of when ... were born should attach to timeline (x1)')

  const r4=readMsg('Draw only the city where I stayed longer.')
  const cityChunk=r4[0].chunks.find(c=>c.wire==='x1')
  assert.equal(cityChunk?.meta?.exclusive,true)
  const stayChunk=r4[0].chunks.find(c=>c.wire==='x3')
  assert.equal(stayChunk?.meta?.clauseKind,'rel-adverb')
})

test('chunker-input relaxes descriptive subtree span cap only when groundedContext is true',()=>{
  const r=readMsg('Draw a timeline of when Newton, Darwin and Einstein were born.')
  const base={sourceOrder:true,nominalSpans:true,adjacentValues:true,saidValues:true,literalParts:true,valueOrder:'text'}
  const off=chunkCandidates(r,{...base,groundedContext:false})
  const on=chunkCandidates(r,{...base,groundedContext:true})
  const longSpan='a timeline of when Newton Darwin and Einstein were born'
  assert.equal(off.has(longSpan),false)
  assert.equal(on.has(longSpan),true)
})

test('restore-menu exports APPROVED_CATALOG_DIGESTS as a Set',()=>{
  assert.ok(APPROVED_CATALOG_DIGESTS instanceof Set)
})

test('groundedContext: false returns null without caching or throwing',async()=>{
  const rt=makeRuntime(false)
  const st=emptyState()
  const rd=readMsg('Draw the five largest capitals of Europe.')
  assert.equal(await prepareGroundedContext(rt,st,rd),null)
  assert.equal(getCachedGroundedContext(st,rd),null)
})

test('local-context applies world.journal corrections, third-party coref, and duration facts',async()=>{
  const rt=makeRuntime(true)
  const world={
    entities:[['e1','user','sister']],
    journal:[
      {subject:'user',category:'person',field:'city',value:'Paris',turn:0,positive:true},
      {subject:'user',category:'person',field:'city',value:'Lisbon',turn:2,positive:true},
      {subject:'e1',category:'person',field:'name',value:'Irina',turn:2,positive:true}
    ],
    topic:'e1',mentions:[],waiting:[],clarification:[]
  }
  const st=emptyState({world,index:4})
  const rd=readMsg('My sister Irina is a nurse. She works in Cluj.')
  const inf=await prepareGroundedContext(rt,st,rd)
  assert.ok(inf)
  assert.equal(Object.isFrozen(inf),true)
  assert.equal(Object.isFrozen(inf.wires),true)
  // WeakMap caching returns exact same reference
  assert.equal(await prepareGroundedContext(rt,st,rd),inf)
  assert.equal(getCachedGroundedContext(st,rd),inf)

  // Correction: Lisbon supersedes Paris for speaker (unified as party.user / Me, residence kept separate — Astra #3 & Opus §4.4)
  const userInfo=inf.forSubject('party.user')
  const cityFacts=userInfo.facts.filter(f=>f.relation==='residence'||f.relation==='at_loc')
  assert.equal(cityFacts.length,1)
  assert.equal(cityFacts[0].value,'Lisbon')

  // Coref: She -> Irina, nurse, Cluj (workplace_loc kept separate from residence — Astra #3)
  const sheSpan=inf.forSpan('She')
  assert.equal(sheSpan.referent?.label,'Irina')
  const irina=inf.forSubject('Irina')
  assert.ok(irina.facts.some(f=>f.relation==='role'&&f.value==='sister'))
  assert.ok(irina.facts.some(f=>f.value==='nurse'))
  assert.ok(irina.facts.some(f=>f.relation==='workplace_loc'&&f.value==='Cluj'))
  assert.ok(irina.graph.edges.some(e=>e.from==='Irina'&&e.to==='Cluj'))
  assert.ok(inf.knowledgeFacts().some(f=>f.subject==='irina'&&f.object==='cluj'&&f.tier===3))
})

test('duration comparison resolves five days in Oslo vs a week in Rome -> Rome',async()=>{
  const rt=makeRuntime(true)
  const st=emptyState()
  const rd=readMsg('I spent five days in Oslo and a week in Rome. Draw only the city where I stayed longer.')
  const inf=await prepareGroundedContext(rt,st,rd)
  const oslo=inf.forSubject('Oslo')
  const rome=inf.forSubject('Rome')
  assert.equal(oslo.facts.find(f=>f.relation==='duration')?.numValue,5)
  assert.equal(rome.facts.find(f=>f.relation==='duration')?.numValue,7)
  const cmp=inf.sets.find(s=>s.op==='rank'||s.op==='compare')
  assert.ok(cmp,'expected rank/compare set')
  assert.deepEqual(cmp.items,['Rome'])
  assert.equal(cmp.unit,'day')
  const conc=inf.conclusions.find(c=>c.rel==='duration')
  assert.equal(conc?.answer,'Rome')
  assert.equal(inf.forSpan('the city').set?.items[0],'Rome')
})

test('kb-context unifies split country records in places-2 via ISO3 and ISO2',async()=>{
  assert.ok(kbProvider,'expected shipped dist/build/knowledge shards')
  const kb=await loadKbContext(makeRuntime(true))
  assert.equal(kb.available,true)
  const fra=kb.lookupCountry('France')
  assert.ok(fra)
  assert.equal(fra.iso3,'FRA')
  assert.equal(fra.iso2,'FR')
  assert.equal(fra.capital,'Paris')
  assert.equal(fra.continent,'Europe')
  assert.ok(fra.neighbours.includes('Germany'))
  assert.ok(fra.languages.includes('French'))
  assert.equal(fra.currencyCode,'EUR')
  assert.ok(fra.area>500000)
  assert.ok(fra.population>60_000_000)

  const dnk=kb.lookupCountry('Denmark')
  assert.ok(dnk)
  assert.equal(dnk.iso3,'DNK')
  assert.equal(dnk.iso2,'DK')
  assert.equal(dnk.capital,'Copenhagen')
  assert.ok(dnk.capitals.includes('Copenhagen'))
  assert.ok(kb.lookupCity('Copenhagen').length>0)
  assert.equal(kb.comparatives.get('largest')?.scale,'size')
  assert.equal(kb.comparatives.get('largest')?.way,'up')
  assert.equal(kb.scaleFor('population')?.scale,'amount')
  assert.equal(kb.scaleFor('area')?.scale,'size')
})

test('inferred-context ranks five largest capitals of Europe from places-2',async()=>{
  assert.ok(kbProvider,'expected shipped dist/build/knowledge shards')
  const inf=await prepareGroundedContext(makeRuntime(true),emptyState(),readMsg('Draw the five largest capitals of Europe.'))
  const s=inf.sets.find(x=>x.op==='rank'&&x.kind==='capital')
  assert.ok(s,'expected ranked capital set')
  assert.deepEqual(s.items,['Moscow','Paris','London','Madrid','Berlin'])
  assert.equal(s.axis,'population')
  assert.equal(s.way,'up')
  assert.equal(s.limit,5)
  assert.equal(s.measures.length,5)
  assert.ok(s.measures[0]>s.measures[4])
  const sw=inf.wires.find(w=>w.type==='inferred.set'&&w.id===s.id)
  assert.deepEqual(all(sw,'item'),['Moscow','Paris','London','Madrid','Berlin'])
})

test('inferred-context builds biographical timeline for Newton, Darwin and Einstein',async()=>{
  assert.ok(kbProvider,'expected shipped dist/build/knowledge shards')
  const inf=await prepareGroundedContext(makeRuntime(true),emptyState(),readMsg('Draw a timeline of when Newton, Darwin and Einstein were born.'))
  const s=inf.sets.find(x=>x.op==='rank'&&x.kind==='person')
  assert.ok(s,'expected ranked timeline set')
  assert.deepEqual(s.items,['Isaac Newton','Charles Darwin','Albert Einstein'])
  assert.deepEqual(s.measures,[1642,1809,1879])
  assert.equal(s.axis,'birth_year')
  assert.equal(s.pairs.length,2)
})

test('inferred-context filters board nodes semantically and checks negation',async()=>{
  assert.ok(kbProvider,'expected shipped dist/build/knowledge shards')
  const animalScene={
    revision:1,bars:[],
    objects:[
      {kind:'node',id:'obj1',label:'shark'},
      {kind:'node',id:'obj2',label:'camel'},
      {kind:'node',id:'obj3',label:'dolphin'},
      {kind:'node',id:'obj4',label:'crow'}
    ]
  }
  const inf1=await prepareGroundedContext(makeRuntime(true),emptyState({scene:animalScene}),readMsg('Group the ones that live in water.'))
  const s1=inf1.sets.find(x=>x.op==='keep'||x.op==='filter')
  assert.ok(s1,'expected water habitat keep set')
  assert.deepEqual(s1.items,['shark','dolphin'])
  assert.deepEqual(s1.boardIds,['obj1','obj3'])

  const instScene={
    revision:1,bars:[],
    objects:[
      {kind:'node',id:'obj1',label:'violin'},
      {kind:'node',id:'obj2',label:'drum'},
      {kind:'node',id:'obj3',label:'ladle'}
    ]
  }
  const inf2=await prepareGroundedContext(makeRuntime(true),emptyState({scene:instScene}),readMsg('Is anything on my board not an instrument?'))
  const s2=inf2.sets.find(x=>x.op==='keep'||x.op==='filter')
  assert.ok(s2,'expected negation keep set')
  // Astra #1: without explicit disjointness or negative evidence in taxonomy-0/commonsense,
  // ladle must stay in keptUnknown rather than being falsely treated as "not an instrument".
  assert.ok(s2.items.includes('ladle')||s2.keptUnknown.some(u=>u.label==='ladle'))
  assert.equal(s2.items.includes('violin'),false)
  assert.equal(s2.items.includes('drum'),false)
  const c2=inf2.conclusions.find(x=>x.rel==='is_a'&&x.object==='instrument')
  assert.ok(c2,'expected instrument negation conclusion')
  assert.ok(c2.verdict==='yes'||c2.verdict==='unknown')
})

test('inferred-context records explicit nothings for rivers of Malta and restaurants near me',async()=>{
  assert.ok(kbProvider,'expected shipped dist/build/knowledge shards')
  const inf1=await prepareGroundedContext(makeRuntime(true),emptyState(),readMsg('Draw the rivers of Malta.'))
  const n1=inf1.nothings.find(x=>x.knownKind==='river')
  assert.ok(n1,'expected no-records nothing for rivers of Malta')
  assert.equal(n1.reason,'no-records')
  assert.equal(inf1.forSpan('rivers of Malta').nothing?.reason,'no-records')

  const inf2=await prepareGroundedContext(makeRuntime(true),emptyState(),readMsg('Draw the best restaurants near me.'))
  const n2=inf2.nothings.find(x=>x.knownKind==='restaurant')
  assert.ok(n2,'expected no-records nothing for restaurants')
  assert.equal(n2.reason,'no-records')
  assert.ok(n2.detail.includes('unknown'))
})
