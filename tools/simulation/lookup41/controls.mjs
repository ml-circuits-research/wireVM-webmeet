// Generate paired non-edit targets from training plans only. This file does
// not interpret a message or run a policy. Execution is a separate checkpoint.
import assert from 'node:assert/strict'
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {gunzipSync, gzipSync} from 'node:zlib'
import {digest, rng, shuffled} from '../backward31/core.mjs'
import {callsFor, pattern} from './plans.mjs'

const dir = new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/lookup41/', import.meta.url)
const input = gunzipSync(readFileSync(new URL('plans.jsonl.gz', dir))).toString('utf8')
const plans = input.trimEnd().split('\n').map(JSON.parse)
const writer = 'codex-grammar'

// Pick both sides of the pair from the same topic. Node inspection reports
// exactly the label, shape, colour, size and coordinates. A personal aside
// may refer to a drawing session without claiming a different board state.
function topics({label: n, colour: c, shape, size: z, x, y}) {
  const form = shape === 'rounded' ? 'rounded box' : shape
  const figure = `${'aeiou'.includes(form[0]) ? 'an' : 'a'} ${form}`
  const coloured = `${'aeiou'.includes(c[0]) ? 'an' : 'a'} ${c} ${form}`
  return {
    colour: {
      remark: [
        `${n} is ${c} on my screen.`,
        `I like that shade of ${c} on ${n}.`,
        `I can spot ${n} right away because it's ${c}.`,
        `Ah, I see ${n} in ${c} now.`,
        `The ${c} works well for ${n}.`,
        `I was just telling the team how much I like ${n} in ${c}.`,
        `I like how ${n} stands out in ${c}.`,
        `That bit of ${c} on ${n} caught my eye.`,
        `It was the colour that gave it away. ${n} is ${c}.`,
        `I remember the colour of ${n}. It's ${c}.`
      ],
      inspect: [
        `What color is ${n}?`,
        `Can you tell me the colour of ${n}?`,
        `Which colour are we using for ${n} on this drawing?`,
        `I'm looking at the board. What shade is ${n}?`,
        `Is ${n} actually ${c}?`,
        `Have I got the colour of ${n} right if I say ${c}?`,
        `On this diagram, what colour did we give ${n}?`,
        `What's the current color on ${n}?`,
        `What colour is the node named ${n} again?`,
        `Can you check whether ${n} is ${c} for me?`
      ]
    },
    shape: {
      remark: [
        `${n} is drawn as ${figure}.`,
        `I like the way ${n} looks as ${figure}.`,
        `I see ${figure} labelled ${n}.`,
        `The ${form} for ${n} is a nice touch.`,
        `I hadn't noticed until now that ${n} was ${figure}.`,
        `I recognise ${n} by the ${form} shape.`,
        `The shape of ${n} sticks in my mind. It's ${figure}.`,
        `I put ${figure} in my notes to remind me of ${n}.`,
        `It's easy to find ${n} once I remember it's ${figure}.`,
        `On my copy I can see ${figure} with ${n} written on it.`
      ],
      inspect: [
        `What shape is ${n}?`,
        `Is ${n} drawn as ${figure}?`,
        `I can read the label. What's the shape of ${n}?`,
        `How did we draw ${n}? Was it ${figure}?`,
        `Which shape did we use for ${n} again?`,
        `Do I remember correctly that ${n} is ${figure}?`,
        `Can you remind me what shape ${n} is?`,
        `On the current board, is ${n} ${figure}?`,
        `What kind of shape has the label ${n} on it?`,
        `Could you check the shape of ${n}?`
      ]
    },
    size: {
      remark: [
        `I see the size of ${n} is set to ${z}.`,
        `The ${z} size works for ${n}.`,
        `I noticed ${n} uses the ${z} size setting.`,
        `${n} is set to size ${z} on this board.`,
        `I like ${n} at this size.`,
        `I can read ${n} perfectly well at size ${z}.`,
        `I've got the size of ${n} down as ${z} in my notes.`,
        `For ${n} the size setting says ${z}.`,
        `I had forgotten that ${n} was set to ${z}.`,
        `Now I see why ${n} looks like that. Its size is set to ${z}.`
      ],
      inspect: [
        `What size is ${n}?`,
        `How big is ${n} on this board?`,
        `What size did we use for ${n} in the end?`,
        `I forgot the size of ${n}. Can you check it?`,
        `Does ${n} use the ${z} size setting?`,
        `Could you check what size ${n} is set to?`,
        `I've got ${z} in my notes. Is that the size of ${n}?`,
        `Did we draw ${n} at size ${z}?`,
        `Which of the size options is ${n} using?`,
        `Do you know the current size of ${n}?`
      ]
    },
    position: {
      remark: [
        `I found ${n} at x ${x} and y ${y}.`,
        `I can see where ${n} sits on the board now.`,
        `I've written down the position of ${n} as (${x}, ${y}).`,
        `I'm happy with the position of ${n}.`,
        `It took me a moment to find ${n} on this diagram.`,
        `I always start reading the diagram at ${n}.`,
        `I found my place again. I was looking at ${n}.`,
        `I had to zoom in a bit to find ${n}.`,
        `The placement of ${n} makes sense to me now.`,
        `I know where ${n} is on this board.`
      ],
      inspect: [
        `Where is ${n} on the board?`,
        `What are the coordinates of ${n}?`,
        `Can you tell me the current position of ${n}?`,
        `I've lost track of ${n}. Where is it?`,
        `Do you know the x and y values for ${n}?`,
        `Where did we put ${n} in this diagram?`,
        `Could you check where ${n} is sitting?`,
        `Is ${n} at (${x}, ${y}) right now?`,
        `I need to jot down the position. Where is ${n} exactly?`,
        `Do you have the coordinates for the node called ${n}?`
      ]
    },
    appearance: {
      remark: [
        `I see ${coloured} marked ${n}.`,
        `${n} is ${coloured} on this drawing.`,
        `I recognised ${n} straight away from the ${c} ${form}.`,
        `The ${c} ${form} for ${n} reminds me of a diagram from work.`,
        `On my screen ${n} looks like ${coloured}.`,
        `I'm looking at ${n} now. I like the ${c} ${form}.`,
        `I drew ${coloured} in my notebook for ${n} too.`,
        `The ${c} ${form} labelled ${n} is the bit I remember.`,
        `I like how ${n} turned out. The ${c} suits the ${form}.`,
        `I found ${n}. It's ${coloured}.`
      ],
      inspect: [
        `What does ${n} look like on the board?`,
        `How would you describe ${n} in the diagram?`,
        `What colour and shape is ${n}?`,
        `I remember ${n} as ${coloured}. Is that right?`,
        `I wrote down ${form} and ${c}. Does that match the shape and color of ${n}?`,
        `Can you check the shape and size of ${n}?`,
        `Is ${n} the one drawn as ${coloured}?`,
        `What sort of shape is ${n} and what color did we use?`,
        `Can you remind me how ${n} looks?`,
        `How is ${n} styled here?`
      ]
    },
    narrative: {
      remark: [
        `I spent half of yesterday talking about ${n} with my team.`,
        `I almost called ${n} something else when I sketched this out.`,
        `I'm glad we kept ${n} in the drawing.`,
        `We had a long debate about where to put ${n}.`,
        `I remember drawing ${n} on the back of an envelope.`,
        `My colleague and I both picked out ${n} straight away.`,
        `I thought about moving ${n} yesterday. I like it where it is.`,
        `I'm taking notes on ${n} for our next meeting.`,
        `We used ${n} as the example in our walkthrough.`,
        `I like the name ${n}. It means something to the people on my team.`,
        `I remember we discussed renaming ${n} last week.`,
        `I nearly forgot about ${n} when I was explaining the diagram.`,
        `The part we spent the most time on was ${n}.`,
        `I can still picture the day we added ${n} to the board.`,
        `I was thinking about the arrows while I looked at ${n}.`
      ],
      inspect: [
        `What details do you have for the node called ${n}?`,
        `Can you read back the properties of ${n} on the board?`,
        `I'm taking notes. How is ${n} set up in this drawing?`,
        `Could you describe the node named ${n} for me?`,
        `I'm explaining this to a colleague. What does ${n} look like?`,
        `Can I see the current details for ${n}?`,
        `I'm writing up our walkthrough. How did we draw ${n}?`,
        `What can you tell me about ${n} on this diagram?`,
        `I'd like to check my notes. What are the settings for ${n}?`,
        `My team asked how we drew ${n}. Can you read me its properties?`
      ]
    }
  }
}

const texts = new Set()
function sentence(lines, random, action) {
  const choices = shuffled(lines, random)
  // Casual chat can omit the closing punctuation on either kind of turn.
  const endings = random(4) ? [true, false] : [false, true]
  for (const marked of endings) {
    for (const line of choices) {
      assert(line.endsWith(action === 'remark' ? '.' : '?'))
      const say = marked ? line : line.slice(0, -1)
      if (texts.has(say)) continue
      texts.add(say)
      return say
    }
  }
  throw new Error('More wording needed for this label')
}

const controls = []
const parents = new Set(), boards = new Set(), labels = new Set()
const totals = {}, actions = {}
let named = 0, multiword = 0
for (const row of plans) {
  assert.equal(row.split, 'train')
  const hint = row.hints[0]
  if (row.intent.action === 'arrow' || hint.status !== 'found') continue
  assert.equal(hint.slot, 'target')
  assert.equal(hint.objects.length, 1)
  const target = row.scene.objects.find(o => o.id === hint.objects[0])
  assert.equal(target.kind, 'node')
  const {label} = target
  assert(label && label !== target.id)
  assert.equal(row.scene.objects.filter(o => o.label.toLowerCase() === label.toLowerCase()).length, 1)
  if (hint.phrase === label) named++
  if (label.includes(' ')) multiword++
  parents.add(row.parent)
  labels.add(label)
  boards.add(digest(row.scene))
  actions[row.intent.action] = (actions[row.intent.action] ?? 0) + 1

  const random = rng('lookup41-controls/' + row.id)
  const choices = topics(target)
  const topic = shuffled(Object.keys(choices), random)[0]
  totals[topic] = (totals[topic] ?? 0) + 1
  for (const action of ['remark', 'inspect']) {
    const say = sentence(choices[topic][action], random, action)
    assert(say.includes(label))
    const hints = action === 'remark' ? [] : [{
      slot: 'target', kind: 'node', features: {label}, phrase: label, status: 'found', objects: [target.id]
    }]
    const intent = {action}
    const calls = action === 'remark'
      ? [{type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}}]
      : callsFor(hints, intent)
    const keys = calls.map(c => pattern(c.type))
    controls.push({
      id: row.id + '-' + action, parent: row.parent, split: row.split, scenario: 'control/' + action + '/' + topic,
      focus: row.focus, history: row.history, scene: row.scene, hints, intent, calls, keys, say, writer
    })
  }
}
assert.equal(new Set(controls.map(row => row.id)).size, controls.length)
assert.equal(controls.length, texts.size)
const output = controls.map(row => JSON.stringify(row) + '\n').join('')
const file = new URL('controls.jsonl.gz', dir)
if (existsSync(file)) assert.equal(digest(gunzipSync(readFileSync(file)).toString('utf8')), digest(output))
else writeFileSync(file, gzipSync(output, {level: 6}), {flag: 'wx'})
console.log(JSON.stringify({source: digest(input), rows: plans.length, parents: parents.size,
  boards: boards.size, labels: labels.size, named, multiword, actions, totals, controls: controls.length,
  distinctTexts: texts.size, output: digest(output)}, null, 2))
