// Random typed states and offline action labels. No writer output is used here.
import assert from 'node:assert/strict'
import {add,initial,nodes} from '../../../wireVMTools/diagram/scene.mjs'
import {wire,str,ref,get} from '../../../wireVMTools/common/wires.mjs'
import {rng,shuffled,literal} from '../backward31/core.mjs'

const first='Amber Aspen Alder Arctic Azure Birch Bright Broad Calm Cedar Cherry Clear Cliff Cloud Clover Coral Copper Cotton Deep Delta Drift Dune Eagle East Echo Elm Emerald Fern Field Fire Fleet Flint Fog Forest Fox Frost Glass Gold Grand Green Grey Grove Half Hazel Hidden High Hill Holly Ice Iron Ivy Jade Lake Light Lime Lone Long Maple Marble Meadow Mist Moon Moss North Oak Ocean Old Olive Onyx Orange Palm Pearl Pine Plum Pond Quiet Rain Red Reed Ridge River Rock Rose Round Ruby Rush Sage Sand Sea Silver Sky Snow Soft Solar South Spring Star Stone Storm Sun Swift Tall Teal Thorn Tide Twin Vale Valley West White Wild Wind Wood Yellow'.split(' ')
const last='Arch Atlas Bank Bay Beam Bell Bend Bird Bloom Boat Bolt Book Branch Bridge Brook Cabin Camp Cape Castle Cave Cell Center Circle City Cliff Coast Cone Court Creek Crown Curve Dale Deck Dock Door Dot Drum Edge End Farm Fern Field Finch Fish Flag Fleet Flow Ford Fork Fox Gate Glen Grove Hall Harbor Hawk Hill House Isle Key Kite Lake Lamp Land Lane Leaf Light Line Link Loop Marsh Mill Mint Moon Nest Oak Orb Park Pass Path Peak Pine Plane Point Port Rail Rain Road Rock Room Root Rose Sail Shell Shop Shore Side Signal Sky Song Spring Square Star Station Stone Store Stream Swan Tower Trail Tree Turn Vale View Wall Watch Water Wave Way Wind Wing Wood Yard'.split(' ')
export const labelPool=first.flatMap(prefix=>last.map(suffix=>prefix+suffix))
export const tool=(op,args)=>({type:'tool.draw-'+op,args})
export const withValue=v=>wire(literal(String(v)),'vm.value',str('text',String(v)),ref('source','user'))
const pick=(r,a)=>a[r(a.length)]
const not=(a,x)=>a.filter(v=>v!==x)
const revision={revision:'rev'}
export const assignment=['name','colour','position','inspected','selected','colour-label','shape-label','free']
export function specimen(c,row,index){
  const id=row.id+'-'+index,r=rng('drawPlans38/'+id)
  const op=row.op.slice('tool.draw-'.length),a=row.subtype
  const same=row.identity==='same',mode=assignment[index%assignment.length]
  const colours=Object.keys(c.ink).filter(k=>!['gray','white'].includes(k))
  const shapes=Object.keys(c.book.primitives)
  const used=new Set([...shapes,...colours,'label'])
  function fresh(){
    let s
    do{s=pick(r,first)+pick(r,last)}while(used.has(s))
    used.add(s)
    return s
  }
  const n=7+r(3)
  const palette=shuffled(not(colours,a.property==='colour'?a.value:''),r)
  let scene=initial(Array.from({length:n},(_,i)=>[fresh(),palette[i]]))
  const all=nodes(scene),order=shuffled(all,r),xStep=900+r(220),yStep=240+r(100)
  scene.layout.manual=true
  for(const [k,o] of order.entries()){
    o.shape=pick(r,shapes)
    o.size=pick(r,Object.keys(c.book.scale))
    o.x=xStep*(k-3)
    o.y=yStep*(k-3)*(r(2)?1:-1)+k
  }
  // Only a subset participates in existing edges or groups. IDs and geometric positions vary independently.
  const spans=shuffled([[0,1],[2,3]],r)
  for(const [i,j] of spans){
    const [start,end]=shuffled([order[i].id,order[j].id],r)
    ;[scene]=add(scene,'edge',fresh(),{start,end,colour:palette[scene.objects.length]})
  }
  for(const [i,j] of shuffled(spans,r)){
    ;[scene]=add(scene,'group',fresh(),{members:[order[i].id,order[j].id].sort(),colour:palette[scene.objects.length]})
  }
  const free=shuffled(order.slice(4),r)
  const [edge]=shuffled(scene.objects.filter(o=>o.kind==='edge'),r)
  const [group]=shuffled(scene.objects.filter(o=>o.kind==='group'),r)
  const kind=row.types[row.slots.indexOf('target')]
  let one=shuffled(order,r)[0]
  if(['group','include','arrow','complete-link','pair','redirect','reconnect'].includes(op)||a.relation==='isolated')one=free[0]
  if(a.relation==='grouped')one=order[0]
  if(a.relation==='connected')one=order[2]
  const two=one===free[0]?free[1]:pick(r,not(order,one))
  const target=kind==='draw.edge'?edge:kind==='draw.group'?group:one
  const primary=(row.types[0]==='draw.edge')?edge:op==='include'?free[2]:target
  const hasObject=row.types.some(t=>['draw.node','draw.group','draw.edge'].includes(t))
  const special=mode==='colour-label'?pick(r,colours):mode==='shape-label'?pick(r,shapes):null
  if(special&&hasObject)primary.label=special
  if(a.property==='size'&&target.size===a.value)target.size=pick(r,not(Object.keys(c.book.scale),a.value))
  if(a.property==='shape'&&target.shape===c.book.shape[a.value])target.shape=pick(r,not(shapes,target.shape))
  if(op==='stretch'||op==='dimensions'&&!same)one.shape=pick(r,shapes.filter(k=>!['circle','square'].includes(k)))
  if(a.property==='style'&&a.value===edge.style)edge.style='dashed'
  if(a.property==='background'&&a.value==='auto'&&target.kind!=='edge')target.background='pink'
  if(a.property==='font'&&a.value==='auto'&&target.kind==='node')target.font=24
  if(a.property==='startcap'&&a.value===edge.startcap)edge.startcap='arrow'
  if(a.property==='endcap'&&a.value===edge.endcap)edge.endcap='none'
  if(a.property==='routing'&&a.value===edge.routing)edge.routing='straight'
  if(['tip','tail','route'].includes(a.property)&&a.value==='auto')edge[a.property]=a.property==='route'?'2000,4100':60
  if(op==='find'&&a.query==='several')two.colour=one.colour
  if(['clear-chart','bar','clear'].includes(op))scene.bars=[[fresh(),5+r(30)],[fresh(),1+r(10)]]
  scene.revision=0

  const history=[]
  const turn=(call,provided=[])=>history.push({calls:[call],provided})
  if(['undo','redo','reset','explain'].includes(op)){
    const value=withValue(fresh())
    turn(tool('node',{name:value.id}),[value])
    if(op==='redo')turn(tool('undo',revision))
  }
  if(op==='cancel')turn(tool('ask',{problem:'issue.target'}))
  if(op==='complete-link'&&a.problem)turn(tool('ask-link',{problem:'issue.'+a.problem,anchor:two.id}))
  if(hasObject&&!history.length&&op!=='complete-link'){
    if(mode==='inspected')turn(tool('inspect',{target:primary.id}))
    if(mode==='selected'&&op!=='select')turn(tool('select',{target:primary.id}))
  }

  const controls=new Map()
  const constants=new Map(c.public.filter(w=>w.type==='vm.value').map(w=>[get(w,'text'),w.id]))
  function value(v,explicit=false){
    assert(v!==undefined&&v!==null)
    if(!explicit&&constants.has(v))return constants.get(v)
    const w=withValue(v)
    controls.set(w.id,w)
    return w.id
  }
  const startsWithSelection=row.types.includes('draw.selection')
  const members=a.scope==='all'?all.map(o=>o.id):[a.membership==='overlap'?order[0].id:one.id,two.id]
  if(startsWithSelection)controls.set('chosen',wire('chosen','draw.selection',ref('source','user'),...members.map(k=>ref('member',k))))
  const newLabel=(!hasObject&&special)||fresh()
  const distance=3+r(17),amount=20+r(80),x=-6500+r(1000),w=220+r(45)
  const change=(key,v)=>{
    if(v==='new')return fresh()
    if(v==='number')return key==='font'?12+r(23):10+r(60)
    if(v==='single')return (800+r(220))+',4900'
    if(v==='multi')return (500+r(240))+',4200 1600,4900'
    return v
  }
  const node=same?one:two
  const endpoint=row.identity==='start'?edge.start:row.identity==='end'?edge.end:one.id
  function args(){
    switch(op){
      case 'all':case 'clear':case 'clear-chart':case 'undo':case 'redo':case 'reset':case 'explain':
      case 'inventory':case 'export':return revision
      case 'cancel':case 'help':case 'examples':return {source:'user'}
      case 'copy':case 'delete':case 'inspect':case 'remove':case 'select':case 'ungroup':return {target:target.id}
      case 'ask':return {problem:'issue.'+a.problem}
      case 'ask-link':return {problem:'issue.'+a.problem,anchor:one.id}
      case 'complete-link':return {choice:same?two.id:one.id}
      case 'arrow':return {from:one.id,to:node.id}
      case 'reverse':return {edge:edge.id}
      case 'reconnect':return {edge:edge.id,start:endpoint}
      case 'redirect':return {edge:edge.id,to:endpoint}
      case 'rename':return {target:target.id,name:value(newLabel,true)}
      case 'node':return {name:value(newLabel,true)}
      case 'shape':return {shape:value(a.shape)}
      case 'count':return {kind:value(a.kind)}
      case 'bar':return {label:value(same?amount:newLabel,true),amount:value(amount,true)}
      case 'pair':return {first:one.id,second:node.id}
      case 'include':return {selection:'chosen',member:row.identity==='new'?free[2].id:members[row.identity==='first'?0:1]}
      case 'group':return {members:'chosen',name:value(newLabel,true)}
      case 'layout':return {members:'chosen',axis:value(a.axis)}
      case 'move':return {target:target.id,position:value(a.position)}
      case 'swap':return {target:one.id,other:node.id}
      case 'place':return {target:one.id,relation:value(a.relation),anchor:node.id}
      case 'at':return {target:one.id,x:value(x),y:value(same?x:3000+r(400))}
      case 'dimensions':return {target:one.id,width:value(w),height:value(same?w:85+r(15))}
      case 'scale':return {target:one.id,direction:value(a.direction)}
      case 'stretch':return {target:one.id,change:value(same?distance:a.change),distance:value(distance,true)}
      case 'shift':case 'bend':return {...(op==='shift'?{target:one.id}:{edge:edge.id}),
        direction:value(same?distance:a.direction),distance:value(distance,true)}
      case 'find':return {query:value(a.query==='label'?one.label:a.query==='none'?fresh():one.colour,true)}
      case 'set':return {target:target.id,property:value(a.property),value:value(change(a.property,a.value))}
      default:throw Error('Missing argument specification for '+op)
    }
  }
  const call=tool(op,args())
  assert.deepEqual(Object.keys(call.args),row.slots)
  const selection=startsWithSelection?{members,scope:a.scope??'pair'}:null
  return {id,parent:row.id,index,mode,scene,history,primary:hasObject?primary.id:null,selection,
    call,provided:[...controls.values()]}
}
