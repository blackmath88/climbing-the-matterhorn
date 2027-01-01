export const moreRules = {
  '16-001': ['Fehlt einer geordneten Liste die Art der Nummerierung?', 'Das Vorleseprogramm kann die nummerierte Folge nicht zuverlässig erkennen.', 'Geben Sie am Listentag die Art der sichtbaren Nummerierung an.'],
  '16-002': ['Verwendet eine geordnete Liste einen unzulässigen Wert für die Nummerierung?', 'Das Vorleseprogramm kann die Folge zum Beispiel als Aufzählung ohne Ordnung behandeln.', 'Verwenden Sie passend zu den sichtbaren Marken Decimal, UpperRoman, LowerRoman, UpperAlpha oder LowerAlpha.'],
  '18-002': ['Fehlt einem als Dekoration markierten Seitenkopf oder Seitenfuss die passende Unterart?', 'Das Vorleseprogramm kann den Seitenkopf oder Seitenfuss nicht als solchen erkennen.', 'Setzen Sie für den Seitenkopf Header, für den Seitenfuss Footer als Unterart des Pagination-Artefakts.'],
};

const allowed = new Set(['/Decimal','/UpperRoman','/LowerRoman','/UpperAlpha','/LowerAlpha']);
const roman = n => {
  let out='';
  for (const [v,s] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']])
    while(n>=v) {out+=s;n-=v;}
  return out;
};
const romans = new Map(Array.from({length:3999},(_,i)=>[roman(i+1),i+1]));
const schemes = [
  [/^\d{1,8}$/,s=>Number(s)], [/^[A-Z]$/,s=>s.charCodeAt(0)],
  [/^[a-z]$/,s=>s.charCodeAt(0)], [/^[IVXLCDM]+$/,s=>romans.get(s)],
  [/^[ivxlcdm]+$/,s=>romans.get(s.toUpperCase())],
];
const descendants = function* (node) {
  yield* node.marks;
  for (const child of node.children) yield* descendants(child);
};
function visibleLabel(li) {
  const labels=li.children.filter(n=>n.role==='/Lbl');
  if(labels.length!==1) return '';
  const marks=[...descendants(labels[0])];
  if(marks.length!==1 || marks[0].events.length!==1 || labels[0].items.some(x=>x.missing)) return '';
  const e=marks[0].events[0];
  return e.kind==='text'&&!e.invisible&&!e.clipped&&e.straight ? e.text?.trim()??'' : '';
}
function sequence(labels) {
  const parts=labels.map(s=>s.match(/^(\()?([A-Za-z0-9]+)([.)])$/));
  if(parts.some(m=>!m||m[1]&&m[3]!==')')||
     parts.some(m=>m[1]!==parts[0][1]||m[3]!==parts[0][3])) return false;
  const ss=parts.map(m=>m[2]);
  return schemes.some(([re,value])=>ss.every((s,i)=>re.test(s)&&Number.isFinite(value(s))&&value(s)===value(ss[0])+i));
}
function numbering(core,n) {
  // A non-resolvable attribute or conflicting attribute revisions are not evidence of absence.
  const valid=x=> {
    const ds=core.get(x);
    return (Array.isArray(ds)?ds.filter(d=>!Number.isInteger(d)):[ds])
      .every(d=>{const x=core.get(d);return x && typeof x==='object'&&!Array.isArray(x);});
  };
  if(n.dict['/A']!==undefined&&!valid(n.dict['/A'])) return [undefined];
  const cs=core.get(n.dict['/C']), cm=core.get(core.root?.['/ClassMap']);
  if(cs!=null && (Array.isArray(cs)?cs.filter(c=>!Number.isInteger(c)):[cs]).some(c=>!cm?.[c]||!valid(cm[c]))) return [undefined];
  return [...new Set(core.attributes(n).filter(d=>core.get(d['/O'])==='/List'&&Object.hasOwn(d,'/ListNumbering'))
    .map(d=>core.get(d['/ListNumbering'])))].concat(
    core.attributes(n).some(d=>Object.hasOwn(d,'/ListNumbering')&&core.get(d['/O'])!=='/List')?[undefined]:[]);
}

export function checkMore(core) {
  const findings=[], abstained=[];
  if(!core) return {findings,abstained};
  const flag=(condition,object,page,why)=>findings.push({condition,object,page,why});
  const open=(condition,why)=>{if(!abstained.some(a=>a.condition===condition&&a.why===why)) abstained.push({condition,why});};
  for(const n of core.nodes.filter(n=>n.role==='/L')) {
    const values=numbering(core,n);
    if(values.length===0 || values.length===1 && !allowed.has(values[0])) {
      const labels=n.children.map(visibleLabel);
      if(values.length===1 && (values[0]==null||typeof values[0]!=='string') || n.children.length<2 ||
        n.items.length!==n.children.length || n.children.some(x=>x.role!=='/LI') ||
        !sequence(labels)) {
        open(values.length?'16-002':'16-001','Sichtbare fortlaufende Listenmarken oder Nummerierungsattribute nicht eindeutig.');
      } else {
        const page=n.page??n.children[0].page;
        const why='Fortlaufende sichtbare Listenmarken: '+labels.slice(0,5).join(' ');
        if(!values.length) flag('16-001',n.object,page,why+'; ListNumbering fehlt.');
        else flag('16-002',n.object,page,why+'; ListNumbering '+values[0]+'.');
      }
    } else if(values.length>1) open('16-002','Mehrere Werte für die Nummerierung; Vorrang nicht eindeutig.');
  }
  const repeated=new Map(), candidates=[];
  for(const p of core.pages) for(const m of p.marks) {
    if(!m.artifact || core.get(m.props?.['/Type'])!=='/Pagination' || !m.box || p.rotate%360 ||
       !m.events.length || m.events.some(e=>e.kind!=='text'||!e.text?.trim()||e.invisible||e.clipped||!e.straight)) continue;
    const [,bottom,,top]=m.box, [,lo,,hi]=p.box, h=hi-lo;
    const side=top<lo+h*.09?'Footer':bottom>hi-h*.09?'Header':null;
    if(!side) continue;
    const label=m.events.map(e=>e.text.trim()).join(' ');
    const pageNumber=/(?:^|\s)(?:Seite|Page|Pagina)\s+(\d+)(?:\s+(?:von|of|sur|di)\s+\d+)?$/i.exec(label);
    const key=JSON.stringify([side,label.replace(/\d+/g, x=>pageNumber&&x===pageNumber[1]?'#':x),
      Math.round((m.box[0]-p.box[0])/3),Math.round((side==='Footer'?bottom-lo:hi-top)/3)]);
    if(!repeated.has(key)) repeated.set(key,new Set());
    repeated.get(key).add(p.n);
    candidates.push({p,m,key,side,label,pageNumber});
  }
  for(const {p,m,key,side,label,pageNumber} of candidates) {
    if(core.get(m.props?.['/Subtype'])!==undefined) continue;
    if(repeated.get(key).size>1||pageNumber&&Number(pageNumber[1])===p.n) {
      flag('18-002',m.object,p.n,side+' am Seitenrand ohne Subtype: '+JSON.stringify(label.slice(0,160)));
    } else open('18-002','Unklassifiziertes Pagination-Artefakt am Rand, Funktion nicht eindeutig.');
  }
  return {findings,abstained};
}
