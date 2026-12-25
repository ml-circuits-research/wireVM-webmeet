// Whether a part of a message asks for something to be drawn, read from its clauses alone. It does where it holds
//   an order                                  "Add a node called Billing", "Connect Kiln to Depot";
//   a question put to the one who draws       "Can you add a box named Depot?";
//   a clause of the speaker about a thing of
//   the drawing                               "I want a node called Stock", "We need an arrow from Kiln to Glaze";
//   a drawing typed with arrow signs          "Kiln -> Glaze".
// A statement tells and does not ask: "Orders go to Shipping", "Tom reports to Anna".
// For the switch of drawing from the discussion (draw.mjs). The lists are words of grammar and the editor's own
// words for its things, all in the books.
import book from './book.mjs'
import lookup from '../lookup-book.mjs'

const fold=s=>String(s??'').trim().normalize('NFKC').toLowerCase()
const slots=(w,key)=>w.slots.filter(([k])=>k===key).map(([,,v])=>v)

export function asksFor(c,context){
  const kinds=(c.lookupBook??lookup).kind
  return (context.sentences??[]).some(rows=>{
    const wires=new Map(rows.map(w=>[w.id,w]))
    const said=id=>wires.get(id)?.type==='syntax.nominal'?wires.get(id).slots.filter(s=>s[1]==='str').flatMap(s=>fold(s[2]).split(' ')):[]
    return rows.some(w=>{
      if(w.type==='syntax.nominal')return said(w.id).some(part=>Object.hasOwn(book.arrowSymbol,part))
      if(w.type!=='syntax.clause')return false
      const form=slots(w,'form')[0],speaker=slots(w,'subject').some(id=>said(id).some(k=>book.speaker.includes(k)))
      return form==='imperative'||form==='interrogative'&&speaker||
        speaker&&slots(w,'complement').some(id=>said(id).some(k=>kinds[k]||book.nodeWord.includes(k)))
    })
  })
}
