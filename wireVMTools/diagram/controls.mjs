// Explicit controls supply typed values, independently of the learned policy.
// The VM still resolves handles, checks the arguments, stages changes and validates the SVG.
import {str,ref,wire,handle} from '../common/wires.mjs'
import {lookup,nodes,layouts,requireThat as check} from './scene.mjs'

export function direct(session,control,serial=session.scene.serial){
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
  else if(kind==='ask-link')add(kind,{problem:'issue.'+control.problem,anchor:control.anchor})
  else if(kind==='complete-link')add(kind,{choice:control.choice})
  else if(kind==='inventory'||kind==='shape-count')add('inventory',{revision:'rev'})
  else if(kind==='count')add(kind,{kind:value(control.category)})
  else if(kind==='undo'||kind==='redo'||kind==='clear')add(kind,{revision:'rev'})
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
    const id='obj'+(serial+1)
    if(control.shape&&control.shape!=='rounded')add('set',{target:id,property:'p.shape',value:value(control.shape)})
    if(control.colour&&control.colour!=='grey')add('set',{target:id,property:'p.colour',value:value(control.colour)})
  }else{
    const o=lookup(scene,target)
    if(kind==='place')add(kind,{target,anchor:control.anchor,relation:value(control.relation)})
    else if(kind==='scale'){
      check(['grow','shrink'].includes(control.direction),'Choose a larger or smaller size.')
      add('scale',{target,direction:'p.'+control.direction})
      if(control.colour)add('set',{target,property:'p.colour',value:value(control.colour)})
    }
    else if(kind==='arrow'){
      add(kind,{from:target,to:control.to})
      if(control.label)add('set',{target:'obj'+(serial+1),property:'p.label',value:value(control.label)})
    }
    else if(kind==='select'||kind==='inspect'||kind==='delete'||kind==='copy'||kind==='ungroup')add(kind,{target})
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
      // A coloured shape needs up to three calls. Keep each shape and its
      // setters in the same VM turn and reserve a distinct id for each node.
      let parts=[],size=0,serial=state.scene.serial
      for(const cmd of commands){
        const part=direct(state,cmd,serial++)
        if(size+part.steps.length>c.limit&&size){
          run(parts)
          parts=[]
          size=0
        }
        parts.push(part)
        size+=part.steps.length
      }
      if(size)run(parts)
    }
    const index=()=>new Map(nodes(state.scene).map(o=>[o.label.toLowerCase(),o.id]))
    if(command.replace){
      check(command.requiresConsent&&command.labels.length&&command.edges.length,'Describe a complete replacement diagram first.')
      if(state.scene.objects.length||state.scene.bars.length)run([direct(state,{kind:'clear'})])
    }
    const previous=index()
    const added=command.labels.map((label,i)=>({kind:'node',label,...command.styles?.[i]}))
      .filter(({label})=>!previous.has(label.toLowerCase()))
    batch(added)
    const ids=index()
    const arrows=command.edges.map(([a,b],i)=>({kind:'arrow',target:ids.get(a.toLowerCase()),to:ids.get(b.toLowerCase()),label:command.edgeLabels?.[i]}))
      .filter(({target,to})=>!state.scene.objects.some(o=>o.start===target&&o.end===to))
    batch(arrows)
    if(!result)throw Error(command.edges.length?'Those connections are already in the drawing.':'Those nodes are already in the drawing.')
    let preset=command.preset
    if(!preset&&!previous.size&&(!before.scene.layout||before.scene.layout.axis==='row'))
      preset=arrows.length?'flow':added.length>4?'grid':null
    if(preset)run([direct(state,{kind:'layout',preset,first:ids.get(command.labels[0].toLowerCase())})])
    const changes=[]
    if(added.length)changes.push(added.length+' node'+(added.length===1?'':'s'))
    if(arrows.length)changes.push(arrows.length+' arrow'+(arrows.length===1?'':'s'))
    const details=arrows.length?arrows.map(({target,to,label})=>lookup(state.scene,target).label+' → '+lookup(state.scene,to).label+(label?' ('+label+')':'')):added.map(o=>o.label)
    const response=(command.replace?'Drew ':'Added ')+changes.join(' and ')+'. '+details.join(' · ')
    const session={...state,back:[...before.back,[before.scene,before.focus]],forward:[],last:response}
    result={...result,session,response,changed:true}
  }
  let response=result.response
  if(command.kind==='shape-count'){
    const count=nodes(state.scene).filter(o=>!command.shape||o.shape===command.shape).length
    response='I count '+count+' '+(count===1?command.singular:command.plural)+'.'
  }
  const describe=(scene,id)=>{
    const o=lookup(scene,id)
    return o.kind==='edge'?lookup(scene,o.start).label+' → '+lookup(scene,o.end).label:o.label
  }
  if(command.kind==='inspect'&&command.already)
    response=describe(state.scene,command.target)+' is already in the drawing.'
  if(result.changed&&!command.via){
    const {kind,target,anchor,to,fields={}}=command
    const name=id=>lookup(state.scene,id).label
    if(kind==='properties'&&Object.keys(fields).length===1){
      if(fields.label)response=lookup(before.scene,target).kind==='edge'?
        'Labeled '+describe(before.scene,target)+' “'+name(target)+'”.':'Renamed '+describe(before.scene,target)+' to '+name(target)+'.'
      if(fields.colour)response=describe(state.scene,target)+' is now '+lookup(state.scene,target).colour+'.'
      if(fields.style)response=describe(state.scene,target)+' is now '+lookup(state.scene,target).style+'.'
      if(fields.background)response='Changed the fill of '+name(target)+' to '+lookup(state.scene,target).background+'.'
      if(fields.shape)response='Changed the shape of '+name(target)+' to '+fields.shape+'.'
    }
    if(kind==='properties'&&fields.shape&&fields.colour)
      response='Changed '+name(target)+' to a '+fields.colour+' '+fields.shape+'.'
    if(kind==='node')response='Added '+name(state.focus)+'.'
    if(kind==='scale')response='Made '+name(target)+(command.direction==='grow'?' larger':' smaller')+(command.colour?' and '+command.colour:'')+'.'
    if(kind==='layout')response='Applied the '+command.preset+' layout.'
    if(kind==='arrow')response='Connected '+name(target)+' to '+name(to)+(command.label?' with the label “'+command.label+'”':'')+'.'
    if(kind==='delete')response='Removed '+describe(before.scene,target)+'.'
    if(kind==='clear')response='Cleared the drawing.'
    if(kind==='reverse')response='Reversed the arrow. '+describe(state.scene,target)
    if(kind==='complete-link'){
      const edge=lookup(state.scene,state.focus)
      response='Connected '+name(edge.start)+' to '+name(edge.end)+'.'
    }
    if(kind==='place')response='Moved '+name(target)+' '+(['above','below'].includes(command.relation)?command.relation:'to the '+command.relation+' of')+' '+name(anchor)+'.'
    if(kind==='undo')response='Undid the last change to the diagram.'
    if(kind==='redo')response='Restored the last change to the diagram.'
  }
  return {...result,response,bindings,observations,calls}
}
