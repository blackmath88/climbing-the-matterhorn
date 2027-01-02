// Batch 4: Docs 11–14
// doc-11: French Cycling & Active Mobility Plan (fr-CH, inherited-gov-cms)
// doc-12: Italian Civil Protection Guide (it-CH, objstm-inherited-hybrid)
// doc-13: English Welcome Guide for New Residents (en-GB + de-CH, office-writer)
// doc-14: German Water Supply Regulation (de-CH, objstm-indesign)

export function getBatch4Docs() {
  const doc11 = {
    documentId: 'doc-11',
    profile: 'inherited-gov-cms',
    language: 'fr-CH',
    title: 'Plan directeur de la mobilité douce 2027–2032 – Ville de Talbruck',
    shortTitle: 'Plan mobilité douce 2027–2032',
    subtitle: 'Service de l’urbanisme et de la mobilité · Réseau cyclable, cheminements piétons et sécurisation des carrefours',
    authority: 'Ville de Talbruck · Service de la mobilité',
    docCode: 'MOB-2027-11',
    accentColor: [0.14, 0.42, 0.48],
    crestAlt: 'Armoiries de la Ville de Talbruck en bleu pétrole avec pont blanc et étoile dorée',
    mistakes: [
      {
        id: 'm11-role2',
        condition: '02-002',
        where: 'Le titre « 3. Stationnement vélos et intermodalité » utilise un tag personnalisé mappé de manière inappropriée vers P.',
        why: 'Le type non standard SectionHeadingBad est mappé vers P dans le RoleMap au lieu d’un niveau de titre H2.',
        readerImpact: 'Les lecteurs d’écran ne reconnaissent plus ce chapitre comme un titre de navigation.',
        acceptAlso: ['14-001', '01-006'],
      },
      {
        id: 'm11-ddt2',
        condition: '07-002',
        where: 'La préférence DisplayDocTitle dans ViewerPreferences est explicitement réglée sur false.',
        why: 'Le catalogue PDF demande au lecteur d’afficher le nom de fichier plutôt que le titre du document.',
        readerImpact: 'La barre de titre de la fenêtre affiche un nom aléatoire au lieu de « Plan directeur de la mobilité douce ».',
        acceptAlso: [],
      },
      {
        id: 'm11-list',
        condition: '09-005',
        where: 'Dans la liste des mesures prioritaires, le premier point est placé directement comme P sous L sans balise LI.',
        why: 'La structure de liste ne respecte pas la grammaire de la table 336 d’ISO 32000-1.',
        readerImpact: 'Les lecteurs d’écran comptent mal les éléments de la liste et perturbent la navigation.',
        acceptAlso: [],
      },
      {
        id: 'm11-fig',
        condition: '13-001',
        where: 'Le graphique d’évolution de la part modale du vélo est balisé comme P au lieu de Figure.',
        why: 'Un objet graphique porteur de sens n’est pas encapsulé dans une balise Figure.',
        readerImpact: 'Les personnes aveugles ne sont pas averties qu’un graphique statistique se trouve à cet endroit.',
        acceptAlso: ['01-006', '13-004'],
      },
      {
        id: 'm11-annot',
        condition: '28-004',
        where: 'L’annotation de remarque sur la consultation publique ne possède pas de clé Contents.',
        why: 'L’annotation FreeText est dépourvue de texte alternatif dans Contents et dans l’élément Annot parent.',
        readerImpact: 'Les utilisateurs de technologies d’assistance ne peuvent pas lire le contenu de cette note.',
        acceptAlso: [],
      },
    ],
    blocks: [
      {
        type: 'toc',
        title: 'Table des matières',
        items: [
          { title: '1. Vision stratégique et objectifs chiffrés 2032', targetId: 'd11-1' },
          { title: '2. Axes cyclables structurants et continuité', targetId: 'd11-2' },
          { title: '3. Stationnement vélos et intermodalité', targetId: 'd11-3' },
          { title: '4. Cheminements piétons et accessibilité universelle', targetId: 'd11-4' },
          { title: '5. Programme d’investissement et calendrier', targetId: 'd11-5' },
        ],
      },
      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd11-1', text: '1. Vision stratégique et objectifs chiffrés 2032' },
      {
        type: 'paragraph',
        text: 'Le Plan directeur de la mobilité douce fixe la feuille de route de la Ville de Talbruck pour rendre les déplacements à pied et à vélo sûrs, continus et attractifs dans tous les quartiers. D’ici 2032, la part modale du vélo dans les déplacements internes doit passer de 14 à 22 pour cent, tandis que la marche reste le premier mode de déplacement de proximité.',
        footnote: {
          mark: '¹',
          text: 'Données issues du microrecensement mobilité et transports du canton de Felsberg (édition 2025).',
        },
      },
      {
        type: 'chart',
        chartType: 'bar',
        mistakeId: 'm11-fig',
        height: 168,
        title: 'Évolution visée de la part modale du vélo à Talbruck (%)',
        unit: '% trajets',
        bars: [
          { label: '2018', value: 10, color: [0.46, 0.54, 0.60] },
          { label: '2022', value: 12, color: [0.28, 0.48, 0.56] },
          { label: '2026', value: 14, color: [0.14, 0.42, 0.48] },
          { label: '2029*', value: 18, color: [0.16, 0.50, 0.42] },
          { label: '2032*', value: 22, color: [0.12, 0.56, 0.34] },
        ],
        maxValue: 24,
        alt: 'Diagramme en barres montrant la progression de la part modale du vélo à Talbruck : 10% en 2018, 12% en 2022, 14% en 2026, objectif 18% en 2029 et 22% en 2032.',
        caption: 'Figure 1 : Part modale du vélo pour les trajets internes à la commune (2029* et 2032* : objectifs du plan directeur).',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd11-2', text: '2. Axes cyclables structurants et continuité' },
      {
        type: 'paragraph',
        text: 'Quatre liaisons cyclables directes relieront les quartiers périphériques au centre-ville et à la gare. Les pistes bidirectionnelles en site propre auront une largeur minimale de 2,80 mètres afin de permettre les dépassements en sécurité, y compris pour les vélos cargos et les remorques familiales.',
      },
      {
        type: 'list',
        ordered: false,
        mistakeId: 'm11-list',
        items: [
          'Axe Nord (2,9 km) : Gare – Birkenallee – Nordquartier – Oberfeld, mise en service prévue en 2028.',
          'Axe Est-Ouest (3,4 km) : Lindenhof – Rathausplatz – Mühlbachbrücke – Zone artisanale, réalisation 2027–2029.',
          'Axe Sud (2,1 km) : Gare – Hôpital régional – Parc Sonnenberg, avec bande cyclable montante sécurisée.',
          'Liaison scolaire inter-quartiers (1,8 km) : itinéraire apaisé en zone 30 reliant les trois écoles primaires.',
          'Sécurisation de douze carrefours prioritaires par des sas vélos avancés et un éclairage renforcé.',
        ],
      },

      { type: 'pageBreak' },
      {
        type: 'heading',
        level: 2,
        id: 'd11-3',
        mistakeId: 'm11-role2',
        text: '3. Stationnement vélos et intermodalité',
      },
      {
        type: 'paragraph',
        text: 'La nouvelle vélostation couverte Gare Sud offrira 480 places sécurisées sur deux niveaux, dont 40 emplacements surdimensionnés pour vélos cargos et tricycles adaptés, ainsi que des bornes de recharge alimentées par énergie solaire.',
      },
      {
        type: 'twoColumns',
        leftTitle: 'Gare et pôles d’échanges',
        leftText: 'Extension progressive de 320 à 800 places abritées autour de la gare d’ici 2030. Accès par carte régionale de transports publics et tarification mensuelle plafonnée à CHF 12.–.',
        rightTitle: 'Quartiers et bâtiments publics',
        rightText: 'Installation de 260 arceaux supplémentaires devant les écoles, la bibliothèque, la piscine Mühlbach et les commerces de proximité, avec contrôle d’entretien semestriel.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd11-4', text: '4. Cheminements piétons et accessibilité universelle' },
      {
        type: 'paragraph',
        text: 'Les trottoirs situés sur les itinéraires principaux vers les écoles, l’Hôpital régional et le centre pour aînés Lindenhof seront élargis à au moins 2,00 mètres et équipés d’abaissements de bordure normalisés (ressaut maximal de 3 cm avec bande podotactile).',
      },
      {
        type: 'annot',
        mistakeId: 'm11-annot',
        text: 'Consultation publique ouverte du 1er novembre au 15 décembre 2026 au Service de l’urbanisme.',
        contents: 'Avis : consultation publique ouverte du 1er novembre au 15 décembre 2026.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd11-5', text: '5. Programme d’investissement et calendrier' },
      {
        type: 'table',
        caption: 'Tableau 1 : Enveloppe financière estimée du Plan directeur mobilité douce 2027–2032 (en milliers de CHF)',
        headers: ['Mesure / Paquet', 'Période', 'Coût brut', 'Subv. canton/Conf.', 'Part nette Ville'],
        colWidths: [0.36, 0.16, 0.16, 0.16, 0.16],
        rightAlignCols: [2, 3, 4],
        hasRowHeaders: true,
        lastRowBold: true,
        rows: [
          ['Axes cyclables structurants (4 liaisons)', '2027–2031', '4’800', '1’920', '2’880'],
          ['Vélostation Gare Sud (480 places)', '2027–2028', '1’650', '660', '990'],
          ['Sécurisation de 12 carrefours', '2027–2030', '1’120', '336', '784'],
          ['Accessibilité piétonne et bancs publics', '2027–2032', '980', '245', '735'],
          ['Signalétique, compteurs et communication', '2027–2032', '250', '50', '200'],
          ['Total Plan directeur 2027–2032', '2027–2032', '8’800', '3’211', '5’589'],
        ],
      },
      {
        type: 'paragraph',
        text: 'Les cartes interactives des tracés proposés peuvent être consultées en ligne :',
        link: {
          label: 'https://stadt-talbruck.example/mobilite/plan-douce-2032',
          uri: 'https://stadt-talbruck.example/mobilite/plan-douce-2032',
          contents: 'Consulter les cartes du Plan directeur mobilité douce de la Ville de Talbruck',
        },
      },
    ],
  };

  const doc12 = {
    documentId: 'doc-12',
    profile: 'objstm-inherited-hybrid',
    language: 'it-CH',
    title: 'Guida alla protezione civile e comportamento in caso di emergenza – Città di Talbruck',
    shortTitle: 'Guida protezione civile Talbruck',
    subtitle: 'Ufficio sicurezza e protezione della popolazione · Allarme sirene, scorte d’emergenza e punti di incontro',
    authority: 'Città di Talbruck · Protezione civile',
    docCode: 'PC-2026-12',
    accentColor: [0.64, 0.30, 0.10],
    crestAlt: 'Stemma della Città di Talbruck in arancio scuro con ponte bianco e stella dorata',
    mistakes: [
      {
        id: 'm12-susp',
        condition: '01-007',
        where: 'Nel dizionario MarkInfo del catalogo del documento la chiave Suspects è impostata su true.',
        why: 'MarkInfo contiene /Suspects true, valore vietato in un file conforme a PDF/UA-1.',
        readerImpact: 'I lettori di schermo possono trattare la struttura dei tag come inaffidabile e ignorarla.',
        acceptAlso: [],
      },
      {
        id: 'm12-notitle',
        condition: '06-003',
        where: 'Il flusso di metadati XMP del documento non contiene l’elemento dc:title.',
        why: 'Manca la dichiarazione del titolo dc:title nei metadati XMP del catalogo.',
        readerImpact: 'Le tecnologie assistive e i gestori di documenti non dispongono del titolo nei metadati XMP.',
        acceptAlso: [],
      },
      {
        id: 'm12-nolang',
        condition: '11-001',
        where: 'Nel catalogo del documento manca la dichiarazione della lingua naturale (/Lang).',
        why: 'La lingua del testo nelle pagine non può essere determinata perché manca /Lang sul catalogo.',
        readerImpact: 'Il sintetizzatore vocale utilizza la lingua di sistema invece dell’italiano svizzero.',
        acceptAlso: ['11-006'],
      },
      {
        id: 'm12-list',
        condition: '16-001',
        where: 'Alla lista numerata dei comportamenti in caso di allarme generale manca l’attributo ListNumbering.',
        why: 'L’elemento L della lista ordinata non dichiara alcun attributo ListNumbering Decimal.',
        readerImpact: 'Gli ausili tecnici non comunicano che le cinque azioni vanno eseguite in sequenza.',
        acceptAlso: [],
      },
    ],
    blocks: [
      {
        type: 'toc',
        title: 'Indice della guida d’emergenza',
        items: [
          { title: '1. Significato dei segnali d’allarme delle sirene', targetId: 'd12-1' },
          { title: '2. Comportamento immediato in caso di allarme generale', targetId: 'd12-2' },
          { title: '3. Punti di incontro d’emergenza nei quartieri', targetId: 'd12-3' },
          { title: '4. Scorte domestiche consigliate per sette giorni', targetId: 'd12-4' },
          { title: '5. Numeri di emergenza e assistenza per persone vulnerabili', targetId: 'd12-5' },
        ],
      },
      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd12-1', text: '1. Significato dei segnali d’allarme delle sirene' },
      {
        type: 'paragraph',
        text: 'Sul territorio della Città di Talbruck sono installate otto sirene fisse collegate alla centrale d’allarme del Cantone di Felsberg. La prova annuale delle sirene si svolge il primo mercoledì di febbraio tra le 13.30 e le 16.00 e non richiede alcuna misura di protezione.',
        footnote: {
          mark: '¹',
          text: 'Le segnalazioni di emergenza vengono diffuse parallelamente tramite radio locale e l’applicazione cantonale di allerta.',
        },
      },
      {
        type: 'twoColumns',
        leftTitle: 'Allarme generale',
        leftText: 'Suono modulato regolare della durata di un minuto, ripetuto dopo una pausa di due minuti. Segnala un possibile pericolo per la popolazione (es. guasto chimico, black-out prolungato o forte maltempo).',
        rightTitle: 'Allarme acqua',
        rightText: 'Dodici suoni bassi e continui di 20 secondi ciascuno, intervallati da 10 secondi di pausa. Vale per la fascia lungo il fiume Mühlbach e impone di lasciare immediatamente la zona a rischio di piena.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd12-2', text: '2. Comportamento immediato in caso di allarme generale' },
      {
        type: 'paragraph',
        text: 'Se le sirene suonano al di fuori della prova annuale, seguite con calma le cinque istruzioni fondamentali nell’ordine indicato:',
      },
      {
        type: 'list',
        ordered: true,
        numbering: 'Decimal',
        mistakeId: 'm12-list',
        items: [
          'Rientrate immediatamente in un edificio chiuso e chiudete finestre, porte e impianti di ventilazione.',
          'Accendete la radio a batteria o consultate il canale ufficiale di emergenza del Cantone di Felsberg.',
          'Seguite scrupolosamente le istruzioni delle autorità e non bloccate le linee telefoniche di soccorso.',
          'Informate i vicini di casa, in particolare persone anziane, ipoudenti o con mobilità ridotta.',
          'Non abbandonate la zona protetta prima del segnale ufficiale di cessato allarme.',
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd12-3', text: '3. Punti di incontro d’emergenza nei quartieri' },
      {
        type: 'paragraph',
        text: 'In caso di interruzione prolungata della corrente elettrica o delle reti di comunicazione, la Città di Talbruck attiva entro due ore quattro punti di incontro d’emergenza (PIE) presidiati dalla Protezione civile, dotati di generatore autonomo, radio d’emergenza e distribuzione di acqua potabile.',
      },
      {
        type: 'table',
        caption: 'Tabella 1: Ubicazione e servizi dei quattro Punti di incontro d’emergenza a Talbruck',
        headers: ['Quartiere', 'Edificio PIE', 'Indirizzo', 'Accesso senza barriere'],
        colWidths: [0.22, 0.28, 0.28, 0.22],
        hasRowHeaders: true,
        rows: [
          ['Centro / Altstadt', 'Palestra comunale Rathaus', 'Rathausplatz 5', 'Ingresso Est con rampa'],
          ['Nordquartier', 'Scuola elementare Nord', 'Birkenallee 18', 'Piano terra senza gradini'],
          ['Oberfeld', 'Centro scolastico Oberfeld', 'Oberfeldstrasse 42', 'Ascensore con batteria'],
          ['Sonnenberg / Mühlbach', 'Palestra tripla Sonnenberg', 'Sonnenbergweg 10', 'Ingresso principale piano'],
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd12-4', text: '4. Scorte domestiche consigliate per sette giorni' },
      {
        type: 'paragraph',
        text: 'Ogni economia domestica dovrebbe disporre di riserve sufficienti per almeno una settimana, conservate in luogo fresco e asciutto e rinnovate periodicamente nel consumo quotidiano:',
      },
      {
        type: 'list',
        ordered: false,
        items: [
          'Acqua potabile: almeno 9 litri per persona (bottiglie chiuse da 1,5 litri).',
          'Alimenti non deperibili: pasta, riso, legumi in scatola, olio, pane croccante e cibo per lattanti o animali.',
          'Medicinali personali essenziali per almeno due settimane e piccola farmacia domestica.',
          'Torcia elettrica con batterie di ricambio, radio portatile a pile o dinamo e caricabatterie portatile.',
          'Copia dei documenti principali e piccola riserva di contanti in tagli ridotti.',
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd12-5', text: '5. Numeri di emergenza e assistenza per persone vulnerabili' },
      {
        type: 'paragraph',
        text: 'Le persone che dipendono da apparecchiature mediche elettriche o che necessitano di aiuto per l’evacuazione possono iscriversi volontariamente al registro protetto dell’Ufficio sicurezza. I dati sono utilizzati esclusivamente in caso di evento grave.',
      },
      {
        type: 'sideBox',
        icon: 'info',
        iconAlt: 'Simbolo informativo numeri di emergenza',
        title: 'Numeri di soccorso principali',
        text: 'Polizia: 117 · Pompieri: 118 · Ambulanza: 144 · Emergenza intossicazioni: 145 · Centrale comunale protezione civile Talbruck (in caso di crisi): 0800 555 0112 (numero fittizio).',
      },
      {
        type: 'paragraph',
        text: 'Maggiori dettagli e la mappa dei punti di incontro sono pubblicati sul portale comunale:',
        link: {
          label: 'https://stadt-talbruck.example/sicurezza/protezione-civile',
          uri: 'https://stadt-talbruck.example/sicurezza/protezione-civile',
          contents: 'Aprire la pagina della protezione civile della Città di Talbruck',
        },
      },
    ],
  };

  const doc13 = {
    documentId: 'doc-13',
    profile: 'office-writer',
    language: 'en-GB',
    title: 'Welcome Guide for New Residents – City of Talbruck',
    shortTitle: 'Welcome Guide – City of Talbruck',
    subtitle: 'Residents’ Office · Registration, taxes, healthcare, schools and local services · With German key terms',
    authority: 'City of Talbruck · Residents’ Office',
    docCode: 'RES-2026-13',
    accentColor: [0.14, 0.34, 0.50],
    crestAlt: 'Coat of arms of the City of Talbruck: blue shield with a white bridge and golden star',
    mistakes: [
      {
        id: 'm13-rmstd',
        condition: '02-004',
        where: 'The document RoleMap remaps the standard structure type P to Span.',
        why: 'A standard PDF structure type (/P) appears as a key in /RoleMap, which PDF/UA-1 strictly forbids.',
        readerImpact: 'Assistive tools may treat every paragraph in the document as an inline span rather than a block paragraph.',
        acceptAlso: [],
      },
      {
        id: 'm13-toc',
        condition: '09-006',
        where: 'The first entry in the Table of Contents is placed inside a P tag directly under TOC instead of TOCI.',
        why: 'The TOC structure violates ISO 32000-1 Table 333 by placing P directly under TOC.',
        readerImpact: 'Screen readers may fail to recognise the contents list properly when jumping to chapters.',
        acceptAlso: [],
      },
      {
        id: 'm13-h',
        condition: '14-001',
        where: 'The subheading «3.1 Health insurance and local doctors» is tagged as a plain paragraph P instead of H3.',
        why: 'Visually formatted heading text lacks a heading structure tag.',
        readerImpact: 'Keyboard and screen-reader users navigating by headings skip straight past the health insurance section.',
        acceptAlso: ['01-006'],
      },
      {
        id: 'm13-tabs',
        condition: '28-009',
        where: 'The page containing the Welcome Evening registration form has /Tabs set to /R instead of /S.',
        why: 'A page with form annotations declares row-based tab order (/R) instead of structure order (/S).',
        readerImpact: 'Tabbing through the form fields follows visual rows instead of the logical tag tree order.',
        acceptAlso: [],
      },
    ],
    blocks: [
      {
        type: 'toc',
        title: 'Contents',
        mistakeId: 'm13-toc',
        items: [
          { title: '1. Registering your arrival within 14 days', targetId: 'd13-1' },
          { title: '2. Housing, waste disposal and utilities', targetId: 'd13-2' },
          { title: '3. Healthcare, schools and childcare', targetId: 'd13-3' },
          { title: '4. Local transport, library and sports', targetId: 'd13-4' },
          { title: '5. Welcome Evening registration form', targetId: 'd13-5' },
        ],
      },
      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd13-1', text: '1. Registering your arrival within 14 days' },
      {
        type: 'paragraph',
        text: 'Welcome to Talbruck. Under the Registration Act of the Canton of Felsberg, all new residents must register at the Residents’ Office within 14 days of moving in. You can complete registration in person at Rathausplatz 1 or online via the municipal portal.',
        inlineSpan: {
          lang: 'de-CH',
          text: 'Amtliche Bezeichnung am Schalter: Einwohnerdienste Stadt Talbruck, Rathausplatz 1, Erdgeschoss.',
        },
      },
      {
        type: 'list',
        ordered: false,
        items: [
          'Valid passport or national identity card for every adult and child moving into the household.',
          'Signed rental contract or proof of property ownership.',
          'Residence permit (if already issued) or employment contract for foreign nationals.',
          'Proof of basic Swiss health insurance (may be submitted within three months of arrival).',
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd13-2', text: '2. Housing, waste disposal and utilities' },
      {
        type: 'paragraph',
        text: 'Electricity, drinking water and district heating are supplied by Werkbetriebe Talbruck. Household waste must be placed in official blue taxed bags sold at local supermarkets; glass, paper, cardboard, aluminium and green garden waste are collected free of charge.',
        footnote: {
          mark: '¹',
          text: 'Quiet hours across the municipality apply from 22:00 to 07:00 and all day on Sundays and public holidays.',
        },
      },
      {
        type: 'table',
        caption: 'Table 1: Key municipal offices, opening hours and contact points',
        headers: ['Municipal Office', 'Location', 'Opening Hours', 'Main Services'],
        colWidths: [0.25, 0.21, 0.24, 0.30],
        hasRowHeaders: true,
        rows: [
          ['Residents’ Office', 'Rathausplatz 1', 'Mon–Fri 08:00–12:00, Thu 14:00–18:00', 'Registration, IDs, certificates'],
          ['Tax Office', 'Rathausplatz 1', 'Mon–Fri 08:30–11:30', 'Tax returns, instalments'],
          ['Education Office', 'Schulweg 4', 'Mon–Thu 08:30–11:30', 'School enrolment, childcare'],
          ['Werkbetriebe', 'Mühlbachstr. 44', 'Tue–Fri 13:30–17:30, Sat 08:30–12:00', 'Utilities, recycling centre'],
          ['Public Library', 'Postplatz 7', 'Tue–Sat 10:00–18:00', 'Books, media, language cafés'],
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd13-3', text: '3. Healthcare, schools and childcare' },
      {
        type: 'heading',
        level: 3,
        mistakeId: 'm13-h',
        text: '3.1 Health insurance and local doctors',
      },
      {
        type: 'paragraph',
        text: 'Basic health insurance is mandatory for every resident in Switzerland and must be arranged within three months of taking up residence. Talbruck Regional Hospital on Sonnenbergstrasse provides 24-hour emergency care, while nine family medical practices serve the town’s neighbourhoods.',
      },
      {
        type: 'heading',
        level: 3,
        text: '3.2 Public schools and German support',
      },
      {
        type: 'paragraph',
        text: 'Public kindergarten and primary schools are free of charge and assigned by neighbourhood. Children who are new to German receive structured German-as-a-Second-Language lessons integrated into the weekly timetable.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd13-4', text: '4. Local transport, library and sports' },
      {
        type: 'paragraph',
        text: 'Talbruck’s electric bus lines 1 and 2 connect all neighbourhoods to the railway station every 7.5 to 15 minutes. InterRegio trains reach Felsberg in 18 minutes and Bern in 34 minutes. The public library offers free membership for children and holds regular multilingual conversation evenings.',
      },
      {
        type: 'sideBox',
        icon: 'calendar',
        iconAlt: 'Calendar icon for welcome evening',
        title: 'Annual New Residents’ Welcome Evening',
        text: 'Mayor Regula Keller-Bühler hosts a Welcome Evening twice a year (May and November) at the Community Hall. Meet local clubs, school principals and municipal staff over refreshments.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd13-5', text: '5. Welcome Evening registration form' },
      {
        type: 'paragraph',
        text: 'To reserve seats for the next New Residents’ Welcome Evening, complete the fields below and return this file to the Residents’ Office.',
      },
      {
        type: 'form',
        tabsMistakeId: 'm13-tabs',
        fields: [
          { type: 'text', name: 'full_name', label: 'Full name:', tooltip: 'Enter your first and last name' },
          { type: 'text', name: 'email_addr', label: 'Email address:', tooltip: 'Enter your email address for confirmation' },
          { type: 'text', name: 'guests_num', label: 'Number of attendees:', tooltip: 'Enter total number of adults and children attending' },
          { type: 'checkbox', name: 'need_interp', label: 'Request English summary:', tooltip: 'Tick if you would like printed English handouts at the event' },
        ],
      },
      {
        type: 'paragraph',
        text: 'Additional services for new residents are listed on our English portal:',
        link: {
          label: 'https://stadt-talbruck.example/en/new-residents',
          uri: 'https://stadt-talbruck.example/en/new-residents',
          contents: 'Open the City of Talbruck English portal for new residents',
        },
      },
    ],
  };

  const doc14 = {
    documentId: 'doc-14',
    profile: 'objstm-indesign',
    language: 'de-CH',
    title: 'Reglement über die Wasserversorgung der Stadt Talbruck (WVR)',
    shortTitle: 'Wasserversorgungsreglement (WVR)',
    subtitle: 'Amtliche Erlasssammlung SRS 751.1 · Beschlossen vom Gemeinderat am 19. März 2026 · In Kraft seit 1. Juli 2026',
    authority: 'Stadt Talbruck · Rechtsdienst & Werkbetriebe',
    docCode: 'SRS-751-14',
    accentColor: [0.08, 0.30, 0.46],
    crestAlt: 'Wappen der Stadt Talbruck in Wasserblau mit weisser Brücke und goldenem Stern',
    mistakes: [
      {
        id: 'm14-nest',
        condition: '09-002',
        where: 'Im Kapitel Gebühren ist die Anschlusstabelle semantisch unzulässig innerhalb der Überschrift H2 verschachtelt.',
        why: 'Das Table-Element ist im Strukturbaum ein Kind des vorhergehenden H2-Elements statt ein Geschwisterelement.',
        readerImpact: 'Screenreader behandeln die gesamte Gebührentabelle als Bestandteil der Kapitelüberschrift.',
        acceptAlso: [],
      },
      {
        id: 'm14-rowhdr',
        condition: '15-001',
        where: 'In der Tabelle der Wasserzähler-Grundgebühren ist die erste Zeilenüberschrift «Zähler DN 20» als TD statt TH getaggt.',
        why: 'Die Zeilenkopfzeile der ersten Datenzeile besitzt weder das Tag TH noch Scope Row.',
        readerImpact: 'Nutzerinnen und Nutzer verlieren beim Abfragen der Jahresgebühr den Bezug zur Zählergrösse.',
        acceptAlso: ['01-006'],
      },
      {
        id: 'm14-note',
        condition: '19-001',
        where: 'Die erste Fussnote zur Trinkwasserverordnung ist als Absatz P statt als Note ausgezeichnet.',
        why: 'Der Fussnotentext im Abschnitt Qualitätssicherung verwendet kein Note-Strukturelement.',
        readerImpact: 'Hilfsmittel unterscheiden die rechtliche Fussnote nicht vom laufenden Gesetzestext.',
        acceptAlso: ['01-006', '19-003'],
      },
      {
        id: 'm14-noteid',
        condition: '19-003',
        where: 'Der zweiten Fussnote zu den Übergangsbestimmungen fehlt der ID-Eintrag am Note-Tag.',
        why: 'Das Note-Element besitzt keinen verpflichtenden /ID-Schlüssel.',
        readerImpact: 'Programmatische Verweise zwischen Fussnotenzeichen und Anmerkungstext können nicht aufgelöst werden.',
        acceptAlso: [],
      },
    ],
    blocks: [
      {
        type: 'toc',
        title: 'Inhaltsübersicht des Reglements',
        items: [
          { title: 'I. Allgemeine Bestimmungen (Art. 1–4)', targetId: 'd14-1' },
          { title: 'II. Versorgungsanlagen und Leitungsnetz (Art. 5–9)', targetId: 'd14-2' },
          { title: 'III. Hausanschlüsse und Installationen (Art. 10–14)', targetId: 'd14-3' },
          { title: 'IV. Wasserabgabe, Qualität und Löschschutz (Art. 15–18)', targetId: 'd14-4' },
          { title: 'V. Finanzierung, Anschluss- und Grundgebühren (Art. 19–24)', targetId: 'd14-5' },
          { title: 'VI. Straf-, Rechtsmittel- und Schlussbestimmungen (Art. 25–28)', targetId: 'd14-6' },
        ],
      },
      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd14-1', text: 'I. Allgemeine Bestimmungen (Art. 1–4)' },
      {
        type: 'paragraph',
        text: 'Art. 1 Zweck und Geltungsbereich: Dieses Reglement ordnet die Planung, den Bau, den Betrieb, den Unterhalt und die Finanzierung der öffentlichen Wasserversorgung auf dem gesamten Gemeindegebiet der Stadt Talbruck. Die Wasserversorgung wird als eigenwirtschaftlicher Spezialfinanzierungsbetrieb der Werkbetriebe Talbruck geführt.',
      },
      {
        type: 'paragraph',
        text: 'Art. 2 Versorgungsauftrag: Die Werkbetriebe liefern in ihrem Versorgungsgebiet dauernd einwandfreies Trink- und Brauchwasser in ausreichender Menge und unter genügendem Druck sowie das erforderliche Löschwasser gemäss den Richtlinien des Schweizerischen Vereins des Gas- und Wasserfaches (SVGW).',
        footnote: {
          mark: '¹',
          noteMistakeId: 'm14-note',
          text: 'Massgebend ist die Verordnung des EDI über Trinkwasser sowie Wasser in öffentlich zugänglichen Bädern und Duschanlagen (TBDV, SR 817.022.11).',
        },
      },
      {
        type: 'paragraph',
        text: 'Art. 3 Rechtsverhältnis: Das Rechtsverhältnis zwischen den Werkbetrieben und den Grundeigentümerschaften sowie Wasserbezügerinnen ist öffentlich-rechtlicher Natur. Es entsteht mit dem Anschluss der Liegenschaft an das öffentliche Leitungsnetz oder mit dem Bezug von Bauwasser.',
      },
      {
        type: 'paragraph',
        text: 'Art. 4 Auskunftspflicht und Zutrittsrecht: Die Mitarbeitenden der Werkbetriebe erhalten nach Voranmeldung Zutritt zu allen Wasserzählern, Hausanschlussleitungen und Druckreduzierventilen, soweit dies für Kontrolle, Ablesung oder Störungsbehebung erforderlich ist.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd14-2', text: 'II. Versorgungsanlagen und Leitungsnetz (Art. 5–9)' },
      {
        type: 'paragraph',
        text: 'Art. 5 Öffentliche Anlagen: Die öffentlichen Anlagen umfassen die Quellfassungen Felsberg-Nord, das Grundwasserpumpwerk Mühlbach, die Reservoire Sonnenberg (2’400 m³) und Oberfeld (1’200 m³), die Transport- und Verteilleitungen sowie sämtliche öffentlichen Hydranten.',
      },
      {
        type: 'paragraph',
        text: 'Art. 6 Hydranten und Löschwasser: Die öffentlichen Hydranten stehen der Feuerwehr im Brandfall und für Übungen uneingeschränkt zur Verfügung. Jede andere Wasserentnahme ab Hydranten bedarf einer vorgängigen schriftlichen Bewilligung der Werkbetriebe und der Verwendung eines geeichten Standrohrzählers.',
      },
      {
        type: 'paragraph',
        text: 'Art. 7 Schutzzonen: Die Grundeigentümerschaften in den rechtskräftigen Grundwasserschutzzonen S1, S2 und S3 haben die entsprechenden Nutzungsbeschränkungen einzuhalten. Die Werkbetriebe überwachen die Einhaltung in Zusammenarbeit mit dem kantonalen Amt für Umwelt.',
      },
      {
        type: 'chart',
        chartType: 'bar',
        height: 162,
        title: 'Wasserabgabe nach Verbrauchergruppen 2026 (in Tausend m³)',
        unit: 'Tausend m³',
        bars: [
          { label: 'Haushalte', value: 890, color: [0.08, 0.30, 0.46] },
          { label: 'Gewerbe', value: 310, color: [0.16, 0.44, 0.56] },
          { label: 'Öffentl.', value: 125, color: [0.24, 0.52, 0.46] },
          { label: 'Netzverl.', value: 65, color: [0.56, 0.60, 0.66] },
        ],
        maxValue: 1000,
        alt: 'Balkendiagramm der Wasserabgabe 2026: Haushalte 890 Tausend Kubikmeter, Gewerbe 310, Öffentliche Gebäude 125 und Netzverluste 65 Tausend Kubikmeter.',
        caption: 'Abbildung 1: Verteilung der gesamten Trinkwasserabgabe 2026 (1,39 Mio. m³) im Versorgungsgebiet Talbruck.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd14-3', text: 'III. Hausanschlüsse und Installationen (Art. 10–14)' },
      {
        type: 'paragraph',
        text: 'Art. 10 Bewilligungspflicht: Erstellung, Änderung und Erweiterung von Hausanschlussleitungen sowie von grösseren Hausinstallationen (wie Regenwassernutzungsanlagen oder Feuerlöschanlagen) bedürfen einer schriftlichen Bewilligung der Werkbetriebe.',
      },
      {
        type: 'paragraph',
        text: 'Art. 11 Eigentum und Unterhalt: Die Hausanschlussleitung von der öffentlichen Hauptleitung bis zum Gebäude steht im Eigentum der Grundeigentümerschaft. Unterhalt, Reparatur und Ersatz gehen zu Lasten der Eigentümerschaft und dürfen nur durch konzessionierte Sanitärbetriebe ausgeführt werden.',
      },
      {
        type: 'paragraph',
        text: 'Art. 12 Wasserzähler: Die Werkbetriebe liefern, montieren und eichen den Hauptwasserzähler auf eigene Kosten. Der Zähler bleibt Eigentum der Werkbetriebe und muss frostsicher und jederzeit leicht zugänglich platziert sein.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd14-4', text: 'IV. Wasserabgabe, Qualität und Löschschutz (Art. 15–18)' },
      {
        type: 'paragraph',
        text: 'Art. 15 Qualitätskontrolle: Die Werkbetriebe lassen das Trinkwasser monatlich durch ein akkreditiertes Labor mikrobiologisch und chemisch untersuchen und veröffentlichen die jährliche Wasserqualität (Härtegrad 24,5 °fH) im Amtsblatt und auf der städtischen Website.',
      },
      {
        type: 'paragraph',
        text: 'Art. 16 Betriebsunterbrüche: Bei Leitungsbrüchen, Unterhaltsarbeiten oder ausserordentlicher Trockenheit können die Werkbetriebe die Wasserabgabe vorübergehend einschränken oder unterbrechen. Voraussehbare Unterbrüche werden mindestens 24 Stunden vorher angekündigt.',
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd14-5', text: 'V. Finanzierung, Anschluss- und Grundgebühren (Art. 19–24)' },
      {
        type: 'table',
        mistakeId: 'm14-nest',
        caption: 'Tabelle 1: Einmalige Anschlussgebühren nach Belastungswerten (LU gemäss SVGW W3)',
        headers: ['Gebäudekategorie', 'Bemessungsgrundlage', 'Ansatz exkl. MwSt.'],
        colWidths: [0.36, 0.36, 0.28],
        rightAlignCols: [2],
        hasRowHeaders: true,
        rows: [
          ['Wohnbauten (Neu- und Umbau)', 'Pro Belastungswert (LU)', 'CHF 210.–'],
          ['Gewerbe- und Industriebauten', 'Pro Belastungswert (LU)', 'CHF 195.–'],
          ['Sprinkler- und Löschanlagen', 'Pauschale pro Anschluss DN 80+', 'CHF 3’400.–'],
          ['Provisorischer Bauwasseranschluss', 'Pauschale bis 12 Monate', 'CHF 420.–'],
        ],
      },
      {
        type: 'paragraph',
        text: 'Art. 21 Wiederkehrende Gebühren: Die jährlichen Betriebs- und Unterhaltskosten werden durch eine zählerabhängige Grundgebühr sowie eine Verbrauchsgebühr von CHF 1.85 pro Kubikmeter bezogenes Trinkwasser (zuzüglich 2,6% MwSt.) gedeckt.',
      },
      {
        type: 'table',
        mistakeId: 'm14-rowhdr',
        caption: 'Tabelle 2: Jährliche Grundgebühren nach Nennweite des Hauptwasserzählers',
        headers: ['Zählergrösse', 'Typischer Einsatzbereich', 'Grundgebühr / Jahr'],
        colWidths: [0.28, 0.46, 0.26],
        rightAlignCols: [2],
        hasRowHeaders: true,
        rows: [
          ['Zähler DN 20', 'Einfamilienhaus, Kleinwohnung', 'CHF 120.–'],
          ['Zähler DN 25', 'Zwei- bis Dreifamilienhaus', 'CHF 180.–'],
          ['Zähler DN 32', 'Mehrfamilienhaus bis 12 Wohnungen', 'CHF 290.–'],
          ['Zähler DN 40', 'Grössere Wohnüberbauung, Gewerbe', 'CHF 440.–'],
          ['Zähler DN 50+', 'Industriebetrieb, Spital, Schulanlage', 'CHF 680.–'],
        ],
      },

      { type: 'pageBreak' },
      { type: 'heading', level: 2, id: 'd14-6', text: 'VI. Straf-, Rechtsmittel- und Schlussbestimmungen (Art. 25–28)' },
      {
        type: 'paragraph',
        text: 'Art. 25 Widerhandlungen: Zuwiderhandlungen gegen dieses Reglement, insbesondere unbewilligte Wasserentnahmen oder Beschädigungen von Messeinrichtungen, werden vom Stadtrat mit Busse bis CHF 5’000 bestraft; strafrechtliche Verfolgung bleibt vorbehalten.',
      },
      {
        type: 'paragraph',
        text: 'Art. 26 Rechtsmittel: Gegen Verfügungen der Werkbetriebe kann innert 30 Tagen schriftlich und begründet Einsprache beim Stadtrat Talbruck erhoben werden. Entscheide des Stadtrats unterliegen der Beschwerde an das Verwaltungsgericht des Kantons Felsberg.',
        footnote: {
          mark: '²',
          noteMistakeId: 'm14-noteid',
          text: 'Mit Inkrafttreten dieses Reglements wird das Wasserreglement vom 11. Juni 2008 (SRS 751.1 alt) aufgehoben.',
        },
      },
      {
        type: 'paragraph',
        text: 'Die aktuelle Wasserqualitätsanalyse und das Meldeformular für Zählerablesungen sind online verfügbar:',
        link: {
          label: 'https://stadt-talbruck.example/werkbetriebe/wasserreglement',
          uri: 'https://stadt-talbruck.example/werkbetriebe/wasserreglement',
          contents: 'Wasserversorgungsreglement und Trinkwasseranalyse der Stadt Talbruck öffnen',
        },
      },
    ],
  };

  return [doc11, doc12, doc13, doc14];
}
