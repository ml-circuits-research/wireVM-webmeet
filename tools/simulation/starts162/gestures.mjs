// gestures.mjs OUT.jsonl: the sentences that the page itself writes for a gesture on the drawing, as conversations
// of batch starts162. A visitor drags a node or presses a layout button; the page turns that into English with
// intent() and sends it through the selected policy, which must then choose the action. The policy had almost no
// example of these sentences (215 rows of one family in the earlier batches), so a drag was refused on the page
// of 24 December. The text here is the page's own, from the same function, with {A} to {H} in place of the names.
// Not written by a person or a language model: the rows carry writer "page".
import {writeFileSync} from 'node:fs'
import {intent} from '../../../wireVMTools/diagram/intent.mjs'
import {rng} from '../backward31/core.mjs'

const letters='ABCDEFGH'
const r=rng('starts162/gestures')
const pick=list=>list[r(list.length)]
// A drawing of 2 to 7 nodes with some arrows, as the authored conversations declare one.
function board(least=2){
  const nodes=[...letters.slice(0,least+r(8-least))],edges=[]
  for(let i=1;i<nodes.length;i++)if(r(4))edges.push([nodes[r(i)],nodes[i]])
  return {nodes,edges}
}
const shown=b=>({objects:b.nodes.map((k,i)=>({id:'n'+i,kind:'node',label:'{'+k+'}',x:0,y:0}))})
const lines=[]
const add=(kind,b,text,ops)=>lines.push({id:'g'+String(lines.length+1).padStart(4,'0'),kind,writer:'page',board:b,turns:[[{text,do:ops}]]})
// A layout button: every preset on drawings of several sizes.
for(const preset of ['row','column','grid','tree','flow','ring','hub'])for(let k=0;k<14;k++){
  const b=board(2)
  add('gesture-layout',b,intent(shown(b),{kind:'layout',preset}),[['layout',preset]])
}
// A drag: one direction or two, short and long.
for(let k=0;k<260;k++){
  const b=board(1),at=r(b.nodes.length),name=b.nodes[at]
  const size=()=>pick([1,2,5,8,12,20,35,40,60,75,90,120,150,180,240,300,420])+r(7)
  const dx=r(5)?(r(2)?1:-1)*size():0,dy=!dx||r(2)?(r(2)?1:-1)*size():0
  const ops=[...(dx?[['move',name,dx>0?'right':'left',Math.abs(dx)]]:[]),...(dy?[['move',name,dy>0?'down':'up',Math.abs(dy)]]:[])]
  // The page writes a sentence for each direction; each is a part of the message with its own operation.
  const text=intent(shown(b),{kind:'properties',target:'n'+at,fields:{x:dx,y:dy}}),cut=text.indexOf('. ')+2
  if(ops.length===2&&cut>1)lines.push({id:'g'+String(lines.length+1).padStart(4,'0'),kind:'gesture-move',writer:'page',board:b,
    turns:[[{text:text.slice(0,cut),do:[ops[0]]},{text:text.slice(cut),do:[ops[1]]}]]})
  else add('gesture-move',b,text,ops)
}
// A tap on a node.
for(let k=0;k<40;k++){
  const b=board(1),at=r(b.nodes.length)
  add('gesture-select',b,intent(shown(b),{kind:'select',target:'n'+at}),[['select',b.nodes[at]]])
}
// The inspector and the palette: a new node with its shape, a connection, a shape, a colour, a name, a deletion,
// a label typed on an arrow. A label is any text, so it is a letter here and gets a name like the nodes.
const free=b=>[...letters].find(k=>!b.nodes.includes(k))
const node=(b,k)=>shown(b).objects.find(o=>o.label==='{'+k+'}')
for(let k=0;k<40;k++){
  const b=board(1),name=free(b),shape=pick(['rounded','circle','ellipse','rectangle','diamond','hexagon','star','document','database','cloud','triangle'])
  if(!name)continue
  add('gesture-node',b,intent(shown(b),{kind:'node',shape,label:'{'+name+'}'}),[['node',name],...(shape==='rounded'?[]:[['shape',name,shape]])])
}
for(let k=0;k<30;k++){
  const b=board(2),from=r(b.nodes.length),to=(from+1+r(b.nodes.length-1))%b.nodes.length
  if(b.edges.some(e=>e[0]===b.nodes[from]&&e[1]===b.nodes[to]))continue
  add('gesture-arrow',b,intent(shown(b),{kind:'arrow',target:'n'+from,to:'n'+to}),[['arrow',b.nodes[from],b.nodes[to]]])
}
for(let k=0;k<90;k++){
  const b=board(1),at=r(b.nodes.length),name=b.nodes[at],way=k%3
  const shape=pick(['circle','ellipse','rectangle','diamond','hexagon','star','document','database','cloud','triangle'])
  const colour=pick(['red','green','blue','teal','gold','purple','violet','orange','yellow','pink'])
  if(way===0)add('gesture-shape',b,intent(shown(b),{kind:'properties',target:'n'+at,fields:{shape}}),[['shape',name,shape]])
  else if(way===1)add('gesture-colour',b,intent(shown(b),{kind:'properties',target:'n'+at,fields:{colour}}),[['colour',name,colour]])
  else if(free(b))add('gesture-rename',b,intent(shown(b),{kind:'properties',target:'n'+at,fields:{label:'{'+free(b)+'}'}}),[['rename',name,free(b)]])
}
for(let k=0;k<20;k++){
  const b=board(2),at=r(b.nodes.length)
  add('gesture-delete',b,intent(shown(b),{kind:'delete',target:'n'+at}),[['delete',b.nodes[at]]])
}
for(let k=0;k<80;k++){
  const b=board(2),text=free(b)
  if(!b.edges.length||!text)continue
  const [from,to]=pick(b.edges),view=shown(b)
  view.objects.push({id:'e',kind:'edge',start:node(b,from).id,end:node(b,to).id,label:''})
  add('gesture-label',b,intent(view,{kind:'properties',target:'e',fields:{label:'{'+text+'}'}}),[['label',from,to,text]])
}
// Version 8 of execution. The button that connects all the nodes as their layout suggests, and the switch of
// drawing from the discussion, which the page sends as a sentence like every other gesture.
for(let k=0;k<40;k++){
  const b=board(2)
  add('gesture-links',b,intent(shown(b),{kind:'links'}),[['links']])
}
for(let k=0;k<40;k++){
  const b=k%4?board(1):{nodes:[],edges:[]},way=k%2?'off':'on'
  add('gesture-discussion',b,intent(shown(b),{kind:'discussion-'+way}),[['discussion',way]])
}
writeFileSync(process.argv[2],lines.map(x=>JSON.stringify(x)).join('\n')+'\n')
const kinds={};for(const x of lines)kinds[x.kind]=(kinds[x.kind]??0)+1
console.log(JSON.stringify({conversations:lines.length,kinds}))
