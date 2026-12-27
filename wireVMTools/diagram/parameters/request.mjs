// Whether a part of a message asks for something to be drawn, read from its clauses alone. It does where it holds
//   an order                                  "Add a node called Billing", "Connect Kiln to Depot";
//   a question put to the one who draws       "Can you add a box named Depot?";
//   a clause of the speaker about a thing of
//   the drawing                               "I want a node called Stock", "We need an arrow from Kiln to Glaze";
//   a drawing typed with arrow signs          "Kiln -> Glaze".
// A statement tells and does not ask: "Orders go to Shipping", "Tom reports to Anna".
// A bare verb under an earlier clause is no order, though the reading gives it the form of one: "Seeing somebody
// manage their first turn makes getting up at six a pleasure" hangs "manage" from "Seeing" by a relation without
// a marker. "Let Kiln go to Glaze" is an order: the clause that hangs from it comes after it.
// For the switch of drawing from the discussion (draw.mjs). The lists are words of grammar and the editor's own
// words for its things, all in the books.
import book from './book.mjs'
import lookup from '../lookup-book.mjs'

export function asksFor(c,context){
  const kinds=lookup.kind
  return context.chunks.some(groups=>{
    const earlier=(a,b)=>a?.kind==='verb'&&groups.indexOf(a)<groups.indexOf(b)
    const hangs=v=>!v.marker&&!v.role&&earlier(v.verb,v)||v.under.some(u=>!u.marker&&!u.role&&earlier(u,v))
    return groups.some(g=>{
      if(g.kind==='nominal')return g.key.split(' ').some(part=>Object.hasOwn(book.arrowSymbol,part))
      if(g.kind!=='verb')return false
      const said=role=>g.under.filter(x=>x.role===role).flatMap(x=>x.key.split(' ')),speaker=said('subject').some(k=>book.speaker.includes(k))
      return g.form==='imperative'&&!hangs(g)||g.form==='interrogative'&&speaker||
        speaker&&said('complement').some(k=>kinds[k]||book.nodeWord.includes(k))
    })
  })
}
