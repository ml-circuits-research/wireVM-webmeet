// Thin compatibility wrapper forwarding to ../working-memory/index.mjs (cognitive architecture §1).
export {
  buildWorkingMemory,
  prepareGroundedContext,
  getCachedWorkingMemory,
  getCachedGroundedContext,
  summarizeWorkingMemory,
  summaryWires,
  freezeWorkingMemory,
  freezeInferred,
  retrieveFromSession,
  extractLocalContext,
  retrieveFacts,
  deriveConclusions,
  groundedReply,
  lookupInferredKnowledge,
  lookupInferredFrame,
  sourcePhrase
} from '../working-memory/index.mjs'
