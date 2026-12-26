// Several arrows told in words, and one arrow told by an end. Mechanics only, no policy accuracy.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str} from '../../wireVMTools/common/wires.mjs'
import {initial,add,nodes} from '../../wireVMTools/diagram/scene.mjs'
import {requestScope} from '../../wireVMTools/diagram/parameters/index.mjs'
import {findParameters} from '../../wireVMTools/diagram/parameters/references.mjs'
const c={ink:{red:1},cat:{style:{}},book:{shape:{circle:1},scale:{small:1}},parameterRules:{lookup:true}}
let scene=initial(['Kiln','Glaze','Mill','Oven'].map(x=>[x,'red']))
const id=label=>nodes(scene).find(o=>o.label===label).id
for(const [a,b] of [['Kiln','Glaze'],['Mill','Oven'],['Glaze','Mill'],['Oven','Kiln']])[scene]=add(scene,'edge','',{start:id(a),end:id(b)})
const name=k=>nodes(scene).find(o=>o.id===k)?.label
const find=(text,query,drawing=scene)=>{
  // "goes/verb": the role of a word where it is not a nominal.
  const words=text.split(' ').map(v=>v.split('/')),rows=words.map(([v,role],i)=>role?wire('w'+i,'syntax.clause',str(role,v)):wire('w'+i,'syntax.nominal',str('head',v)))
  rows.sourceOrder=words.map(([value],i)=>({value,first:i,last:i,wires:['w'+i],...(/^\p{L}/u.test(value)?{}:{symbol:true})}))
  const r=findParameters(c,drawing,query,'',requestScope([rows]))
  return r.status!=='found'?r.status:r.objects.map(k=>drawing.objects.find(o=>o.id===k)).map(e=>e.kind==='edge'?name(e.start)[0]+name(e.end)[0]:e.label).sort().join(' ')
}
test('the plural with an article, and the word for all, mean every arrow',()=>{
  for(const [text,hint] of [['Remove the links','the links'],['take all of the lines off','all of the lines'],['Flip each connection','each connection'],['Turn these arrows round','these arrows']])
    assert.equal(find(text,hint),'GM KG MO OK',text)
  // Another description of them, or arrows that are still to be drawn, is not all of them.
  for(const [text,hint] of [['the lines that cross','the lines'],['draw some arrows','some arrows'],['no arrows here','no arrows']])assert.notEqual(find(text,hint),'GM KG MO OK',text)
})
test('arrows are told by one end: a word of direction says which',()=>{
  assert.equal(find('Remove the arrows into Kiln','the arrows'),'OK')
  assert.equal(find('Remove every line that goes out of Kiln','every line'),'KG')
  assert.equal(find('Flip the links that touch Kiln','the links'),'KG OK')
  assert.equal(find('Flip the arrows into or out of Glaze , Kiln can stay','the arrows'),'GM KG')
  assert.equal(find('drop the connections leaving Mill','the connections'),'MO')
  assert.equal(find('Remove the arrows into Mill and make Kiln blue','the arrows'),'GM')
  // One arrow, told by the node that sends it out or gets it.
  assert.equal(find('write late on the arrow that Mill sends out','the arrow'),'MO')
  assert.equal(find('write late on the line that goes into Mill','the line'),'GM')
})
test('an arrow that the sentence leaves out stays',()=>{
  assert.equal(find('Remove all the arrows except the one from Mill to Oven','all the arrows'),'GM KG OK')
  assert.equal(find('Reverse every link , but leave the one from Glaze to Mill alone','every link'),'KG MO OK')
  assert.equal(find('Remove every line but keep the nodes','every line'),'GM KG MO OK')
  assert.equal(find('Remove every line but Kiln should be blue','every line'),'GM KG MO OK')
})
test('no arrow fits the ends: none is found, and never all of them',()=>{
  let one=initial([['Kiln','red'],['Glaze','red'],['Mill','red']])
  ;[one]=add(one,'edge','',{start:one.objects[0].id,end:one.objects[1].id});[one]=add(one,'edge','',{start:one.objects[0].id,end:one.objects[2].id})
  assert.equal(find('Remove all the arrows into Kiln','all the arrows',one),'missing')
})
test('a verb about the arrow ends the phrase; what comes after it is where the arrow is to go',()=>{
  assert.equal(find('The arrow into Mill should/auxiliary come/verb from Oven','arrow'),'GM')
  assert.equal(find('the edge into Mill should/auxiliary come/verb from Oven','edge into Mill'),'GM')
  assert.equal(find('can the arrow going into Glaze start/verb at Mill','arrow'),'KG')
  assert.equal(find('drop the arrow that Mill sends/verb to Oven','arrow'),'MO')
})
test('two names are the two ends of one arrow, whatever stands between them and on either side of the word',()=>{
  assert.equal(find('remove the line that joins Mill with Oven','line'),'MO')
  assert.equal(find('drop arrow Glaze -> Mill','arrow'),'GM')
  assert.equal(find('drop arrow Mill <- Glaze','arrow'),'GM')
  assert.equal(find('Glaze to Mill arrow : late','arrow'),'GM')
  assert.equal(find('remove the one from Mill to Oven','one'),'MO')
  assert.notEqual(find('make the one after Mill blue','one'),'MO')
})
test('the same words said twice are two arrows, and one that the message puts out of reach is passed over',()=>{
  const text='on the arrow from Kiln to Glaze write/verb yes , on the arrow from Glaze to Mill write/verb no'
  const words=text.split(' ').map(v=>v.split('/')),rows=words.map(([v,role],i)=>role?wire('w'+i,'syntax.clause',str(role,v)):wire('w'+i,'syntax.nominal',str('head',v)))
  rows.sourceOrder=words.map(([value],i)=>({value,first:i,last:i,wires:['w'+i],...(value===','?{symbol:true}:{})}))
  const context=requestScope([rows]),next=()=>findParameters(c,scene,'arrow','',context).objects.map(k=>{const e=scene.objects.find(o=>o.id===k);return name(e.start)[0]+name(e.end)[0]}).join(' ')
  assert.deepEqual([next(),next()],['KG','GM'])
})
