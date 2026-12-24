// Tool-local parameter resolution. The operation and its typed subject have
// already passed the current menu and object checks in the virtual machine.
import {arrowParameters} from './arrow.mjs'
import {statedArrow,statedPairs} from './pairs.mjs'
import {completeLabel} from './label.mjs'
import {wholeName} from './whole-name.mjs'
import {nameParameters} from './name.mjs'
import {propertyParameters} from './property.mjs'
import {sizeParameters} from './size.mjs'
import {statedDeletion} from './delete.mjs'
import book from './book.mjs'
import {field,folded} from './scope.mjs'
export {requestScope} from './scope.mjs'

export function parameters(c,scene,op,a,context){
  if(!context)return a
  const rules=c.parameterRules??{}
  if(rules.arrow&&op==='arrow'){
    const stated=rules.pairs&&statedArrow(scene,a,context)
    if(stated&&(rules.pairs!=='strong'||stated.confidence==='strong')){
      // Not consumed here: the orientation below reads the same marker again.
      context.notes.push({...stated,consumed:[]})
      a={...a,...stated.resolved}
    }
    const result=arrowParameters(scene,a,context,rules.pairs&&statedPairs(context.parts,scene))
    context.notes.push(result)
    return {...a,...result.resolved}
  }
  if((rules.name||context.selected)&&(op==='node'||op==='rename'||op==='set'&&a.property==='label')){
    const result=rules.name==='whole'?wholeName(c,scene,a,context):rules.name?completeLabel(c,scene,a,context):nameParameters(scene,a,context)
    if(result){
      context.notes.push(result)
      return {...a,[op==='set'?'value':'name']:result.resolved.name}
    }
  }
  // A deletion is refused, with a statement, where the sentence of the node contradicts it.
  if(rules.delete&&op==='delete'){
    const result=statedDeletion(c,scene,a,context)
    if(result)context.notes.push(result)
    return a
  }
  // A step word in a set value is relative to this node. Preserve explicit
  // labels, even when their spelling is also a size or a colour.
  const step=rules.property&&op==='set'&&a.property!=='label'&&field(book.steps,folded(a.value))&&
    scene.objects.some(o=>o.id===a.target&&o.kind==='node')&&
    (a.property==='size'||!book.vertical.includes(folded(a.value)))
  if((rules.property||context.selected)&&!step&&op==='set'&&(!(rules.size||context.selected)||a.property!=='size')){
    const result=propertyParameters(c,scene,a,context)
    if(result){
      context.notes.push(result)
      return {...a,...result.resolved}
    }
  }
  if(step||(rules.size||context.selected)&&(op==='scale'||op==='dimensions'||op==='set'&&a.property==='size')){
    const record=sizeParameters(c,scene,op,a,context)
    if(record){
      context.notes.push(record)
      return {...a,measurement:record.resolved}
    }
  }
  return a
}
