// visible-words.mjs --write: the words of the books of the editor, as a file that a version of execution pins.
// Versions 5 to 7 show the policy the words the tools know. Computed from the books at each run, that set moved
// whenever a tool gained a word, and a fitted model was then shown something it was not fitted on. The set is
// written here once and the versions pin its hash: a word added to a book later reaches the tools at once and
// the policy only with a new version, which writes its own file.
// Without --write: says whether the books have moved on from the file.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {openModel} from '../../../models/common/release.mjs'
import {editorWords} from '../../../wireVMTools/diagram/editor-words.mjs'
const file=new URL('../../../tests/lineage/simulation/starts162/visible-words.json',import.meta.url)
const {runtime}=await openModel('wireVSS',{weights:false})
const now=[...editorWords(runtime.host)].sort()
await runtime.lib.close()
if(process.argv[2]==='--box'){
  // visible-words.mjs --box NAME.json: the pinned words and, with them, the words the editor has for its box
  // Auto-draw and for switching it: the lists discussionOff and discussionWord of the parameter book. For a version
  // of execution that shows the policy the name of the box (owner, 25 December). Every other word of the books
  // that came after the first file stays hidden, so that only this changes in what the policy is shown.
  const {default:book}=await import('../../../wireVMTools/diagram/parameters/book.mjs')
  const pinned=JSON.parse(readFileSync(file)).words
  const box=[...book.discussionOff,...book.discussionWord].flatMap(entry=>String(entry).toLowerCase().split(' '))
  const words=[...new Set([...pinned,...box])].sort()
  const out=new URL('../../../tests/lineage/simulation/starts162/'+process.argv[3],import.meta.url)
  writeFileSync(out,JSON.stringify({rule:'the words of visible-words.json and the words of the lists discussionOff and discussionWord of the parameter book: the name of the box Auto-draw and the words that switch it; written on 25 December 2026',words},null,0)+'\n')
  console.log(words.length,'words, new',words.filter(w=>!pinned.includes(w)).length,createHash('sha256').update(readFileSync(out)).digest('hex'))
}else if(process.argv[2]==='--write'){
  writeFileSync(file,JSON.stringify({rule:'the words of the parameter book, the lookup book and the register book of the editor and its words for its own things, with their plurals, as editor-words.mjs collects them; written on 24 December 2026 after the delete rule',words:now},null,0)+'\n')
  console.log(now.length,'words',createHash('sha256').update(readFileSync(file)).digest('hex'))
}else{
  const pinned=new Set(JSON.parse(readFileSync(file)).words)
  console.log('in the file',pinned.size,'| in the books now',now.length,'| new in the books',now.filter(w=>!pinned.has(w)),'| gone from the books',[...pinned].filter(w=>!now.includes(w)))
}
