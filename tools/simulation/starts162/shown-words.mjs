// shown-words.mjs --write FILE.json [LEAST] : the words a policy is shown, for the rows of one fit.
// shown-words.mjs --check FILE.json         : the same list made again from the data and the books of today; ends with
//                                             an error where the file is another one.
// shown-words.mjs --unknown ARCHIVE.zip     : the words of the books of today that the policy of this archive is
//                                             not shown beside names: a book can gain a word after a fit (review of 26 December, 06:55).
//                                             Said by the audit, never an error: the next fit teaches them.
// Every other word reaches the policy as a numbered name or as one code for an unknown word
// (models/common/placeholders.mjs). The lists of versions 2 to 17 were files made by hand-run commands, and eleven
// versions kept the one of 23 December while the data grew to 53,010 requests: "Undo." and "Redo." were one input.
// From version 18 of execution the list is made with the rows, goes into the folder of the packs and from there into the
// archive, and the archive is run with its own list. A fit refuses a list that is not the one of today (whole.py).
// words is the union of
//   the words of the books of the tools (editor-words.mjs), all of them;
//   the words of the written requests of starts162 and knowledge163, outside the name slots: a word met in at least three requests, the
//   forms of its base together in at least LEAST. One request in twelve is kept apart for testing and not counted. A word
//   written mostly with a capital inside a sentence is a name and stays one.
// inside is the part of the list shown inside a nominal too, where the names stand: the words of the books, and no word
// taken from the requests. The reading decides what is the content of a name (owner, 24 and 26 December). It also shows
// what the word itself would say: of the nominals that open with "a", "the", "my" or a count, 96 of 100 are no name.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {openModel} from '../../../models/common/release.mjs'
import {unpack} from '../../../models/common/archive.mjs'
import {editorWords} from '../../../wireVMTools/diagram/editor-words.mjs'
import described from '../../../wireVMTools/diagram/described-book.mjs'
import references from '../../../wireVMTools/diagram/reference-book.mjs'
import fields from '../../../wireVMTools/knowledge/field-book.mjs'
import {baseForms} from '../../../wireVMTools/common/words/index.mjs'
// The drawing conversations, and from 26 December the questions of fact.
const batches=['starts162','knowledge163'].map(b=>new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/'+b+'/authored/',import.meta.url))
const digest=text=>createHash('sha256').update(text).digest('hex')
const apart=id=>parseInt(digest('starts162-'+id).slice(0,8),16)%12===0
const word=/[A-Za-z0-9]+(?:[-'’][A-Za-z0-9]+)*/g
const own=3

async function bookWords(){
  const {runtime}=await openModel('wireVSS',{weights:false}),books=editorWords(runtime.host)
  await runtime.lib.close()
  // The words of descriptions and of the ways to point at a node, which the lookup reads.
  for(const entry of [described,references,fields].flatMap(b=>Object.values(b)).flatMap(v=>Array.isArray(v)?v:v&&typeof v==='object'?Object.keys(v):[]))
    for(const w of String(entry).toLowerCase().split(' '))if(/^[a-z][a-z'-]*$/.test(w))books.add(w)
  return books
}
export async function shownWords(least){
  const met=new Map(),family=new Map(),inside=new Map(),bases=new Map()
  const add=(map,key)=>map.set(key,(map.get(key)??0)+1)
  const base=w=>{if(!bases.has(w))bases.set(w,[...new Set([w,...baseForms(w)])]);return bases.get(w)}
  let requests=0
  for(const batch of batches)for(const file of readdirSync(batch).filter(f=>f.endsWith('.jsonl')).sort())
    for(const line of readFileSync(new URL(file,batch),'utf8').split('\n')){
      if(!line)continue
      const r=JSON.parse(line)
      if(apart(r.id))continue
      requests++
      const words=new Set()
      for(const text of 'text' in r?[r.text]:r.turns.flat().map(s=>s.text)){
        const plain=(r.term?text.replaceAll(r.term,' '):text).replace(/\{[A-H]\}|\{XS?\}/g,' ')
        for(const m of plain.matchAll(word)){
          if(/\d/.test(m[0]))continue
          const w=m[0].toLowerCase();words.add(w)
          // Inside a sentence: after a word or a comma, not at a start, where every word has a capital.
          if(/[a-z,] $/.test(plain.slice(Math.max(0,m.index-2),m.index))){
            const seen=inside.get(w)??[0,0];seen[m[0]===w?0:1]++;inside.set(w,seen)
          }
        }
      }
      for(const w of words)add(met,w)
      for(const b of new Set([...words].flatMap(base)))add(family,b)
    }
  const books=await bookWords()
  // A contraction such as "I'm" has its capital from "I"; the possessive of a name is one with the name.
  const name=w=>{const [small,capital]=inside.get(w)??[1,0];return capital>small&&!/['’](?!s$)/.test(w)}
  const said=[...met].filter(([w,n])=>n>=own&&!name(w)&&base(w).some(b=>family.get(b)>=least)).map(([w])=>w)
  return {rule:'the words of the books of the tools, and the words met in at least '+own+' written requests of starts162 and knowledge163 whose forms together are met in at least '+least+
    ', outside the name slots, without the words written mostly as names and without the requests kept apart for testing',
    least,requests,books:books.size,words:[...new Set([...books,...said])].sort(),inside:[...books].sort()}
}
const [mode,file,least]=process.argv.slice(2)
if(mode==='--write'){
  const list=await shownWords(Number(least??10)),text=JSON.stringify(list)+'\n'
  writeFileSync(file,text)
  console.log(list.words.length,'words,',list.inside.length,'inside a nominal,',list.books,'of the books,',list.requests,'requests',digest(text))
}else if(mode==='--check'){
  const kept=JSON.parse(readFileSync(file)),now=await shownWords(kept.least)
  const both=list=>[...list.words,...(list.inside??[]).map(w=>w+' inside a nominal')],a=new Set(both(kept)),b=new Set(both(now))
  const missing=[...b].filter(w=>!a.has(w)),gone=[...a].filter(w=>!b.has(w))
  if(missing.length||gone.length){
    console.error('The list of words is not that of the data and the books of today: '+missing.length+' missing ('+missing.slice(0,12).join(', ')+'), '+gone.length+' no longer there. Pack the rows again with a new list.')
    process.exitCode=1
  }else console.log('The list of words is that of today:',now.words.length,'words')
}else if(mode==='--unknown'){
  const {words,inside}=(await unpack(new Uint8Array(readFileSync(file)).buffer)).get('manifest.json').simulation.shown
  // Inside a nominal the policy sees fewer words: a word of the tools that is hidden there is not seen where names stand.
  const known=new Set(inside??words)
  const books=[...await bookWords()],unknown=books.filter(w=>!known.has(w))
  console.log(unknown.length+' of the '+books.length+' words of the books of the tools are hidden from the policy of '+file+(unknown.length?': '+unknown.slice(0,20).join(', '):''))
}
