// Distinct terms are literal keys from the project-owned knowledge shards.
import {assert,read,join,audit} from '../profile31/common.mjs'
import {shuffled,rng} from '../backward31/core.mjs'
import {dispatch} from './author.mjs'
const {knowledge}=await read(join(audit,'../conversationPlans38/contract.json'))
const facts={
  'legs.value':['the number of legs this animal has','dog spider beetle hen ant goose cat turkey horse rabbit'],
  'eats.out':['what the animal eats','duck hen goose eagle hawk rabbit owl sparrow pigeon rooster'],
  'eats.in':['animals known to eat this food','algae hay nectar nuts krill ants termites bamboo grain jellyfish'],
  'habitat.value':['places the animal lives','penguin fox turkey swan cat eagle bear sparrow dove goose'],
  'habitat.in':['animals living in this habitat','swamp beach meadow pond marsh forest lake city garden farm'],
  'sound.value':['the noise this animal makes','hen rooster duck goose pigeon sparrow crow owl eagle dove'],
  'baby.value':['the term for the young of the animal','duck goose turkey pigeon dove sparrow owl eagle hen cat'],
  'population.value':['the population figure recorded for this country','Canada Portugal France Germany Chile Kenya Greece India Spain Peru'],
  'capital.out':['the capital city of this country','Brazil Argentina Albania Austria Sweden Finland Ireland France Belgium Ghana'],
  'capital.in':['the country that has this city as its capital','Paris London Madrid Vienna Dublin Quito Warsaw Oslo Stockholm Berlin'],
  'country.out':['the country this city is located in','Madrid Nairobi Paris Ottawa Dublin Moscow London Stockholm Oslo Rome'],
  'next.out':['the weekday immediately following this weekday','Monday Tuesday Wednesday Thursday Friday Saturday Sunday Saturday Thursday Tuesday']
}
const styles=['matter of fact','hesitant learner','playful guessing game','quick lookup','spoken question',
  'a practical need for the answer','a short complete sentence','a little personal context','help with a picture caption','a curious aside']
const random=rng('sources38')
const items=[]
for(const {id,source,field,direction,supportedDirection,relevantSource} of knowledge){
  if(!supportedDirection||!relevantSource)continue
  const [goal,list]=facts[field.split('.')[1]+'.'+direction.split('.')[1]]
  const voices=shuffled(styles,random)
  for(const [i,term] of list.split(' ').entries()){
    items.push({id:id+'.'+i,parent:id,source,field,direction,term,input:{goal,term,register:voices[i]}})
  }
}
assert.equal(items.length,120)
const system='Write one fact question in natural English per item. Return {"messages":[{"key":0,"say":"..."}]} using every key once. Use the supplied term exactly as given including case as an independent word in the middle of the request. Include enough detail to pin down the requested relation and its direction. Do not use pronouns in place of the term. Ask the visitor question only. Never include the answer, a fake assistant reply or another question. For a population figure ask for the estimate on file and never specify a year. Keep the voice varied and avoid repeating sentence structures. No section labels, markdown or explanations of this exercise.'
dispatch('sources38',shuffled(items,random),system)
