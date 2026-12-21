// Encode independent node/view pairs using the same public wire constructors
// as the editor. Their revision reference is bound to the current board at fit time.
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {hasher} from '../../../models/common/encoder.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {represent} from '../../../wireVMTools/common/wires.mjs'
import {encoder} from '../encode.mjs'
const {runtime}=await openModel(process.argv[2],{weights:false})
try{
  const c=runtime.lib.config
  c.positions=runtime.host.positions=4096
  c.limit=runtime.host.limit=4096
  c.workingWires=runtime.host.workingWires=8192
  const codec=encoder(runtime)
  const names=Array.from({length:2047},(_,i)=>['Stock '+(10001+i),['grey','blue','green','red'][i%4]])
  const scene=initial(names)
  scene.serial=10000+names.length
  for(const [i,o] of scene.objects.entries()){
    o.id='obj'+(10001+i)
    o.x=i%50*320
    o.y=Math.floor(i/50)*200
  }
  if(scene.layout)scene.layout.order=scene.objects.map(o=>o.id)
  const wires=request(runtime,start(scene),[]).stateWires.slice(0,1+names.length*2)
  assert.equal(wires.length,4095)
  assert.equal(wires[0].type,'draw.revision')
  for(let j=1;j<wires.length;j+=2){
    assert.equal(wires[j].type,'draw.node')
    assert.equal(wires[j+1].type,'draw.view')
  }
  const enc=represent(c,wires,[])
  const packed=codec.encode([{enc,targets:[[4095,0,-1,-1,-1,-1]]}])
  const tag=origin=>hasher(c.bins)('source',origin)[2]
  console.log(JSON.stringify({...codec.header,state:tag('state'),input:tag('input'),revision:c.classes.indexOf('draw.revision')}))
  for await(const line of createInterface({input:process.stdin})){
    const q=JSON.parse(line)
    console.log(JSON.stringify(q.seeds?codec.atoms(q.seeds):packed))
  }
}finally{await runtime.lib.close()}
