// textVSA: the words of a message in, one vector for the call out.
import test from 'node:test'
import assert from 'node:assert/strict'
import {atomBytes,seed} from '../../models/common/encoder.mjs'
import {spans,pieces,takenOut,words} from '../../models/textVSA/words.mjs'
import {calls} from '../../models/textVSA/calls.mjs'

const dim=1024,width=8
const atom=text=>{const b=atomBytes(seed(text),dim);return Float32Array.from({length:dim},(_,j)=>((b[j>>3]>>>(j&7))&1)*2-1)}
const bind=(a,b)=>a.map((x,i)=>x*b[i])

test('a text stands wherever the message says it, also inside words that the reader keeps as one',()=>{
  const said=['Hang','Kiln','off','of the','old','Kiln']
  assert.deepEqual(spans(said,'Kiln'),[[1,1],[5,5]])
  assert.deepEqual(spans(said,'old Kiln'),[[4,5]])
  assert.deepEqual(spans(said,'off of'),[[2,3]])
  assert.deepEqual(spans(said,'Mill'),[])
})

test('a word is cut into the longest pieces of the vocabulary, without case and accents',()=>{
  const vocab=new Map(['[UNK]','kiln','##s','cafe',"'",'s','-'].map((p,i)=>[p,i]))
  assert.deepEqual(pieces('Kilns',vocab),[1,2])
  assert.deepEqual(pieces('Café',vocab),[3])
  assert.deepEqual(pieces("Kiln's",vocab),[1,4,5])
  assert.deepEqual(pieces('xyz',vocab),[0])
})

test('the syntax is taken out, and a text gets its places, the pauses beside it and the mean of the pieces of its words',()=>{
  assert.deepEqual(['syntax.clause','vm.evidence','vm.value','draw.outcome'].map(takenOut),[true,true,false,false])
  // Two pieces: "red" says 127 of the first number, "kiln" of the second.
  const body=new ArrayBuffer(3*(4+width));new Float32Array(body,0,3).fill(1);const table=new Int8Array(body,12);table[width]=127;table[2*width+1]=127
  const read=words({files:new Map([['said',body],['vocab.json',['[UNK]','red','kiln']]]),math:{width},manifest:{said:{pieces:3,width}}})
  const wires=[{id:'c',type:'syntax.clause',slots:[]},{id:'v',type:'vm.value',slots:[['text','str','red kiln']]}]
  const {gone,held}=read({handles:['p','c','v',null],features:[[],[],[]],message:{wires,words:['the','red','kiln'],pauses:[true,true,false]}})
  assert.deepEqual([...gone],[0])
  const at=k=>[seed('rposition'),seed('vPLACE '+k)],pause=side=>[seed('rpause'),seed('v'+side)]
  assert.deepEqual(held.get(1).places,[at(1),at(2),pause('before'),pause('after')])
  assert.deepEqual([...held.get(1).meaning].slice(0,3),[63.5,63.5,0])
})

test('the call is one vector: the tool among all, then each key among the wires that its schema allows',()=>{
  const config={dim,ops:[null,'draw.set','draw.drop'],slots:[[],['target','value'],['target']],public:[{}],
    domain:[[[],[]],[[false,true,false],[false,false,true]],[[false,true,false],[]]]}
  const rep={handles:['p','n1','n2','a','hidden','b',null],types:[2,1,1,2,2,2,0],features:[]}
  const keys=rep.handles.map((_,j)=>j===4?undefined:Float32Array.from({length:width},(_,k)=>+(k===j))),codes=keys.map((_,j)=>atom('code '+j))
  const role=key=>atom('r'+JSON.stringify(['draw.set',key,'ref',0]))
  // TYPE*draw.set + TARGET*code of n2 + VALUE*code of b, and noise.
  const call=bind(atom('rtype'),atom('vdraw.set')).map((x,i)=>x+bind(role('target'),codes[2])[i]+bind(role('value'),codes[5])[i]+Math.sin(i*i))
  const math={ff:()=>call,mat:(name,key)=>codes[key.indexOf(1)]}
  const {op,chosen,scores}=calls({config,math})(new Float32Array(width),keys,rep)
  assert.equal(config.ops[op],'draw.set')
  assert.deepEqual(chosen,[2,5])
  assert.deepEqual(scores.map(s=>Object.keys(s)),[['n1','n2'],['p','a','b']],'neither what the schema refuses nor what is not shown')
})
