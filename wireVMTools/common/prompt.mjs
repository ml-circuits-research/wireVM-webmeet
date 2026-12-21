import {serialize} from './wires.mjs'
import {context} from './vm.mjs'
export function sceneText(c,s){
  return context(c,s).map(serialize).join('\n')
}
export function prompt(c,session,text,inputs=[]){
  const clean=s=>s.replaceAll('<','‹').replaceAll('>','›')
  // Only the literal IDs copyable in this particular request. No syntax or earlier utterance.
  const copies=inputs.filter(w=>w.type==='vm.value').map(w=>'$'+w.id).join(' ')
  return '<start_of_turn>user\nBoard\n'+clean(sceneText(c,session))+'\nRequest '+clean(text)+'\nSpelling '+copies+'<end_of_turn>\n<start_of_turn>model\n'
}

