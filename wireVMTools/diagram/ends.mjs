// All marker coordinates face right. The reference point is the outermost
// point, so reversing the start marker puts both tips on the outline.
export const caps={
  none:'',
  arrow:'<path d="M1 1 17 9 1 17Z"/>',
  open:'<path d="M2 2 16 9 2 16" fill="none"/>',
  vee:'<path d="M1 1 17 9 1 17 5 9Z"/>',
  diamond:'<path d="M1 9 9 2 17 9 9 16Z"/>',
  circle:'<circle cx="10" cy="9" r="7"/>',
  square:'<rect x="4" y="2.5" width="13" height="13" rx="1"/>',
  bar:'<path d="M16 1V17"/>'
}
export const endDefaults={startcap:'none',endcap:'arrow',routing:'auto'}
export function validEnd(key,value){
  return key==='routing'?['auto','straight'].includes(value):Object.hasOwn(caps,value)
}
export function capShape(type,colour){
  if(!Object.hasOwn(caps,type))throw Error('Invalid line ending')
  return '<g fill="'+colour+'" stroke="'+colour+'" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">'+caps[type]+'</g>'
}
