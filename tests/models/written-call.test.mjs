// The call of wireVSA as a vector: what a wire puts in a pair, and the cleaning of the call under the schema of its tool.
import test from 'node:test'
import assert from 'node:assert/strict'
import {atomBytes,seed} from '../../models/common/encoder.mjs'
import {holes} from '../../models/common/holes.mjs'
import {wireKeys} from '../../models/common/wires.mjs'
import {calls} from '../../models/wireVSA/calls.mjs'

const dim=1024,width=8
const atom=id=>{const b=atomBytes(id,dim);return Float32Array.from({length:dim},(_,j)=>((b[j>>3]>>>(j&7))&1)*2-1)}
const bind=(a,b)=>a.map((x,i)=>x*b[i])
const names=[['vm.value','text','str'],['draw.set','target','ref'],['draw.set','value','ref']]
const role=name=>seed('r'+JSON.stringify([...name,0]))
const text=(word)=>[[seed('rtype'),seed('vvm.value')],[role(names[0]),seed('v'+word)]]
const node=[[seed('rtype'),seed('vscene.node')]]
// Classes: 1 a node, 2 a text. draw.set takes a node and a text.
const config={dim,ops:[null,'draw.set','draw.drop'],slots:[[],['target','value'],['target']],public:[{}],
  domain:[[[],[]],[[false,true,false],[false,false,true]],[[false,true,false],[]]]}
const rep={handles:['p','n1','n2','a','b','again',null],types:[2,1,1,2,2,2,0],features:[node,node,text('star'),text('circle'),text('star'),[[seed('rcontrol'),seed('vchoose')]]]}
const known=[text('shape')]

test('a text puts itself, every other wire a hole counted in its class',()=>{
  const {constants,begin}=holes(names,known),{held,own}=begin()(rep)
  assert.deepEqual(constants,[seed('vshape')])
  assert.deepEqual(held.slice(1),['vHOLE 1 1','vHOLE 1 2','vstar','vcircle','vstar','vHOLE 0 1'].map(seed))
  assert.deepEqual(own.slice(1),[true,true,false,false,false,true])
})

test('a link is written as the key bound to what it points at, and the wire says its own',()=>{
  const {begin}=holes(names,known),{held}=begin()(rep),target=role(names[1])
  const pairs=[[seed('rtype'),seed('vdraw.set')],[target,seed('vreference')],[seed('raddress'),seed('vsession')]]
  const wire=wireKeys(names)(pairs,[[2,target]],held,seed('vHOLE 9 1'))
  assert.deepEqual(wire,[pairs[0],[target,seed('vHOLE 1 2')],[seed('rwire'),seed('vHOLE 9 1')]])
})

test('the call is cleaned by likeness: the tool among all, then each key among the values its schema allows',()=>{
  const {begin}=holes(names,known),{held}=begin()(rep)
  // The state writes TYPE*draw.set with noise; each question looks at one wire, whose place is its key.
  const keys=rep.handles.map((_,j)=>Float32Array.from({length:width},(_,k)=>+(k===j)))
  const wanted=[2,5];let asked=0
  const noisy=bind(atom(seed('rtype')),atom(seed('vdraw.set'))).map((x,i)=>x+3*Math.sin(i*i))
  const math={width,mat:key=>key==='write'?noisy:new Float32Array(width),ff:()=>keys[wanted[asked++]].map(x=>40*x)}
  const {op,chosen,scores}=calls({config,math})(new Float32Array(width),keys,rep,held)
  assert.equal(config.ops[op],'draw.set')
  assert.deepEqual(chosen,wanted,'of two wires with the same text, the one that was looked at')
  assert.deepEqual(scores.map(s=>Object.keys(s)),[['n1','n2'],['p','a','b','again']],'only what the schema allows')
})
