// The ordinary names of the fields of the public records, singular and plural, by field. They decide nothing: the list
// of words shown to a policy takes them in (tools/simulation/starts162/shown-words.mjs), so that "the inhabitants of
// Norway" and "the capital of Norway" are two questions for it. A word that often names a node ("home", "food",
// "people") is left out: it stays a name there.
export default {
  population:['population','populations','inhabitant','inhabitants','resident','residents'],
  capital:['capital','capitals'],
  country:['country','countries','nation','nations'],
  city:['city','cities'],
  legs:['leg','legs'],
  eats:['diet','diets'],
  habitat:['habitat','habitats'],
  sound:['sound','sounds','noise','noises'],
  baby:['baby','babies','offspring','young'],
  next:['weekday','weekdays']
}
