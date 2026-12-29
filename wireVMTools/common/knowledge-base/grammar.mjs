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
  CLOSED_CLASS_WORDS,
  NUMBER_WORDS
})
