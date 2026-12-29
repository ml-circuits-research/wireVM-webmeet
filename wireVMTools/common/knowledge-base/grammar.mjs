// Canonical closed-class English grammar module.
// Strictly closed-class function words only: ZERO open-class vocabulary (nouns,
// adjectives, content verbs, occupations, roles, places, or entity lists).
// Reuses wireVMTools/common/words (copied from soplang-nlu) where available.
// Browser-bundleable: zero node: imports, zero regex literals.
import {classes,auxiliaries,modals} from '../words/english.mjs'
import {numbers} from '../words/english-forms.mjs'

const freezeSet=items=>Object.freeze(new Set(items))

// Pronouns
export const FIRST_PERSON_PRONOUNS=freezeSet(['i','me','myself','we','us','ourselves'])
export const FIRST_PERSON_POSSESSIVES=freezeSet(['my','our','mine','ours'])
export const FIRST_PERSON=freezeSet([
  ...FIRST_PERSON_PRONOUNS,
  ...FIRST_PERSON_POSSESSIVES,
  "i'm","i've","i'd","i'll","we're","we've","we'd","we'll",'im'
])
export const SECOND_PERSON=freezeSet([
  'you','your','yours','yourself','yourselves',
  "you're","you've","you'd","you'll"
])
export const FEMALE_PRONOUNS=freezeSet(['she','her','hers','herself'])
export const MALE_PRONOUNS=freezeSet(['he','him','his','himself'])
export const PLURAL_PRONOUNS=freezeSet(['they','them','their','theirs','themselves'])
export const OBJ_PRONOUNS=freezeSet(['it','its','itself','this','that'])
export const LOC_PRONOUNS=freezeSet(['there','here'])
export const POSSESSIVES=freezeSet(['my','our'])
export const ALL_POSSESSIVES=freezeSet(classes.possessive)

// Anaphors and light shell heads
export const ANAPHOR_WORDS=freezeSet([
  'it','its','itself','this','that','these','those','there',
  'they','them','their','theirs','themselves','one','ones',
  'he','she','him','her','his','hers','himself','herself'
])
export const SHELL_HEADS=freezeSet([
  'one','ones','item','items','thing','things','anything','everything','which','those','these','them'
])

// Determiners, articles, demonstratives, quantifiers
export const ARTICLES=freezeSet(classes.article)
export const LEADING_ART=freezeSet(['the','a','an','only','just','all'])
export const DEMONSTRATIVES=freezeSet(classes.demonstrative)
export const QUANTIFIERS=freezeSet(classes.quantifier)
export const INDEFINITES=freezeSet(classes.indefinite)

// Verbs of grammar: copula, auxiliaries, modals, light reporting verbs
export const COPULA_VERBS=freezeSet(auxiliaries.be)
export const HAVE_VERBS=freezeSet(auxiliaries.have)
export const AUXILIARIES=freezeSet([
  ...auxiliaries.be,
  ...auxiliaries.have,
  ...auxiliaries.do
])
export const MODALS=freezeSet(modals)
export const NEGATIONS=freezeSet([...classes.negation,'cannot',"can't"])
export const WH_WORDS=freezeSet(classes.interrogative)

export const PREPOSITIONS=freezeSet([
  'in','on','at','to','for','of','with','by','from','as','into','about','over',
  'under','after','before','between','through','during','without','against',
  'within','along','around','than','near','nearby','around','close','onto','upon',
  'across','behind','beyond','beside','outside','inside','toward','towards'
])
export const CONJUNCTIONS=freezeSet([
  'and','or','but','if','then','else','nor','so','yet','because','although',
  'though','while','unless','until','whether'
])
export const DISCOURSE_PARTICLES=freezeSet([
  'very','just','also','too','there','here','now','yes','no','ok','okay','please','sorry','actually','instead'
])
export const ORDINAL_DISCOURSE=freezeSet([
  'finally','lastly','firstly','secondly','thirdly','afterward','afterwards','initially','eventually','meanwhile'
])
export const CORRECTION_CUES=freezeSet(['actually','instead','correction','sorry','no'])
export const LIGHT_VERBS=freezeSet([
  'say','said','says','saying','tell','told','take','took','taken',
  'get','got','go','went','come','came','make','made','know','knew'
])
export const REPORT_VERBS=freezeSet([
  'say','said','says','tell','told','think','thought','believe','know','knew',
  'mean','means','remember','recall','ask','asked'
])
export const NEAR_DEICTIC=freezeSet(['near','nearby','around','close'])

// Additional closed-class sets used by syntactic-chunk reading and boundary splitting
export const THIRD_PERSON_ANAPHORS=freezeSet([
  ...FEMALE_PRONOUNS,
  ...MALE_PRONOUNS,
  ...PLURAL_PRONOUNS,
  'it','its','itself'
])
export const ANAPHOR_FORMS=freezeSet([
  ...THIRD_PERSON_ANAPHORS,
  ...DEMONSTRATIVES,
  'both','same','other','others','another','either','neither','rest','former','latter','everything','such'
])
export const COORD_CONJUNCTIONS=freezeSet(['and','or','but','nor','plus','yet'])
export const SUBORDINATORS=freezeSet([
  'while','because','although','though','since','unless','until','if',
  'when','whenever','where','whereas','whether','after','before'
])
export const CONTINUATION_ADVERBS=freezeSet([
  'so','instead','also','too','otherwise','therefore','thus','hence','anyway','likewise','equally'
])
export const PP_MARKERS=freezeSet([
  'of','in','on','at','from','to','with','without','for','by','about','under','over',
  'between','among','near','through','into','onto','before','after','during',
  'except','besides','beyond','like','around','across'
])
export const NOMINAL_PP_MARKERS=freezeSet(['of','without','besides','among'])
export const REL_MARKERS=freezeSet(['that','which','who','whom','whose'])
export const REL_ADVERB_MARKERS=freezeSet(['where','when','why'])
export const EXCLUSIVE_WORDS=freezeSet(['only','just','solely','merely','exclusively'])
export const NEG_WORDS=freezeSet(['not',"n't",'no','none','neither','never'])
export const DEGREE_COMPARATIVES=freezeSet(['more','less','fewer'])
export const DEGREE_SUPERLATIVES=freezeSet(['most','least','fewest'])
export const COURTESY_PARTICLES=freezeSet([
  'yes','no','ok','okay','yeah','yep','nope','nah','hmm','oops','hey','hello','hi',
  'please','sorry','thanks','thank','sure','well','maybe','really','actually'
])

export const CLOSED_CLASS_WORDS=freezeSet([
  ...ARTICLES,
  ...DEMONSTRATIVES,
  ...ALL_POSSESSIVES,
  ...QUANTIFIERS,
  ...classes.pronoun,
  ...INDEFINITES,
  ...NEGATIONS,
  ...WH_WORDS,
  ...AUXILIARIES,
  ...MODALS,
  ...PREPOSITIONS,
  ...CONJUNCTIONS,
  ...DISCOURSE_PARTICLES,
  ...ORDINAL_DISCOURSE,
  ...LIGHT_VERBS
])

// Cardinal number words derived from soplang-nlu english-forms.mjs plus indefinite singular a/an.
const buildNumberWords=()=>{
  const out={a:1,an:1}
  for(const [k,entries] of Object.entries(numbers)){
    const first=entries?.[0]
    if(first&&first[1]==='cardinal'&&Number.isFinite(first[0]))out[k]=first[0]
  }
  return Object.freeze(out)
}
export const NUMBER_WORDS=buildNumberWords()

export const GRAMMAR=Object.freeze({
  FIRST_PERSON_PRONOUNS,
  FIRST_PERSON_POSSESSIVES,
  FIRST_PERSON,
  SECOND_PERSON,
  FEMALE_PRONOUNS,
  MALE_PRONOUNS,
  PLURAL_PRONOUNS,
  OBJ_PRONOUNS,
  LOC_PRONOUNS,
  POSSESSIVES,
  ALL_POSSESSIVES,
  ANAPHOR_WORDS,
  SHELL_HEADS,
  ARTICLES,
  LEADING_ART,
  DEMONSTRATIVES,
  QUANTIFIERS,
  INDEFINITES,
  COPULA_VERBS,
  HAVE_VERBS,
  AUXILIARIES,
  MODALS,
  NEGATIONS,
  WH_WORDS,
  PREPOSITIONS,
  CONJUNCTIONS,
  DISCOURSE_PARTICLES,
  ORDINAL_DISCOURSE,
  CORRECTION_CUES,
  LIGHT_VERBS,
  REPORT_VERBS,
  NEAR_DEICTIC,
  THIRD_PERSON_ANAPHORS,
  ANAPHOR_FORMS,
  COORD_CONJUNCTIONS,
  SUBORDINATORS,
  CONTINUATION_ADVERBS,
  PP_MARKERS,
  NOMINAL_PP_MARKERS,
  REL_MARKERS,
  REL_ADVERB_MARKERS,
  EXCLUSIVE_WORDS,
  NEG_WORDS,
  DEGREE_COMPARATIVES,
  DEGREE_SUPERLATIVES,
  COURTESY_PARTICLES,
  CLOSED_CLASS_WORDS,
  NUMBER_WORDS
})
