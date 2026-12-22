// Offline authoring only. The request describes the goal even if the board
// cannot resolve it. No scene, status, predicted calls or answers enter the text.
function chooser(id) {
  let seed = 2166136261
  for (const char of id) seed = Math.imul(seed ^ char.codePointAt(0), 16777619)
  return options => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return options[Math.floor(seed / 4294967296 * options.length)]
  }
}

// The lookup phrase must stay a single verbatim span, including an ordinal
// or an anchor if supplied. Add only the surrounding English noun phrase.
function mention(hints, slot) {
  const hint = hints.find(h => h.slot === slot)
  if (!hint?.phrase) throw new Error(`Missing ${slot} in lookup training plan`)
  const {phrase, features: f} = hint
  if (f.label || f.focus) return phrase
  const complete = f.kind || f.relative || (f.ordinal && f.side) || (f.shape && f.shape !== 'rounded')
  return complete ? `the ${phrase}` : `the ${phrase} one`
}

function clauses({intent: {action, value: v}, hints}, choose) {
  const edge = action === 'arrow'
  const x = mention(hints, edge ? 'from' : 'target')
  if (['colour', 'shape', 'size', 'rename', 'background'].includes(action) && !v)
    throw new Error(`Missing literal for ${action} in lookup training plan`)
  const article = word => `${'aeiou'.includes(word[0]) ? 'an' : 'a'} ${word}`
  const quote = word => choose([word, `"${word}"`])

  // Each action has interchangeable verb phrases and complete requests.
  // Verb phrases also work under a shared modal in a multi-edit request.
  switch (action) {
    case 'colour': return {
      commands: [
        `make ${x} ${v}`, `change the colour of ${x} to ${v}`,
        `colour ${x} ${v}`, `paint ${x} ${v}`, `set the color of ${x} to ${v}`,
        `switch the color on ${x} to ${v}`, `use ${v} for the colour of ${x}`, `turn ${x} ${v}`
      ],
      requests: [
        `I want ${x} in ${v}.`, `Could ${x} be ${v} instead?`,
        `Let's go with ${v} for ${x}.`, `I'd like ${x} to be ${v}.`
      ]
    }
    case 'shape': {
      const noun = v === 'rounded' ? 'a rounded shape' : article(v)
      return {
        commands: [
          `change the shape of ${x} to ${v}`, `make ${x} ${noun}`,
          `turn ${x} into ${noun}`, `set ${x} to the ${v} shape`,
          `reshape ${x} into ${noun}`, `use the ${v} shape for ${x}`,
          `switch the shape of ${x} to ${v}`, `draw ${x} as ${noun}`
        ],
        requests: [
          `I'd like ${x} to look like ${noun}.`, `Can we have ${noun} for ${x}?`,
          `Let's use ${noun} for ${x}.`, `Could ${x} be shaped like ${noun} instead?`
        ]
      }
    }
    case 'size': return {
      commands: [
        `set the size of ${x} to ${v}`, `resize ${x} to ${v}`,
        `use the ${v} size for ${x}`, `change the size of ${x} to ${v}`,
        `switch ${x} to size ${v}`, `put ${x} in the ${v} size`,
        `choose size ${v} for ${x}`, `set ${x} to size ${v}`
      ],
      requests: [
        `I'd like the ${v} size for ${x}.`, `Can we try size ${v} on ${x}?`,
        `For ${x}, let's use the ${v} size.`, `I need ${x} in size ${v}.`
      ]
    }
    case 'background': return {
      commands: [
        `set the background of ${x} to ${v}`, `give ${x} ${article(v)} background`,
        `make the background of ${x} ${v}`, `change the background on ${x} to ${v}`,
        `use ${v} as the background colour for ${x}`, `paint the background of ${x} ${v}`,
        `switch ${x} to ${article(v)} background`, `set the background color for ${x} to ${v}`
      ],
      requests: [
        `I'd like ${x} to have ${article(v)} background.`, `Could the background on ${x} be ${v}?`,
        `Let's try ${article(v)} background on ${x}.`, `For ${x}, can we go with ${v} in the background?`
      ]
    }
    case 'grow': return {
      commands: [
        `make ${x} bigger`, `enlarge ${x}`, `bump ${x} up a size`, `scale ${x} up`,
        `increase the size of ${x}`, `make ${x} a little larger`,
        `take ${x} up one size`, `grow ${x} a bit`
      ],
      requests: [
        `Could ${x} be a bit bigger?`, `I need ${x} one size up.`,
        `Let's try the next size up for ${x}.`, `I'd like ${x} a little larger.`
      ]
    }
    case 'shrink': return {
      commands: [
        `make ${x} smaller`, `shrink ${x}`, `take ${x} down a size`, `scale ${x} down`,
        `reduce the size of ${x}`, `make ${x} a little smaller`,
        `drop ${x} by one size`, `shrink ${x} a bit`
      ],
      requests: [
        `Could ${x} be a bit smaller?`, `I need ${x} one size down.`,
        `Let's try the next size down for ${x}.`, `I'd like ${x} just a little smaller.`
      ]
    }
    case 'rename': return {
      commands: [
        `rename ${x} to ${v}`, `call ${x} ${quote(v)}`, `change the label on ${x} to ${quote(v)}`,
        `relabel ${x} as ${quote(v)}`, `give ${x} the name ${quote(v)}`,
        `change the name of ${x} to ${v}`, `use ${quote(v)} as the new label for ${x}`,
        `set the label of ${x} to ${quote(v)}`
      ],
      requests: [
        `Can ${x} be called ${quote(v)} now?`, `I'd like ${x} renamed to ${v}.`,
        `The label on ${x} should read ${quote(v)}.`, `For ${x}, let's go with the name ${quote(v)}.`
      ]
    }
    case 'delete': return {
      commands: [
        `delete ${x}`, `remove ${x}`, `get rid of ${x}`, `erase ${x}`,
        `take ${x} off the board`, `drop ${x} from the diagram`,
        `remove ${x} from the drawing`, `delete ${x} from this diagram`
      ],
      requests: [
        `Can we take out ${x}?`, `Can you take ${x} out of the picture?`,
        `Let's take ${x} out of the diagram.`, `I'd like ${x} gone from this diagram.`
      ]
    }
    case 'copy': return {
      commands: [
        `copy ${x}`, `duplicate ${x}`, `make a copy of ${x}`, `clone ${x}`,
        `add a duplicate of ${x}`, `put another copy of ${x} on the board`,
        `give me a copy of ${x}`, `create a second instance of ${x}`
      ],
      requests: [
        `I need another copy of ${x}.`, `Could I have a duplicate of ${x}?`,
        `Let's make a duplicate of ${x}.`, `I'd like a second copy of ${x} on the diagram.`
      ]
    }
    case 'select': return {
      commands: [
        `select ${x}`, `pick ${x}`, `put the focus on ${x}`, `select ${x} on the board`,
        `make ${x} the active selection`, `switch the selection to ${x}`,
        `move the focus to ${x}`, `click on ${x} to select it`
      ],
      requests: [
        `I want ${x} selected.`, `Can we focus on ${x}?`,
        `Let's pick ${x} for editing.`, `I'd like the current selection to be ${x}.`
      ]
    }
    case 'inspect': return {
      commands: [
        `inspect ${x}`, `show me the details of ${x}`, `tell me about ${x}`,
        `show the properties of ${x}`, `describe ${x}`, `pull up the details for ${x}`,
        `list the properties of ${x}`, `give me the details on ${x}`
      ],
      requests: [
        `What are the properties of ${x}?`, `What can you tell me about ${x}?`,
        `I'd like to see the details of ${x}.`, `How is ${x} set up?`
      ]
    }
    case 'arrow': {
      const y = mention(hints, 'to')
      return {
        commands: [
          `draw an arrow from ${x} to ${y}`, `connect ${x} to ${y}`,
          `link ${x} to ${y}`, `point an arrow from ${x} towards ${y}`,
          `add a connection from ${x} to ${y}`, `make ${x} point to ${y}`,
          `run an arrow from ${x} to ${y}`, `connect ${x} to ${y} with an arrow`
        ],
        requests: [
          `I'd like an arrow going from ${x} to ${y}.`, `Can we have ${x} point to ${y}?`,
          `Can the new arrow start at ${x} and end at ${y}?`, `I need a link from ${x} to ${y}.`
        ]
      }
    }
    default: throw new Error(`Unsupported lookup training action ${action}`)
  }
}

const capital = text => text[0].toUpperCase() + text.slice(1)

export function utterances(row) {
  if (row.split && row.split !== 'train') throw new Error('Training plans only')
  const choose = chooser(row.id ?? row.parent ?? '')
  const parts = (row.intents ?? [row]).map(step => {
    const {commands, requests} = clauses(step, choose)
    // The short canonical form remains first. Draw the other verb phrases
    // without replacement so each plan gets several distinct constructions.
    const rest = commands.slice(1)
    const variants = [commands[0]]
    while (rest.length) {
      const phrase = choose(rest)
      variants.push(phrase)
      rest.splice(rest.indexOf(phrase), 1)
    }
    return {variants, requests}
  })
  if (!parts.length) throw new Error('Empty lookup training plan')
  const sequence = (i, separator) => parts.map(p => p.variants[i]).join(separator)
  const sentences = (i, bridge) => parts.map((p, j) => capital((j ? bridge : '') + p.variants[i]) + '.').join(' ')
  const question = choose(['Could you ', 'Can you ', 'Would you ', 'Could you please '])
  const aside = choose(['When you get a chance, ', 'For this diagram, ', 'If you can, ', 'On this board, '])
  const lines = [
    sentences(0, ''),
    capital(sequence(1, ' and ')) + '.',
    question + sequence(2, ' and then ') + '?',
    'Please ' + sequence(3, ', then ') + '.',
    capital(sequence(4, ', and then ')) + ', please.',
    aside + sequence(5, ' and then ') + '.'
  ]
  if (parts.length === 1) {
    const requests = parts[0].requests
    const first = choose(requests)
    lines.push(first, choose(requests.filter(r => r !== first)))
  } else {
    lines.push(sentences(6, 'then '), choose(['Can we ', 'Could we ', 'Shall we ']) + sequence(7, ', then ') + '?')
  }
  if (new Set(lines).size !== 8) throw new Error(`Duplicate request in ${row.id}`)
  return lines
}
