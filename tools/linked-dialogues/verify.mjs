// Training-only label verification. Human-readable requests go to the published
// syntax reader. The independent author supplies the desired structured edits.
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {dataset,openModel} from '../../models/common/release.mjs'
import {program,sentences} from '../../models/common/training/translate.mjs'
import {wireTarget} from '../../wireVMTools/common/policy-contract.mjs'
import {handle} from '../../wireVMTools/common/wires.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {dump,restore} from '../../wireVMTools/common/state.mjs'
import manifest from '../../../nlu-demo/docs/build/manifest.mjs'
const docs=new URL('../../../nlu-demo/docs/',import.meta.url)
const hash=b=>createHash('sha256').update(b).digest('hex')
const home=join(dataset,'datasets/diagram/linked-dialogues-v1')
const out=process.argv[2]
await mkdir(out)
globalThis.fetch=async url=>{
  assert(new URL(url).href.startsWith(docs.href))
  return new Response(await readFile(new URL(url)))
}
const {createReader,rvss}=await import('../../../nlu-demo/docs/build/nlu/soplang-nlu.mjs')
const weights=await readFile(new URL('build/nlu/rvss.zip',docs))
const reader=hash(weights)
assert.equal(reader,manifest.files['nlu/rvss.zip'].sha256)
const engine=await createReader({strategy:rvss,readings:1,modelUrl:Uint8Array.from(weights).buffer})
const {runtime}=await openModel('wireVSS',{weights:false})
const lib=runtime.lib
const line=(file,obj)=>writeFile(join(out,file+'.jsonl'),JSON.stringify(obj)+'\n',{flag:'a'})
const literal=v=>'literal.'+handle(v)
const sources={}
const tally={accepted:0,rejected:0,trainingTurns:0,operations:{},reader}
function labels(scene){
  const nodes=new Map(scene.objects.filter(o=>o.kind==='node').map(o=>[o.label,o.id]))
  const reverse=id=>scene.objects.find(o=>o.id===id).label
  const edges=scene.objects.filter(o=>o.kind==='edge').map(o=>[reverse(o.start),reverse(o.end)])
  const colours=new Map(scene.objects.filter(o=>o.kind==='node').map(o=>[o.label,o.colour]))
  return {nodes,edges,colours}
}
async function verify(before,syntax,goal,trace){
  const tx=request(runtime,before,sentences(syntax))
  const expected=labels(before.scene)
  const id=name=>{
    assert(expected.nodes.has(name),'Unknown author reference '+name)
    return expected.nodes.get(name)
  }
  const width=lib.config.positions
  const send=async(type,args)=>{
    const command={type:'tool.draw-'+type,args}
    trace.push(command)
    wireTarget(lib.config,tx.enc,command)
    assert(tx.enc.features.length<=width,'Position limit before command')
    await tx.step(command)
  }
  for(const name of goal.add??[]){
    assert(!expected.nodes.has(name),'Duplicate author name '+name)
    const past=new Set(tx.enc.handles)
    await send('node',{name:literal(name)})
    const created=[...new Set(tx.enc.handles.filter(k=>!past.has(k)&&lib.config.classes[tx.enc.types[tx.enc.handles.indexOf(k)]]==='draw.node'))]
    assert.equal(created.length,1,'New node not exposed by executor')
    expected.nodes.set(name,created[0])
  }
  for(const [a,b] of goal.connect??[]){
    await send('arrow',{from:id(a),to:id(b)})
    expected.edges.push([a,b])
  }
  for(const [name,colour] of goal.paint??[]){
    await send('set',{target:id(name),property:'p.colour',value:literal(colour)})
    expected.colours.set(name,colour)
  }
  for(const [name,to] of goal.rename??[]){
    assert(!expected.nodes.has(to))
    const target=id(name)
    await send('rename',{target,name:literal(to)})
    expected.nodes.delete(name)
    expected.nodes.set(to,target)
    if(expected.colours.has(name)){
      expected.colours.set(to,expected.colours.get(name))
      expected.colours.delete(name)
    }
    expected.edges=expected.edges.map(edge=>edge.map(k=>k===name?to:k))
  }
  assert(trace.length&&trace.length<=lib.config.limit)
  assert(tx.enc.features.length<=width,'Position limit before STOP')
  wireTarget(lib.config,tx.enc,null)
  const result=tx.finish()
  const actual=labels(result.session.scene)
  assert.deepEqual(actual.nodes,expected.nodes)
  assert.deepEqual(actual.edges,expected.edges)
  for(const [name,c] of expected.colours)assert.equal(actual.colours.get(name),c)
  assert.equal(result.session.scene.objects.length,actual.nodes.size+actual.edges.length)
  assert.equal(result.session.scene.bars.length,0)
  return result
}
const seen=new Set()
try{
  for(const file of (await readdir(home)).filter(f=>f.startsWith('agent-')&&f.endsWith('.jsonl')).sort()){
    const raw=await readFile(join(home,file),'utf8')
    sources[file]=hash(raw)
    for(const example of raw.trim().split('\n').map(JSON.parse)){
      assert.equal(example.split,'train')
      assert(!seen.has(example.id))
      seen.add(example.id)
      let state=start(initial([]))
      const rows=[],audit=[]
      for(const [i,goal] of example.turns.entries()){
        const text=goal.say
        const prediction=await engine.propose(text)
        const syntax=prediction.candidates[0]?.sop
        const step={i,text,syntax,calls:[]}
        audit.push(step)
        try{
          assert(syntax,prediction.error??'No reading')
          const result=await verify(state,syntax,goal,step.calls)
          const sop=dump(runtime.host,result.session)
          state=restore(runtime.host,sop)
          step.after=sop
          rows.push({module:'diagram',source:'linked-dialogues-v1',split:'train',session:example.id,turn:i,
            text,syntax,calls:program(step.calls),expected:result.response})
        }catch(e){step.error=e.message;break}
      }
      const accepted=rows.length===example.turns.length
      await line('traces',{id:example.id,accepted,audit})
      if(accepted){
        for(const step of audit)tally.operations[step.calls.length]=(tally.operations[step.calls.length]??0)+1
        await line('verified',rows)
        tally.accepted++
        tally.trainingTurns+=rows.length
      }else tally.rejected++
      console.log(example.id,accepted?'accepted':audit.at(-1).error.slice(0,100))
    }
  }
  await writeFile(join(out,'report.json'),JSON.stringify({sources,...tally},null,2)+'\n')
}finally{await engine.close();await lib.close()}
