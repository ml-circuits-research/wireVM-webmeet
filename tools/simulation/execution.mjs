// The version of execution of a model, for programs that run in Node: the loader of an archive, the builders of
// training rows and the measuring scripts. The table itself is models/common/editor-execution.mjs.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {executions} from '../../models/common/editor-execution.mjs'
import {boundaryModel} from './boundary92/scorer.mjs'
import released from './boundary92/project.mjs'
import {editorWords} from '../../wireVMTools/diagram/editor-words.mjs'
const lineage=name=>new URL('../../tests/lineage/simulation/starts162/'+name,import.meta.url)
const shownWords=shown=>shown??(process.env.WEBMEET_SHOWN?JSON.parse(readFileSync(process.env.WEBMEET_SHOWN)):null)
const setOf=words=>words?new Set(words):null
export const versionOf=simulation=>simulation?.execution??(simulation?.placeholders?2:1)
// shown: the list of words of the archive, for a version that reads it there. The packer has no archive yet and names
// the file made with the rows in WEBMEET_SHOWN.
export function execution(version,shown){
  const entry=executions[version]
  if(!entry)throw Error('Unknown execution version '+version)
  const list=entry.words?readFileSync(lineage(entry.words)):null
  if(list&&createHash('sha256').update(list).digest('hex')!==entry.wordsSha256)throw Error('The structure words are not those of version '+version)
  const own=entry.shown==='archive'?shownWords(shown):null
  const books=entry.visible?readFileSync(lineage(entry.visible)):null
  if(books&&createHash('sha256').update(books).digest('hex')!==entry.visibleSha256)throw Error('The visible words are not those of version '+version)
  return {
    version,
    host:structuredClone(entry.host),
    // The version appends tools to the menu: said to the host before the menu is compiled, never after.
    extensions:!!entry.extensions,
    // The version lets a row of nodes be the target of an edit: said to the host before the menu is compiled too.
    setTargets:entry.setTargets??false,
    words:own?setOf(own.words):list?new Set(JSON.parse(list).words):null,
    ownWords:entry.shown==='archive',
    // The part of them that stays visible inside a nominal, where the names stand.
    inside:setOf(own?.inside),
    // The words of the books of the editor that the version pins. Without them the books of the day are read.
    books:entry.shown==='archive'?[]:books?JSON.parse(books).words:null,
    // By role: the placeholders come from the reading, and the words that stay visible from the books of the editor.
    byRole:entry.placeholders==='role',
    // A word outside a nominal that the model has no vector for is written as one code.
    codedUnknown:entry.unknown==='coded',
    wordsHash:list?createHash('sha256').update(list).digest('hex'):null,
    // The projection that splits a message into parts.
    project:entry.splitter?boundaryModel(JSON.parse(readFileSync(lineage(entry.splitter)))).project:released
  }
}
// host: the options the tools read. config: what the encoder reads.
export function use(version,host,config,shown){
  const run=execution(version,shown)
  Object.assign(host,run.host)
  encoder(run,host,config)
  return run
}
// What the encoder reads for a version: the words and how the placeholders are told. host must hold the books of
// the editor. For a version by role the words and their hash are filled in here.
export function encoder(run,host,config){
  delete config.words
  delete config.placeholders
  delete config.unknownWords
  delete config.nominalWords
  if(run.ownWords&&!run.words)throw Error('Version '+run.version+' of execution needs the list of words of its archive')
  if(run.byRole){
    // The words the tools know, as the version pins them, and for a version that names a list its words too.
    run.visible??=new Set([...(run.books??editorWords(host)),...(run.words??[])])
    run.words=run.visible
    run.wordsHash=createHash('sha256').update([...run.words].sort().join('\n')+(run.inside?'\n\n'+[...run.inside].sort().join('\n'):'')).digest('hex')
    config.words=run.words
    if(run.inside)config.nominalWords=run.inside
    config.placeholders='role'
    if(run.codedUnknown)config.unknownWords=true
  }else if(run.words)config.words=run.words
}
