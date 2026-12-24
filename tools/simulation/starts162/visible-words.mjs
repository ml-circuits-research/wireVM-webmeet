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
if(process.argv[2]==='--write'){
  writeFileSync(file,JSON.stringify({rule:'the words of the parameter book, the lookup book and the register book of the editor and its words for its own things, with their plurals, as editor-words.mjs collects them; written on 24 December 2026 after the delete rule',words:now},null,0)+'\n')
  console.log(now.length,'words',createHash('sha256').update(readFileSync(file)).digest('hex'))
}else{
  const pinned=new Set(JSON.parse(readFileSync(file)).words)
  console.log('in the file',pinned.size,'| in the books now',now.length,'| new in the books',now.filter(w=>!pinned.has(w)),'| gone from the books',[...pinned].filter(w=>!now.includes(w)))
}
