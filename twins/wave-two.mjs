export const waveTwoConditions = {
  '01-006':'The structure type and attributes of a structure element are not semantically appropriate for the content',
  '02-002':'The mapping of one or more non-standard types is semantically inappropriate',
  '04-001':'Information is conveyed by contrast, color, format or layout but the content is not tagged to reflect that meaning',
  '06-004':'dc:title does not clearly identify the document',
  '09-002':'Structure elements are nested in a semantically inappropriate manner (e.g. a table inside a heading)',
  '09-003':'The structure type (after role mapping) of a structure element is not semantically appropriate',
  '11-007':'Natural language is not appropriate',
  '13-002':"A link with a meaningful background does not include alternative text describing both the link and the graphic's purpose",
  '13-003':'A caption is not tagged with a Caption tag',
  '13-005':'ActualText used for a Figure for which alternative text is more appropriate',
  '13-006':'Graphics objects that possess semantic value only within a group of graphics objects are tagged on their own',
  '13-008':'ActualText not present when a Figure is intended to be consumed primarily as text',
  '15-004':'Content is tagged as a table for information that is not organized in rows and columns',
  '17-001':'Content is a mathematical expression but is not tagged with a Formula tag',
  '18-001':'Headers and footers are not marked as pagination artifacts',
  '19-001':'Footnotes or endnotes are not tagged as Note',
  '19-002':'References are not tagged as Reference',
  '24-001':'Non-interactive forms are not tagged with the PrintField attributes',
  '28-001':'An annotation is not in correct reading order',
}

// Reviewer prompts are editorial inputs, never derived from the answer key.
function fixture(notice, condition, data, build, control=false) {
  const [slug,lang,place,title,layout,question] = data
  const n = notice(condition,slug,lang,place,title,layout,control)
  const [decision,pass,fail,ambiguity=null,alsoArguable=[]] = build(n)
  return {...n.finish(decision,{pass,fail},ambiguity),
    wave:2, review:{description:layout,question}, alsoArguable}
}
const B = id => '@'+id
const role = (node,badRole) => ({kind:'role',node,badRole})
const field = (node,key,badValue) => ({kind:'field',node,key,badValue})
const path = (points,width=2) => '0.027 0.314 0.349 RG '+width+' w '+
  points.map(([x,y],i)=>x+' '+y+' '+(i?'l':'m')).join(' ')+' S'
const picture = (n,id,segments,box,description,attrs={alt:description}) =>
  n.tag(id,'Figure',n.p(id,segments.join('\n'),box,{text:description,candidate:true}),attrs)

function notes(f) {
  return [
    f('19-001',['winter-deposit','de-CH','Gemeinde Funkensand','Depot für Streukisten',
      'A price band with a numbered marker and a ruled note at the foot of the page.',
      'Does the tag tree identify the text belonging to marker (1) by its correct function?'],n=>{
      n.art('fee-band',48,560,499,80)
      const marker=n.tag('marker','Reference',n.t('marker','(1)',249,611,{size:10}))
      n.add(n.tag('fee','P',[n.t('fee','Depot: CHF 20 pro Kiste',62,603,{font:'B',size:16}),marker]))
      n.add(n.para('return','Bringen Sie die leere Kiste bis zum 15. März zurück.',48,511))
      n.rule('note-rule',48,134,184)
      n.add(n.tag('aside','Note',n.para('note-text','(1) Das Depot wird nur gegen den Beleg zurückerstattet.',48,111,{size:11}),{noteId:'n1'}))
      return [role('aside','Div'),'The deposit qualification is a numbered note.','The numbered note is an ordinary division.']
    }),
    f('19-001',['seed-reserve','fr-CH','Commune de Voilepierre','Sachets de graines',
      'Two pickup instructions beside a narrow ruled column with an endnote below the instructions.',
      'Does the tag tree give the keyed note about the reserve its appropriate function?'],n=>{
      n.add(n.head('pickup','Au guichet',48,652))
      n.add(n.para('bring',['Apportez votre carte de jardin.','Prenez un seul sachet par foyer.'],48,614))
      n.art('side-panel',330,524,217,155)
      n.add(n.head('reserve','Réserve',346,650))
      const marker=n.tag('marker','Reference',n.t('marker','(2)',411,620,{size:10}))
      n.add(n.tag('limited','P',[n.t('limited','Stock limité',346,615),marker]))
      n.add(n.para('close','Les retraits se terminent samedi à midi.',48,456))
      n.rule('note-rule',48,324,547)
      n.add(n.tag('aside','Note',n.para('note-text','(2) Le dernier lot est réservé aux jardins scolaires.',48,300,{size:11}),{noteId:'n2'}))
      return [role('aside','Div'),'The keyed endnote is a Note.','The keyed endnote is an ordinary division.']
    }),
  ]
}

function pagination(f) {
  return [
    f('18-001',['lantern-permit-folio','en-CH','Borough of Fablefen','Lantern stall permits',
      'One-page desk notice, with “Page 1 of 1” in a small top-right box separate from the masthead.',
      'Is the marked-content classification appropriate for the top-right boxed text?'],n=>{
      n.art('folio-box',445,773,102,25)
      n.t('folio','Page 1 of 1',458,782,{size:10,color:'muted',artifact:'Pagination',artifactSubtype:'Header'})
      n.add(n.para('intro',['Collect the printed permit on Friday from 09:00 to 12:00.','Bring the confirmation slip from your application.'],48,656))
      n.rule('midrule',48,590,547)
      n.add(n.head('access','Pickup point',48,554),n.para('directions','Use the cashier window in the courtyard arcade.',48,517))
      return [{kind:'artifact',block:'folio',badType:'Layout'},'The running head is a pagination artifact.','The running head is a layout artifact, not pagination.']
    }),
    f('18-001',['leaf-running-foot','de-CH','Gemeinde Moosfächer','Laubsäcke abholen',
      'Two instruction cards above a bottom strip carrying a repeated series label and page number.',
      'Is the marked-content classification appropriate for the series label and page number in the bottom strip?'],n=>{
      n.art('left-panel',48,507,238,156)
      n.art('right-panel',310,507,237,156)
      n.add(n.head('pickup','Ausgabe',62,635),n.para('pickup-time',['Freitag ab 14 Uhr.','Zugang über den Hof.'],62,596),
        n.head('limit','Pro Haushalt',324,635),n.para('limit-text',['Zwei Säcke sind gratis.','Weitere kosten CHF 2.'],324,596))
      n.art('foot-panel',48,55,499,30)
      n.t('folio','Werkhof-Mitteilungen | Seite 1',62,66,{size:10,color:'muted',artifact:'Pagination',artifactSubtype:'Footer'})
      return [{kind:'artifact',block:'folio',badType:'Layout'},'The running footer is a pagination artifact.','The running footer is a layout artifact, not pagination.']
    }),
  ]
}

function captions(f) {
  return [
    f('13-003',['bicycle-rail-caption','fr-CH','Commune de Nacreval','Accès au parc à vélos',
      'A centered ramp profile with a numbered line below it, between the introduction and opening hours.',
      'Does the numbered line below the ramp profile have the structural role that fits its relationship to the drawing?'],n=>{
      n.add(n.para('intro','Poussez le vélo à la main dans le passage couvert.',48,662))
      const diagram=picture(n,'ramp',[path([[154,507],[231,507],[369,559],[448,559]],4),
        path([[154,491],[448,491]],1)], [150,484,453,566],
        'Le profil monte de gauche à droite entre deux paliers.');
      const cap=n.tag('caption','Caption',n.t('caption','Figure 1 : profil de la rampe côté cour',194,457,{size:11,font:'B'}))
      n.add(n.tag('illustration','Div',[diagram,cap]),n.para('hours','Passage ouvert de 7 h à 21 h.',48,385))
      return [role('caption','P'),'The ramp profile has a tagged caption.','The caption is an ordinary paragraph.']
    }),
    f('13-003',['parcel-cabinet-caption','en-CH','Borough of Sheafglass','After-hours key return',
      'A cabinet sketch sits on the right, with its numbered identifying line above it and instructions in the left column.',
      'Does the numbered identifying line above the cabinet sketch have the appropriate structural role?'],n=>{
      n.add(n.para('intro',['Return hired hall keys through','the cabinet slot after 18:00.'],48,641))
      n.art('panel',310,462,237,207)
      const cap=n.tag('caption','Caption',n.t('caption','Figure 2: return cabinet',328,638,{size:11,font:'B'}))
      const diag=picture(n,'cabinet',[path([[382,485],[382,599],[475,599],[475,485],[382,485]]),
        path([[403,570],[455,570]],5)], [378,481,480,603], 'The slot is near the top of the cabinet door.')
      n.add(n.tag('illustration','Div',[cap,diag]),n.para('tail','Use the envelope from the booking desk.',48,402))
      return [role('caption','P'),'The identifying line is a Caption.','The identifying line is an ordinary paragraph.']
    }),
  ]
}

function earlyControl(f) {
  return f('18-001',['low-action-strip','fr-CH','Commune de Sablécime','Ramassage des branches',
    'Instructions with a single boxed line close to the lower page edge.',
    'Is the marked or tagged status of the boxed bottom line appropriate to its function?'],n=>{
    n.add(n.para('intro',['Attachez les branches par petits fagots.','Déposez-les au bord du chemin jeudi avant 7 h.'],48,654))
    n.art('low-panel',48,58,499,36)
    n.add(n.para('closure','Ne déposez rien devant les bornes incendie.',62,71,{size:11,font:'B'}))
    return [{kind:'control',node:'closure'},'The bottom strip contains a unique operational instruction, not a running footer.']
  },true)
}

function semantics(f) {
  const attr=(n,items,x,y,split)=>{
    const list=n.tag('procedure','L',items.map((label,i)=>{
      const id='step'+i, sx=split && i?310:x, sy=split?y:y-i*65
      return n.tag(id,'LI',[n.tag(id+'l','Lbl',n.t(id+'l',(i+1)+'.',sx,sy,{font:'B'})),
        n.tag(id+'b','LBody',n.t(id+'b',label,sx+20,sy))])
    }),{numbering:'Decimal'})
    n.add(list)
    return [field('procedure','numbering','Disc'),
      'The list has explicit decimal enumeration.','The list-numbering attribute indicates bullets instead of decimal enumeration.',
      'Literal Lbl text still announces the numbers in some software; judge the attribute against the visible marker, not whether a particular reader repeats it.']
  }
  const mapping=(n,id,custom,good,bad,body,x,y)=>{
    n.doc.roleMap={[custom]:good}
    n.add(n.tag(id,custom,n.t(id,body,x,y)))
    return [{kind:'mapping',node:id,custom,badRole:bad},'The custom type maps to '+good+'.',
      'The same custom type maps to '+bad+'.',null,['01-006','09-003']]
  }
  const local=(n,body,x,y)=>{
    // Both names have a valid, stable mapping; both are used in each twin.
    n.doc.roleMap={VerbatimExcerpt:'BlockQuote',DeskInstruction:'P'}
    n.add(n.tag('excerpt','VerbatimExcerpt',n.t('excerpt',body,x,y)))
    n.add(n.tag('instruction','DeskInstruction',n.t('instruction',
      n.doc.lang.startsWith('fr')?'Gardez votre reçu.':'Keep your receipt.',48,410)))
    return [role('excerpt','DeskInstruction'),'The quoted extract has the mapped block-quotation role.',
      'The extract is assigned an instruction tag mapped to paragraph; neither map changes.',
      'Some workflows accept plain paragraphs for styled quotations. Here the block is expressly identified as a verbatim extract and distinct from the office instruction.',['01-006']]
  }
  const nest=(into)=>[{kind:'nest',parent:'document',into,node:'action'},
    'The office instruction is outside the quoted or keyed source material.',
    'The correct instruction tag is nested inside the wrong semantic container.',
    null,['01-006']]
  return [
    f('01-006',['kerbside-sequence','en-CH','Borough of Thistlevane','Book a garden sack pickup',
      'A vertical procedure with explicit decimal markers and an instruction that refers to step 2.',
      'Do the list role and numbering attribute reflect the printed procedure?'],n=>{
      n.add(n.para('intro','Keep the reference you receive in step 2.',48,658))
      return attr(n,['Choose a collection date.','Write down your pickup reference.','Tie the sacks and set them out.'],58,593,false)
    }),
    f('01-006',['nummerierte-ausgabe','de-CH','Gemeinde Tauwinkel','Ausgabe von Hallenschlüsseln',
      'Numbered steps run across two shaded cards beneath a single instruction.',
      'Passen Listenrolle und Nummerierungsattribut zur gedruckten Schrittfolge?'],n=>{
      n.add(n.para('intro','Führen Sie Schritt 1 vor Schritt 2 aus.',48,663))
      n.art('card-a',48,522,237,80); n.art('card-b',310,522,237,80)
      return attr(n,['Beleg vorzeigen.','Schlüssel quittieren.'],62,559,true)
    }),
    f('02-002',['archive-quoted-order','en-CH','Borough of Wickerrime','Temporary hall closure',
      'A distinctly attributed quotation is indented beside a vertical rule, with an ordinary office instruction above.',
      'After mapping, does the custom tag reflect the function of the attributed extract?'],n=>{
      n.add(n.para('intro','Check the lobby board before travelling to the hall.',48,660))
      n.add(n.head('source','Extract from the closure order',48,576))
      n.art('quote-rule',49,475,3,68)
      return mapping(n,'excerpt','OrderExtract','BlockQuote','P',
        ['"The hall is closed for floor repairs on Tuesday.','Bookings resume at noon on Wednesday."'],65,526)
    }),
    f('02-002',['communal-delay','fr-CH','Commune de Givreplis','Retrait des composteurs',
      'Two-column notice with a verbatim rule in one card and the office’s collection instructions in the other.',
      'Après application de la correspondance, la balise personnalisée convient-elle au passage cité ?'],n=>{
      n.art('quote-panel',48,489,243,173)
      n.add(n.head('source','Extrait du règlement',63,634))
      const result=mapping(n,'excerpt','ReglementCite','BlockQuote','Code',
        ['"Un seul composteur peut','être remis par foyer."'],63,594)
      n.add(n.head('pickup','Retrait',320,633),n.para('instructions',['Présentez votre avis','au dépôt communal.'],320,593))
      return result
    }),
    f('09-003',['water-meter-extract','fr-CH','Commune de Marnelueur','Relevé des compteurs',
      'An attributed extract sits in a full-width inset; the office instruction follows separately.',
      'La balise attribuée à chaque passage convient-elle à son rôle une fois la correspondance appliquée ?'],n=>{
      n.add(n.head('source','Citation du règlement des eaux',48,650))
      n.art('excerpt-panel',48,492,499,105)
      return local(n,['"Le relevé annuel doit être transmis au service des eaux','avant le dernier jour ouvrable du mois de juin."'],65,560)
    }),
    f('09-003',['desk-action-as-quote','en-CH','District of Hushthicket','Returning the pitch timer',
      'Two side-by-side columns titled “Extract from permit” and “What to do today”.',
      'Do the two custom tags give the passages appropriate roles after mapping?'],n=>{
      n.doc.roleMap={VerbatimExcerpt:'BlockQuote',DeskInstruction:'P'}
      n.art('excerpt-card',48,481,244,172)
      n.add(n.head('source','Extract from permit',63,627))
      n.add(n.tag('excerpt','VerbatimExcerpt',n.t('excerpt',
        ['"The timer may not be retained','after a booked session."'],63,591)))
      n.add(n.head('action-heading','What to do today',315,627))
      n.add(n.tag('action','DeskInstruction',n.t('action',['Hand the timer to the caretaker','at the gate before you leave.'],315,591)))
      return [role('action','VerbatimExcerpt'),'An office instruction maps to an ordinary paragraph.',
        'The local tag assignment turns a staff instruction into a block quotation under the unchanged map.',
        null,['01-006']]
    }),
    f('09-002',['separate-rebooking','en-CH','Borough of Flintpetal','Rebooking a closed court',
      'A verbatim closure order in an inset, then a clearly identified office instruction below the inset.',
      'Does the nesting keep the office instruction in the right relationship to the quoted order?'],n=>{
      n.add(n.head('source','Extract from the closure order',48,654))
      n.art('quote-panel',48,522,499,81)
      n.add(n.tag('excerpt','BlockQuote',n.para('quoted','"Court 2 shall remain closed until the surface dries."',63,559)))
      n.add(n.para('action','Office instruction: call the desk to rebook your slot.',48,475,{font:'B'}))
      return nest('excerpt')
    }),
    f('09-002',['ausleihe-notiz','de-CH','Gemeinde Nebelfalz','Ausleihe der Festbänke',
      'A deposit notice with a keyed marginal note; an independent return instruction is below both.',
      'Steht die Rückgabeanweisung in der Tag-Hierarchie in der richtigen Beziehung zur Anmerkung?'],n=>{
      const marker=n.tag('ref','Reference',n.t('ref','(1)',129,626,{size:10}))
      n.add(n.tag('deposit','P',[n.t('deposit','Depot: CHF 40',48,622),marker]))
      n.art('margin',312,510,235,130)
      n.add(n.tag('margin-note','Note',n.para('note-text',['(1) Das Depot gilt für alle','Bänke einer Buchung.'],328,606),{noteId:'n1'}))
      n.add(n.para('action','Rückgabe: Stellen Sie alle Bänke bis Montag in den Hof.',48,460,{font:'B'}))
      return nest('margin-note')
    }),
  ]
}

function meaning(f) {
  function status(n,label,x,y,color,actual) {
    const span=n.tag('status','Span',n.t('status',label,x,y,{font:'B',color}),{actual})
    n.add(n.tag('item','P',span))
    return [field('status','actual'), 'The color-coded status is available with the item as text.',
      'The label is exposed but its color-coded status must be inferred from color alone.',
      'The legend names the palette in both twins. The defect is the lack of a programmatic status for this item, not the lack of a text legend.']
  }
  function title(n,intro,tail,generic,split) {
    n.add(n.para('intro',intro,48,660))
    if(split) n.art('panel',310,505,237,125)
    n.add(n.para('tail',tail,split?326:48,split?588:544))
    return [{kind:'title',badTitle:generic}, 'The XMP title identifies the notice independently.',
      'The XMP title is generic, despite an unchanged identifying title in the page and Info dictionary.']
  }
  function language(n,copy,x,y,good,bad) {
    const [label,...body]=copy
    n.add(n.head('label',label,x,y+34))
    n.add(n.tag('instructions','P',n.t('instructions',body,x,y),{lang:good}))
    return [field('instructions','lang',bad),'The passage language matches the actual language.',
      'The passage is explicitly tagged with the wrong natural language.']
  }
  return [
    f('04-001',['hydrant-status','en-CH','Borough of Thimblebog','Hydrant inspection status',
      'A horizontal color legend and two entries in a work list.',
      'Can a reader associate the work-list entry with its status without having to perceive its color?'],n=>{
      n.add(n.para('legend','Green: cleared. Burgundy: access still required.',48,658))
      n.rule('list-rule',48,624,547)
      const result=status(n,'West gate',48,589,'green','West gate: cleared.')
      n.add(n.tag('other','P',n.t('other','North steps',48,552,{font:'B',color:'burgundy'}),{actual:'North steps: access still required.'}))
      return result
    }),
    f('04-001',['jardin-couleurs','fr-CH','Commune de Braiselande','Ouverture des jardins',
      'Two garden names in side-by-side pale cards; the names use different colors explained by a legend.',
      'Le statut de chaque jardin est-il associé à son nom sans devoir distinguer les couleurs ?'],n=>{
      n.add(n.para('legend','Vert : accès libre. Bordeaux : accès fermé.',48,663))
      n.art('a',48,505,239,100);n.art('b',308,505,239,100)
      n.add(n.tag('other','P',n.t('other','Jardin des buttes',62,555,{font:'B',color:'green'}),{actual:'Jardin des buttes : accès libre.'}))
      return status(n,'Jardin du dépôt',324,555,'burgundy','Jardin du dépôt : accès fermé.')
    }),
    f('06-004',['paving-shift','de-CH','Gemeinde Drahtmoos','Pflasterarbeiten am Kornsteg',
      'A work notice with a closure date and detour in separate cards.',
      'Identifiziert der XMP-Dokumenttitel diese Mitteilung, auch wenn sie nicht geöffnet ist?'],n=>
      title(n,['Der Kornsteg bleibt am 11. Juni gesperrt.','Die Arbeiten beginnen um 7 Uhr.'],['Umweg über den Hof.','Die Zufahrt bleibt frei.'],'Mitteilung',true)),
    f('06-004',['window-return','en-CH','Borough of Mossvelvet','Return borrowed event signs',
      'A single-column notice announcing a return window for event signage.',
      'Does the XMP document title identify this notice when viewed on its own?'],n=>
      title(n,['Return all borrowed event signs on Friday.','The stores window is open from 08:00 to 10:00.'],'Leave bent stakes with the desk attendant.','Untitled document',false)),
    f('11-007',['borrow-cart-language','fr-CH','Commune de Liserivage','Prêt des chariots',
      'A French notice with a separately labeled English instruction panel at the right.',
      'Does the language recorded for the instruction panel match the language of its sentences?'],n=>{
      n.add(n.para('intro',['Retirez les chariots devant','le dépôt. Le prêt est gratuit.'],48,652))
      n.art('translation',312,489,235,177)
      return language(n,['English instructions','Ask at the depot door.','Return the cart by noon.'],326,606,'en-CH','de-CH')
    }),
    f('11-007',['gate-night-language','de-CH','Gemeinde Kiesfeder','Zugang zum Nachtschalter',
      'A German introduction and a full-width French instruction panel below a divider.',
      'Passt die gespeicherte Sprache zum vollständigen Text im unteren Kasten?'],n=>{
      n.add(n.para('intro','Der Nachtschalter öffnet am ersten Freitag im Monat.',48,654))
      n.rule('midrule',48,600,547)
      n.art('translation',48,427,499,141)
      return language(n,['Consignes en français','Entrez par la cour intérieure.','Sonnez une fois et attendez la réponse.'],65,489,'fr-CH','en-CH')
    }),
  ]
}

function graphics(f) {
  function link(n,{x,y,w,label,graphic,description,alt,action,target}) {
    const fill='0.919 0.961 0.956 rg '+[x,y,w,70].join(' ')+' re f'
    const icon=picture(n,'button-icon',[fill,...graphic],[x+12,y+13,x+58,y+57],description)
    const text=n.t('button-label',label,x+68,y+31,{font:'B'})
    n.doc.annotations={jump:{subtype:'Link',rect:[x,y,x+w,y+70],contents:action,target}}
    n.add(n.tag('button','Link',[icon,text,'!jump'],{alt}))
    return [field('button','alt',action),'The link alternative conveys its target and the background cue.',
      'The link alternative only conveys the target and omits the background cue.',
      'The nested Figure retains its own alternative. Some tools expose that description separately; the question is what the link alternative itself conveys.']
  }
  function altInstead(n,id,segments,box,alt) {
    n.add(picture(n,id,segments,box,alt))
    return [{kind:'subtree',node:id,changes:{[id]:{alt:null,actual:alt}}},
      'A spatial graphic has a descriptive alternative.','The same graphical description is supplied as literal replacement text.',
      'Tool output may sound the same. Judge whether this graphic needs equivalence by description, not transcription.']
  }
  function group(n,coordsA,coordsB,first,second,whole) {
    const boxFor=p=>[Math.min(...p.map(v=>v[0]))-2,Math.min(...p.map(v=>v[1]))-2,
      Math.max(...p.map(v=>v[0]))+2,Math.max(...p.map(v=>v[1]))+2]
    for (const [id,coords,label] of [['stem',coordsA,first],['head',coordsB,second]])
      n.tag(id,'Span',n.p(id,path(coords,3),boxFor(coords),{text:label,candidate:true}))
    n.add(n.tag('symbol','Figure',['stem','head'],{alt:whole}))
    // The plots have a single arrow as subject; two independent Figures are the defect.
    return [{kind:'subtree',node:'symbol',changes:{symbol:{role:'Div',alt:null},
      stem:{role:'Figure',alt:first},head:{role:'Figure',alt:second}}},
      'The shaft and point are one figure: '+whole,'The shaft and point are exposed as two independent figures.',
      'A drawing can expose components when they have separate meaning. Neither stroke has a separate instruction here.']
  }
  const letters={
    S:['111','100','111','001','111'], T:['111','010','010','010','010'],
    O:['111','101','101','101','111'], P:['111','101','111','100','100'],
    Z:['111','001','010','100','111'], U:['101','101','101','101','111'],
  }
  function wordmark(n,word,alt,x,y,scale) {
    const pixels=[]
    for (const [i,char] of [...word].entries())
      for (const [r,row] of letters[char].entries())
        for (const [c,on] of [...row].entries())
          if (on==='1') pixels.push([x+(i*4+c)*scale,y+(4-r)*scale,scale,scale].join(' ')+' re f')
    n.add(picture(n,'sign',['0.105 0.153 0.184 rg '+pixels.join('\n')],
      [x,y,x+(word.length*4-1)*scale,y+5*scale],alt,{alt,actual:word}))
    return [field('sign','actual'),'The outlined letters have verbatim replacement text.',
      'Only the carrier description remains; it does not transcribe the outlined word.']
  }
  return [
    f('13-002',['hearing-loop-jump','en-CH','District of Plaitwell','Evening permit clinic',
      'A wide internal-link panel with an induction-loop cue drawn behind the link treatment.',
      'Does the link alternative itself convey both the destination and what the background cue communicates?'],n=>{
      n.add(n.para('intro','Use the clinic desk for applications that need an in-person check.',48,662))
      const result=link(n,{x:48,y:534,w:499,label:'Go to room and times',
        graphic:[path([[71,565],[68,575],[76,582],[91,582],[98,575],[92,566],[84,563],[83,554],[77,551]]),
          path([[91,558],[100,570]],2)],
        description:'An ear and diagonal stroke identify an induction loop.',alt:'Go to room and times. The clinic room has an induction loop.',
        action:'Go to room and times.',target:445})
      n.add(n.head('target','Room and times',48,424),n.para('target-detail','Room 2, Thursdays from 17:00 to 19:00.',48,389))
      return result
    }),
    f('13-002',['silent-step-free-jump','fr-CH','Commune de Foilargent','Vote au pavillon',
      'A right-column link card with a wheelchair-and-ramp pictogram behind the link treatment.',
      'Le texte de remplacement du lien donne-t-il la destination et le sens du pictogramme de fond ?'],n=>{
      n.add(n.para('intro',['Prenez votre carte de vote.','Le bureau ferme à midi.'],48,652))
      const result=link(n,{x:320,y:574,w:227,label:'Voir le chemin',
        graphic:[path([[334,591],[371,607]],2),
          '0.027 0.314 0.349 rg 350 622 6 6 re f',
          path([[352,620],[354,610],[363,610],[369,604]],2),
          path([[351,615],[345,613],[343,608],[346,603],[352,603],[356,607]],2)],
        description:'Le fauteuil roulant sur la rampe indique un chemin sans marches.',
        alt:'Voir le chemin jusqu’au pavillon. Cet accès est sans marches.',action:'Voir le chemin jusqu’au pavillon.',target:463})
      n.add(n.head('target','Chemin jusqu’au pavillon',48,442),
        n.para('target-detail','Depuis la cour, suivez les bornes jusqu’à la porte vitrée.',48,405))
      return result
    }),
    f('13-005',['barrier-gap','fr-CH','Commune de Lunechardon','Passage pendant les travaux',
      'A broad vector plan shows a staggered opening through two barriers.',
      'Le mécanisme de remplacement convient-il à la nature de ce plan ?'],n=>{
      n.add(n.para('intro','Le passage reste ouvert pendant les travaux.',48,652))
      n.art('plan-panel',48,456,499,146)
      const result=altInstead(n,'plan',[path([[84,557],[275,557]],5),path([[319,512],[510,512]],5),
        path([[265,489],[265,530],[302,530],[302,577]])],[78,483,516,584],
        'Depuis le bas, longez la première barrière, décalez-vous à droite dans le passage, puis continuez tout droit.')
      n.add(n.para('tail','Poussez les vélos à la main dans le passage.',48,408))
      return result
    }),
    f('13-005',['ladder-free-path','de-CH','Gemeinde Brückenflaum','Uferweg am Pumpenhaus',
      'A route sketch in the right column distinguishes an upper branch from a shorter path that ends at a ladder.',
      'Passt die Art der Textersetzung zur Funktion dieser Wegskizze?'],n=>{
      n.add(n.para('intro',['Der Weg am Ufer ist verlegt.','Bleiben Sie auf dem Kiesweg.'],48,639))
      const result=altInstead(n,'plan',[path([[331,513],[360,513],[391,565],[513,565]],4),
        path([[360,513],[476,513],[476,493]],2),path([[468,502],[484,502],[484,492],[468,492]])],
        [326,487,519,572],'Die obere Abzweigung führt weiter am Ufer. Der kurze untere Ast endet an einer Leiter.')
      n.add(n.para('tail','Der Zugang vom Hof bleibt geöffnet.',48,440))
      return result
    }),
    f('13-006',['ramp-direction-group','en-CH','Borough of Siltbloom','Ramp during market setup',
      'A single right arrow built from a shaft and point sits in a wide inset above the instructions.',
      'Are the strokes exposed as the right number of meaningful graphics?'],n=>{
      n.art('symbol-panel',48,490,499,154)
      n.add(n.para('intro','Follow the arrow to reach the temporary ramp.',48,673))
      const result=group(n,[[146,557],[381,557]],[[387,590],[421,557],[387,524]],
        'Horizontal line.','Open angle.','Right arrow: the temporary ramp is to the right.')
      n.add(n.para('tail','Keep the route clear of market crates.',48,448))
      return result
    }),
    f('13-006',['porte-fleche-groupe','fr-CH','Commune de Roséclat','Sortie du dépôt',
      'A two-stroke upward arrow is isolated in a right-hand card beside exit instructions.',
      'Les traits sont-ils regroupés selon l’information qu’ils transmettent ?'],n=>{
      n.add(n.para('intro',['Suivez la flèche vers la sortie.','Le portail latéral reste fermé.'],48,635))
      n.art('symbol-panel',320,456,227,209)
      return group(n,[[433,484],[433,586]],[[398,591],[433,627],[468,591]],
        'Trait vertical.','Angle ouvert.','Flèche vers le haut : continuez tout droit vers la sortie.')
    }),
    f('13-008',['barrier-wordmark','en-CH','Borough of Mothridge','Inspection gate sign',
      'A centered reproduction of a one-word stencil, below instructions about reporting signs.',
      'Can the outlined lettering be consumed as the same literal text shown on the page?'],n=>{
      n.add(n.para('intro','If you report a missing sign, copy the exact word from its face.',48,651))
      n.art('sign-panel',107,467,381,128)
      return wordmark(n,'STOP','A four-letter black stencil on a light panel.',215,503,11)
    }),
    f('13-008',['tor-wortmarke','de-CH','Gemeinde Funkenrain','Meldung am Seitentor',
      'A small outlined wordmark is reproduced in a side card next to reporting instructions.',
      'Ist die abgebildete Buchstabenfolge auch als wörtlicher Text verfügbar?'],n=>{
      n.add(n.para('intro',['Melden Sie, was auf dem Schild steht.','Geben Sie das Wort genau so an.'],48,638))
      n.art('sign-panel',328,481,219,174)
      return wordmark(n,'ZU','Eine zweibuchstabige schwarze Schablonenschrift.',389,532,12)
    }),
  ]
}

function structures(f) {
  function falseTable(n,copy,points) {
    const changes={panel:{role:'Table'}}
    const rows=copy.map((line,i)=>{
      const id='part'+i
      changes[id]={role:'TR'}
      changes[id+'-text']=i===0?{role:'TH',scope:'Column'}:{role:'TD'}
      const [x,y]=points[i]
      return n.tag(id,'Div',n.tag(id+'-text','P',n.t(id+'-text',line,x,y)))
    })
    n.add(n.tag('panel','Div',rows))
    return [{kind:'subtree',node:'panel',changes},'The passages remain narrative paragraphs.',
      'Narrative prose is exposed as a single-column data table with a column header.',
      null,['01-006','09-003']]
  }
  function formula(n,printed,spoken,x,y) {
    const math=n.tag('expression','Formula',n.t('expression',printed,x,y,{size:19,font:'B'}),{alt:spoken})
    n.add(n.tag('formula-line','P',math))
    return [role('expression','Span'),'The expression is a Formula with a spoken alternative.',
      'The same expression and its alternative sit on a generic inline span.']
  }
  function reference(n,{text,marker,source,x,y,rx,ry,sx,sy}) {
    const ref=n.tag('source-marker','Reference',n.t('source-marker',marker,rx,ry,{size:10,font:'B'}))
    n.add(n.tag('instruction','P',[n.t('instruction',text,x,y),ref]))
    n.add(n.para('source-entry',source,sx,sy,{size:11}))
    return [role('source-marker','Span'),'The keyed source citation is identified as a Reference.',
      'The keyed source citation is a generic span.',
      'A prose mention would not necessarily be a Reference. The printed marker here is a distinct pointer to the matching source entry.']
  }
  function printField(n,id,label,x,y,choice=false) {
    const tag=choice
      ? [n.p('box',path([[x-22,y-3],[x-22,y+10],[x-9,y+10],[x-9,y-3],[x-22,y-3]],1),
          [x-23,y-4,x-8,y+11],{candidate:true}),n.t(id,label,x,y,{font:'B'})]
      : n.t(id,label,x,y,{font:'B'})
    if(!choice) n.rule('write-rule',x,y-32,Math.min(x+259,535))
    n.add(n.tag(id,'Form',tag,{printField:{role:choice?'cb':'tv',desc:label,
      ...(choice?{checked:'off'}:{})}}))
    return [field(id,'printField'),'The identified paper field has PrintField semantics.',
      'The paper field keeps its Form role but loses the PrintField dictionary.']
  }
  function annotation(n,caption,x,y,body,ax,ay,after) {
    n.add(n.para('anchor',caption,x,y))
    n.doc.annotations={bubble:{subtype:'Text',rect:[ax,ay,ax+16,ay+16],contents:body}}
    n.add(n.tag('comment','Annot','!bubble',{alt:body}),after)
    return [{kind:'swap',parent:'document',nodes:['comment',after]},
      'The comment is reached after its anchor and before the next instruction.',
      'The comment is reached after the next instruction; painted text order is unchanged.',
      'Annotation exposure varies across viewers. This tests where the annotation appears in structure order, not the viewer’s popup behavior.',
      ['09-001']]
  }
  return [
    f('15-004',['single-column-prose','en-CH','Borough of Fescuewick','Evening service interruption',
      'Three text blocks in a single shaded column, with no printed rules between them.',
      'Does the structure reflect whether this content is running prose or tabular data?'],n=>{
      n.art('paper',48,405,499,263)
      return falseTable(n,[
        ['The evening counter will close early on Thursday.','Staff need the room to test the alarm.'],
        ['If a payment is due that evening, use the deposit slot.','The slot is on the outside wall beside the bell.'],
        ['Receipts will be ready on Friday morning.','Bring the copy of the receipt request from your envelope.'],
      ],[[63,624],[63,552],[63,480]])
    }),
    f('15-004',['bank-sperrung-prosa','de-CH','Gemeinde Faltweide','Sperrung am Uferbogen',
      'Sequential prose begins in the left column, continues at the upper right, then ends below both.',
      'Passt die Tag-Struktur zur Funktion der abgebildeten Textanordnung?'],n=>{
      n.rule('a',48,649,547)
      n.rule('b',48,530,547)
      return falseTable(n,[
        ['Das Geländer am Uferbogen','wird am Montag erneuert.'],
        ['Bis dahin bleibt der schmale','Abschnitt dahinter gesperrt.'],
        ['Der breite Weg auf der anderen Seite bleibt offen.'],
      ],[[48,612],[312,612],[48,492]])
    }),
    f('17-001',['watering-formula','en-CH','Borough of Tasselwren','Garden water allowance',
      'An equation in a full-width inset defines allowance, plot count and reserve.',
      'Does the structural role identify the displayed equation as the right kind of content?'],n=>{
      n.add(n.para('intro','Let A be the allowance, P the plot count and R the reserve.',48,655))
      n.art('equation-panel',48,526,499,77)
      const result=formula(n,'A = 5 * P + R','A equals five times P plus R.',65,557)
      n.add(n.para('tail','Record the result in litres on the request slip.',48,482))
      return result
    }),
    f('17-001',['caution-formule','fr-CH','Commune de Cuivrelac','Calcul de la caution',
      'Variable definitions appear at left and the mathematical expression stands alone in a right-hand card.',
      'Le rôle structurel identifie-t-il correctement l’expression du cadre ?'],n=>{
      n.add(n.para('intro',['C désigne la caution totale.','N est le nombre de clés.'],48,652))
      n.art('equation-panel',314,519,233,133)
      const result=formula(n,'C = 12 * N','C égale douze fois N.',333,579)
      n.add(n.para('tail','Reportez la somme au guichet avant le retrait.',48,468))
      return result
    }),
    f('19-002',['bylaw-citation','en-CH','Borough of Vellumdyke','Keys for public allotments',
      'A raised source marker follows a rule; the matching numbered source is in a ruled strip below.',
      'Does the structural role of the raised source marker reflect what that marker does?'],n=>{
      n.add(n.para('intro','Return the spare key in the marked envelope.',48,656))
      n.rule('source-rule',48,383,547)
      return reference(n,{text:'Do not make copies of communal keys.',marker:'[A]',source:'[A] Allotment rules, section 4: control of spare keys.',
        x:48,y:586,rx:260,ry:593,sx:48,sy:359})
    }),
    f('19-002',['source-depot','fr-CH','Commune de Soiefriche','Casiers du local partagé',
      'A bracketed citation in the main column points to a source entry in a side panel headed Source.',
      'Le rôle du repère entre crochets correspond-il à sa fonction dans le document ?'],n=>{
      n.art('source-panel',312,504,235,144)
      const result=reference(n,{text:'Videz le casier le dimanche.',marker:'[B]',
        source:['[B] Notice de gestion du local,','article 6 : vidage hebdomadaire.'],
        x:48,y:608,rx:202,ry:615,sx:327,sy:590})
      n.doc.nodes.document.kids.splice(-1,0,n.head('source','Source',327,624))
      n.add(n.para('tail','Déposez la clé dans la boîte du guichet.',48,436))
      return result
    }),
    f('24-001',['paper-amount-line','fr-CH','Commune de Fougécraie','Bordereau de restitution',
      'A paper-only refund slip with a labeled line for a handwritten amount.',
      'La ligne à remplir à la main dispose-t-elle des propriétés sémantiques appropriées ?'],n=>{
      n.add(n.para('intro','Remplissez ce bordereau à la main et joignez le reçu.',48,657))
      n.art('slip-panel',48,457,499,148)
      const result=printField(n,'amount','Montant à restituer (CHF)',63,563)
      n.add(n.para('tail','Déposez le tout dans la boîte du guichet.',48,397))
      return result
    }),
    f('24-001',['paper-opt-in','de-CH','Gemeinde Kammfunke','Abholzettel für Säcke',
      'A printed checkbox in the right-hand card is filled in by hand; there are no electronic form widgets.',
      'Ist das gedruckte Kästchen als passendes nicht interaktives Formularfeld beschrieben?'],n=>{
      n.add(n.para('intro',['Kreuzen Sie bei Bedarf an.','Geben Sie den Zettel ab.'],48,639))
      n.art('choice-panel',312,501,235,145)
      return printField(n,'choice','Ersatzsack gewünscht',353,577,true)
    }),
    f('28-001',['bin-anchored-comment','en-CH','Borough of Rufflefern','Return communal bins',
      'Two numbered instructions in one column, with a comment icon beside the first.',
      'Does the annotation occur where its visual anchor and subject would lead a reader to expect it?'],n=>{
      n.add(n.para('intro','Follow both steps before you leave the depot.',48,658))
      const after=n.para('next','2. Take the receipt from the desk.',48,494)
      return annotation(n,'1. Put the empty bin beside the ramp.',48,570,
        'For step 1: the bin must be empty so staff can lift it safely.',323,562,after)
    }),
    f('28-001',['commente-planche','fr-CH','Commune de Plisaurore','Retour des planches',
      'Two stepped cards; the upper-left collection card has a comment icon on its right edge.',
      'Le commentaire apparaît-il au bon moment par rapport à son point d’ancrage et à l’étape suivante ?'],n=>{
      n.art('card-a',48,528,249,117);n.art('card-b',308,438,239,118)
      const after=n.para('next',['2. Déposez le reçu','dans la boîte.'],324,513)
      return annotation(n,'1. Empilez les planches.',63,610,
        'Pour la première étape : utilisez la pile du milieu pour les planches humides.',264,603,after)
    }),
  ]
}

function controls(f) {
  const c=(condition,data,build)=>f(condition,data,n=>build(n),true)
  return [
    c('11-007',['borrowed-name','de-CH','Gemeinde Fadensand','Abendschalter im Pavillon',
      'An otherwise German notice uses an English proper name for a named building.',
      'Ist die Sprachauszeichnung für die gedruckte Gebäudebezeichnung angemessen?'],n=>{
      n.art('pavilion',48,518,499,108)
      n.add(n.para('name',['Der Abendschalter ist im Pavillon Blue Lantern.','Benutzen Sie dort den Eingang zum Hof.'],64,584))
      return [{kind:'control',node:'name'},'Blue Lantern is a proper name in German sentences; it does not require a separate language span.']
    }),
    c('15-004',['single-tariff-row','fr-CH','Commune de Meulebrume','Tarif du casier',
      'A ruled price card shows two labeled dimensions and just one data record.',
      'Cette grille a-t-elle la structure de données qui justifie son balisage ?'],n=>{
      n.art('head-bg',48,591,499,43)
      const cell=(id,txt,x,y,header)=>n.tag(id,header?'TH':'TD',n.t(id,txt,x,y,{font:header?'B':'R'}),
        header?{scope:'Column'}:{})
      const row1=n.tag('labels','TR',[cell('label-size','Format',64,608,true),cell('label-fee','Par visite',315,608,true)])
      const row2=n.tag('price','TR',[cell('size','Grand casier',64,564,false),cell('fee','CHF 3',315,564,false)])
      n.rule('base',48,545,547)
      n.add(n.tag('table','Table',[row1,row2]))
      return [{kind:'control',node:'table'},'A category and fee in aligned labeled columns form a table even with one data row.']
    }),
    c('17-001',['equals-in-label','en-CH','Borough of Glazehusk','Reading sack labels',
      'A bold typographic legend equates an abbreviation with a collection destination.',
      'Does the role of the prominent line reflect its function?'],n=>{
      n.add(n.para('intro','Look for the printed label shown here on replacement sacks.',48,657))
      n.art('label-panel',48,530,499,80)
      n.add(n.para('legend','GL = glass drop-off',65,560,{size:20,font:'B'}))
      n.add(n.para('tail','The letters are a label, not a weight or a size.',48,483))
      return [{kind:'control',node:'legend'},'The equals sign introduces the meaning of an abbreviation; there is no mathematical expression.']
    }),
    c('13-003',['map-followup','en-CH','District of Burdockveil','Temporary exit from the depot',
      'A line beneath a small route diagram gives a separate instruction for returning the desk key.',
      'Does the tag for the line below the drawing reflect its function?'],n=>{
      n.add(n.para('intro','The drawing shows the turn at the loading bay.',48,650))
      n.add(picture(n,'route',[path([[116,488],[116,552],[287,552]],4)], [112,483,292,557],
        'From the loading bay, go straight and turn right.'))
      n.add(n.para('tail','On your next visit, return the desk key at the gate.',98,450,{font:'B'}))
      return [{kind:'control',node:'tail'},'The line happens to be below the image but introduces an independent instruction.']
    }),
    c('24-001',['office-line','de-CH','Gemeinde Quarzbesen','Infoblatt zur Gebührenmarke',
      'A rule under a fixed heading resembles a blank field, but the page is an information sheet.',
      'Passt die Auszeichnung der gedruckten Linie zu ihrer Aufgabe?'],n=>{
      n.add(n.para('intro','Dieses Infoblatt ist nicht auszufüllen.',48,653))
      n.add(n.head('office','Auskunft',48,583))
      n.rule('underline',48,572,210)
      n.add(n.para('hours','Der Schalter ist am Dienstag von 8 bis 12 Uhr geöffnet.',48,543))
      return [{kind:'control',node:'office',blocks:['underline']},'The rule under the heading is decoration, not a writing field.']
    }),
    c('19-002',['front-of-word-brackets','fr-CH','Commune de Craiecluse','Repères sur les casiers',
      'A bracketed cabinet code is printed with a list of instructions; there is no matching source entry.',
      'Le rôle attribué au code entre crochets correspond-il à sa fonction ?'],n=>{
      n.add(n.para('intro','Trouvez le repère sur la porte de votre casier.',48,653))
      n.art('panel',48,519,499,85)
      n.add(n.para('code','[B] désigne le casier bas, à gauche du banc.',64,554,{font:'B'}))
      n.add(n.para('tail','Ne collez rien sur la porte du casier.',48,460))
      return [{kind:'control',node:'code'},'Brackets are part of the printed locker label, not the marker of a citation.']
    }),
  ]
}

export function waveTwoCases(notice) {
  const f=(...args)=>fixture(notice,...args)
  return [...notes(f),...pagination(f),...captions(f),earlyControl(f),...semantics(f),...meaning(f),...graphics(f),
    ...structures(f),...controls(f)]
}
