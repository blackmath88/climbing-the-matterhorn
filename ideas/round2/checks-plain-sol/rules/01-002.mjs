import {hit,markText,lower,tidy,accessibleExtra} from './helpers.mjs';
const direct=/^(?:(?:der )?letzte(?:r)? einlass|last (?:admission|entry)|derni[eè]r(?:e| accès| admission)|dernier (?:accès|délai))\b.{4,65}(?:\b\d{1,2}(?:(?:[.:h]\s*)\d{2})?\s*(?:uhr|h|[ap]\.?m\.?)\b|\b\d{1,2}:\d{2}\b)|^(?:do not|never|ne pas|nicht)\s+(?:use|enter|touch|utiliser|entrer|toucher|betreten|benutzen|berühren)\b/iu;
function times(s){
  return [...s.matchAll(/\b(\d{1,2})(?:\s*[:.h]\s*(\d{2}))?\s*(?:(a\.?m\.?|p\.?m\.?|uhr|h)\b)?/giu)].flatMap(m=>{
    if(!m[2]&&!m[3])return [];
    let h=Number(m[1]);const mm=Number(m[2]??0), suffix=lower(m[3]);
    if(suffix[0]==='a'||suffix[0]==='p'){
      if(h<1||h>12)return [];
      h=h%12+(suffix[0]==='p'?12:0);
    }
    return h<24&&mm<60?[h*60+mm]:[];
  });
}
export default function rule(d){
  const out=[];
  for(const m of d.marks) {
    if(!m.artifact||m.props?.['/Type']!=='/Layout'||m.node||m.children.length||
       !m.events.every(e=>e.kind==='text'&&e.straight&&e.text&&!e.clipped)) continue;
    const text=markText(m), e=m.events[0], p=d.pages[m.page-1];
    if(!e||!/[.!]$/.test(text)||!direct.test(text)||
       e.y<p.box[1]+(p.box[3]-p.box[1])*.16||e.y>p.box[3]-(p.box[3]-p.box[1])*.16) continue;
    const instruction=lower(text).replace(/[.!]$/,'');
    const clock=times(instruction);
    if(d.nodes.some(n=>{
      const s=lower(accessibleExtra(n));
      return s.includes(instruction)||(clock.some(v=>times(s).includes(v))&&/(?:einlass|entry|admission|accès|entrée|zugang)/u.test(s));
    })) continue;
    if(!p.marks.some(a=>a.node&&a.box&&a.box[1]>m.box[3]+5)||
       !p.marks.some(a=>a.node&&a.box&&a.box[3]<m.box[1]-5)) continue;
    out.push(hit(m,'A standalone admission cutoff or prohibition appears in the body as a Layout artifact, with no matching instruction in the exposed text.'));
  }
  return out;
}
