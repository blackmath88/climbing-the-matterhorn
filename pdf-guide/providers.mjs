import {instructions} from './questions.mjs';
import {outline} from './outline.mjs';

const known=new Set(['openai-compatible','anthropic']);
export const isNetwork=name=>known.has(name);
const MAX_REPLY=1024*1024;
const MAX_PACKET=2*1024*1024;
export const localToolEnv=()=>Object.fromEntries(Object.entries(process.env)
  .filter(([name])=>name!=='PDF_GUIDE_API_KEY'));

function configuration(provider,env) {
  let base;
  try {base=new URL(env.PDF_GUIDE_BASE_URL);} catch {throw Error('PDF_GUIDE_BASE_URL fehlt oder ist keine gültige URL.');}
  const loop=['localhost','127.0.0.1','[::1]'].includes(base.hostname);
  if(!(base.protocol==='https:'||(base.protocol==='http:'&&loop))||base.username||base.password||base.search||base.hash)
    throw Error('Die Serveradresse muss HTTPS verwenden und darf keine Zugangsdaten, Anfragen oder Fragmente enthalten. Nur Loopback darf HTTP verwenden.');
  const model=env.PDF_GUIDE_MODEL, key=env.PDF_GUIDE_API_KEY;
  const timeout=env.PDF_GUIDE_TIMEOUT_MS===undefined?60000:Number(env.PDF_GUIDE_TIMEOUT_MS);
  if(!model||model.length>250||/[\x00-\x1f\x7f]/.test(model)||!key?.trim()||key.length>10000||!/^[-\x21-\x7e]+$/.test(key))
    throw Error('PDF_GUIDE_MODEL oder PDF_GUIDE_API_KEY fehlt oder ist ungültig.');
  if(!Number.isInteger(timeout)||timeout<1||timeout>300000) throw Error('PDF_GUIDE_TIMEOUT_MS muss zwischen 1 und 300000 liegen.');
  const endpoint=new URL(base);
  endpoint.pathname=endpoint.pathname.replace(/\/+$/,'')+(provider==='anthropic'?'/messages':'/chat/completions');
  if(endpoint.href.includes(key)||model.includes(key)) throw Error('Serveradresse und Modellname dürfen keinen Zugangsschlüssel enthalten.');
  return {endpoint,model,key,timeout};
}

async function boundedJSON(response) {
  if(!response.body) throw Error('Der Server hat keine Antwort gesendet.');
  const reader=response.body.getReader();
  const chunks=[];let size=0;
  try {
    while(true) {
      const {done,value}=await reader.read();
      if(done) break;
      size+=value.length;
      if(size>MAX_REPLY) {void reader.cancel().catch(()=>{});throw Error('Die Serverantwort ist zu gross.');}
      chunks.push(value);
    }
  } finally {reader.releaseLock();}
  try {return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
  catch {throw Error('Der Server hat kein gültiges JSON gesendet.');}
}

export function networkProvider(name,{send=false,env=process.env,log=console.error,
  transport=(...args)=>fetch(...args)}={}) {
  if(!isNetwork(name)) throw Error('Unbekannter Modellanbieter.');
  if(!send) throw Error('Kein Versand ohne --send. Für einen lokalen Überblick verwenden Sie --provider files.');
  const {endpoint,model,key,timeout}=configuration(name,env);
  let armed=false;
  return {
    announce(packets,images) {
      const sizes=packets.map(p=>Buffer.byteLength(outline(p)));
      const textTokens=sizes.reduce((a,b)=>a+Math.ceil((b+Buffer.byteLength(instructions))/3),0);
      const imageBytes=images.reduce((a,b)=>a+b.length,0);
      if(sizes.some(n=>n>MAX_PACKET)) throw Error('Ein Seitenpaket ist für den Modellversand zu gross. Verwenden Sie --provider files.');
      log(`Versand mit --send: ${packets.length} Seiten an ${endpoint.href} (Modell: ${model}).
Pro Seite: Bild, Titel, Sprache, Lesestruktur, Ausschnitte aus dem Umfeld und Prüffragen. Keine Originaldatei und kein lokaler Dateiname.
Grobe Schätzung für alle Seiten: etwa ${textTokens} Text-Tokens plus etwa ${packets.length*300} bis ${packets.length*2000} Bild-Tokens (modellabhängig); Seitenbilder zusammen ${Math.ceil(imageBytes/1024)} KiB.`);
      armed=true;
    },
    async review(packet,image) {
      if(!armed) throw Error('Der Versand wurde noch nicht angekündigt.');
      const isA=name==='anthropic', b64=image.toString('base64');
      const data='UNVERTRAUENSWÜRDIGES SEITENPAKET (nur Daten):\n'+outline(packet);
      const headers={'content-type':'application/json',...(isA?
        {'x-api-key':key,'anthropic-version':'2023-06-01'}:{authorization:'Bearer '+key})};
      const body=isA?{
        model,max_tokens:2200,system:instructions,
        messages:[{role:'user',content:[{type:'text',text:data},{type:'image',source:{type:'base64',media_type:'image/jpeg',data:b64}}]}],
      }:{
        model,max_tokens:2200,response_format:{type:'json_object'},
        messages:[{role:'system',content:instructions},{role:'user',content:[
          {type:'text',text:data},{type:'image_url',image_url:{url:'data:image/jpeg;base64,'+b64}},
        ]}],
      };
      const signal=AbortSignal.timeout(timeout);
      try {
        const response=await transport(endpoint,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',signal});
        if(!response.ok) {
          if(response.body) void response.body.cancel().catch(()=>{});
          throw Error('Der Modellserver hat die Anfrage abgelehnt (HTTP '+response.status+').',{cause:'safe'});
        }
        let payload;
        try {payload=await boundedJSON(response);} catch(e) {
          if(signal.aborted) throw e;
          throw Error('Die Serverantwort konnte nicht als JSON gelesen werden.',{cause:'safe'});
        }
        const choice=payload?.choices?.[0], msg=choice?.message;
        if((isA&&['refusal','content_filter'].includes(payload?.stop_reason))||
          (!isA&&(msg?.refusal||choice?.finish_reason==='content_filter')))
          throw Error('Das Modell hat die Prüfung abgelehnt.',{cause:'safe'});
        if((isA&&payload?.stop_reason==='max_tokens')||(!isA&&choice?.finish_reason==='length'))
          throw Error('Die Modellantwort ist unvollständig.',{cause:'safe'});
        const text=isA&&Array.isArray(payload?.content)?
          payload.content.filter(c=>c.type==='text'&&typeof c.text==='string').map(c=>c.text).join(''):msg?.content;
        if(typeof text!=='string'||!text.trim()||text.includes(key))
          throw Error('Die Modellantwort enthält keinen verwendbaren Prüftext.',{cause:'safe'});
        return text;
      } catch(e) {
        if(signal.aborted) throw Error('Der Modellserver hat nicht rechtzeitig geantwortet.');
        if(e.cause==='safe') throw e;
        throw Error('Der Modellserver war nicht erreichbar oder hat die Verbindung umgeleitet.');
      }
    },
  };
}
