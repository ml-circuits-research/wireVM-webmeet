// The SQLite snapshot remains a separate graph. Only declared fields enter the turn.
import {wire,get,ref,str} from './wires.mjs'
import {validateWire} from './sop-world-instance.mjs'
import {normalizeTerm} from './knowledge-context.mjs'

function need(ok,message){if(!ok)throw Error(message)}
export function attachLibrary(lib,provider,access,extension,queries){
  const {fields,bases}=extension
  lib.profile={fields:{...lib.profile.fields,...fields},bases:{...lib.profile.bases,...bases}}
  const records=[...provider.sources,...access]
  for(const w of records){
    need(!lib.mem.has(w.id),'Duplicate library declaration')
    lib.mem.set(w.id,w)
  }
  for(const w of records)validateWire(lib.profile,w,lib.mem)
  lib.extra.push(...Object.keys(fields).filter(t=>t.startsWith('tool.')))
  lib.config={...lib.config,public:[...lib.config.public,...records],
    classes:[...new Set([...lib.config.classes,...Object.keys(fields)])]}
  const descriptors=access.filter(w=>w.type==='knowledge.field')
  const terms=new Map()
  for(const w of descriptors)for(const form of lib.lemmatiseWord(get(w,'key'))){
    if(!terms.has(form))terms.set(form,new Set())
    terms.get(form).add(w.id)
  }
  function observe(inputs){
    const match=[]
    for(const v of inputs)if(v.type==='vm.value'){
      const found=new Set()
      for(const term of lib.lemmatiseWord(normalizeTerm(get(v,'text'))))
        for(const id of terms.get(term)??[])if(!found.has(id)){
          found.add(id)
          match.push(wire('hint.'+match.length,'knowledge.match',ref('field',id),ref('evidence',v.id),str('form',term)))
        }
    }
    return match
  }
  lib.library={observe,...queries?.(provider,descriptors)}
  if(lib.library.readGoal)lib.readGoal=lib.library.readGoal
}
