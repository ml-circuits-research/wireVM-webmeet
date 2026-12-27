// The version of execution of a model, for programs that run in Node: the loader of an archive, the builders of
// training rows and the measuring scripts. The table itself is models/common/editor-execution.mjs.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {executions} from '../../models/common/editor-execution.mjs'
import {boundaryModel} from './boundary92/scorer.mjs'
const lineage=name=>new URL('../../tests/lineage/simulation/starts162/'+name,import.meta.url)
const setOf=words=>words?new Set(words):undefined
// An archive of before 24 December names no version: it was run as version 2 where it had a list of words, else as 1.
export const versionOf=simulation=>simulation?.execution??(simulation?.placeholders?2:1)
// shown: the list of words of the archive. The packer has no archive yet and names the file made with the rows in
// WEBMEET_SHOWN.
export function execution(version,shown){
  const entry=executions[version]
  if(!entry)throw Error('Unknown execution version '+version+': the tools run version '+Object.keys(executions).join(', ')+' only')
  const own=shown??(process.env.WEBMEET_SHOWN?JSON.parse(readFileSync(process.env.WEBMEET_SHOWN)):null)
  return {
    version,
    host:structuredClone(entry.host),
    // The version appends tools to the menu, and lets a row of nodes be the target of an edit: both are said to the
    // host before the menu is compiled, never after.
    extensions:entry.extensions,
    setTargets:entry.setTargets,
    // The words the policy is shown, and the part of them that stays visible inside a nominal, where the names stand.
    words:setOf(own?.words),
    inside:setOf(own?.inside),
    // The projection that splits a message into parts.
    project:boundaryModel(JSON.parse(readFileSync(lineage(entry.splitter)))).project
  }
}
// host: the options the tools read. config: what the encoder reads.
export function use(version,host,config,shown){
  const run=execution(version,shown)
  Object.assign(host,run.host)
  encoder(run,config)
  return run
}
// What the encoder reads: the words the policy is shown. Their hash is filled in here.
export function encoder(run,config){
  if(!run.words)throw Error('Version '+run.version+' of execution needs the list of words of its archive')
  run.wordsHash=createHash('sha256').update([...run.words].sort().join('\n')+(run.inside?'\n\n'+[...run.inside].sort().join('\n'):'')).digest('hex')
  config.words=run.words
  if(run.inside)config.nominalWords=run.inside
  else delete config.nominalWords
}
