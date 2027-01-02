// UA1:7.2-1; ISO 32000-1 Table 338 refers Ruby detail to §14.8.4.4.4/Table 339.
// Ruby's immediate kids must be RB RT or RB RP RT RP; those components need Ruby parents.
// Visual line-breaking, punctuation semantics and positioning are not decided here.
const components = new Set(['/RB','/RT','/RP']);
export default function (pdf, flag) {
  for (const e of pdf.elements()) {
    const page = () => pdf.pageOf(e.pRef);
    if (components.has(e.role) && e.parent?.role !== '/Ruby')
      flag(e.raw,page(),e.role + ' is not an immediate child of Ruby');
    if (e.role === '/Ruby') {
      const kids = e.children.map(c=>c.role).join(' ');
      if (e.kids.length !== e.children.length || !['/RB /RT','/RB /RP /RT /RP'].includes(kids))
        flag(e.raw,page(),'Ruby requires immediate children RB RT or RB RP RT RP in that order');
    }
  }
}
