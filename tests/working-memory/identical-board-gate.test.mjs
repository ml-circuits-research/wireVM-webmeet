// Opus Review #8 §1 Gate: "A name is not a question".
// Verifies that ALL 7 literal-name failure cases plus 50 plain drawing cases produce
// IDENTICAL results with workingMemory ON vs workingMemory OFF (no KB set expansion,
// no spurious nothing-found, and hard cap <= 12 nodes on draw-node set expansion).
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'
import {buildWorkingMemory,freezeWorkingMemory} from '../../wireVMTools/common/working-memory/index.mjs'
import {groundedNode} from '../../wireVMTools/diagram/grounded-step1.mjs'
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
  const tmp=mkdtempSync(join(tmpdir(),'wvm-gate-'))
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

const emptyState=()=>({index:0,scene:{objects:[],serial:0,revision:0,bars:[]},focus:'',pending:null,world:emptyWorld(),talk:{}})
const mkRt=on=>({host:{groundedContext:on,kbProvider}})
const rd=msg=>messageReading(msg,chunker.read(msg))

// All 7 Opus §1 literal-name cases
const OPUS1_CASES=[
  {msg:'Draw a square called City and a circle called Village.',names:['City','Village']},
  {msg:'Create a box named Mountain.',names:['Mountain']},
  {msg:'Draw a box called River and a box called Bridge, then connect them.',names:['River','Bridge']},
  {msg:'Draw Station, Hotel and Museum in a row.',names:['Station','Hotel','Museum']},
  {msg:'Add "Hotel".',names:['Hotel']},
  {msg:'Connect Bakery to Market.',names:['Bakery','Market']},
  {msg:'Draw Kenya and link it to its main city.',names:['Kenya','main city']}
]

// 50 plain drawing cases (including bare nouns that happen to exist in KB tables!)
const PLAIN_DRAWING_CASES=[
  'Add a box called Alpha.',
  'Add a circle called Beta.',
  'Draw Gamma and Delta.',
  'Draw Order, Payment and Shipping in a row.',
  'Add a box named Server.',
  'Add a box named Client.',
  'Add a box named Database.',
  'Add a box named Cache.',
  'Add a box named Queue.',
  'Add a box named Worker.',
  'Draw Intake, Review and Approval.',
  'Draw a node called Lake.',
  'Draw a node called Island.',
  'Draw a node called Desert.',
  'Draw a node called Forest.',
  'Draw a node called Country.',
  'Draw a node called Capital.',
  'Draw a node called River.',
  'Draw a node called City.',
  'Draw a node called Mountain.',
  'Add "Bakery".',
  'Add "Pharmacy".',
  'Add "Restaurant".',
  'Add "Library".',
  'Add "School".',
  'Add "Bank".',
  'Add "Airport".',
  'Add "Harbor".',
  'Add "Factory".',
  'Add "Office".',
  'Add a box titled Report.',
  'Add a box labelled Summary.',
  'Add a box named Budget.',
  'Add a box named Invoice.',
  'Add a box named Contract.',
  'Connect Start to Finish.',
  'Connect Input to Output.',
  'Connect Plan to Build.',
  'Connect Build to Test.',
  'Connect Test to Deploy.',
  'Draw Kitchen, Hall and Garden.',
  'Draw Reception, Lounge and Patio.',
  'Draw Studio, Gallery and Archive.',
  'Draw Workshop, Depot and Yard.',
  'Draw Lobby, Corridor and Exit.',
  'Draw a square called Shop.',
  'Draw a circle called Store.',
  'Draw a triangle called Bar.',
  'Draw a diamond called Cafe.',
  'Draw a box called Park.'
]

test('Opus §1: all 7 literal-name cases are identical ON vs OFF',async()=>{
  assert.ok(kbProvider)
  for(const {msg,names} of OPUS1_CASES){
    const r=rd(msg)
    const st=emptyState()
    const wmOff=await buildWorkingMemory(mkRt(false),st,r)
    const wmOn=await buildWorkingMemory(mkRt(true),st,r)
    assert.equal(wmOff,null)
    assert.ok(wmOn)
    assert.equal(wmOn.sets.length,0,'expected 0 KB sets for literal case: '+msg+' got '+JSON.stringify(wmOn.sets))
    assert.equal(wmOn.nothings.length,0,'expected 0 nothings for literal case: '+msg+' got '+JSON.stringify(wmOn.nothings))
    for(const name of names){
      assert.equal(groundedNode(wmOn,{name},name,st.scene),null,'groundedNode must stay null for literal '+name+' in: '+msg)
    }
  }
})

test('Identical-board gate: 50 plain drawing cases have workingMemory ON === OFF',async()=>{
  assert.ok(kbProvider)
  assert.equal(PLAIN_DRAWING_CASES.length,50)
  for(const msg of PLAIN_DRAWING_CASES){
    const r=rd(msg)
    const st=emptyState()
    const wmOff=await buildWorkingMemory(mkRt(false),st,r)
    const wmOn=await buildWorkingMemory(mkRt(true),st,r)
    assert.equal(wmOff,null)
    assert.equal(wmOn.sets.length,0,'unexpected set for plain drawing case: '+msg)
    assert.equal(wmOn.nothings.length,0,'unexpected nothing for plain drawing case: '+msg)
  }
})

test('Opus §1: draw-node set expansion is hard-capped at <= 12 nodes unless user gave a higher limit',()=>{
  const fifteen=Array.from({length:15},(_,i)=>'City'+(i+1))
  const wmNoLimit=freezeWorkingMemory({
    sets:[{id:'s1',spanLabel:'cities of X',normSpan:'cities of x',op:'find',kind:'city',items:fifteen,limit:null,origin:'public',source:'places-2'}]
  })
  const blocked=groundedNode(wmNoLimit,{name:'cities of X'},'cities of X',{objects:[]})
  assert.equal(blocked?.kind,'too-many')
  assert.equal(blocked?.count,15)
  assert.equal(blocked?.limit,12)

  const wmExplicit=freezeWorkingMemory({
    sets:[{id:'s1',spanLabel:'15 cities of X',normSpan:'15 cities of x',op:'find',kind:'city',items:fifteen,limit:15,origin:'public',source:'places-2'}]
  })
  const allowed=groundedNode(wmExplicit,{name:'15 cities of X'},'15 cities of X',{objects:[]})
  assert.equal(allowed?.kind,'series')
  assert.equal(allowed?.items.length,15)
})

test('Full-page identical-board gate: actual final board objects, edges, and properties match ON vs OFF',async()=>{
  assert.ok(kbProvider)
  const {loadCandidate}=await import('../../tools/simulation/load.mjs')
  const {installCircuits}=await import('../../models/common/circuit-policy.mjs')
  const {unpack}=await import('../../models/common/archive.mjs')
  const {openSmallTalk,openReasoning,resolveTalkMenu}=await import('../../models/textVSA/smalltalk.mjs')
  const {ackFallbackModule}=await import('../../wireVMTools/common/dialog.mjs')
  const {initial,start}=await import('../../wireVMTools/diagram/scene.mjs')
  const labels=JSON.parse(readFileSync(join(WS,'sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json'),'utf8'))
  const axes=JSON.parse(readFileSync(join(WS,'sop-llm-dataset/worlds/profiling/discovery/axes.json'),'utf8'))
  const wasmBuf=Uint8Array.from(wasmBytes).buffer
  const toBuf=p=>Uint8Array.from(readFileSync(join(ROOT,p))).buffer
  const sharedBuf=toBuf('models/textVSA/weights/starts162.zip')
  const stBuf=toBuf('models/textVSA/weights/smalltalk.zip')
  const rBuf=toBuf('models/textVSA/weights/reasoning.zip')
  const stMenu=await resolveTalkMenu(labels,axes,(await unpack(stBuf.slice(0))).get('manifest.json')?.dataset)
  const rMenu=await resolveTalkMenu(labels,axes,(await unpack(rBuf.slice(0))).get('manifest.json')?.dataset)

  const cand=await loadCandidate('textVSA',join(ROOT,'models/textVSA/weights/starts162.zip'),undefined,undefined,{reusePrefix:false,circuits:false,syntacticChunker:true})
  try{
    installCircuits(cand.model)
    const stMod=await openSmallTalk({runtime:cand.runtime,menu:stMenu,hideReasonState:true,load:async n=>n==='kernels.wasm'?wasmBuf:n.endsWith('smallTalk.zip')?stBuf:sharedBuf,labels,axes,chunker})
    const rMod=await openReasoning({runtime:cand.runtime,menu:rMenu,load:async n=>n==='kernels.wasm'?wasmBuf:n.endsWith('reasoning.zip')||n.endsWith('smallTalk.zip')?rBuf:sharedBuf,labels,axes,chunker})
    const mkFullRd=msg=>{const r=messageReading(msg,chunker.read(msg));for(const row of r)row.fromChunker=true;return r}
    const boardShape=scene=>{
      const objs=scene?.objects??[]
      const byId=new Map(objs.map(o=>[o.id,o]))
      const nodes=objs.filter(o=>o.kind==='node').map(o=>({
        label:o.label,colour:o.colour,background:o.background,shape:o.shape,size:o.size,style:o.style
      })).sort((a,b)=>a.label.localeCompare(b.label))
      const edges=objs.filter(o=>o.kind==='edge').map(o=>({
        from:byId.get(o.start)?.label??o.start,
        to:byId.get(o.end)?.label??o.end,
        label:o.label
      })).sort((a,b)=>(a.from+a.to+a.label).localeCompare(b.from+b.to+b.label))
      return {nodes,edges}
    }
    const runSeq=async(turns,grounded)=>{
      const rt={
        ...cand.runtime,
        host:{...cand.runtime.host,smallTalk:true,groundedContext:grounded,kbProvider},
        lib:{...cand.runtime.lib,knowledgeProvider:kbProvider},
        dialog:[rMod,stMod,...(cand.runtime.host?.acknowledge?[ackFallbackModule(cand.runtime.host.acknowledge)]:[])]
      }
      let s=start(initial([]),'')
      for(const t of turns){
        const res=await cand.model.run(rt,s,mkFullRd(t),t)
        if(!res.error&&!res.cancelled&&res.session)s=res.session
      }
      return boardShape(s.scene)
    }

    const scenarios=[
      ['Draw a square called City and a circle called Village.'],
      ['Create a box named Mountain.'],
      ['Draw Station, Hotel and Museum in a row.'],
      ['Add Upper Lake and Lower Lake. Connect Upper Lake to Lower Lake.'],
      ['Add alpha and beta. Connect alpha to beta.','Turn the arrows around.'],
      ['Connect Bakery to Market.']
    ]
    for(const turns of scenarios){
      const off=await runSeq(turns,false)
      const on=await runSeq(turns,true)
      assert.deepEqual(on,off,'board mismatch ON vs OFF for: '+turns.join(' | '))
    }
  }finally{
    cand.runtime.lib.close()
  }
})
