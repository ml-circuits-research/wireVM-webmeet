// Tool-local parameter resolution. The operation and its typed subject have
// already passed the current menu and object checks in the virtual machine.
import {sizeParameters} from './size.mjs'
export {requestScope} from './scope.mjs'

export function parameters(c,scene,op,a,context){
  if(!context)return a
  const rules=c.parameterRules
  if(rules.size&&(op==='scale'||op==='dimensions'||op==='set'&&a.property==='size')){
    const record=sizeParameters(c,scene,op,a,context)
    if(record){
      context.notes.push(record)
      return {...a,measurement:record.resolved}
    }
  }
  return a
}
