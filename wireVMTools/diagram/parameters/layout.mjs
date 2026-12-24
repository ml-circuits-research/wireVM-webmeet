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
  const named=[...new Set(words.filter(w=>Object.hasOwn(book.layoutWord,w)).map(w=>book.layoutWord[w]))]
  // No word of the book, or words of two layouts: the editor answers the hint as it stands.
  if(named.length!==1)return
  const chosen=context.parts.filter(p=>!p.literal&&words.includes(p.key)&&book.layoutWord[p.key]===named[0])
  const scope={parts:context.parts,subject:[],segment:null,guessed:false}
  return note('layout',a,scope,named[0]===a.axis?'both':'rule',{axis:named[0]},chosen,'the word of a layout in the book')
}
