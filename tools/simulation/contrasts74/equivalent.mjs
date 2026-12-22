// Offline alignment of an existing annotated value to the visitor's actual
// spelling. No new target, operation or word may be supplied by this step.
import book from '../../../wireVMTools/diagram/lookup-book.mjs'
import references from '../../../wireVMTools/diagram/reference-book.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {literal} from '../backward31/core.mjs'

const canonical=text=>text.toLowerCase().trim().replace(/\s+/gu,' ')
const values=turn=>turn.inputWires.filter(w=>w.type==='vm.value')
const ignored=new Set(book.ignore)
function key(text){
  const normal=canonical(text)
  if(references.focus.includes(normal)||book.focus.includes(normal))return ['focus']
  return normal.split(' ').filter(t=>!ignored.has(t)&&book.kind[t]!=='node')
    .map(t=>Object.hasOwn(book.ordinal,t)?book.ordinal[t]:t)
}
export function sameQuery(turn,phrase){
  const tokens=key(phrase)
  if(!tokens.length)return
  const options=values(turn).filter(w=>JSON.stringify(tokens)===JSON.stringify(key(get(w,'text'))))
  return options.sort((a,b)=>get(b,'text').length-get(a,'text').length)[0]?.id
}
export function sameProperty(turn,id){
  const options=values(turn)
  if(options.some(w=>w.id===id))return id
  return options.find(w=>literal(get(w,'text').toLowerCase())===id)?.id??id
}
