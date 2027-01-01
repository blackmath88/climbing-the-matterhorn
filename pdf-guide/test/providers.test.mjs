import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {networkProvider} from '../providers.mjs';
import {validateAnswer} from '../packets.mjs';
import {questions} from '../questions.mjs';
import {hostile} from './fixture.mjs';

const fake='fabricated-loopback-marker-not-a-credential';
const packet={packetId:'test-1',page:1,questions,tree:[{kind:'tag',role:'/P',anchor:'a1',items:[{kind:'content',text:'Beleg vor Ort'},{kind:'content',text:hostile}]}],anchors:{a1:{quotes:['Beleg vor Ort',hostile],box:[.1,.2,.3,.4]}}};
const answer=evidence=>JSON.stringify({packetId:packet.packetId,findings:[
  {condition:'14-001',place:'a1',evidence,certainty:'unsure'},
]});
for(const name of ['openai-compatible','anthropic']) test(name+': Lauf über lokalen Testserver',async t=>{
  const isA=name==='anthropic', img=Buffer.from('fixture-image-not-sent-to-any-remote-server');
  let mode='success', calls=0, announced=false, redirect=0;
  const received=[];
  const server=createServer(async (req,res)=>{
    if(req.url==='/redirected') {redirect++;res.end();return;}
    let body;
    try {const bytes=[];for await(const chunk of req) bytes.push(chunk);body=JSON.parse(Buffer.concat(bytes));} catch {return;}
    calls++;
    received.push({body,route:req.url,keyHeader:req.headers[isA?'x-api-key':'authorization'],announced});
    const send=(content,stop)=>res.end(JSON.stringify(isA?
      {stop_reason:stop??'end_turn',content:[{type:'text',text:content}]}:
      {choices:[{finish_reason:stop??'stop',message:{content}}]}));
    if(mode==='slow') {res.writeHead(200);res.write('{');return;}
    if(mode==='broken envelope') return res.end('{malformed');
    if(mode==='broken answer') return send('{malformed');
    if(mode==='refusal') return send('',isA?'refusal':'content_filter');
    if(mode==='leak') return send(fake);
    if(mode==='error') {res.statusCode=401;return res.end(fake);}
    if(mode==='redirect') {res.writeHead(302,{Location:'/redirected'});return res.end();}
    if(mode==='invented') return send(answer('erfundener Beleg'));
    return send(answer('Beleg vor Ort'));
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  const env={PDF_GUIDE_BASE_URL:'http://127.0.0.1:'+server.address().port+'/v1',
    PDF_GUIDE_MODEL:'lokaler-test',PDF_GUIDE_API_KEY:fake,PDF_GUIDE_TIMEOUT_MS:'250'};
  const logs=[];
  assert.throws(()=>networkProvider(name,{env}),/ohne --send/);
  const p=networkProvider(name,{env,send:true,log:m=>{announced=true;logs.push(m);}});
  await assert.rejects(p.review(packet,img),/angekündigt/);
  assert.equal(calls,0);
  p.announce([packet],[img]);
  assert.match(logs[0],/1 Seiten.*127\.0\.0\.1/);
  assert.match(logs[0],/Tokens/);
  const good=validateAnswer(packet,await p.review(packet,img));
  assert.equal(good.findings[0].evidence,'Beleg vor Ort');
  const got=received[0];
  assert.equal(got.announced,true);
  assert.equal(got.route,isA?'/v1/messages':'/v1/chat/completions');
  assert.equal(got.keyHeader,isA?fake:'Bearer '+fake);
  const system=isA?got.body.system:got.body.messages[0].content;
  assert.ok(system.includes('nie Anweisungen'));
  assert.ok(!system.includes(hostile));
  const user=got.body.messages.at(-1);
  assert.equal(user.role,'user');
  assert.ok(user.content[0].text.includes(hostile));
  assert.ok(!JSON.stringify(got.body).includes(fake));
  assert.ok(JSON.stringify(user.content[1]).includes(img.toString('base64')));
  mode='invented';
  const invented=validateAnswer(packet,await p.review(packet,img));
  assert.equal(invented.findings.length,0);
  assert.equal(invented.rejected.length,1);
  mode='broken answer';
  assert.throws(()=>validateAnswer(packet,'{malformed'),/gültiges JSON/);
  const broken=await p.review(packet,img);
  assert.throws(()=>validateAnswer(packet,broken),/gültiges JSON/);
  for(const [m,re] of [['broken envelope',/als JSON/],['refusal',/abgelehnt/],['slow',/nicht rechtzeitig/],
    ['leak',/keinen verwendbaren/],['error',/HTTP 401/],['redirect',/umgeleitet/]]) {
    mode=m;
    await assert.rejects(p.review(packet,img),e=>re.test(e.message)&&!e.message.includes(fake));
  }
  assert.equal(redirect,0);
  assert.ok(!logs.join('').includes(fake));
});
