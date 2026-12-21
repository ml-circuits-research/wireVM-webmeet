// Explicit controls supply typed values, independently of the learned policy.
// The VM still resolves handles, checks the arguments, stages changes and validates the SVG.
import {str,ref,wire,handle} from '../common/wires.mjs'
import {lookup,nodes,layouts,requireThat as check} from './scene.mjs'

export function direct(session,control){
  const {scene}=session
  const {kind,target,fields={}}=typeof control==='string'?{kind:control}:control
  const sources=new Map(),steps=[]
  const add=(name,args)=>steps.push({type:'tool.draw-'+name,args})
  const value=v=>{
    const text=String(v),id='form.value.'+handle(text)
    if(!sources.has(id))sources.set(id,wire(id,'vm.value',str('text',text),ref('source','user')))
    return id
  }
  if(kind==='help'||kind==='examples')add(kind,{source:'user'})
  else if(kind==='cancel')add(kind,{source:'user'})
  else if(kind==='undo'||kind==='redo')add(kind,{revision:'rev'})
  else if(kind==='layout'){
    const ids=nodes(scene).map(o=>o.id)
    check(scene.layout||ids.length>1,'Add at least two nodes to arrange them.')
    check(layouts.includes(control.preset),'Choose a listed layout.')
    const first=control.preset==='hub'?control.first||session.focus:null
    if(first&&ids.includes(first))ids.unshift(...ids.splice(ids.indexOf(first),1))
    sources.set('form.nodes',wire('form.nodes','draw.selection',ref('source','user'),...ids.map(k=>ref('member',k))))
    add('layout',{members:'form.nodes',axis:value(control.preset)})
  }else if(kind==='node'){
    add('node',{name:value(control.label)})
    if(control.shape&&control.shape!=='rounded')add('set',{target:'obj'+(scene.serial+1),property:'p.shape',value:value(control.shape)})
  }else{
    const o=lookup(scene,target)
    if(kind==='place')add(kind,{target,anchor:control.anchor,relation:value(control.relation)})
    else if(kind==='arrow')add(kind,{from:target,to:control.to})
    else if(kind==='select'||kind==='delete'||kind==='copy'||kind==='ungroup')add(kind,{target})
    else if(kind==='reverse')add(kind,{edge:target})
    else if(kind==='properties'){
      const has=k=>Object.hasOwn(fields,k)
      const set=(key,val)=>add('set',{target,property:['font','route','tail','tip'].includes(key)?value(key):'p.'+key,value:value(val)})
      for(const key of ['label','shape','colour','background','style','font']){
        if(has(key))set(key,fields[key])
      }
      if(has('x')||has('y'))add('at',{target,x:value(fields.x??o.x),y:value(fields.y??o.y)})
      if(has('width')||has('height')){
        check(has('width')&&has('height'),'Set both dimensions.')
        add('dimensions',{target,width:value(fields.width),height:value(fields.height)})
      }
      if(has('start')&&has('end')&&fields.start===o.end&&fields.end===o.start)add('reverse',{edge:target})
      else{
        const moveStart=()=>add('reconnect',{edge:target,start:fields.start})
        const moveEnd=()=>add('redirect',{edge:target,to:fields.end})
        if(has('start')&&fields.start!==o.end)moveStart()
        if(has('end'))moveEnd()
        if(has('start')&&fields.start===o.end)moveStart()
      }
      for(const k of ['route','tail','tip'])if(has(k))set(k,fields[k])
      check(steps.length,'Change a property before applying.')
    }else throw Error('Unknown board control.')
  }
  return {provided:[...sources.values()],steps}
}

// Stage a graph as a single undoable edit. Names already on the board refer
// to the same object. Each VM transaction keeps its normal call budget.
export function executeControl(c,parse,before,syntax,command,begin,serialize){
  if(command.kind==='incomplete')throw Error(command.reason)
  const calls=[],bindings=[],observations=[]
  let state=before,result
  function run(parts){
    const provided=Array.from(new Map(parts.flatMap(p=>p.provided).map(w=>[w.id,w])).values())
    const vm=begin(c,parse,state,syntax,provided)
    for(const {steps} of parts)for(const step of steps){
      vm.step(step)
      calls.push(step)
    }
    result=vm.finish()
    state=result.session
    observations.push(...result.events)
    bindings.push(...provided.map(serialize))
  }
  if(command.kind!=='graph')run([direct(state,command)])
  else{
    const batch=commands=>{
      for(let i=0;i<commands.length;i+=c.limit)run(commands.slice(i,i+c.limit).map(cmd=>direct(state,cmd)))
    }
    const index=()=>new Map(nodes(state.scene).map(o=>[o.label.toLowerCase(),o.id]))
    const previous=index()
    const added=command.labels.filter(name=>!previous.has(name.toLowerCase()))
    batch(added.map(label=>({kind:'node',label})))
    const ids=index()
    const arrows=command.edges.map(([a,b])=>({kind:'arrow',target:ids.get(a.toLowerCase()),to:ids.get(b.toLowerCase())}))
      .filter(({target,to})=>!state.scene.objects.some(o=>o.start===target&&o.end===to))
    batch(arrows)
    if(!result)throw Error('Those connections are already in the drawing.')
    if(!previous.size)run([direct(state,{kind:'layout',preset:'flow'})])
    const response='Added '+added.length+' nodes and '+arrows.length+' arrows. '+command.edges.map(e=>e.join(' → ')).join(' · ')
    const session={...state,back:[...before.back,[before.scene,before.focus]],forward:[],last:response}
    result={...result,session,response,changed:true}
  }
  let response=result.response
  if(result.changed&&!command.via){
    const {kind,target,anchor,to,fields={}}=command
    const name=id=>lookup(state.scene,id).label
    if(kind==='properties'&&Object.keys(fields).length===1){
      if(fields.label)response='Renamed '+lookup(before.scene,target).label+' to '+name(target)+'.'
      if(fields.colour)response=name(target)+' is now '+lookup(state.scene,target).colour+'.'
    }
    if(kind==='node')response='Added '+name(state.focus)+'.'
    if(kind==='arrow')response='Connected '+name(target)+' to '+name(to)+'.'
    if(kind==='place')response='Moved '+name(target)+' '+(['above','below'].includes(command.relation)?command.relation:'to the '+command.relation+' of')+' '+name(anchor)+'.'
    if(kind==='undo')response='Undid the last change to the diagram.'
    if(kind==='redo')response='Restored the last change to the diagram.'
  }
  return {...result,response,bindings,observations,calls}
}
