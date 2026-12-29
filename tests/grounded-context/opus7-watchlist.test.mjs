// Targeted unit tests for Opus Review #7 watch-list items (3.1, 3.2, 3.3, 3.5, 4, 5.3).
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'
import {prepareGroundedContext} from '../../wireVMTools/common/grounded-context/index.mjs'
import {groundedNode,groundedLookup,isTrustedDrawingSet} from '../../wireVMTools/diagram/grounded-step1.mjs'
import {freezeInferred} from '../../wireVMTools/common/grounded-context/schema.mjs'
import {loadCommonsense,setDefaultCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'

const ROOT=resolve(import.meta.dirname,'../..')
const wasmBytes=readFileSync(join(ROOT,'models/common/assets/kernels.wasm'))
const chunker=await loadChunker(readFileSync(join(ROOT,'models/textVSA/weights/chunker-i8.sc.gz')),{wasm:wasmBytes})
setDefaultCommonsense(await loadCommonsense(readFileSync(join(ROOT,'models/textVSA/weights/commonsense.json.gz'))))

function makeDiskKbProvider(){
  const candidates=[
    join(ROOT,'dist/build/knowledge'),
    join(ROOT,'..','wireVM-webmeet/dist/build/knowledge'),
    join(ROOT,'../..','wireVM-webmeet/dist/build/knowledge')
  ]
  const dir=candidates.find(p=>existsSync(join(p,'catalog.json')))
  if(!dir)return null
  const catalog=JSON.parse(readFileSync(join(dir,'catalog.json'),'utf8'))
  const tmp=mkdtempSync(join(tmpdir(),'wvm-wl-'))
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
test.after(()=>{kbProvider?.close()})

const mkRd=msg=>{
  const r=messageReading(msg,chunker.read(msg))
  for(const row of r)row.fromChunker=true
  return r
}
const mkRt=()=>({host:{groundedContext:true,kbProvider}})
const mkState=(labels=[])=>{
  const base=start(initial([]))
  const objects=labels.map((label,i)=>({kind:'node',id:'obj'+(i+1),label,members:[]}))
  return {...base,scene:{revision:labels.length?1:0,serial:labels.length,bars:[],objects}}
}

test('3.1 clean facts first: groundedNode rejects commonsense-only sets and allows public sets',()=>{
  const inf=freezeInferred({
    sets:[
      {id:'s1',spanLabel:'birds',normSpan:'birds',op:'find',items:['penguin','sparrow'],origin:'commonsense',source:'commonsense'},
      {id:'s2',spanLabel:'capitals',normSpan:'capitals',op:'rank',items:['Moscow','Paris'],origin:'public',source:'places-2'}
    ]
  })
  assert.equal(isTrustedDrawingSet(inf.sets[0]),false)
  assert.equal(isTrustedDrawingSet(inf.sets[1]),true)
  assert.equal(groundedNode(inf,{name:'birds'},'birds',{objects:[]}),null)
  const ok=groundedNode(inf,{name:'capitals'},'capitals',{objects:[]})
  assert.equal(ok?.kind,'series')
  assert.deepEqual(ok?.items,['Moscow','Paris'])
})

test('3.2 uncertain sets: Delete the ones that cannot swim keeps unknown rock untouched',async()=>{
  assert.ok(kbProvider)
  const state=mkState(['duck','rock','dog'])
  const inf=await prepareGroundedContext(mkRt(),state,mkRd('Delete the ones that cannot swim.'))
  const s=inf.sets.find(x=>x.op==='keep'||x.op==='filter')
  assert.ok(s,'expected keep set')
  assert.deepEqual(s.boardIds,[])
  assert.deepEqual(s.keptUnknown.map(u=>u.label),['rock'])
  const lookup=groundedLookup(inf,'the ones',state.scene)
  assert.equal(lookup?.status,'missing')
  assert.deepEqual(lookup?.keptUnknown.map(u=>u.label),['rock'])
})

test('3.3 Draw Peru with its capital grounds Peru and Lima from places-2',async()=>{
  assert.ok(kbProvider)
  const inf=await prepareGroundedContext(mkRt(),mkState([]),mkRd('Draw Peru with its capital.'))
  assert.ok(inf.facts.some(f=>f.subject==='Peru'&&f.relation==='capital'&&f.value==='Lima'&&f.origin==='public'))
  const s=inf.sets.find(x=>x.items.includes('Peru')&&x.items.includes('Lima'))
  assert.ok(s,'expected Peru+Lima set')
  assert.ok(inf.graph.edges.some(e=>e.from==='Peru'&&e.to==='Lima'&&e.label==='capital'))
})

test('3.5 board change + comparative ranking: Peru vs Chile larger -> Peru',async()=>{
  assert.ok(kbProvider)
  const state=mkState(['Peru','Chile'])
  const inf=await prepareGroundedContext(mkRt(),state,mkRd('Colour the larger one.'))
  const s=inf.sets.find(x=>x.op==='rank'&&x.kind==='board.node')
  assert.ok(s,'expected board comparative rank set')
  assert.deepEqual(s.items,['Peru'])
  assert.deepEqual(s.boardIds,['obj1'])
  assert.equal(s.axis,'area')
  const c=inf.conclusions.find(x=>x.answer==='Peru')
  assert.ok(c)
})

test('4 biographies and comparisons return entity names, never bare numbers',async()=>{
  assert.ok(kbProvider)
  const bio=await prepareGroundedContext(mkRt(),mkState([]),mkRd('Who was Agatha Christie?'))
  const bioConc=bio.conclusions.find(c=>c.rel==='biography')
  assert.ok(bioConc?.explanation.includes('1890'))
  assert.ok(bioConc?.explanation.includes('Torquay'))

  const lidia=await prepareGroundedContext(mkRt(),mkState([]),mkRd('Lidia ran 5 km and Marco ran 8 km. Who ran further?'))
  assert.equal(lidia.conclusions.find(c=>c.verdict==='value')?.answer,'Marco')

  const soup=await prepareGroundedContext(mkRt(),mkState([]),mkRd('The soup has 300 calories and the salad has 180. Which is the lighter meal?'))
  assert.equal(soup.conclusions.find(c=>c.verdict==='value')?.answer,'salad')
})

test('5.3 coreference distinguishes plural they/them/their from singular it',async()=>{
  assert.ok(kbProvider)
  const state=mkState(['ostrich'])
  const inf=await prepareGroundedContext(mkRt(),state,mkRd('Ostriches are big. Do they run fast?'))
  const theyRef=inf.referents.find(r=>r.normSpan==='they')
  assert.ok(theyRef,'expected plural referent for they')
  assert.match(theyRef.label,/ostriches/i)

  const itInf=await prepareGroundedContext(mkRt(),mkState(['box']),mkRd('Select it.'))
  const itRef=itInf.referents.find(r=>r.normSpan==='it')
  assert.ok(itRef,'expected singular referent for it')
  assert.equal(itRef.label,'box')
  assert.equal(itRef.entityId,'obj1')
})
