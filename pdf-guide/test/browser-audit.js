// Paste the whole expression into a Chromium console on a generated report.
// The tests use the current document only and never make requests.
(()=>{
  const errors=[];
  const require=(ok,label)=>{if(!ok)errors.push(label);};
  const all=s=>[...document.querySelectorAll(s)];
  const ids=all('[id]').map(e=>e.id);
  require(location.protocol==='file:','Bericht wurde nicht von Disk geöffnet');
  require(document.documentElement.lang==='de','Dokumentsprache fehlt');
  require(Boolean(document.title.trim()),'Dokumenttitel fehlt');
  require(ids.length===new Set(ids).size,'Mehrfach vergebene HTML-Kennung');
  require(all('main').length===1&&all('h1').length===1,'Hauptbereich oder Haupttitel ist nicht eindeutig');
  require(document.querySelector('a.skip')?.hash==='#inhalt'&&document.getElementById('inhalt')?.tabIndex===-1,'Sprung zum Hauptinhalt fehlt');
  for(const el of all('[aria-labelledby]')) for(const id of el.getAttribute('aria-labelledby').split(/\s+/))
    require(document.getElementById(id)?.textContent.trim(),'Beschriftete Kennung fehlt: '+id);
  let prev=0;
  for(const e of all('h1,h2,h3,h4,h5,h6')) {
    const level=Number(e.tagName[1]);
    require(level<=prev+1||prev===0,'Überschriftenebene übersprungen');
    require(e.textContent.trim(),'Leere Überschrift');prev=level;
  }
  for(const img of all('img')) {
    require(img.alt.trim(),'Fehlender Bildalternativtext');
    require(img.src.startsWith('data:image/jpeg;base64,'),'Seitenbild ist nicht lokal eingebettet');
  }
  for(const e of all('fieldset')) {
    require(e.firstElementChild?.matches('legend')&&e.firstElementChild.textContent.trim(),'Entscheidungsgruppe ohne Namen');
    const radios=[...e.querySelectorAll('input[type="radio"]')];
    require(radios.length===3&&new Set(radios.map(x=>x.name)).size===1,'Falsche Anzahl oder Gruppe der Optionen');
    for(const input of radios) require([...input.labels].some(l=>l.textContent.trim()===input.value),'Radioknopf ohne passende Beschriftung');
  }
  for(const el of all('button,summary,a[href],label:has(input)')) {
    require(el.textContent.trim(),'Unbenannte Bedienung');
    require(el.tabIndex<=0,'Positiver Tabindex');
    if(el.getClientRects().length&&el.matches('button,summary,label'))require(el.getBoundingClientRect().height>=44,'Kleine Bedienfläche');
  }
  const channel=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;};
  const lum=c=>.2126*channel(c[0])+.7152*channel(c[1])+.0722*channel(c[2]);
  const rgb=color=>color.match(/[\d.]+/g).map(Number);
  let checkedContrast=0;
  for(const el of all('h1,h2,h3,p,a,button,summary,legend,label,dt,dd,figcaption,blockquote,.kicker,.marker span,details li')) {
    if(!el.getClientRects().length||!el.textContent.trim())continue;
    const c=rgb(getComputedStyle(el).color);
    let bg;
    for(let n=el;n;n=n.parentElement) {
      const rgba=rgb(getComputedStyle(n).backgroundColor);
      if(rgba.length===3||rgba[3]===1){bg=rgba;break;}
    }
    if(!bg)continue;
    const l=lum(c),k=lum(bg);
    require((Math.max(l,k)+.05)/(Math.min(l,k)+.05)>=4.5,'Textkontrast unter 4.5:1: '+el.tagName);
    checkedContrast++;
  }
  require(all('img').length>0,'Keine Seitenbilder geprüft');
  require(all('button').every(b=>b.type==='button'),'Unerwartete Formularübermittlung');
  require(!all('iframe,link[href],script[src],form').length,'Externe Einbettung oder Formular gefunden');
  return {errors,checkedContrast,images:all('img').length,radios:all('input[type=radio]').length,headings:all('h1,h2,h3').length};
})()
