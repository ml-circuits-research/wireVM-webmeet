// Shared by the browser release, review build and candidate loader. Older
// archived controls can still replay the settings recorded when they ran.
export const editorParameters=Object.freeze(['name','arrow','property','size'])
export function editorExecution(parameters=editorParameters){
  return {
    partialResults:true,discussionFocus:true,
    parameterRules:Object.fromEntries(parameters.map(key=>[key,true]))
  }
}

// One description of how a model is run, by version. An archive names its version; the page, the review build,
// the loader, the data builders and the measuring scripts read it here and set nothing else.
//   1  the page of 23 December 2026, wireVSS repair112.
//   2  under test, and fixed when a model is released with it: the node tool completes a name and reuses a node
//      that is already there, the arrow tool corrects a pair the text states, a name that is not on the drawing is
//      answered with a statement, words outside the structure words are numbered placeholders, the policy is shown
//      the request without the drawing and without earlier messages, and the splitter is the retrained one. The two files are in tests/lineage/simulation/starts162.
//   5  under test: version 2 without its list of words. The placeholders come from the reading of soplang-nlu: a
//      word is the content of a name where the reading puts it in a nominal, unless it is a small word of the
//      grammar or a word the editor has for its own things (wireVMTools/diagram/editor-words.mjs). A verb, a marker
//      or a modifier is always shown. Owner's decision of 24 December: no list of words drawn from the training
//      text. Versions 3 and 4 were trials of other lists; none was ahead of version 2 and both are deleted.
//   6  under test: version 5 where the words that come back in the written drawing requests also stay visible
//      inside a nominal. Read after three passes, version 5 lost 18 whole drawings of 261 on wordings no fit
//      trains on: common words of drawing talk, "what", "office", "output", stood in nominals as placeholders and
//      were drawn as nodes. The reading still decides first: a verb or a marker is shown whatever the list says.
//   7  under test: version 6 where a word outside a nominal that the model has no learned vector for is written
//      as one code for an unknown word. After three passes version 6 won back half of what version 5 lost on
//      wordings no fit trains on. Counted there: 12 of 100 words outside nominals have no learned vector, a verb
//      such as "lends" or "listens", against 4 to 6 of 100 in the other sets; by role they were shown as they are,
//      by the list they were placeholders. Here the reading says they are no name and the code says they are unknown.
//      Words of grammar are not coded: the reading puts them in the slots auxiliary, negation, conjunction and
//      marker, or cuts them off at an apostrophe. The list holds "don't" whole while the reader gives "do" and
//      "n't", so by the list alone a negation was a placeholder.
//   8  under test: version 7 with three tools more at the tail of the menu (wireVMTools/diagram/extension-menu.mjs):
//      links connects a selection by the arrows its layout suggests, sketch draws what a message tells about a
//      subject, discussion switches drawing from the discussion on or off. Owner, 24 December, 15:00 and 18:20.
//      An archive of version 7 is widened by tools/simulation/starts162/widen.py: every row it has stays as it is.
//   9  under test: version 8 where a layout of the whole drawing chooses which node stands where, so that arrows
//      cross each other and run over other nodes as little as possible, and a tree or a flow orders every row by
//      the row above (wireVMTools/diagram/scene.mjs). Owner, 24 December, 20:40. The policy is shown no place of
//      a node, so its input and its menu are those of version 8 and an archive of version 8 runs as it is
//      (tools/simulation/starts162/advance.py). Rows recorded under version 8 replay under version 8 only: the
//      places after a layout differ.
//  10  under test: version 9 where an acknowledgement is worded anew at every reply (wireVMTools/misc/acknowledge.mjs):
//      a plain wording out of some hundreds, the visitor's sentence said back in the second person, or a wording
//      that leaves room to go on; none twice in a conversation before all have come. Owner, 24 December, 23:05:
//      the four replies of the catalogue came round at every remark. The catalogue is part of the dataset that an
//      archive names, so it stays as it is and the new wordings are a book of the tool. The policy still calls the
//      reply tool with the same arguments; what it is shown afterwards is the reading of another reply.
//      And a shape or a size that would make a node stand on another lays the drawing out again by its layout
//      instead of being refused, where the visitor has not placed the nodes by hand (wireVMTools/diagram/scene.mjs).
//      A part of the drawing arranged where other nodes stand is moved, as it is, to the nearest free place.
//  11  under test: version 10 where the reply to an edit is a sentence about what changed, "I added “Shipping”.",
//      "I drew an arrow from “Kiln” to “Glaze”.", in place of the name of the operation, "node Shipping."
//      (wireVMTools/diagram/said.mjs). Owner, 25 December: the replies of a drawing read badly.
//  12  under test: version 11 where the policy is shown the name of the box Auto-draw and the words that switch
//      it, "auto-draw", "autodraw", "enable", "disable", "untick", 44 words more (visible-words-12.json; the lists
//      discussionOff and discussionWord of the parameter book). Owner, 25 December. Before it the name of the box
//      reached the policy as the content of a name, as a node's would, and "Turn auto-draw off." drew a node
//      called auto-draw: 6 of 12 common wordings switched the box. An archive needs a fit for this version.
//  13  under test: version 12 where a lookup of all of a kind also gives a row, the nodes it found as one thing,
//      and a change of look, of size or a deletion may take that row as its target: one call for all the nodes in
//      place of one call a node (wireVMTools/diagram/selection-menu.mjs). Owner, 25 December: a request about all
//      nodes changed five or six at most, the longest run a fit had seen. The menu allows one class more in the
//      slot target of three operations, so an archive needs a fit for this version.
// visible: the words of the books of the editor that a version by role shows the policy, as a file pinned by its
// hash. The books go on growing with the tools; a fitted model keeps the words it was fitted with.
const light=Object.freeze({...editorExecution(),statesMisses:true,statesUntouched:true,reuseNodes:true,reuseArrows:true,
  parameterRules:Object.freeze({name:'whole',arrow:true,pairs:true,property:true,size:true,lookup:true,delete:true,layout:true,series:true,clear:true,negation:true}),
  // The virtual machine keeps a register of the conversation and resolves from it what points back at it.
  conversationRegister:true,
  // The policy is shown the current request and the results of its own calls. The drawing is hidden and no
  // earlier message is shown: the tools read the drawing.
  inputView:Object.freeze({world:'rest',requests:false,replies:false}),
  // The values a tool can be pointed at are laid out in the order of the text, not by their spelling.
  valueOrder:'text'})
export const executions=Object.freeze({
  1:Object.freeze({host:editorExecution()}),
  2:Object.freeze({
    host:light,
    words:'structure-words.json',
    // The list is fixed with the version: a model run with other words would be shown another input.
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    splitter:'cutter-r3.json'
  }),
  5:Object.freeze({
    host:light,
    placeholders:'role',
    visible:'visible-words.json',
    visibleSha256:'6777abb458432f2302c9f4668f5d939921b64f25828279449d45f00e20e2f5e2',
    splitter:'cutter-r3.json'
  }),
  6:Object.freeze({
    host:light,
    placeholders:'role',
    visible:'visible-words.json',
    visibleSha256:'6777abb458432f2302c9f4668f5d939921b64f25828279449d45f00e20e2f5e2',
    words:'structure-words.json',
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    splitter:'cutter-r3.json'
  }),
  7:Object.freeze({
    host:light,
    placeholders:'role',
    visible:'visible-words.json',
    visibleSha256:'6777abb458432f2302c9f4668f5d939921b64f25828279449d45f00e20e2f5e2',
    words:'structure-words.json',
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    unknown:'coded',
    splitter:'cutter-r3.json'
  }),
  8:Object.freeze({
    host:light,
    // Read before the menu is compiled: the host and the policy get the appended tools.
    extensions:true,
    placeholders:'role',
    visible:'visible-words.json',
    visibleSha256:'6777abb458432f2302c9f4668f5d939921b64f25828279449d45f00e20e2f5e2',
    words:'structure-words.json',
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    unknown:'coded',
    splitter:'cutter-r3.json'
  }),
  9:Object.freeze({
    host:Object.freeze({...light,layoutOrder:true}),
    extensions:true,
    placeholders:'role',
    visible:'visible-words.json',
    visibleSha256:'6777abb458432f2302c9f4668f5d939921b64f25828279449d45f00e20e2f5e2',
    words:'structure-words.json',
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    unknown:'coded',
    splitter:'cutter-r3.json'
  }),
  10:Object.freeze({
    host:Object.freeze({...light,layoutOrder:true,variedReplies:true,reshapeArranges:true}),
    extensions:true,
    placeholders:'role',
    visible:'visible-words.json',
    visibleSha256:'6777abb458432f2302c9f4668f5d939921b64f25828279449d45f00e20e2f5e2',
    words:'structure-words.json',
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    unknown:'coded',
    splitter:'cutter-r3.json'
  }),
  11:Object.freeze({
    host:Object.freeze({...light,layoutOrder:true,variedReplies:true,reshapeArranges:true,fullReplies:true}),
    extensions:true,
    placeholders:'role',
    visible:'visible-words.json',
    visibleSha256:'6777abb458432f2302c9f4668f5d939921b64f25828279449d45f00e20e2f5e2',
    words:'structure-words.json',
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    unknown:'coded',
    splitter:'cutter-r3.json'
  }),
  12:Object.freeze({
    host:Object.freeze({...light,layoutOrder:true,variedReplies:true,reshapeArranges:true,fullReplies:true}),
    extensions:true,
    placeholders:'role',
    visible:'visible-words-12.json',
    visibleSha256:'ac736b63c2c5d1443ed1d3e93bb419961fdc622fc23c075f3181a9ad2bf62c1f',
    words:'structure-words.json',
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    unknown:'coded',
    splitter:'cutter-r3.json'
  }),
  13:Object.freeze({
    host:Object.freeze({...light,layoutOrder:true,variedReplies:true,reshapeArranges:true,fullReplies:true,setTargets:true}),
    extensions:true,
    // Read before the menu is compiled, as extensions is: the slot target of three edits takes a row.
    setTargets:true,
    placeholders:'role',
    visible:'visible-words-12.json',
    visibleSha256:'ac736b63c2c5d1443ed1d3e93bb419961fdc622fc23c075f3181a9ad2bf62c1f',
    words:'structure-words.json',
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    unknown:'coded',
    splitter:'cutter-r3.json'
  })
,
  14:Object.freeze({
    host:Object.freeze({...light,layoutOrder:true,variedReplies:true,reshapeArranges:true,fullReplies:true,setTargets:true,saidAnswers:true}),
    // 13 with the answer to a question about the drawing as sentences: one node read out, the whole drawing read
    // out, a count; and "an" before a vowel in the sentences about a layout or a shape (said.mjs). The menu and what
    // the policy is shown are those of 13: an archive of 13 is given this version as it is.
    extensions:true,
    // Read before the menu is compiled, as extensions is: the slot target of three edits takes a row.
    setTargets:true,
    placeholders:'role',
    visible:'visible-words-12.json',
    visibleSha256:'ac736b63c2c5d1443ed1d3e93bb419961fdc622fc23c075f3181a9ad2bf62c1f',
    words:'structure-words.json',
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    unknown:'coded',
    splitter:'cutter-r3.json'
  }),
  15:Object.freeze({
    host:Object.freeze({...light,layoutOrder:true,variedReplies:true,reshapeArranges:true,fullReplies:true,setTargets:true,saidAnswers:true,adjacentValues:true}),
    // Under test: 14 where two words that stand side by side and that the reading divides are also offered as one
    // value (wireVMTools/common/adjacent.mjs). The policy is shown more values, so an archive needs a fit.
    extensions:true,
    // Read before the menu is compiled, as extensions is: the slot target of three edits takes a row.
    setTargets:true,
    placeholders:'role',
    visible:'visible-words-12.json',
    visibleSha256:'ac736b63c2c5d1443ed1d3e93bb419961fdc622fc23c075f3181a9ad2bf62c1f',
    words:'structure-words.json',
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    unknown:'coded',
    splitter:'cutter-r3.json'
  }),
  16:Object.freeze({
    host:Object.freeze({...light,layoutOrder:true,variedReplies:true,reshapeArranges:true,fullReplies:true,setTargets:true,saidAnswers:true,describedLookup:true}),
    // 14 where the lookup is also given a description that holds no name, "the last two", "the others", and finds
    // the nodes that fit it (wireVMTools/diagram/parameters/described.mjs). The menu and what the policy is shown
    // are those of 13. An archive of 13 can be given it; what it gains comes from a fit that points at descriptions.
    extensions:true,
    // Read before the menu is compiled, as extensions is: the slot target of three edits takes a row.
    setTargets:true,
    placeholders:'role',
    visible:'visible-words-12.json',
    visibleSha256:'ac736b63c2c5d1443ed1d3e93bb419961fdc622fc23c075f3181a9ad2bf62c1f',
    words:'structure-words.json',
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    unknown:'coded',
    splitter:'cutter-r3.json'
  }),
  17:Object.freeze({
    host:Object.freeze({...light,layoutOrder:true,variedReplies:true,reshapeArranges:true,fullReplies:true,setTargets:true,saidAnswers:true,describedLookup:true}),
    // Under test: 16 with the list of words made again by its rule from the 53,010 written requests of 26 December,
    // words met in at least ten of them. The list of 23 December came from the first few thousand: "undo", "redo",
    // "reverse", "clear", "erase", "flip", "arrange" and "spiral" are not in it, so the policy was shown one code for
    // an unknown word, or a name, and could not tell "Undo." from "Redo.". An archive needs a fit for this version.
    extensions:true,
    // Read before the menu is compiled, as extensions is: the slot target of three edits takes a row.
    setTargets:true,
    placeholders:'role',
    visible:'visible-words-12.json',
    visibleSha256:'ac736b63c2c5d1443ed1d3e93bb419961fdc622fc23c075f3181a9ad2bf62c1f',
    words:'structure-words-17.json',
    wordsSha256:'7684664ef88a5693480b324bb84bfa790e21492bd7ca072e06724fd88921e80e',
    unknown:'coded',
    splitter:'cutter-r3.json'
  }),
  18:Object.freeze({
    host:Object.freeze({...light,layoutOrder:true,variedReplies:true,reshapeArranges:true,fullReplies:true,setTargets:true,saidAnswers:true,describedLookup:true}),
    // Under test: 17 where the words the policy is shown are those of the archive. The list is made from the data and
    // the books of the tools with the rows of a fit (tools/simulation/starts162/shown-words.mjs), so a new list needs
    // no version of its own and none can fall behind the data (owner and review, 26 December).
    extensions:true,
    // Read before the menu is compiled, as extensions is: the slot target of three edits takes a row.
    setTargets:true,
    placeholders:'role',
    shown:'archive',
    unknown:'coded',
    splitter:'cutter-r3.json'
  }),
  19:Object.freeze({
    host:Object.freeze({...light,layoutOrder:true,variedReplies:true,reshapeArranges:true,fullReplies:true,setTargets:2,saidAnswers:true,describedLookup:true,adjacentValues:true,saidValues:true}),
    // Under test: 18 where an arrow may start or end at a row of nodes and a row of arrows may be reversed, and where
    // a text to be written that is no nominal, and a name that the reading divides, are offered whole
    // (wireVMTools/common/said-values.mjs, adjacent.mjs). An archive
    // needs a fit for this version: its menu is another one.
    extensions:true,
    // Read before the menu is compiled, as extensions is: the slots that take a row (selection-menu.mjs, table 2).
    setTargets:2,
    placeholders:'role',
    shown:'archive',
    unknown:'coded',
    splitter:'cutter-r3.json'
  }),
  20:Object.freeze({
    host:Object.freeze({...light,layoutOrder:true,variedReplies:true,reshapeArranges:true,fullReplies:true,setTargets:3,saidAnswers:true,describedLookup:true,adjacentValues:true,saidValues:true}),
    // Under test: 19 where the target of move, shift, place and copy may be a row too (selection-menu.mjs, table 3).
    // An archive needs a fit for this version: its menu is another one.
    extensions:true,
    // Read before the menu is compiled, as extensions is: the slots that take a row (selection-menu.mjs, table 3).
    setTargets:3,
    placeholders:'role',
    shown:'archive',
    unknown:'coded',
    splitter:'cutter-r3.json'
  })
})
