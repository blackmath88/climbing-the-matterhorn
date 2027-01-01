const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const status={clear:'Klar',word:'Hier brauchen wir Ihre Eingabe',outside:'Nicht mit diesem Werkzeug'};
const css=`
:root{color-scheme:light dark;--paper:light-dark(#f7f5eb,#171e1c);--card:light-dark(#fffdf7,#222b28);--ink:light-dark(#212820,#f0f3e8);--line:light-dark(#9ca89c,#7c958b);--accent:light-dark(#154e41,#a1e5c9);--s1:.25rem;--s2:.5rem;--s3:.75rem;--s4:1rem;--s6:1.5rem;--s8:2rem;--text:clamp(1rem,.95rem + .25vw,1.125rem);--small:clamp(.875rem,.84rem + .2vw,1rem);--title:clamp(1.7rem,1.3rem + 2.2vw,2.7rem)}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:var(--text)/1.55 system-ui,sans-serif}
main,.skip{max-inline-size:52rem;margin-inline:auto;padding:var(--s4) clamp(var(--s4),4vw,var(--s8))}
h1,h2,h3,p,dl,dd{margin:0}h1{font-size:var(--title);line-height:1.1}h2,h3{font-size:1.18em;line-height:1.24}
header{padding-block:var(--s4) var(--s8);border-block-start:5px solid var(--accent)}
header p,h2+p{margin-block-start:var(--s3)}.eyebrow{font-size:var(--small);font-weight:750;color:var(--accent);margin-block-end:var(--s2);letter-spacing:.04em}
section{margin-block-end:var(--s8)}article{margin-block:var(--s4);padding:var(--s6);background:var(--card);border:1px solid var(--line);border-radius:var(--s2);overflow-wrap:anywhere}
dl{margin-block:var(--s4);display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:var(--s4)}
dl div{padding-inline-start:var(--s3);border-inline-start:3px solid var(--line)}dt{font-weight:700}dd{margin-block-start:var(--s1)}small{font-size:var(--small)}
fieldset{margin:var(--s4) 0 0;padding:var(--s3);border:1px solid var(--line);border-radius:var(--s1)}
legend{font-weight:700}label.choice{display:inline-flex;align-items:center;gap:var(--s2);margin-inline-end:var(--s4);min-block-size:2.75rem}input[type=radio]{inline-size:1.15rem;block-size:1.15rem;accent-color:var(--accent)}
label[for]{display:block;margin-block-start:var(--s2)}textarea{width:100%;margin-block-start:var(--s1);font:inherit;padding:var(--s2)}button{font:inherit;font-weight:700;padding:var(--s2) var(--s4);border:2px solid currentColor;border-radius:var(--s1);background:var(--card);color:var(--accent);min-block-size:2.75rem}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px}.skip:not(:focus){position:absolute;clip-path:inset(100%);inline-size:1px;block-size:1px;padding:0;overflow:hidden}.skip{display:block;color:var(--accent)}#status{margin-block-start:var(--s2)}
`;
const script=`'use strict';
const button=document.getElementById('download');
button.addEventListener('click',()=>{
  const status=document.getElementById('status');
  const choices=[];
  for(const field of document.querySelectorAll('fieldset[data-id]')){
    const picked=field.querySelector('input:checked');
    if(!picked)continue;
    const word=field.querySelector('textarea');
    const choice={id:field.dataset.id,choice:picked.value};
    if(choice.choice==='übernehmen'&&word){
      if(!word.value.trim()){status.textContent='Bitte geben Sie den verlangten Text ein oder wählen Sie «nicht übernehmen».';word.focus();return;}
      choice.text=word.value;
    }
    choices.push(choice);
  }
  const blob=new Blob([JSON.stringify({version:1,planId:button.dataset.plan,decisions:choices},null,2)+'\\n'],{type:'application/json'});
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url;a.download='entscheidungen.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  status.textContent=choices.length+' Entscheidungen als Datei bereit. Ohne Auswahl wird nichts übernommen.';
});`;
export function planHTML(plan,filename) {
  const card=(a,i)=>{
    const id=esc(a.id);
    return `<article aria-labelledby="titel-${id}"><p class="eyebrow">${esc(status[a.kind])} · ${esc(a.condition)}${a.page?' · Seite '+a.page:''}</p>
    <h3 id="titel-${id}">${i+1}. ${esc(a.title)}</h3>
    <dl><div><dt>Vorher</dt><dd>${esc(a.before)}</dd></div><div><dt>Nachher</dt><dd>${esc(a.after)}</dd></div></dl>
    <p>${esc(a.change)}</p><p><small>${esc(a.certainty)}.</small></p>
    ${a.edit?`<fieldset data-id="${id}"><legend>Entscheid zu Vorschlag ${i+1}</legend>
    <label class="choice"><input type="radio" name="${id}" value="übernehmen"> übernehmen</label>
    <label class="choice"><input type="radio" name="${id}" value="nicht übernehmen"> nicht übernehmen</label>
    ${a.ask?`<label for="wort-${id}">${esc(a.ask)}</label><textarea id="wort-${id}" rows="2" maxlength="2000"></textarea>`:''}</fieldset>`:''}</article>`;
  };
  return `<!doctype html><html lang="de-CH"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
  <meta name="viewport" content="width=device-width, initial-scale=1"><title>Lesestruktur prüfen</title><style>${css}</style></head>
  <body><a class="skip" href="#vorschlaege">Zu den Vorschlägen</a><main>
  <header><p class="eyebrow">PDF-REPARATUR · LOKAL</p><h1>Lesestruktur prüfen</h1>
  <p>${esc(filename)} · ${plan.pageCount} ${plan.pageCount===1?'Seite':'Seiten'}</p>
  <p>Hier ändern Sie nur, wie Programme das Dokument vorlesen. Das Seitenbild und die Originaldatei bleiben unverändert.</p></header>
  <section aria-labelledby="vorschlaege"><h2 id="vorschlaege" tabindex="-1">Vorschläge und Hinweise</h2>
  <p>Nichts ist vorausgewählt. Ohne Zustimmung wird nichts geändert.</p>
  ${plan.items.length?plan.items.map(card).join(''):'<p>Es gibt keine Vorschläge oder Hinweise.</p>'}</section>
  <section aria-labelledby="speichern"><h2 id="speichern">Entscheidungen speichern</h2><p>Die Datei enthält Ihre Auswahl. Sie ändert das PDF noch nicht.</p>
  <p><button id="download" type="button" data-plan="${esc(plan.planId)}">Entscheidungen herunterladen</button></p>
  <p role="status" id="status"></p><noscript><p>Zum Herunterladen muss JavaScript für diese lokale Datei erlaubt sein.</p></noscript></section></main>
  <script>${script}</script></body></html>`;
}
