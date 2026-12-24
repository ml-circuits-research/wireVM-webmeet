// The words a policy sees as they are inside a nominal of a request: the words the tools and the virtual machine
// already know. Every other word of a nominal is the content of a name and is encoded as a placeholder
// (models/common/placeholders.mjs). No word is written here: they are the words of the books of the parameter
// rules, of the lookup and of the register of the conversation, and the words the editor has for its own things.
import book from './parameters/book.mjs'
import lookup from './lookup-book.mjs'
import register from './register-book.mjs'
const entries=section=>Array.isArray(section)?section:typeof section==='object'&&section?Object.keys(section):[]
export function editorWords(host){
  // The things of the editor: kinds, colours, shapes, sizes, sides. They are also said in the plural.
  const things=[book.nodeWord,lookup.kind,lookup.shape,lookup.colour,lookup.size,host.ink,host.book.shape,host.book.scale,
    host.book.category,host.book.direction,host.book.compass,host.book.delta].flatMap(entries)
  // The words of the rules: every section of the three books.
  const rules=[...Object.values(book),...Object.values(lookup),...Object.values(register)].flatMap(entries)
  const words=new Set()
  for(const entry of rules)for(const word of String(entry).toLowerCase().split(' '))words.add(word)
  for(const entry of things)for(const word of String(entry).toLowerCase().split(' ')){
    words.add(word)
    words.add(word+'s')
    words.add(word+'es')
  }
  return words
}
