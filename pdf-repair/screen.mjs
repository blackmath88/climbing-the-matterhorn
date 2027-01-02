const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const status={clear:'Zur Entscheidung',word:'Hier brauchen wir Ihre Eingabe',outside:'Nicht mit diesem Werkzeug'};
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
figure{margin:1rem 0}.picture{position:relative;max-width:30rem}.picture img{display:block;width:100%;height:auto}.marker{position:absolute;border:3px solid #ec8400;outline:1px solid #222;pointer-events:none}figcaption{font-size:var(--small)}select{font:inherit;padding:.45rem}
.order{padding-inline-start:1.75rem}.order li{padding:.35rem 0}.order [data-dir]{margin:.15rem .35rem .15rem 0;font-size:var(--small)}.order [aria-disabled=true]{opacity:.60}.move-controls{display:flex;flex-wrap:wrap}
`;
const script=`'use strict';
const button=document.getElementById('download');
for(const select of document.querySelectorAll('select[data-after]'))select.addEventListener('change',()=>{
  const after=document.getElementById(select.dataset.after);
  after.textContent=select.value
    ?(select.dataset.mode==='note-form-position'?'Gewählte Leseposition: '+select.value+'.':select.dataset.mode.startsWith('page-')||select.dataset.mode==='grid-form'?'Gewählt: '+select.value+'. '+after.dataset.empty:['cell','easy-local'].includes(select.dataset.mode)?'Tabellenkopf für: '+select.value+'.':select.dataset.mode==='easy-tag'?'Neue Funktion: '+select.value+'.':'Überschrift der Ebene '+select.value+'. Der sichtbare Text bleibt gleich.')
    :after.dataset.empty;
});
const rows=list=>Array.from(list.children);
for(const list of document.querySelectorAll('[data-order]')){
  const live=list.parentElement.querySelector('[data-move-status]');
  function boundaries(){
    const all=rows(list);
    for(let i=0;i<all.length;i++){
      all[i].querySelector('[data-dir="-1"]').setAttribute('aria-disabled',String(i===0));
      all[i].querySelector('[data-dir="1"]')?.setAttribute('aria-disabled',String(i===all.length-1));
    }
  }
  list.addEventListener('click',event=>{
    const control=event.target.closest('button[data-dir]');
    if(!control||control.getAttribute('aria-disabled')==='true')return;
    const li=control.closest('li'), up=control.dataset.dir==='-1';
    const adjacent=up?li.previousElementSibling:li.nextElementSibling;
    if(!adjacent)return;
    if(up)list.insertBefore(li,adjacent);
    else list.insertBefore(adjacent,li);
    boundaries();control.focus();
    live.textContent=li.querySelector('[data-entry]').textContent+' steht jetzt an Position '+(rows(list).indexOf(li)+1)+'.';
  });
  boundaries();
}
button.addEventListener('click',()=>{
  const status=document.getElementById('status');
  const choices=[];
  for(const field of document.querySelectorAll('fieldset[data-id]')){
    const picked=field.querySelector('input:checked');
    if(!picked)continue;
    const word=field.querySelector('textarea, select');
    const order=field.querySelector('[data-order]');
    const choice={id:field.dataset.id,choice:picked.value};
    if(choice.choice==='übernehmen'&&order){
      choice.order=rows(order).map(li=>Number(li.dataset.index));
      if(choice.order.every((v,i)=>v===i)){
        status.textContent='Die Reihenfolge ist noch gleich. Verschieben Sie mindestens einen Nachbarn oder wählen Sie «nicht übernehmen».';
        order.querySelector('button[aria-disabled="false"]')?.focus();return;
      }
    }
    if(choice.choice==='übernehmen'&&word){
      if(!word.value.trim()){status.textContent='Bitte ergänzen Sie Ihre Eingabe oder wählen Sie «nicht übernehmen».';word.focus();return;}
      choice.text=word.value;
    }
    choices.push(choice);
  }
  const blob=new Blob([JSON.stringify({version:1,planId:button.dataset.plan,decisions:choices},null,2)+'\\n'],{type:'application/json'});
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url;a.download='entscheidungen.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  status.textContent=choices.length+' Entscheidungen als Datei bereit. Ohne Auswahl wird nichts übernommen.';
});`;
export function planHTML(plan,filename,images=new Map(),glyphs=new Map()) {
  const card=(a,i)=>{
    const id=esc(a.id);
    const marker=a.box?'<span aria-hidden="true" class="marker" style="'+
      ['left','top','width','height'].map((k,j)=>k+':'+([a.box[0],a.box[1],a.box[2]-a.box[0],a.box[3]-a.box[1]][j]*100)+'%').join(';')+'"></span>':'';
    const picture=images.has(a.page)?'<figure><div class="picture"><img alt="Seitenansicht von Seite '+a.page+
      '" src="data:image/jpeg;base64,'+images.get(a.page)+'" loading="lazy">'+marker+'</div><figcaption>Seite '+a.page+
      (a.box?', die Stelle ist eingerahmt.':', ohne genaue Markierung.')+'</figcaption></figure>':'';
    const input=a.options?'<select autocomplete="off" id="wort-'+id+'" data-mode="'+esc(a.edit?.op)+'" data-after="nachher-'+id+'"><option value="">Bitte wählen</option>'+
      a.options.map(o=>'<option value="'+esc(o)+'">'+esc(o)+'</option>').join('')+'</select>':
      '<textarea autocomplete="off" id="wort-'+id+'" rows="2" maxlength="2000"></textarea>';
    const before=a.order?'<ol class="order">'+a.order.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>':'';
    const editor=a.order?'<div><p>Neue Reihenfolge festlegen:</p><ol class="order" data-order aria-label="Neue Reihenfolge">'+
      a.order.map((t,i)=>'<li data-index="'+i+'"><span data-entry>'+esc(t)+'</span><div class="move-controls">'+
        (a.orderFirst?'<button type="button" data-dir="-1" aria-label="Diesen Teil zuerst: '+esc(t)+'">Diesen Teil zuerst</button>':
        '<button type="button" data-dir="-1" aria-label="Nach oben: '+esc(t)+'">Nach oben</button>'+
        '<button type="button" data-dir="1" aria-label="Nach unten: '+esc(t)+'">Nach unten</button>')+'</div></li>').join('')+
      '</ol><p role="status" data-move-status></p></div>':'';
    return `<article aria-labelledby="titel-${id}"><p class="eyebrow">${esc(status[a.kind])} · ${esc(a.condition)}${a.page?' · Seite '+a.page:''}</p>
    <h3 id="titel-${id}">${i+1}. ${esc(a.title)}</h3>
    ${picture}
    ${glyphs.has(a.id)?'<figure><div class="picture"><img alt="Zeichenprobe aus der eingebetteten Schrift" src="data:image/png;base64,'+glyphs.get(a.id)+'"></div><figcaption>Zeichen in Originalschrift, von links nach rechts.</figcaption></figure>':''}
    <dl><div><dt>Vorher</dt><dd>${esc(a.before)}${before}</dd></div><div><dt>Nachher</dt><dd id="nachher-${id}" data-empty="${esc(a.after)}" ${a.options?'aria-live="polite"':''}>${esc(a.after)}</dd></div></dl>
    ${a.context?'<p>'+esc(a.context)+'</p>':''}<p>${esc(a.change)}</p><p><small>${esc(a.certainty)}</small></p>
    ${a.edit?`<fieldset data-id="${id}"><legend>Entscheid zu Vorschlag ${i+1}</legend>
    <label class="choice"><input autocomplete="off" type="radio" name="${id}" value="übernehmen"> übernehmen</label>
    <label class="choice"><input autocomplete="off" type="radio" name="${id}" value="nicht übernehmen"> nicht übernehmen</label>
    ${editor}${a.ask?`<label for="wort-${id}">${esc(a.ask)}</label>${input}`:''}</fieldset>`:''}</article>`;
  };
  return `<!doctype html><html lang="de-CH"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'">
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
