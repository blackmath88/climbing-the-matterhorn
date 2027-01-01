import {createHash} from 'node:crypto';
import {questions} from './questions.mjs';

const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={rule:'Feste Prüfregel',filerule:'Feste Prüfregel (Datei)',veraPDF:'veraPDF (Dateiprüfung)',looking:'Vergleich mit dem Seitenbild'};
const style=`
:root{color-scheme:light;--background:#f5f2e9;--paper:#fffdf6;--ink:#172d2a;--quiet:#425752;--line:#73867b;--green:#1f5146;--mark:#882814;font:100%/1.6 system-ui,sans-serif}
*{box-sizing:border-box}body{margin:0;color:var(--ink);background:var(--background)}[hidden]{display:none!important}
.wrap{width:min(100% - 2.25rem,76rem);margin-inline:auto}.intro{background:#e2ebe2;border-block-end:1px solid var(--line);padding:2rem 0}
.kicker{text-transform:uppercase;letter-spacing:.13em;font-size:.81rem;font-weight:750}h1,h2,h3{font-family:Georgia,serif;line-height:1.15;overflow-wrap:anywhere}
h1{font-size:clamp(2rem,6vw,4rem);margin:.2em 0}h2{font-size:clamp(1.5rem,4vw,2.1rem);margin:.2em 0 .55em}h3{font-size:1.25rem;margin:.4em 0}
p,dd,li{overflow-wrap:anywhere}p{max-width:66ch}a{color:var(--green)}main{padding-block:1.5rem 3rem}
.skip{position:absolute;left:1rem;top:1rem;background:var(--paper);padding:.5rem 1rem;transform:translateY(-200%);z-index:5}.skip:focus{transform:none}
.notice{border-inline-start:4px solid var(--line);padding:.2rem 1rem;margin-block:1rem 2rem}ul{padding-inline-start:1.4rem}
.page{margin-block:2rem;border-top:1px solid var(--line);padding-top:1.3rem}.spread{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:clamp(1rem,3vw,2.25rem);align-items:start}
figure{margin:0;width:100%;max-width:53rem}.picture{position:relative;overflow:hidden;border:1px solid var(--line);background:#fff}img{display:block;width:100%;height:auto}.marker{position:absolute;min-width:5px;min-height:5px}.marker::before{content:'';position:absolute;inset:-7px;border:3px solid var(--mark);outline:1px solid white}
.marker span{position:absolute;top:-7px;right:calc(100% + 7px);background:var(--mark);color:white;padding:0 .32rem;font-size:.82rem;font-weight:700;line-height:1.45}
figcaption,.muted{color:var(--quiet);font-size:.94rem}.cards{list-style:none;padding:0;margin:0}.card{padding:1.1rem;background:var(--paper);border:1px solid var(--line);margin-block-end:1rem}.card p{margin:.5em 0}
blockquote{margin:.65rem 0;border-inline-start:3px solid var(--line);padding:.25rem .7rem;overflow-wrap:anywhere}
dl{margin:.8rem 0}dt{font-weight:700}dd{margin:0 0 .35rem}
fieldset{margin:1rem 0 0;border:0;border-top:1px solid var(--line);padding:.6rem 0 0;min-width:0}legend{padding-right:.5rem;font-weight:700}
.choices{display:flex;flex-wrap:wrap;gap:.45rem}.choices label{display:inline-flex;align-items:center;gap:.4rem;border:1px solid var(--line);min-height:44px;padding:.3rem .55rem;cursor:pointer}
input{accent-color:var(--green);width:1.12rem;height:1.12rem;margin:0}label:has(input:checked){background:#deeae0;border-color:var(--green)}
button{font:inherit;font-weight:700;background:var(--green);color:white;border:2px solid var(--green);min-height:44px;padding:.4rem .8rem;cursor:pointer}
:focus-visible{outline:3px solid #8a2f1e;outline-offset:3px}input:focus-visible{outline-offset:2px}
summary{cursor:pointer;min-height:44px;padding:.48rem 0}footer{margin-top:2rem}
@media(max-width:50rem){.spread{grid-template-columns:minmax(0,1fr)}}@media(forced-colors:active){.marker::before{border-color:Mark}.marker span{background:Mark;color:MarkText}}
@media print{.decisions,.skip,fieldset{display:none}.page{break-inside:avoid}body{background:white}}
`;
const script=`'use strict';
const button=document.getElementById('download');
button.addEventListener('click',()=>{
  const decisions=[...document.querySelectorAll('input[type=radio]:checked')].map(input=>({
    findingId:input.name,entscheidung:input.value
  }));
  const data={version:1,bericht:button.dataset.report,entscheidungen:decisions};
  const blob=new Blob([JSON.stringify(data,null,2)+'\\n'],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download='entscheidungen.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
  document.getElementById('status').textContent=decisions.length+' Entscheidungen für den Download bereit.';
});`;
const allowedBox=b=>Array.isArray(b)&&b.length===4&&b.every(n=>Number.isFinite(n)&&n>=0&&n<=1)&&b[2]>b[0]&&b[3]>b[1];
const position=b=>['left','top','width','height'].map((k,i)=>k+':'+([b[0],b[1],b[2]-b[0],b[3]-b[1]][i]*100).toFixed(3)+'%').join(';');

export function html(report,images) {
  const tag=createHash('sha256').update(script).digest('base64');
  const identity=createHash('sha256').update(JSON.stringify(report)).digest('hex').slice(0,20);
  const indexed=report.findings.map((f,i)=>({...f,index:i+1,sid:f.id??('hinweis-'+(i+1))}));
  const card=f=>`<li class="card"><article aria-labelledby="titel-${esc(f.sid)}">
  <h3 id="titel-${esc(f.sid)}">Hinweis ${f.index}: ${esc(f.label??questions[f.condition]??f.condition)}</h3>
  <p>${esc(f.meaning??'Beim Lesen ohne Seitenbild kann hier Information fehlen oder falsch verstanden werden.')}</p>
  <dl><dt>Fundstelle</dt><dd>${f.page?'Seite '+f.page:'Angabe zum ganzen Dokument'}${allowedBox(f.place?.box)?', Rahmen '+f.index:'. Kein genauer Rahmen vorhanden.'}</dd>
  <dt>Woher kommt der Hinweis?</dt><dd>${esc((f.sources??[f.source]).map(x=>labels[x]??x).join(', '))}</dd>
  <dt>Wie sicher ist der Hinweis?</dt><dd>${f.certainty==='sure'?'Eher sicher, noch nicht von Ihnen bestätigt.':'Unsicher, bitte am Dokument prüfen.'}</dd>
  <dt>Was lässt sich ändern?</dt><dd>${esc(f.repair??'Vergleichen Sie die sichtbare Stelle mit der Lesestruktur und berichtigen Sie die Kennzeichnung im Ursprungsdokument.')}</dd></dl>
  ${f.evidence?'<p>Beleg:</p>'+[...new Set(Array.isArray(f.evidence)?f.evidence:[f.evidence])].map(q=>'<blockquote>'+esc(q)+'</blockquote>').join(''):''}
  <fieldset><legend>Ihre Entscheidung zu Hinweis ${f.index}</legend><div class="choices">
  ${['stimmt','stimmt nicht','unklar'].map(v=>`<label><input type="radio" name="${esc(f.sid)}" value="${v}"> ${v}</label>`).join('')}
  </div></fieldset></article></li>`;
  const figure=(i,hits)=>`<figure><div class="picture"><img alt="Seitenansicht von Seite ${i+1}. Beschreibungen der markierten Stellen stehen bei den Hinweisen." ${hits.length?'':'loading="lazy" '}src="data:image/jpeg;base64,${images[i].toString('base64')}">
  ${hits.filter(f=>allowedBox(f.place?.box)).map(f=>`<div aria-hidden="true" class="marker" style="${position(f.place.box)}"><span>${f.index}</span></div>`).join('')}
  </div><figcaption>Seite ${i+1}${hits.some(f=>allowedBox(f.place?.box))?'. Die Nummern entsprechen den Hinweisen.':'.'}</figcaption></figure>`;
  const docs=indexed.filter(f=>!f.page);
  const notes=[...(report.issues??[]),...(report.review??[]).filter(r=>r.status!=='eingelesen')
    .map(r=>'Seite '+r.page+': '+r.status+(r.messages?.length?' ('+[...new Set(r.messages)].join(' ')+')':'.'))];
  if(report.notDecided?.length) notes.push('Diese Dateiregeln konnten nicht sicher entscheiden: '+[...new Set(report.notDecided.map(x=>x.condition))].join(', ')+'. Die Gründe stehen in report.json.');
  if(report.provider==='none')notes.unshift('Die Seitenbilder wurden nicht mit der Lesestruktur verglichen. Es wurden keine Daten gesendet.');
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${tag}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
  <title>PDF prüfen · Prüfbericht</title><style>${style}</style></head>
  <body><a class="skip" href="#inhalt">Zu den Prüfergebnissen</a>
  <header class="intro"><div class="wrap"><div class="kicker">Lesen ohne Seitenbild</div><h1>PDF prüfen</h1>
  <p>${report.title?'Dokument: '+esc(report.title)+'. ':''}${report.pageCount} ${report.pageCount===1?'Seite':'Seiten'}.</p>
  <p>Der Bericht zeigt mögliche Hürden beim Vorlesen am Computer. Er bestätigt nicht, dass die PDF barrierefrei ist. Sie entscheiden, welche Hinweise zutreffen.</p></div></header>
  <main id="inhalt" tabindex="-1" class="wrap"><h2>Prüfergebnisse</h2>
  <p>${indexed.length===0?'Keine Hinweise gefunden. Weitere Hürden können trotzdem vorhanden sein.':indexed.length+' '+(indexed.length===1?'Hinweis.':'Hinweise.')+' Die Nummer neben der Stelle gehört zum jeweiligen Hinweis.'}</p>
  ${indexed.length?`<div class="decisions"><p>Wählen Sie pro Hinweis eine Entscheidung. Speichern Sie Ihre Auswahl vor dem Schliessen der Seite.</p>
  <button type="button" id="download" data-report="${identity}">Entscheidungen herunterladen</button><p role="status" id="status"></p></div>`:''}
  ${notes.length?`<details class="notice"><summary>Was wurde nicht oder nur teilweise geprüft?</summary><ul>${notes.map(n=>'<li>'+esc(n)+'</li>').join('')}</ul></details>`:''}
  ${docs.length?`<section class="page" aria-labelledby="gesamtdokument"><h2 id="gesamtdokument">Ganzes Dokument</h2><ol class="cards">${docs.map(card).join('')}</ol></section>`:''}
  ${images.map((_,i)=>{const hits=indexed.filter(f=>f.page===i+1);
    return `<section class="page" aria-labelledby="seite-${i+1}"><h2 id="seite-${i+1}">Seite ${i+1}</h2>${hits.length
      ?`<div class="spread">${figure(i,hits)}<ol class="cards">${hits.map(card).join('')}</ol></div>`
      :`<details><summary>Seitenbild anzeigen</summary>${figure(i,[])}</details>`}</section>`;}).join('')}
  </main><script>${indexed.length?script:''}</script></body></html>`;
}
