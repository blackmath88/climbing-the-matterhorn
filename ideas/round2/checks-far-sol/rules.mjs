export const targeted=['01-001','01-002','04-001','06-004','09-002','09-003','11-007',
  '13-002','13-003','13-006','14-001','17-001','18-001'];
export const rules=[];
export const add=(id,need,fn)=>rules.push({id,need,fn});
export const norm=s=>(s??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const lang=s=>(s??'').toLowerCase().split(/[-_]/)[0];
export const ancestors=n=>{const a=[];for(;n;n=n.parent)a.push(n);return a;};
export const heading=n=>/^H(?:\d+)?$/.test(n?.role??'');
export const inBox=(e,b,pad=0)=>!!b && e.x>=b[0]+pad && e.x<=b[2]-pad && e.y>=b[1]+pad && e.y<=b[3]-pad;
export const filled=e=>e.kind==='path'&&['f','f*','F'].includes(e.op)&&e.box[2]-e.box[0]>=70&&e.box[3]-e.box[1]>=35;
export const covers=(a,b,pad=0)=>a&&b&&b[0]>=a[0]+pad&&b[1]>=a[1]+pad&&b[2]<=a[2]-pad&&b[3]<=a[3]-pad;
export const clean=p=>!p.uncertain && p.rotation%360===0 && Array.isArray(p.box);
export const lines=n=>n.events.filter(e=>e.kind==='text');
export const readable=e=>e.kind==='text'&&e.horizontal&&e.render===0&&e.text?.trim()&&e.size>0;
export const one=n=>{const t=lines(n);return t.length===1&&n.events.length===1&&readable(t[0])?t[0]:null;};
export const replacement=e=>[e.actual,...ancestors(e.node).map(n=>n.actual)].filter(Boolean);
export const evidence=(e,why,n=e.node)=>({object:n?.object??e.object,page:e.page,why});
export const pageTexts=p=>p.events.filter(readable);
export const same=(a,b,r=2)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=r;
export const nodePages=n=>new Set(n.events.map(e=>e.page));
export const explicitlyQuoted=s=>/^(?:"[^"]+"|“[^”]+”|«[^»]+»|„[^“]+“)\s*[.!?]?$/.test(s.trim());
export const sourceLabel=s=>/\b(?:excerpt|extract|quotation|quoted|citation|extrait|auszug|zitat)\b/u.test(norm(s));

add('06-004','The identifying XMP title is the object of this check; metadata-based judgement is outside the checker input policy.',()=>[]);
add('18-001','Needs an explicit isolated marginal folio consistent with physical page numbering and not marked as a Pagination artifact.',d=>{
  const out=[];
  for(const p of d.pages.filter(clean)) for(const e of pageTexts(p)) {
    if(e.artifact && e.artifact.type!=='Pagination' && e.artifact.events.length===1 && folioWitness(e,p,d))
      out.push(evidence(e,'The isolated folio agrees with the physical page sequence, but its artifact type is '+(e.artifact.type??'unspecified')+' rather than Pagination.'));
  }
  return out;
});
add('17-001','Needs an isolated equation with a variable and arithmetic operator, corroborated by a nearby variable definition or calculation heading.',d=>{
  const out=[];
  const calculation=/\b(?:calcul|rechnung|berechnung|calculate|calculation|formula|formule|formel)\b/u;
  for(const n of d.nodes.filter(n=>['P','Span','Div'].includes(n.role))) {
    if(ancestors(n).some(x=>heading(x)||['Formula','Code','Quote','BlockQuote','Caption','TH','TD','Lbl','Link','Figure'].includes(x.role))) continue;
    const e=one(n);
    if(!e||!clean(d.pages[e.page-1])) continue;
    const s=e.text.normalize('NFKC').trim();
    const m=s.match(/^([A-Za-zα-ωΑ-Ω])\s*=\s*([A-Za-zα-ωΑ-Ω0-9][A-Za-zα-ωΑ-Ω0-9 \t.,()+*/×÷·−^²³-]{2,44})$/u);
    if(!m||!/[+*/×÷·−^-]/u.test(m[2])||/\p{L}{2,}/u.test(m[2])||/^[a-z]$/u.test(m[1])&&/;\s*$/.test(s)) continue;
    const p=d.pages[e.page-1], vars=new Set(s.match(/\p{L}/gu));
    const context=pageTexts(p).some(t=>t!==e&&t.node&&Math.abs(t.y-e.y)<e.size*12&&
      ((heading(t.node)&&calculation.test(norm(t.text)))||
        (vars.has(t.text.trim()[0])&&/^\p{L}\s+(?:means|denotes|is the|stands for|désigne|représente|est le|est la|steht für|bezeichnet|ist die|ist der)\b/iu.test(t.text))));
    const inline=pageTexts(p).some(t=>t!==e&&t.node!==n&&same(t.y,e.y,e.size*.3)&&Math.abs(t.x-e.x)<e.size*10);
    if(context&&!inline)
      out.push(evidence(e,'A standalone symbolic equation with explicit calculation context is tagged '+n.role+' instead of Formula.'));
  }
  return out;
});
add('14-001','Needs a short bold candidate with the same typography and subordinate-text pattern as a nearby already-tagged heading.',d=>{
  const out=[];
  for(const p of d.pages.filter(clean)) {
    const text=pageTexts(p);
    if(text.length>500) continue;
    const short=e=>e.bold&&e.text.length<76&&/^\p{L}/u.test(e.text)&&!/[.!?;:]$/.test(e.text.trim())&&norm(e.text).split(' ').length<=10;
    const body=e=>{
      const ts=text.filter(x=>x.y<e.y&&same(x.x,e.x,2.4)&&x.node&&x.node!==e.node).sort((a,b)=>b.y-a.y);
      const [a,b]=ts;
      if(!a||!b||a.node.role!=='P'||a.node!==b.node||a.bold||b.bold||!a.text.trim()||!b.text.trim())return null;
      const gap=e.y-a.y,step=a.y-b.y;
      if(a.size>e.size*.9||gap<e.size*1.35||gap>e.size*3.75||step<a.size*.95||step>a.size*2)return null;
      return {gap,step,size:a.size};
    };
    const peer=text.filter(e=>heading(e.node)&&e.node.role!=='H1'&&short(e)&&!replacement(e).length).map(e=>[e,body(e)]).filter(x=>x[1]);
    for(const e of text) {
      if(e.node?.role!=='P'||one(e.node)!==e||!short(e)||replacement(e).length||
        ancestors(e.node).some(n=>heading(n)||['Caption','Link','L','Table','BlockQuote','Code','Note','Figure'].includes(n.role))) continue;
      const v=body(e);
      if(!v) continue;
      const match=peer.find(([h,w])=>h.node.parent===e.node.parent&&same(e.size,h.size,.6)&&e.fill===h.fill&&
        same(v.gap,w.gap,4)&&same(v.step,w.step,3)&&same(v.size,w.size,.75)&&Math.abs(e.y-h.y)<e.size*18);
      if(match) out.push(evidence(e,'This paragraph introduces a body block with the same display style and spacing as nearby '+match[0].node.role+' object '+match[0].node.object+'.'));
    }
  }
  return out;
});
const caption=/^(?:fig(?:ure)?\.?|abb(?:ildung)?\.?|illustration|diagram(?:me)?|tabelle|table(?:au)?)\s+\d{1,4}[a-z]?\s*[:.\-–]\s*\p{L}/iu;
add('13-003','Needs a separately numbered caption line close to a Figure or rendered table sibling, with no Caption ancestor.',d=>{
  const out=[];
  for(const n of d.nodes.filter(n=>['P','Span'].includes(n.role))) {
    const e=one(n);
    if(!e||!caption.test(e.text.trim())||!clean(d.pages[e.page-1])||!n.parent||
      ancestors(n).some(a=>['Caption','Figure','Table','Link','TOC','TOCI','L'].includes(a.role))) continue;
    const p=d.pages[e.page-1];
    for(const f of n.parent.children.filter(x=>['Figure','Table'].includes(x.role))) {
      const art=f.events.filter(x=>x.page===e.page&&x.box);
      if(!art.length || art.length>100) continue;
      const box=art.reduce(([l,b,r,t],x)=>[Math.min(l,x.box[0]),Math.min(b,x.box[1]),Math.max(r,x.box[2]),Math.max(t,x.box[3])],[Infinity,Infinity,-Infinity,-Infinity]);
      const gap=e.y<box[1]?box[1]-e.y:e.y>box[3]?e.y-box[3]:Infinity;
      if(box[2]-box[0]<e.size*5||gap<e.size*.85||gap>e.size*4.5||e.x<box[0]-e.size*2||e.x>box[2]-e.size*2) continue;
      if(pageTexts(p).some(x=>x!==e&&x.x>=box[0]-e.size&&x.x<=box[2]&&
        x.y>Math.min(e.y,box[3])&&x.y<Math.max(e.y,box[1]))) continue;
      out.push(evidence(e,'A numbered caption beside '+f.role+' object '+f.object+' is tagged '+n.role+' instead of Caption.'));
    }
  }
  return out;
});
const functionWords=Object.fromEntries(Object.entries({
  en:'the of to and from by at is are was were with you your we our their not this that these those can will should under before after when into each every about only during it its must',
  de:'der die das den dem des und oder ist sind war waren mit für aus von zum zur auf ein eine einem einen einer eines im am nicht sich sie ihr ihre wir uns unser noch auch bei bis nach vor durch über unter während wird werden kann müssen soll sowie falls',
  fr:'le la les un une des du de dans et ou est sont était étaient avec pour sur sous aux au ce cette ces votre vos notre nos leurs vous nous pas que qui dont après avant pendant entre par lorsque chaque tout toute toutes être doit doivent'
}).map(([k,v])=>[k,new Set(v.split(' '))]));
const languageLabel={en:/^(?:english|anglais|englisch)(?: (?:instructions|text|translation|version|hinweise))?$/,fr:/^(?:français|french|französisch)(?: (?:instructions|text|translation|version|hinweise))?$/,de:/^(?:deutsch|german|allemand)(?: (?:instructions|text|translation|version|hinweise))?$/};
add('11-007','Needs a uniform declared language and a multi-line passage whose function-word profile decisively favors a different language; short passages also require an explicit nearby language heading.',d=>{
  const out=[];
  for(const n of d.nodes.filter(n=>['P','Span','BlockQuote'].includes(n.role))) {
    const ts=lines(n), e=ts[0];
    if(ts.length<2||!e||!clean(d.pages[e.page-1])||n.children.length||
      !ts.every(x=>readable(x)&&x.page===e.page&&lang(x.lang??n.lang)===lang(e.lang??n.lang))||
      ts.some(x=>replacement(x).length)) continue;
    const declared=lang(e.lang??n.lang), terms=norm(ts.map(t=>t.text).join(' ')).split(' ');
    if(!functionWords[declared]||terms.length<9) continue;
    const scores=Object.entries(functionWords).map(([k,set])=>[k,new Set(terms.filter(t=>set.has(t))).size]).sort((a,b)=>b[1]-a[1]);
    const [[candidate,count],[runner,other]]=scores;
    if(candidate===declared) continue;
    const p=d.pages[e.page-1];
    const label=pageTexts(p).find(h=>heading(h.node)&&same(h.x,e.x,e.size*1.6)&&h.y>e.y&&h.y-e.y<e.size*5&&languageLabel[candidate].test(norm(h.text)));
    if(label?count>=3&&count-other>=2:terms.length>=22&&count>=6&&count-other>=4)
      out.push(evidence(e,'The declared language is '+declared+'; the visible passage strongly favors '+candidate+
        (label?' and the adjacent heading identifies that language.':'.')));
  }
  return out;
});
add('09-003','Needs a fully delimited quotation in a dedicated inset under an explicit source/extract heading, without a quotation ancestor.',d=>{
  const out=[];
  for(const n of d.nodes.filter(n=>['P','Div','Span'].includes(n.role))) {
    if(ancestors(n).some(a=>['BlockQuote','Quote','Caption','Code','Figure','Lbl','Link','TD','TH','Note'].includes(a.role))) continue;
    const ls=lines(n), e=ls[0];
    if(!e||!clean(d.pages[e.page-1])||n.children.length||
      !ls.every(t=>readable(t)&&t.page===e.page)||!explicitlyQuoted(ls.map(x=>x.text).join(' '))||
      norm(ls.map(t=>t.text).join(' ')).split(' ').length<7) continue;
    const p=d.pages[e.page-1], panel=quoteScene(p,e);
    if(panel&&ls.every(t=>inBox(t,panel.box,7))&&
      !pageTexts(p).some(t=>t.node!==n&&inBox(t,panel.box,4)))
      out.push(evidence(e,'A source-labeled inset contains only a delimited quotation, but neither this '+n.role+' nor an ancestor identifies it as a quote.'));
  }
  return out;
});
function quoteScene(p,e) {
  return p.events.find(b=>filled(b)&&b.artifact&&inBox(e,b.box,7)&&
    pageTexts(p).some(h=>heading(h.node)&&sourceLabel(h.text)&&h.y>b.box[3]&&h.y-b.box[3]<h.size*6));
}
const ownOffice=/^(?:office instruction|staff instruction|administrative instruction|consigne (?:du guichet|de service|du service)|instruction (?:du guichet|du service)|anweisung (?:der gemeinde|des amts)|hinweis (?:der gemeinde|des amts)):/iu;
add('09-002','Needs a role-forbidden heading child or an explicitly separated, source-labeled quotation whose wrapper also captures a separately labeled instruction.',d=>{
  const out=[];
  for(const n of d.nodes) {
    const par=n.parent;
    if(!par) continue;
    if(heading(par)&&['Table','L','Sect','Div','BlockQuote','Figure'].includes(n.role)) {
      const e=n.events[0]??n.children.flatMap(c=>c.events)[0];
      if(e&&clean(d.pages[e.page-1])) out.push(evidence(e,'A '+n.role+' block is nested within a heading instead of being separate content.',n));
    }
    if(par.role!=='BlockQuote'||n.role!=='P') continue;
    const e=one(n);
    if(!e||!ownOffice.test(e.text)||!clean(d.pages[e.page-1])) continue;
    const p=d.pages[e.page-1];
    for(const s of par.children.filter(c=>c!==n)) {
      const ts=lines(s);
      if(!ts.length||!ts.every(x=>readable(x)&&x.page===e.page)||!explicitlyQuoted(ts.map(x=>x.text).join(' '))) continue;
      const panel=quoteScene(p,ts[0]);
      if(panel&&ts.every(x=>inBox(x,panel.box,7))&&e.y<panel.box[1]-e.size)
        out.push(evidence(e,'This independently labeled instruction is outside the visible sourced quotation, but its tag is still inside BlockQuote.'));
    }
  }
  return out;
});
add('01-002','An imperative artifact can be a redundant callout even without a verbatim tagged copy; the available evidence cannot establish omitted meaning.',()=>[]);
function folio(s) {
  const m=s.trim().match(/^(?:page|seite|pág(?:ina)?\.?)\s+(\d{1,5})(?:\s*(?:\/|of|von|sur|de)\s*(\d{1,5}))?[.!]?$/iu);
  return m?[Number(m[1]),m[2]?Number(m[2]):null]:null;
}
function margin(e,p) {
  const [l,b,r,t]=p.box, h=t-b;
  return e.x>=l&&e.x<=r&&e.y>=b&&e.y<=t&&(e.y<b+.12*h||e.y>t-.12*h);
}
function folioWitness(e,p,d) {
  const f=folio(e.text), tx=pageTexts(p);
  if(!f||f[0]!==p.number||(f[1]!==null&&f[1]!==d.pages.length)||!margin(e,p)||ancestors(e.node).some(n=>heading(n)||['Link','Lbl','TH','TD'].includes(n.role))) return false;
  const body=tx.filter(t=>t!==e&&t.node&&!margin(t,p));
  return body.length>=2&&Math.min(...body.map(t=>Math.abs(t.y-e.y)))>2.7*e.size&&e.size<=Math.max(...body.map(t=>t.size))*.9;
}
add('01-001','Needs a labeled marginal folio or a margin-aligned bare number corroborated by matching pagination artifacts on the immediately adjacent pages.',d=>{
  const out=[];
  for(const p of d.pages.filter(clean)) for(const e of pageTexts(p)) {
    if(!e.node||!['P','Span'].includes(e.node.role)||one(e.node)!==e||replacement(e).length||e.node.alt||!margin(e,p)) continue;
    const rt=q=>q&&clean(q)&&pageTexts(q).some(t=>t.artifact?.type==='Pagination'&&margin(t,q)&&
      Number(t.text.trim())===q.number&&same(t.x,e.x,12)&&same(t.y,e.y,3)&&same(t.size,e.size,.5));
    const corroborated=/^\d{1,5}$/.test(e.text.trim())&&Number(e.text.trim())===p.number&&
      rt(d.pages[p.number-2])&&rt(d.pages[p.number]);
    if(folioWitness(e,p,d)||corroborated)
      out.push(evidence(e,'A marginal folio that agrees with the physical page sequence is exposed as ordinary content.'));
  }
  return out;
});

const colorNames={green:'green',vert:'green','grün':'green',red:'red',rouge:'red',rot:'red',bordeaux:'red',burgundy:'red',
  blue:'blue',bleu:'blue',blau:'blue',orange:'orange',amber:'orange',bernstein:'orange',yellow:'yellow',jaune:'yellow',gelb:'yellow'};
function color(s) {
  const [type,data]=s.split(':');
  if(type!=='rg') return null;
  const [r,g,b]=data.split(',').map(Number), max=Math.max(r,g,b), min=Math.min(r,g,b), delta=max-min;
  if(!Number.isFinite(delta)||delta<.17||delta/max<.35) return null;
  const h=((max===r?(g-b)/delta:max===g?2+(b-r)/delta:4+(r-g)/delta)*60+360)%360;
  return h<18||h>328?'red':h<43?'orange':h<69?'yellow':h>=80&&h<170?'green':h>=190&&h<261?'blue':null;
}
add('04-001','Needs an explicit two-color legend, a matched pair of colored labels and a textual status readback for one peer but not the other.',d=>{
  const out=[];
  for(const p of d.pages.filter(clean)) {
    const tx=pageTexts(p).filter(e=>e.node);
    if(tx.length>450 || p.events.some(e=>e.kind==='text'&&!e.artifact&&!readable(e))) continue;
    for(const legend of tx) {
      const clauses=[...legend.text.matchAll(/(?:^|[.;])\s*(\p{L}+)\s*[:=]\s*([^.;:]+)(?=[.;]|$)/gu)];
      const pairs=clauses.map(m=>[colorNames[norm(m[1])],norm(m[2])]).filter(([c,s])=>c&&s.length>=4);
      if(pairs.length!==2||pairs[0][0]===pairs[1][0]||pairs[0][1]===pairs[1][1]) continue;
      const labels=pairs.map(([c])=>tx.filter(e=>e!==legend&&color(e.fill)===c&&e.text.length<70));
      if(labels.some(es=>es.length!==1)) continue;
      const [a,b]=labels.map(es=>es[0]);
      if(!same(a.size,b.size,.7)||a.bold!==b.bold||Math.abs(a.y-b.y)>a.size*4||
        [a,b].some(e=>ancestors(e.node).some(n=>['TH','TD','Link','Figure'].includes(n.role)))) continue;
      const reads=(e,s)=>{
        const t=norm(e.text);
        return replacement(e).some(v=>norm(v).includes(t)&&norm(v).includes(s)) || t.includes(s);
      };
      if(reads(a,pairs[0][1])===reads(b,pairs[1][1])) continue;
      const index=reads(a,pairs[0][1])?1:0, e=[a,b][index], status=pairs[index][1];
      if(replacement(e).length||ancestors(e.node).some(n=>n.alt)||
        tx.some(t=>t!==e&&t!==legend&&!([a,b].includes(t))&&(norm(t.text).includes(norm(e.text))||
          (Math.abs(t.x-e.x)<e.size*3 && Math.abs(t.y-e.y)<e.size*5 && norm(t.text).includes(status))))) continue;
      out.push(evidence(e,'A named color in the visible legend assigns “'+status+'” to this label; the comparable label has a textual readback but this one does not.'));
    }
  }
  return out;
});
add('13-002','Needs a link annotation, a meaningful graphic within its bounds and a link alternative that only repeats the visible link label.',d=>{
  const purpose=/\b(?:induction loop|hearing loop|hearing assistance|wheelchair access(?:ible)?|step free access|emergency exit|boucle (?:inductive|magnétique)|accès sans marche|sortie de secours|hörschleife|induktionsschleife|rollstuhlgerecht|notausgang)\b/u;
  const out=[];
  for(const n of d.nodes.filter(n=>n.role==='Link' && n.alt)) {
    const e=one(n);
    if(!e||norm(e.text)!==norm(n.alt)||purpose.test(norm(e.text))||!clean(d.pages[e.page-1])) continue;
    const rect=n.objrs.find(o=>o.subtype==='Link'&&o.page===e.page&&inBox(e,o.box))?.box;
    if(!rect) continue;
    for(const f of n.children.filter(c=>c.role==='Figure' && purpose.test(norm(c.alt)))) {
      const back=f.events.find(g=>g.page===e.page&&filled(g)&&inBox(e,g.box,1)&&covers(rect,g.box,-4));
      const cue=f.events.find(g=>g!==back && g.page===e.page && g.box && back && covers(back.box,g.box,3) &&
        (g.box[2]<e.x-3||g.box[1]>e.y+e.size));
      if(cue && !d.pages[e.page-1].events.some(t=>t!==e && readable(t) && inBox(t,rect) && purpose.test(norm(t.text))))
        out.push(evidence(e,'The link alternative repeats its label only; a graphic inside the same link panel describes an additional accessibility or wayfinding function.'));
    }
  }
  return out;
});
add('13-006','Needs a two-part directional symbol with an explicit nearby arrow reference and separate Figure tags for its shaft and head.',d=>{
  const out=[], length=(x,y)=>Math.hypot(x,y);
  for(const p of d.pages.filter(clean)) {
    const strokes=p.events.filter(e=>e.kind==='path'&&e.op==='S'&&e.node?.role==='Figure'&&e.node.events.length===1);
    if(strokes.length>200) continue;
    for(const shaft of strokes.filter(e=>e.points.length===2)) for(const head of strokes.filter(e=>e.points.length===3)) {
      if(shaft.node===head.node || shaft.node.parent!==head.node.parent || shaft.stroke!==head.stroke) continue;
      const [[x0,y0],[x1,y1]]=shaft.points, L=length(x1-x0,y1-y0);
      if(L<22) continue;
      for(const orient of [-1,1]) {
        const [x,y]=orient===1?[x1,y1]:[x0,y0], ux=orient*(x1-x0)/L, uy=orient*(y1-y0)/L;
        const local=([a,b])=>[(a-x)*ux+(b-y)*uy,(b-y)*ux-(a-x)*uy];
        const [a,t,b]=head.points.map(local), width=Math.abs(a[1]-b[1]);
        if(width<12||width>L*1.1||a[1]*b[1]>=0||Math.abs(t[1])>width*.08||
          Math.abs(a[0]-b[0])>width*.12||Math.abs(Math.abs(a[1])-Math.abs(b[1]))>width*.15||
          a[0]<-width*.6||a[0]>width*.18||t[0]-Math.max(a[0],b[0])<width*.24) continue;
        const scene=p.events.some(e=>filled(e)&&covers(e.box,shaft.box,4)&&covers(e.box,head.box,4));
        const callout=pageTexts(p).some(e=>e.node && /\b(?:follow (?:the |this )?arrow|suive[sz] la flèche|folgen sie (?:dem|diesem) pfeil)\b/u.test(norm(e.text))
          && Math.abs(e.y-y)<L*1.6);
        if(scene&&callout) out.push(evidence(shaft,'A referenced arrow has one painted shaft and one aligned arrowhead, but the two strokes are separate Figure objects (other object '+head.node.object+').'));
      }
    }
  }
  return out;
});
