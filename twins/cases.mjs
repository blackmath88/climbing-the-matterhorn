import {pageSize, palette, textBox} from './pdf.mjs'
import {waveTwoCases, waveTwoConditions} from './wave-two.mjs'

export const conditions = {
  '09-001':'Tags are not in logical reading order',
  '14-001':'Headings are not tagged',
  '15-001':'A row has a header cell, but that header cell is not tagged as a header',
  '15-002':'A column has a header cell, but that header cell is not tagged as a header',
  '16-003':'Content is a list but is not tagged as a list',
  '13-001':'Graphics objects other than text objects and artifacts are not tagged with a Figure tag',
  '01-001':'Artifact is tagged as real content',
  '01-002':'Real content is marked as artifact',
  ...waveTwoConditions,
}
const B = id => '@' + id
const rectangle = (x,y,w,h,color='wash') => palette[color] + ' rg ' + [x,y,w,h].join(' ') + ' re f'
const line = (x,y,x2,y2) => palette.line + ' RG 0.75 w ' + x + ' ' + y + ' m ' + x2 + ' ' + y2 + ' l S'

function notice(condition, slug, lang, place, title, layout, control = false) {
  const id = (control ? 'control-' : condition + '-') + slug
  const blocks = [], nodes = Object.create(null)
  const doc = {id, condition, lang, title:place + ' | ' + title, layout, control, blocks, nodes}
  const t = (id, text, x, y, {size=12, lead=17, font='R', color='ink', artifact, artifactSubtype} = {}) => {
    const lines = Array.isArray(text) ? text : [text]
    blocks.push({id, text:lines.join(' '), lines, x,y,size,lead,font,color,artifact,artifactSubtype,
      box:textBox(lines,x,y,{size,lead,font}), candidate:true})
    return B(id)
  }
  const p = (id, draw, box, {text=null,candidate=false,artifact}={}) => {
    blocks.push({id, draw, box, text, candidate, artifact})
    return B(id)
  }
  const tag = (id,role,kids,attrs={}) => {
    if (nodes[id]) throw Error('Duplicate tag ' + id)
    nodes[id] = {role,kids:[kids].flat(),...attrs}
    return id
  }
  const art = (id, x,y,w,h,color) => p(id, rectangle(x,y,w,h,color), [x,y,x+w,y+h])
  const rule = (id,x,y,x2) => p(id,line(x,y,x2,y),[x,y-.375,x2,y+.375])
  art('mast-rule', 48, 786, 27, 4, 'accent')
  t('mast', place, 84, 783, {font:'B', size:11, color:'accent'})
  t('title', title, 48, 732, {font:'B', size:28})
  rule('top-rule', 48, 709, 547)
  tag('mast','P',B('mast'))
  tag('title','H1',B('title'))
  const docTag = tag('document','Document',['mast','title'])
  const add = (...ids) => nodes[docTag].kids.push(...ids)
  const label = (id,text,x,y) => t(id,text,x,y,{font:'B',size:15,color:'accent'})
  const para = (id,text,x,y,options) => tag(id,'P',t(id,text,x,y,options))
  const head = (id,text,x,y) => tag(id,'H2',label(id,text,x,y))
  const finish = (decision,experience,ambiguity=null) => {
    for (const b of blocks) {
      if (b.box[0] < 0 || b.box[1] < 0 || b.box[2] > pageSize[0] || b.box[3] > pageSize[1])
        throw Error(id + ' has an off-page block: ' + b.id)
    }
    if (new Set(blocks.map(b=>b.id)).size !== blocks.length) throw Error('Repeated block ID: ' + id)
    return {...doc,decision,experience,ambiguity}
  }
  return {doc,t,p,tag,add,art,rule,label,para,head,finish}
}

function first() {
  const n = notice('09-001','columns','de-CH','Gemeinde Finkmulde',
    'Sperrgut im Frühling','Two numbered columns')
  n.add(n.para('intro','Für die Abholung sind zwei Schritte nötig.',48,670))
  n.art('left-panel',48,470,235,154)
  n.art('right-panel',312,470,235,154)
  n.tag('left','Sect',[
    n.head('left-head','1. Abholung anmelden',64,591),
    n.para('left-body',['Rufen Sie bis Dienstag an.','Wir nennen Ihnen den Abholtag.','Notieren Sie die Auftragsnummer.'],64,556)])
  n.tag('right','Sect',[
    n.head('right-head','2. Sperrgut bereitstellen',328,591),
    n.para('right-body',['Stellen Sie es am Abholtag','bis 7 Uhr an den Straßenrand.','Bringen Sie die Nummer gut an.'],328,556)])
  n.add('left','right')
  return n.finish({kind:'swap',parent:'document',nodes:['left','right']},{
    pass:'The screen reader presents step 1 (book pickup) before step 2 (put out and label waste).',
    fail:'The screen reader presents step 2 first, before explaining how to get the pickup date and job number.'
  })
}

function sidebar() {
  const n = notice('09-001','sidebar','fr-CH','Commune de Vallon-Lune',
    'Retrait du badge de déchèterie','Main instructions and high sidebar')
  n.art('side-panel',372,512,175,177)
  n.tag('side','Sect',[n.head('side-head','Après le retrait',388,657),
    n.para('side-body',['Le badge est valable','aussi le samedi.','Conservez-le pour','vos prochaines visites.'],388,626)])
  n.tag('main','Sect',[n.head('main-head','Pour retirer votre badge',48,616),
    n.para('main-body',['Présentez un justificatif de domicile','au guichet avant votre première visite.','Le badge vous sera remis sur place.'],48,575)])
  n.add('main','side')
  return n.finish({kind:'swap',parent:'document',nodes:['main','side']},{
    pass:'The screen reader introduces how to get a badge before giving tips for using it.',
    fail:'The screen reader starts with ancillary badge tips, before explaining how to get the badge.'
  }, 'Detached sidebars can be read first as summaries; the heading “Après le retrait” and the unexplained badge reference favour main instructions first.')
}

function dataTable(n, {rows,x=48,y=592,widths=[160,159,180],rowH=36,rowHeaders=false,colHeaders=true,caption}) {
  const total = widths.reduce((a,b)=>a+b,0)
  const rowIds = rows.map((cells,r) => {
    const top = y-r*rowH
    if (!r) n.art('header-fill',x,top-rowH,total,rowH)
    n.rule('row-rule-'+r,x,top-rowH,x+total)
    let left=x
    return n.tag('row-'+r,'TR',cells.map((str,c)=>{
      const id='cell-'+r+'-'+c
      const scope=!r && colHeaders ? 'Column' : r && !c && rowHeaders ? 'Row' : null
      const content=n.t(id,str,left+11,top-23,{font:scope?'B':'R'})
      if (n.doc.blocks.at(-1).box[2] > left+widths[c]-8) throw Error(n.doc.id+' table cell too wide: '+id)
      left+=widths[c]
      return n.tag(id,scope?'TH':'TD',content,scope?{scope}:{})
    }))
  })
  const body=n.tag('table-body','TBody',caption||!colHeaders?rowIds:rowIds.slice(1))
  const groups=caption?[caption,body]:colHeaders?[n.tag('table-head','THead',rowIds[0]),body]:[body]
  n.add(n.tag('table','Table',groups))
}

function tableCaption() {
  const n=notice('09-001','table-caption','en-CH','Borough of Merewisp',
    'Pool admission fees','Qualifying caption above a data table')
  n.add(n.para('intro','Keep your ticket until you leave the baths.',48,670))
  const cap=n.tag('caption','Caption',n.t('caption','Evening prices only: admission from 17:00',48,616,{font:'B',size:14,color:'accent'}))
  dataTable(n,{caption:cap,widths:[244,255],rowHeaders:true,
    rows:[['Visitor','Single entry'],['Adult','CHF 5'],['Child aged 6 to 15','CHF 3']]})
  n.add(n.para('other-hours','Before 17:00, ask the cashier for daytime admission prices.',48,444))
  return n.finish({kind:'swap',parent:'table',nodes:['caption','table-body']},{
    pass:'The screen reader gives the evening-only restriction before the price rows.',
    fail:'The screen reader reaches the prices before learning they apply only from 17:00.'
  },'A caption is allowed at either end of the table structure; reviewers may differ on whether postponing this visual qualifier is a logical-order failure.')
}

function footnote() {
  const n=notice('09-001','footnote','de-CH','Gemeinde Kieslaterne',
    'Gebühr für die Hallenmiete','Numbered footnote and a payment deadline')
  n.add(n.para('intro','Für den Mehrzwecksaal gilt die folgende Gebühr.',48,669))
  n.art('amount-panel',48,543,499,80)
  const price=n.t('base-fee','Grundgebühr: CHF 40',64,581,{font:'B',size:18})
  const reference=n.tag('reference','Reference',n.t('marker','(1)',251,589,{size:10,font:'B'}))
  n.add(n.tag('fee','P',[price,reference]))
  const pay=n.para('payment',['Überweisen Sie den Gesamtbetrag erst nach der Bestätigung.','Ohne Zahlung bis Freitag verfällt die Reservierung.'],48,475)
  n.rule('footnote-rule',48,127,164)
  const note=n.tag('note','Note',n.para('footnote-text',
    ['(1) Nach 22 Uhr kommen CHF 15 für den Schließdienst hinzu.','Das betrifft nur die gebuchte Zeit, nicht den Abbau.'],48,106,{size:11,lead:15}),
  {noteId:'note-1'})
  n.add(note,pay)
  return n.finish({kind:'swap',parent:'document',nodes:['note','payment']},{
    pass:'After the base fee, the screen reader presents the surcharge before instructing the reader to pay the total.',
    fail:'The screen reader gives the payment instruction and deadline before presenting the surcharge.'
  },'Reading a footnote at the end of the page is a common valid convention; the case favours immediate placement because the next instruction relies on the total.')
}

function middle() {
  const n=notice('09-001','middle-heading','fr-CH','Commune de Brumefeuille',
    'Collecte des encombrants','Two columns interrupted by a full-width heading')
  n.add(n.head('before','1. Avant la collecte',48,667))
  n.add(n.para('before-left',['Inscrivez votre adresse','au guichet avant mercredi.'],48,626),
    n.para('before-right',['Préparez vos objets.','Retirez les piles et les câbles.'],312,626))
  n.art('divider',48,495,499,54)
  n.add(n.head('after','2. Le jour de la collecte : sortie et reprise des objets',63,515))
  n.add(n.para('after-left',['Sortez les objets avant 7 h.','Laissez un passage libre.'],48,452),
    n.para('after-right',['Reprenez les objets refusés','avant la tombée de la nuit.'],312,452))
  return n.finish({kind:'swap',parent:'document',nodes:['after-left','after-right']},{
    pass:'The screen reader reads the morning set-out instruction before the same-day take-back instruction.',
    fail:'The screen reader tells readers to take rejected items back before explaining when to put them out.'
  })
}

function paperForm() {
  const n=notice('09-001','paper-form','en-CH','District of Ternhollow',
    'Pool locker refund slip','Paper form with instructions above each field')
  n.add(n.para('intro','Fill this slip in by hand. Return it with the key at the pool desk.',48,669))
  const entry=(id,prompt,y,physicalLine,side) => {
    n.rule('write-line-'+id,side,y-37,physicalLine)
    return n.para(id,prompt,side,y,{font:'B'})
  }
  n.art('form-band',48,525,499,89)
  n.add(entry('locker','1. Locker number from the key',588,274,61),
    entry('date','2. Date of the visit',588,534,320))
  n.art('form-second',48,413,499,88)
  n.add(entry('name','3. Name for the receipt',474,274,61),
    entry('desk','4. Desk staff initials only',474,534,320))
  n.add(n.para('keep','Keep your receipt until the deposit is returned.',48,373))
  return n.finish({kind:'swap',parent:'document',nodes:['date','name']},{
    pass:'The screen reader follows printed field prompts 1, 2, 3 and 4.',
    fail:'The screen reader announces field 3 before field 2, interrupting the numbered completion sequence.'
  })
}

const headings=[
  {slug:'counter-hours',lang:'de-CH',place:'Gemeinde Glimmerhalde',title:'Öffnungszeiten im Mai',layout:'Hours with a distinct evening section',
    intro:['Ab Mai öffnet der Schalter auch am Donnerstagabend.','Die übrigen Öffnungszeiten bleiben gleich.'],
    before:'Reguläre Zeiten',ordinary:['Montag bis Freitag: 8 bis 12 Uhr.','Am Mittwoch bleibt der Schalter nachmittags zu.'],
    subject:'Abendschalter',body:['Donnerstag: 17 bis 19 Uhr.','Zugang über die Seitentür an der Rosenstraße.'],end:'Termine für Ausweise bitte vorher vereinbaren.'},
  {slug:'quiet-swim',lang:'fr-CH',place:'Commune de Grise-Orée',title:'Horaires du bassin',layout:'Right-hand heading above policy card',
    intro:['Le petit bassin accueille les familles toute la semaine.','Une séance à effectif réduit est prévue le mercredi.'],
    before:'Séance familiale',ordinary:['Du lundi au vendredi.','De 14 h à 18 h.'],
    subject:'Séance calme',body:['Mercredi de 9 h à 10 h.','Douze places, sans musique.'],end:'Les entrées se font par le vestiaire nord.'},
  {slug:'refund-appeal',lang:'en-CH',place:'Borough of Clayfen Fold',title:'Missed waste collection',layout:'Indented heading above an appeal procedure',
    intro:['Report a missed pickup by noon on the next working day.','Keep the sack at the usual collection point.'],
    before:'Report a missed pickup',ordinary:['Tell the desk your address and collection day.','The crew will check its route by the next morning.'],
    subject:'Request a fee review',body:['Bring your payment receipt within ten days.','The desk will give you a dated reply.'],end:'Use the same reference for any follow-up.'},
]
function headingCase(v,i) {
  const n=notice('14-001',v.slug,v.lang,v.place,v.title,v.layout)
  n.add(n.para('intro',v.intro,48,671))
  const side=i===1, x=side?315:i===2?76:62, y=side?577:462
  n.art('feature-panel',x-14,y-104,side?246:561-x,134)
  n.add(n.head('regular-head',v.before,48,577),n.para('regular-body',v.ordinary,48,542),
    n.head('feature-head',v.subject,x,y),n.para('feature-body',v.body,x,y-35),
    n.para('end',v.end,48,side?388:322))
  return n.finish({kind:'role',node:'feature-head',badRole:'P'},{
    pass:'Heading navigation finds the section “'+v.subject+'”.',
    fail:'The heading “'+v.subject+'” is read as ordinary text and is absent from heading navigation.'
  })
}

const tables=[
  {slug:'pool-rates',lang:'de-CH',place:'Gemeinde Nebelspange',title:'Eintritt ins Freibad',
    lead:'Die Preise gelten während der Sommersaison.',tail:'Kinder unter sechs Jahren brauchen eine Begleitperson.',
    rows:[['Gruppe','Einzeleintritt','Zehnerkarte'],['Erwachsene','CHF 7','CHF 60'],['Jugendliche','CHF 4','CHF 34'],['Familien','CHF 15','CHF 128']]},
  {slug:'recycling-times',lang:'fr-CH',place:'Commune de Rive-Ambre',title:'Horaires de la déchèterie',
    lead:'Les créneaux ci-dessous commencent le premier lundi de juin.',tail:'Le dernier accès se fait dix minutes avant la fermeture.',
    rows:[['Jour','Ouverture','Fermeture'],['Mardi','8 h','12 h'],['Jeudi','14 h','19 h'],['Samedi','8 h','16 h']]},
  {slug:'hall-rates',lang:'en-CH',place:'District of Alderquill',title:'Hall hire and deposits',
    lead:'The deposit is refunded after the room inspection.',tail:'Bring the numbered key with you when you check out.',
    rows:[['Room','Hire per hour','Key deposit'],['Reading room','CHF 14','CHF 20'],['Small hall','CHF 23','CHF 40'],['Main hall','CHF 35','CHF 75']]},
]
const columnTables=[
  {slug:'material-fees',lang:'de-CH',place:'Gemeinde Drosselgrat',title:'Gebühren am Werkhof',
    lead:'Sortieren Sie die Gegenstände vor der Abgabe.',tail:'Ausgediente Batterien nimmt der Schalter gratis an.',
    rows:[['Material','Einheit','Gebühr'],['Sperrholz','Bündel','CHF 3'],['Flachglas','Kiste','CHF 5'],['Gartenabfall','Sack','CHF 2']]},
  {slug:'badge-prices',lang:'fr-CH',place:'Commune de Source-Saule',title:'Badges de stationnement',
    lead:'Le badge dépend du type de stationnement souhaité.',tail:'Présentez le reçu si vous demandez un duplicata.',
    rows:[['Badge','Durée','Prix'],['Visiteur','1 jour','CHF 4'],['Riverain','1 mois','CHF 22'],['Artisan','1 semaine','CHF 18']]},
  {slug:'pool-sessions',lang:'en-CH',place:'Borough of Flintmere Rise',title:'Pool sessions in August',
    lead:'Choose a session before buying an entry ticket.',tail:'Doors open ten minutes before the first session.',
    rows:[['Session','Starts','Ends'],['Family swim','09:00','11:30'],['Lane swim','12:00','13:15'],['Quiet swim','16:00','17:00']]},
]
function tableCase(v,i,row) {
  const condition=row?'15-001':'15-002'
  const n=notice(condition,v.slug,v.lang,v.place,v.title,
    ['Ledger spanning the content width','Inset timetable with a closing note','Compact table under an advisory band'][i])
  if(i===2) n.art('advisory',48,632,499,63)
  n.add(n.para('intro',v.lead,i===2?62:48,663))
  const x=[48,91,48][i], y=[592,576,564][i], rowH=[39,44,32][i]
  dataTable(n,{rows:v.rows,x,y,rowH,rowHeaders:row,widths:[[185,157,157],[126,125,124],[169,110,110]][i]})
  n.add(n.para('tail',v.tail,i===1?91:48,y-rowH*4-44))
  const r=row ? i+1 : 0, c=row ? 0 : i
  const target=v.rows[r][c]
  return n.finish({kind:'role',node:'cell-'+r+'-'+c,badRole:'TD',dropScope:true},{
    pass:'The screen reader has an explicit '+(row?'row':'column')+' header association for “'+target+'”.',
    fail:'When navigating '+(row?'that row':'that column')+', a screen reader relying on explicit headers loses “'+target+'” as a header.'
  })
}

const lists=[
  {slug:'collection-checklist',lang:'de-CH',place:'Gemeinde Mohnwinkel',title:'Sperrgut richtig bündeln',
    heading:'Vor der Abholung',lead:'Erledigen Sie vor 7 Uhr die folgenden Schritte:',
    items:['Kleben Sie die Marke auf das größte Stück.','Bündeln Sie Bretter mit einer Schnur.','Stellen Sie nichts vor die Einfahrt.'],
    tail:'Das Fahrzeug nimmt keine Farben und Lacke mit.'},
  {slug:'pool-bag',lang:'fr-CH',place:'Commune de Pomme-Rousse',title:'Première visite à la piscine',
    heading:'À mettre dans le sac',lead:'Prévoyez les trois objets suivants :',
    items:['Un maillot de bain.','Une serviette sèche.','Une pièce pour le casier.'],
    tail:'Le bonnet est prêté à l’accueil.'},
  {slug:'permit-documents',lang:'en-CH',place:'Borough of Larchwick Fen',title:'Apply for a street stall',
    heading:'Bring these documents',lead:'The counter needs all three items:',
    items:['Proof of address from this year.','A drawing showing the stall width.','The fee receipt from the cashier.'],
    tail:'Hand them in together at window 2.'},
]
function listCase(v,i) {
  const n=notice('16-003',v.slug,v.lang,v.place,v.title,
    ['Numbered task list with row dividers','Bulleted checklist in an inset panel','Bulleted list in a wide information rail'][i])
  if(i===1) n.art('list-panel',92,405,404,279)
  if(i===2) n.art('list-rail',48,426,5,198,'accent')
  const x=[48,111,72][i]
  n.add(n.head('list-heading',v.heading,x,650),n.para('list-intro',v.lead,x,619))
  const items=v.items.map((str,j)=>{
    const y=571-j*(i===0?45:i===1?39:31), id='item-'+j
    if(i===0) n.rule('item-rule-'+j,x,y-17,547)
    const label=n.tag(id+'-label','Lbl',n.t(id+'-bullet',i===0?(j+1)+'.':'•',x+8,y,{font:'B',color:'accent'}))
    const body=n.tag(id+'-body','LBody',n.t(id+'-text',str,x+39,y))
    return n.tag(id,'LI',[label,body])
  })
  n.add(n.tag('list','L',items,{numbering:i===0?'Decimal':'Disc'}))
  n.add(n.para('tail',v.tail,x,i===1?429:389))
  return n.finish({kind:'flatten-list',parent:'document',node:'list'},{
    pass:'The screen reader can identify one list with three items and move through those items.',
    fail:'The screen reader may read the visible markers and words, but there is no list or item structure to navigate.'
  })
}

const drawPath=(points,{color='accent',width=3,dash=false}={}) => palette[color]+' RG '+width+' w '+
  (dash?'[5 4] 0 d ':'[] 0 d ')+points.map(([x,y],i)=>x+' '+y+' '+(i?'l':'m')).join(' ')+' S'
const arrow=(x,y,d) => {
  const ends={up:[[-6,-8],[6,-8]],down:[[-6,8],[6,8]],right:[[-8,6],[-8,-6]],left:[[8,6],[8,-6]]}
  const [a,b]=ends[d]
  return drawPath([[x+a[0],y+a[1]],[x,y],[x+b[0],y+b[1]]])
}
const figures=[
  {slug:'detour-map',lang:'de-CH',place:'Gemeinde Kranichbogen',title:'Umleitung zum Freibad',
    lead:'Benutzen Sie bei Bauarbeiten den eingezeichneten Umweg.',
    legend:'Pfeil: Umweg. Kreuz: gesperrter Weg.',tail:'Die Umleitung gilt am Samstag bis 18 Uhr.',
    alt:'Vom Start führt der Umweg erst nach oben, dann nach rechts und schließlich nach unten zum Eingang; der direkte Weg ist gesperrt.'},
  {slug:'lane-diagram',lang:'fr-CH',place:'Commune de Lac-de-Braise',title:'Sens de nage au bassin',
    lead:'Respectez les flèches dans le couloir signalé.',
    legend:'Les deux flèches indiquent le sens de nage.',tail:'Les départs se font depuis le bord peu profond.',
    alt:'Dans ce couloir, nagez vers la droite en haut du dessin et revenez vers la gauche en bas.'},
  {slug:'dropoff-diagram',lang:'en-CH',place:'District of Coppernest',
    title:'Bag drop-off at the depot',lead:'Follow the sorting diagram at the drop-off counter.',
    legend:'Arrows show which rack takes each bag.',tail:'Leave the walkway between both racks clear.',
    alt:'Follow the arrow from the square bag to the upper rack, and from the round bag to the lower rack.'},
]

function figureCase(v,i) {
  const n=notice('13-001',v.slug,v.lang,v.place,v.title,
    ['Wide vector detour diagram','Narrow swim-lane diagram','Two-route drop-off diagram'][i])
  n.add(n.para('intro',v.lead,48,668))
  let box, draw
  if(i===0) {
    n.art('diagram-panel',48,435,499,191)
    box=[92,472,503,600]
    draw=[drawPath([[112,499],[112,586],[477,586],[477,499]]),arrow(477,499,'down'),
      drawPath([[129,497],[461,497]],{color:'muted',width:1.75,dash:true}),
      drawPath([[285,484],[306,510]],{color:'ink'}),drawPath([[285,510],[306,484]],{color:'ink'}),
      rectangle(103,482,18,14,'accent'),rectangle(467,482,20,14,'accent')].join('\n')
    n.tag('diagram','Figure',n.p('graphic',draw,box,{text:v.alt,candidate:true}),{alt:v.alt})
    n.add(n.para('start-end','Start links. Eingang rechts.',61,451),'diagram')
  } else if (i===1) {
    n.art('diagram-panel',132,427,332,200)
    box=[155,444,442,607]
    draw=[drawPath([[157,446],[439,446],[439,604],[157,604],[157,446]],{color:'muted',width:1.5}),
      drawPath([[183,558],[414,558]]),arrow(414,558,'right'),drawPath([[414,493],[183,493]]),
      arrow(183,493,'left'),drawPath([[157,527],[439,527]],{color:'muted',width:1,dash:true})].join('\n')
    n.add(n.tag('diagram','Figure',n.p('graphic',draw,box,{text:v.alt,candidate:true}),{alt:v.alt}))
  } else {
    n.art('diagram-panel',48,406,499,214)
    box=[75,440,521,590]
    draw=[drawPath([[91,558],[91,585],[118,585],[118,558],[91,558]]),drawPath([[130,572],[428,572]]),arrow(428,572,'right'),
      drawPath([[91,478],[96,487],[105,491],[114,487],[119,478],[115,469],[105,465],[96,469],[91,478]]),
      drawPath([[130,478],[428,478]]),arrow(428,478,'right'),
      rectangle(439,562,71,20,'accent'),rectangle(439,468,71,20,'accent')].join('\n')
    n.add(n.tag('diagram','Figure',n.p('graphic',draw,box,{text:v.alt,candidate:true}),{alt:v.alt}))
  }
  n.add(n.para('legend',v.legend,48,379,{font:'B',size:11}),n.para('tail',v.tail,48,342))
  return n.finish({kind:'role',node:'diagram',badRole:'P'},{
    pass:'The screen reader can identify a figure and present an alternative giving the diagram’s instructions.',
    fail:'The drawing has no figure role, so figure navigation misses it even if the viewer still exposes the stored alternative on the paragraph.'
  })
}

const promote=[
  {slug:'printed-folio',lang:'de-CH',place:'Gemeinde Haselquell',title:'Badesaison im Juni',
    lead:['Das Freibad ist von 9 bis 19 Uhr geöffnet.','Der letzte Einlass ist um 18.30 Uhr.'],
    tail:'Bei Gewitter schließt das Becken sofort.',decor:'1',artifact:'Pagination'},
  {slug:'running-title',lang:'fr-CH',place:'Commune de Nuée-Verte',title:'Jours de collecte',
    lead:['Les sacs gris sont ramassés le mardi matin.','Sortez-les au plus tôt le lundi soir.'],
    tail:'Les cartons sont repris le vendredi.',decor:'Collecte | 1',artifact:'Pagination'},
  {slug:'divider-ornament',lang:'en-CH',place:'Borough of Sedgeglow',title:'Saturday counter service',
    lead:['The counter opens at 10:00 on the first Saturday.','Use the entrance next to the depot gate.'],
    tail:'The counter closes at noon.',decor:'•  •  •',artifact:'Layout'},
]
function promoteCase(v,i) {
  const n=notice('01-001',v.slug,v.lang,v.place,v.title,
    ['Small bottom-right page number','Running title in a muted footer strip','Ornamental divider between instructions'][i])
  n.add(n.para('intro',v.lead,48,665))
  if(i===1) n.art('footer-panel',48,54,499,35)
  const [x,y]=[[532,63],[61,67],[284,587]][i]
  n.t('decoration',v.decor,x,y,{size:11,font:'B',color:'muted',artifact:v.artifact})
  if(i===2) {
    n.rule('divider-left',48,591,265)
    n.rule('divider-right',325,591,547)
    n.add(n.head('after-divider','What you can do at the counter',48,545),
      n.para('services',['Collect replacement bin tags or pay for a bulky waste pickup.','For a replacement tag, bring the old one if you still have it.'],48,512),
      n.para('tail',v.tail,48,445))
  } else n.add(n.para('tail',v.tail,48,545))
  return n.finish({kind:'promote-artifact',parent:'document',node:'decoration-tag',block:'decoration',
    ...(i===2?{index:3}:{})},{
    pass:'The screen reader skips the '+['page number','running footer','ornamental dots'][i]+' as an artifact.',
    fail:'The '+['page number','running footer','ornamental dots'][i]+' becomes a paragraph in the content order and can be announced as if it were relevant.'
  })
}
const demote=[
  {slug:'last-admission',lang:'de-CH',place:'Gemeinde Silbermoos',title:'Freibad am Feiertag',
    lead:['Das Bad ist von 10 bis 17 Uhr geöffnet.','Benutzen Sie den Eingang an der Mühlstraße.'],
    crucial:'Der letzte Einlass ist bereits um 15 Uhr.',tail:'Für den Heimweg fährt der Ortsbus ab 16 Uhr.'},
  {slug:'sharp-glass',lang:'fr-CH',place:'Commune de Tilleul-Cendre',title:'Verre cassé au dépôt',
    lead:['La collecte du verre a lieu derrière le bâtiment.','Utilisez la porte signalée pour le dépôt.'],
    crucial:'Apportez le verre cassé dans une boîte rigide.',tail:'L’équipe vide la boîte au point de dépôt.'},
  {slug:'cashless-counter',lang:'en-CH',place:'District of Reedspindle',title:'Paying for a pool pass',
    lead:['A season pass is available at the pool desk.','Show your receipt when you collect it.'],
    crucial:'The pool desk does not accept cash.',tail:'Keep your pass for your next visit.'},
]
function demoteCase(v,i) {
  const n=notice('01-002',v.slug,v.lang,v.place,v.title,
    ['Bold warning in a full-width band','Indented safety instruction beside a rule','Plain sentence directly above a closing line'][i])
  n.add(n.para('intro',v.lead,48,666))
  if(i===0) n.art('warning-panel',48,543,499,60)
  if(i===1) n.art('warning-rule',48,538,4,67,'accent')
  const x=i===0?62:i===1?69:48, y=i===0?567:566
  n.add(n.para('warning',v.crucial,x,y,{font:i===2?'R':'B',artifact:'Layout'}),
    n.para('tail',v.tail,48,516))
  return n.finish({kind:'demote-content',parent:'document',node:'warning',block:'warning'},{
    pass:'The screen reader includes the instruction “'+v.crucial+'”.',
    fail:'The screen reader can skip the instruction “'+v.crucial+'” because it is marked as an artifact.'
  })
}

function controls() {
  const bold = notice('14-001','bold-conclusion','en-CH','Borough of Sowthistle Reach',
    'Lost pool wristbands','Large bold conclusion, not a heading',true)
  bold.add(bold.para('intro',['Hand found wristbands to the cashier.','Tell staff your locker number if you lose yours.'],48,665),
    bold.para('answer','There is no replacement fee.',48,586,{font:'B',size:22,color:'accent'}))
  const grid=notice('15-001','card-grid','de-CH','Gemeinde Glutweide',
    'Vier Dienste im Werkhof','Aligned cards, not tabular data',true)
  const cards=[
    ['Karton','Binden Sie große Schachteln.'],['Glas','Entfernen Sie die Deckel.'],
    ['Laub','Bringen Sie dafür einen Sack.'],['Metall','Fragen Sie an der Waage.'],
  ]
  grid.add(...cards.map(([h,p],i)=>{
    const x=i%2?310:48,y=i<2?644:507
    grid.art('panel-'+i,x,y-87,237,110)
    return grid.tag('card-'+i,'Sect',[grid.head('card-head-'+i,h,x+13,y),
      grid.para('card-body-'+i,p,x+13,y-35)])
  }))
  const order=notice('09-001','priority-callouts','fr-CH','Commune de Silex-Plume',
    'Retrait des vélos retrouvés','Read the dominant numbered callout before the higher one',true)
  order.art('secondary-panel',330,522,217,154)
  const secondary=order.tag('second','Sect',[order.head('second-head','2. Reprise du vélo',346,645),
    order.para('second-body',['Revenez avec le billet','remis au guichet.'],346,609)])
  order.art('primary-panel',48,444,250,159)
  const primary=order.tag('first','Sect',[order.head('first-head','1. Déclaration de perte',64,566),
    order.para('first-body',['Décrivez le vélo au guichet.','Gardez le billet de retrait.'],64,529)])
  order.add(primary,secondary)
  const figure=notice('13-001','decorative-wave','en-CH','District of Oatwillow Bend',
    'Evening swim hours','Prominent decorative vector motif',true)
  figure.art('wave-panel',48,475,499,148)
  const wave = [drawPath([[67,523],[110,563],[153,523],[196,563],[239,523],[282,563],
    [325,523],[368,563],[411,523],[454,563],[497,523],[529,553]],{width:3})].join('\n')
  figure.p('wave',wave,[63,520,533,566],{candidate:true})
  figure.add(figure.para('hours','Evening swim ends at 20:30 on weekdays.',48,430),
    figure.para('desk','The pool desk closes fifteen minutes earlier.',48,401))
  return [
    bold.finish({kind:'control',node:'answer'},{pass:'The screen reader reads the large conclusion as a paragraph; it does not introduce any section.'}),
    grid.finish({kind:'control',node:'document'},{pass:'The screen reader navigates four service sections rather than unrelated row and column intersections.'}),
    order.finish({kind:'control',node:'document'},{pass:'The screen reader follows the explicit numbered sequence despite the second card sitting higher.'}),
    figure.finish({kind:'control',node:'document',blocks:['wave']},{pass:'The screen reader rightly skips the large wave motif, which carries no pool schedule information.'}),
  ]
}

export const cases = () => [
  first(),sidebar(),tableCaption(),footnote(),middle(),paperForm(),
  ...headings.map(headingCase), ...tables.map((v,i)=>tableCase(v,i,true)),
  ...columnTables.map((v,i)=>tableCase(v,i,false)), ...lists.map(listCase),
  ...figures.map(figureCase), ...promote.map(promoteCase), ...demote.map(demoteCase), ...controls(),
  ...waveTwoCases(notice),
]
