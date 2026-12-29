// Barrel export for the smallTalk neuro-symbolic reasoning engine.
export {
  REASON_RELS,normalizeTerm,termForms,canonicalTerm,
  buildCommonsenseIndex,loadCommonsense,loadDefaultCommonsense,setDefaultCommonsense,getDefaultCommonsense,emptyCommonsense
} from './commonsense.mjs'
export {
  WEIGHT_VALUES,emptyReasonState,ensureReasonState,parseWeight,normalizeModality,
  premiseKeyOf,applyReasonScope,applyReasonAssert,applyReasonKb,
  journalToFacts,knowledgeWiresToFacts,solveReasonQuery
} from './solver.mjs'
export {renderReasoning} from './explain.mjs'
export {CALC_OPS,parseNumberValue,parseTimeMinutes,computeReasonCalc} from './calc.mjs'
