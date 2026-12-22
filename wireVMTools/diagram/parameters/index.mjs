// Tool-local parameter resolution. The operation and its typed subject have
// already passed the current menu and object checks in the virtual machine.
import {arrowParameters} from './arrow.mjs'
import {nameParameters} from './name.mjs'
import {propertyParameters} from './property.mjs'
import {sizeParameters} from './size.mjs'
export {requestScope} from './scope.mjs'

export function parameters(c,scene,op,a,context){
  if(!context)return a
  const rules=c.parameterRules??{}
  if(rules.arrow&&op==='arrow'){
    const result=arrowParameters(scene,a,context)
    context.notes.push(result)
    return {...a,...result.resolved}
  }
  if((rules.name||context.selected)&&(op==='node'||op==='rename'||op==='set'&&a.property==='label')){
    const result=nameParameters(scene,a,context)
    if(result){
      context.notes.push(result)
      return {...a,[op==='set'?'value':'name']:result.resolved.name}
    }
  }
  if((rules.property||context.selected)&&op==='set'&&(!(rules.size||context.selected)||a.property!=='size')){
    const result=propertyParameters(c,scene,a,context)
    if(result){
      context.notes.push(result)
      return {...a,...result.resolved}
    }
  }
  if((rules.size||context.selected)&&(op==='scale'||op==='dimensions'||op==='set'&&a.property==='size')){
    const record=sizeParameters(c,scene,op,a,context)
    if(record){
      context.notes.push(record)
      return {...a,measurement:record.resolved}
    }
  }
  return a
}
