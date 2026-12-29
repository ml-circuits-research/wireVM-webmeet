// End-to-end Opus Review #7 verification suite on the REAL full-page pipeline:
//   syntacticChunker -> textVSA -> reasoning -> smallTalk -> ackFallbackModule
// Runs every case twice: groundedContext: false vs groundedContext: true,
// and prints a compact comparison table.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'
import {installCircuits} from '../../models/common/circuit-policy.mjs'
import {unpack} from '../../models/common/archive.mjs'
import {initial,start,edit} from '../../wireVMTools/diagram/scene.mjs'
import {ackFallbackModule} from '../../wireVMTools/common/dialog.mjs'
import {loadCommonsense,setDefaultCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {openSmallTalk,openReasoning,resolveTalkMenu,defaultReasonSure} from '../../models/textVSA/smalltalk.mjs'
import {loadCandidate} from '../../tools/simulation/load.mjs'

const ROOT=resolve(import.meta.dirname,'../..')
const WS=resolve(ROOT,'..')
const DATASET_DIR=process.env.SOP_LLM_DATASET
  ?resolve(process.env.SOP_LLM_DATASET)
  :[join(WS,'sop-llm-dataset'),join(WS,'..','sop-llm-dataset')].find(p=>existsSync(join(p,'datasets/common/simulation/batches/smalltalk181/labels.json')))

function makeDiskKbProvider(){
  const candidates=[
    join(ROOT,'dist/build/knowledge'),
    join(WS,'wireVM-webmeet/dist/build/knowledge'),
    join(WS,'..','wireVM-webmeet/dist/build/knowledge')
  ]
  const dir=candidates.find(p=>existsSync(join(p,'catalog.json')))
  if(!dir)return null
  const catalog=JSON.parse(readFileSync(join(dir,'catalog.json'),'utf8'))
  const tmp=mkdtempSync(join(tmpdir(),'wvm-gc-e2e-'))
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

const toBuf=p=>Uint8Array.from(readFileSync(p)).buffer
const nodeLabels=state=>(state?.scene?.objects??[]).filter(o=>o.kind==='node').map(o=>o.label)
const edgeSummary=state=>{
  const byId=new Map((state?.scene?.objects??[]).filter(o=>o.kind==='node').map(o=>[o.id,o.label]))
  return (state?.scene?.objects??[]).filter(o=>o.kind==='edge').map(e=>`${byId.get(e.start)??e.start}->${byId.get(e.end)??e.end}(${e.label||''})`)
}
const groupMembers=state=>{
  const byId=new Map((state?.scene?.objects??[]).filter(o=>o.kind==='node').map(o=>[o.id,o.label]))
  return (state?.scene?.objects??[]).filter(o=>o.kind==='group').map(g=>(g.members??[]).map(id=>byId.get(id)??id))
}
const seedBoard=(host,labels)=>{
  const base=start(initial([]))
  if(!labels?.length)return base
  let scene=base.scene
  let focus=''
  for(const label of labels){
    ;[scene,focus]=edit(host,scene,'node',{name:label})
  }
  return {...base,scene,focus}
}

async function createPipeline({groundedContext,kbProvider,chunker,labels,axes,sharedBuf,stBuf,rBuf,wasmBuf,stMenu,rMenu}){
  const sharedPath=join(ROOT,'models/textVSA/weights/starts162.zip')
  const cand=await loadCandidate('textVSA',sharedPath,undefined,undefined,{
    reusePrefix:false,circuits:false,syntacticChunker:true
  })
  installCircuits(cand.model)
  const stMod=await openSmallTalk({
    runtime:cand.runtime,menu:stMenu,hideReasonState:true,
    load:async n=>n==='kernels.wasm'?wasmBuf:n.endsWith('smallTalk.zip')?stBuf:sharedBuf,
    labels,axes,chunker
  })
  const rMod=await openReasoning({
    runtime:cand.runtime,sure:defaultReasonSure,menu:rMenu,
    load:async n=>n==='kernels.wasm'?wasmBuf:(n.endsWith('reasoning.zip')||n.endsWith('smallTalk.zip'))?rBuf:sharedBuf,
    labels,axes,chunker
  })
  const ackMod=ackFallbackModule()
  cand.runtime.host={...cand.runtime.host,smallTalk:true,groundedContext:Boolean(groundedContext),kbProvider}
  cand.runtime.dialog=[rMod,stMod,ackMod]
  const mkRd=msg=>{
    const r=messageReading(msg,chunker.read(msg))
    for(const row of r)row.fromChunker=true
    return r
  }
  return {
    runtime:cand.runtime,
    async runTurns(turns,seedLabels=[]){
      let state=seedBoard(cand.runtime.host,seedLabels)
      let last=null
      const transcript=[]
      for(const msg of turns){
        const rd=mkRd(msg)
        const res=await cand.model.run(cand.runtime,state,rd,msg)
        if(res?.session)state=res.session
        last=res
        transcript.push({msg,reply:res?.presentation?.text??res?.response??'',calls:(res?.calls??[]).map(c=>c.type),origin:res?.origin??''})
      }
      return {state,last,transcript,nodes:nodeLabels(state),edges:edgeSummary(state),groups:groupMembers(state)}
    },
    close(){cand.runtime.lib.close()}
  }
}

const CASES=[
  {
    id:'1-europe-capitals',
    label:'Draw the five largest capitals of Europe.',
    turns:['Draw the five largest capitals of Europe.'],
    check:r=>['Moscow','Paris','London','Madrid','Berlin'].every(c=>r.nodes.includes(c))
  },
  {
    id:'2-irina-cluj',
    label:'My sister Irina is a nurse. / She works in Cluj. / Draw what we have talked about.',
    turns:['My sister Irina is a nurse.','She works in Cluj.','Draw what we have talked about.'],
    check:r=>r.nodes.some(n=>/irina/i.test(n))&&r.nodes.some(n=>/cluj/i.test(n))
  },
  {
    id:'3-water-group',
    label:'(shark, camel, dolphin, crow) Group the ones that live in water.',
    seed:['shark','camel','dolphin','crow'],
    turns:['Group the ones that live in water.'],
    check:r=>r.groups.some(g=>g.includes('shark')&&g.includes('dolphin')&&!g.includes('camel')&&!g.includes('crow'))
  },
  {
    id:'4-oslo-rome',
    label:'I spent five days in Oslo and a week in Rome. / Draw only the city where I stayed longer.',
    turns:['I spent five days in Oslo and a week in Rome.','Draw only the city where I stayed longer.'],
    check:r=>r.nodes.includes('Rome')&&!r.nodes.includes('Oslo')
  },
  {
    id:'5-not-instrument',
    label:'(violin, drum, ladle) Is anything on my board not an instrument?',
    seed:['violin','drum','ladle'],
    turns:['Is anything on my board not an instrument?'],
    check:r=>{
      const reply=r.last?.presentation?.text??r.last?.response??''
      return /ladle/i.test(reply)&&!/violin.*drum.*ladle/i.test(reply)
    }
  },
  {
    id:'6-peru-capital',
    label:'Draw Peru with its capital.',
    turns:['Draw Peru with its capital.'],
    check:r=>{
      const reply=r.last?.presentation?.text??r.last?.response??''
      return (r.nodes.includes('Peru')&&r.nodes.includes('Lima'))||/lima/i.test(reply)
    }
  },
  {
    id:'7-peru-chile-larger',
    label:'Add Peru and Chile, then colour the larger one.',
    turns:['Add Peru and Chile, then colour the larger one.'],
    check:r=>{
      const objs=r.state?.scene?.objects??[]
      const peru=objs.find(o=>o.kind==='node'&&o.label==='Peru')
      const chile=objs.find(o=>o.kind==='node'&&o.label==='Chile')
      return Boolean(peru&&chile&&peru.colour!==chile.colour&&peru.colour!=='slate')
    }
  },
  {
    id:'8-delete-cannot-swim',
    label:'(duck, rock, dog) Delete the ones that cannot swim.',
    seed:['duck','rock','dog'],
    turns:['Delete the ones that cannot swim.'],
    check:r=>{
      const reply=r.last?.presentation?.text??r.last?.response??''
      return r.nodes.includes('rock')&&r.nodes.includes('duck')&&r.nodes.includes('dog')&&/rock|untouched|unknown|verify|could not/i.test(reply)
    }
  },
  {
    id:'9-agatha-christie',
    label:'Who was Agatha Christie?',
    turns:['Who was Agatha Christie?'],
    check:r=>/1890|torquay|writer/i.test(r.last?.presentation?.text??r.last?.response??'')
  },
  {
    id:'10-rivers-of-malta',
    label:'Draw the rivers of Malta.',
    turns:['Draw the rivers of Malta.'],
    check:r=>{
      const reply=r.last?.presentation?.text??r.last?.response??''
      return r.nodes.length===0&&/no river|nothing|no record|found nothing/i.test(reply)
    }
  }
]

test('e2e Opus #7: full-page textVSA + reasoning + smallTalk with vs without groundedContext',async()=>{
  assert.ok(DATASET_DIR,'expected SOP_LLM_DATASET or sibling sop-llm-dataset')
  const kbProvider=makeDiskKbProvider()
  assert.ok(kbProvider,'expected dist/build/knowledge shards')

  const labelsPath=join(DATASET_DIR,'datasets/common/simulation/batches/smalltalk181/labels.json')
  const axesPath=join(DATASET_DIR,'worlds/profiling/discovery/axes.json')
  const labels=JSON.parse(readFileSync(labelsPath,'utf8'))
  const axes=JSON.parse(readFileSync(axesPath,'utf8'))
  const wasmBytes=readFileSync(join(ROOT,'models/common/assets/kernels.wasm'))
  const wasmBuf=Uint8Array.from(wasmBytes).buffer
  const chunker=await loadChunker(readFileSync(join(ROOT,'models/textVSA/weights/chunker-i8.sc.gz')),{wasm:wasmBytes})
  setDefaultCommonsense(await loadCommonsense(readFileSync(join(ROOT,'models/textVSA/weights/commonsense.json.gz'))))

  const sharedBuf=toBuf(join(ROOT,'models/textVSA/weights/starts162.zip'))
  const stBuf=toBuf(join(ROOT,'models/textVSA/weights/smalltalk.zip'))
  const rBuf=toBuf(join(ROOT,'models/textVSA/weights/reasoning.zip'))
  const stArch=await unpack(stBuf.slice(0))
  const rArch=await unpack(rBuf.slice(0))
  const stMenu=await resolveTalkMenu(labels,axes,stArch.get('manifest.json')?.dataset)
  const rMenu=await resolveTalkMenu(labels,axes,rArch.get('manifest.json')?.dataset)

  const off=await createPipeline({groundedContext:false,kbProvider,chunker,labels,axes,sharedBuf,stBuf,rBuf,wasmBuf,stMenu,rMenu})
  const on=await createPipeline({groundedContext:true,kbProvider,chunker,labels,axes,sharedBuf,stBuf,rBuf,wasmBuf,stMenu,rMenu})
  try{
    const rows=[]
    for(const tc of CASES){
      const rOff=await off.runTurns(tc.turns,tc.seed??[])
      const rOn=await on.runTurns(tc.turns,tc.seed??[])
      const pOff=tc.check(rOff)
      const pOn=tc.check(rOn)
      rows.push({
        id:tc.id,
        offPass:pOff,
        onPass:pOn,
        offNodes:rOff.nodes,
        onNodes:rOn.nodes,
        offGroups:rOff.groups,
        onGroups:rOn.groups,
        offReply:(rOff.last?.presentation?.text??rOff.last?.response??'').replace(/\n/g,' | '),
        onReply:(rOn.last?.presentation?.text??rOn.last?.response??'').replace(/\n/g,' | '),
        onCalls:(rOn.last?.calls??[]).map(c=>c.type),
        onOrigins:(rOn.last?.calls??[]).map(c=>c.origin||'textVSA')
      })
    }
    console.log('\n=== E2E OPUS #7 COMPARISON (OFF vs ON) ===')
    for(const r of rows){
      console.log(`[${r.id}] OFF=${r.offPass?'PASS':'FAIL'} ON=${r.onPass?'PASS':'FAIL'}`)
      console.log(`  OFF reply="${r.offReply}" nodes=${JSON.stringify(r.offNodes)} groups=${JSON.stringify(r.offGroups)}`)
      console.log(`  ON  reply="${r.onReply}" nodes=${JSON.stringify(r.onNodes)} groups=${JSON.stringify(r.onGroups)} calls=${JSON.stringify(r.onCalls)}`)
    }
    const offScore=rows.filter(r=>r.offPass).length
    const onScore=rows.filter(r=>r.onPass).length
    console.log(`TOTAL: OFF=${offScore}/${rows.length}, ON=${onScore}/${rows.length}`)
    assert.ok(onScore>=offScore,`expected groundedContext:true (${onScore}) >= false (${offScore})`)
  }finally{
    off.close()
    on.close()
    kbProvider.close()
  }
})
