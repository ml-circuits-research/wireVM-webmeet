// The one rule for deletions: a sign that something is to go, anywhere in the message.
import test from 'node:test'
import assert from 'node:assert/strict'
import {asksRemoval} from '../../wireVMTools/diagram/parameters/removal.mjs'
const said=(text,negated=[],names=[])=>({parts:text.split(' ').map((value,index)=>({value,key:value.toLowerCase(),index,sentence:0,literal:names.includes(value),
  symbol:false,roles:negated.includes(value)?['negation']:[],types:[],wires:[]}))})

test('words of removing and of going ask for a deletion',()=>{
  for(const text of ['Lose Kiln','zap the star','every star should go','Kiln goes','take Kiln off','out with Kiln','dropping Kiln would help','Kiln can disappear'])
    assert.equal(asksRemoval(said(text)),true,text)
})
test('a denial asks for a deletion, and so does keeping only some',()=>{
  for(const text of ['no more Kiln','we can do without Kiln','nothing should remain','keep only Kiln and Oven','just leave Kiln'])
    assert.equal(asksRemoval(said(text)),true,text)
  assert.equal(asksRemoval(said("we don't need Kiln",["don't"])),true)
})
test('a message with none of these does not',()=>{
  for(const text of ['get Kiln and colour it gold','take Kiln for a second','same with Kiln','Kiln still owes arrows to some','I called the number on Kiln','keep Kiln blue','only Kiln is blue','Kiln too'])
    assert.equal(asksRemoval(said(text)),false,text)
})
test('a word inside a quoted name is no sign',()=>{
  assert.equal(asksRemoval(said('colour Drop gold',[],['Drop'])),false)
})

test('a verb read together with its particle is a sign: "take away", "out of"',()=>{
  const joined=(...keys)=>({parts:keys.map((key,index)=>({value:key,key,index,sentence:0,literal:/^[A-Z]/.test(key),symbol:false,roles:[],types:[],wires:[]}))})
  assert.equal(asksRemoval(joined('take away','Kiln')),true)
  assert.equal(asksRemoval(joined('get','Kiln','out of','there')),true)
  assert.equal(asksRemoval(joined('look at','Kiln')),false)
})

test('a denial of something else than needing or staying is no sign, and a deletion may be named by its noun',()=>{
  for(const text of ['Kiln is not blue',"I didn't mean Kiln",'nobody saw Kiln'])
    assert.equal(asksRemoval(said(text,['not',"didn't"])),false,text)
  assert.equal(asksRemoval(said('two deletions , Kiln and Oven')),true)
})

test('a word that only looks like a form of a word of removing is no sign',()=>{
  for(const text of ['Rosie now rides the number 9','Ida was riding home','bind Kiln to Oven','she scraped the pan'])
    assert.equal(asksRemoval(said(text)),false,text)
  for(const text of ['getting rid of Kiln','axing Kiln','he binned Kiln','cutting Kiln','Kiln vanishes'])
    assert.equal(asksRemoval(said(text)),true,text)
})

test('the verb of a denied clause is no sign, except in a question',()=>{
  const denied=form=>({sentences:[[{id:'x0',type:'syntax.clause',slots:[['form','atom',form],['negation','str','not'],['verb','str','erase']]}]],
    parts:['Kiln','must','not','erase'].map((key,index)=>({value:key,key:key.toLowerCase(),index,sentence:0,literal:false,symbol:false,
      roles:key==='not'?['negation']:key==='erase'?['verb']:[],types:[],wires:key==='Kiln'?['x1']:['x0']}))})
  assert.equal(asksRemoval(denied('declarative')),false)
  assert.equal(asksRemoval(denied('imperative')),false)
  assert.equal(asksRemoval(denied('interrogative')),true)
})
