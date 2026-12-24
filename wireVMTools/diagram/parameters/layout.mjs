// The layout that a request names is a word of the tool's book, as a colour is. The policy picks the layout tool
// and hands over the words of the message ("a top-down tree", "circle", "left-to-right flow"); the book gives the
// layout. A layout of the editor that the policy names by its own value is left as it is.
// Owner, 24 December: the visitor says the usual layouts in his own words, and more layouts are to come. A new
// layout is then an entry of the book and its geometry in the editor, not a value of the policy.
import book from './book.mjs'
import {folded,note} from './scope.mjs'

export function layoutParameters(c,a,context){
  if(typeof a.axis!=='string')return
  const words=folded(a.axis).split(' ')
  const layouts=list=>[...new Set(list.filter(w=>Object.hasOwn(book.layoutWord,w)).map(w=>book.layoutWord[w]))]
  // An entry of the book may be two or three words: "figure eight", "hub and spoke", "left to right".
  const runs=[2,3].flatMap(n=>words.slice(0,Math.max(0,words.length-n+1)).map((_,i)=>words.slice(i,i+n).join(' ')))
  let named=layouts([...words,...runs])
  // Words of two layouts in the hint, "Line up the nodes in a column", "Put the diamond nodes in a row": the
  // layout is the one that a nominal of the message ends with, "a column", "a row" (review of 24 December, 15:09).
  if(named.length>1){
    const heads=context.parts.filter(p=>!p.literal&&!p.symbol&&words.includes(p.key)&&p.roles.includes('head')).map(p=>p.key)
    if(layouts(heads).length===1)named=layouts(heads)
  }
  // No word of the book, or still two layouts: the editor answers the hint as it stands.
  if(named.length!==1)return
  const chosen=context.parts.filter(p=>!p.literal&&words.includes(p.key)&&book.layoutWord[p.key]===named[0])
  const scope={parts:context.parts,subject:[],segment:null,guessed:false}
  return note('layout',a,scope,named[0]===a.axis?'both':'rule',{axis:named[0]},chosen,'the word of a layout in the book')
}
