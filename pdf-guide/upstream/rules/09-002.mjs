import {hit,heading,plain,quoted,one,siblings} from './helpers.mjs';
const outward=/^(?:office|staff|editor(?:ial)?) (?:instruction|note)\s*:|^(?:consigne|instruction) (?:du|de la) (?:bureau|guichet|rédaction)\s*:|^(?:hinweis|anweisung) (?:der|des) (?:redaktion|amts|schalters)\s*:/iu;
export default function rule(d){
  const out=[];
  for(const n of d.nodes) {
    if(heading(n)) for(const c of n.children) {
      if(c.role==='/Table'&&c.children.length&&c.children.some(x=>/^\/(?:TR|THead|TBody)$/.test(x.role??'')))
        out.push(hit(c,'A data table is placed inside a heading instead of being a separate structure item.'));
    }
    if(n.role!=='/BlockQuote'||n.marks.length||n.children.length!==2||!quoted(plain(n.children[0]))) continue;
    const [quote,action]=n.children, q=one(quote), a=one(action);
    if(!a||!q||!outward.test(a.text)||a.bold===q.bold||q.y-a.y<2.5*q.size||a.x>=q.x-5||
       quote.page!==action.page||quoted(a.text)) continue;
    out.push(hit(action,'A visually separate instruction from the publishing office is nested inside the earlier, explicitly bounded quotation.'));
  }
  return out;
}
