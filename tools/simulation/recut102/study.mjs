import {boundaryStudy} from '../span99/study.mjs'
export function configure(name,runtime){
  const settings={
    reread102:{features:'full',blockedOnly:false},
    blocked102:{features:'full',blockedOnly:true},
    structure102:{features:'structural',blockedOnly:false}
  }
  if(!Object.hasOwn(settings,name))throw Error('Unknown partition study')
  const description={...settings[name],mode:'shared',lookup:true}
  const {project,files}=boundaryStudy(description)
  runtime.host.parameterRules.lookup=true
  files.push('tools/simulation/span99/study.mjs','tools/simulation/recut102/reader.mjs',
    '../soplang-nlu/lib/source-partitions.mjs','../soplang-nlu/lib/syntax.mjs',
    '../soplang-nlu/lib/literal-spans.mjs','tools/simulation/contrasts74/reader.mjs')
  return {project,files,description,lookup:true}
}
