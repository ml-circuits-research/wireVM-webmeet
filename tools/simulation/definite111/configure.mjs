import {readFileSync} from 'node:fs'
import {referenceGroups} from '../../../wireVMTools/diagram/parameters/reference-groups.mjs'
const data='../sop-llm-dataset/worlds/diagram/editor/reference-forms.json'
const forms=JSON.parse(readFileSync(new URL('../../../'+data,import.meta.url)))
export function configure(host,variant){
  if(variant!=='place111')throw Error('The tools hold the search place111 only, not '+variant)
  host.referenceForms=forms
  host.referenceSearch=variant
  host.resolveMissing=referenceGroups
  return [data,'tools/simulation/definite111/configure.mjs',
    'wireVMTools/diagram/parameters/reference-groups.mjs','wireVMTools/diagram/parameters/target.mjs',
    'wireVMTools/diagram/lookup-book.mjs','wireVMTools/diagram/reference-book.mjs',
    'wireVMTools/common/receipts.mjs','models/common/committed-replies.mjs']
}
