// Thin compatibility wrapper forwarding to ../working-memory/{fact-retrieval,deduction}.mjs (cognitive architecture §1).
import {retrieveFacts} from '../working-memory/fact-retrieval.mjs'
import {deriveConclusions} from '../working-memory/deduction.mjs'

export {retrieveFacts,deriveConclusions}

export function inferGroundedContext(local,kb,reading){
  const retrieved=retrieveFacts(local,kb,reading)
  return deriveConclusions(local,retrieved,kb,reading)
}
