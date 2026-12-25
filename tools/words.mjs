// The word library of soplang-nlu inside the virtual machine, as a copy that is never edited here.
//   node tools/words.mjs          copy lib/words of soplang-nlu into wireVMTools/common/words
//   node tools/words.mjs --check  fail when the copy differs from soplang-nlu
// Words of English grammar have one source, soplang-nlu/lib/words: function words by class, number words, irregular
// forms, and the functions that ask them. The library stands alone and imports nothing but its own tables, so it is
// copied as it is and the site needs no file of another repository (owner, 25 December: no duplicate in the
// virtual machine, one reusable library in soplang-nlu). SOPLANG_NLU names another checkout of soplang-nlu.
import {createHash} from 'node:crypto'
import {mkdirSync, readFileSync, writeFileSync, existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))
const source = join(process.env.SOPLANG_NLU ?? join(root, '..', 'soplang-nlu'), 'lib', 'words')
const target = join(root, 'wireVMTools', 'common', 'words')
const files = ['index.mjs', 'english.mjs', 'english-forms.mjs']
const copy = name => {
  const text = readFileSync(join(source, name), 'utf8')
  return '// Copied by tools/words.mjs from soplang-nlu, lib/words/' + name + ' (sha256 ' + createHash('sha256').update(text).digest('hex') +
    '). Do not edit here: change it there and run the tool again.\n' + text
}
if (process.argv.includes('--check')) {
  const stale = files.filter(name => !existsSync(join(target, name)) || readFileSync(join(target, name), 'utf8') !== copy(name))
  if (stale.length) { console.error('wireVMTools/common/words differs from soplang-nlu/lib/words: ' + stale.join(', ') + '. Run node tools/words.mjs'); process.exit(1) }
  console.log('Verified the word library against soplang-nlu.')
} else {
  mkdirSync(target, {recursive: true})
  for (const name of files) writeFileSync(join(target, name), copy(name))
  console.log('Copied', files.length, 'files of the word library.')
}
