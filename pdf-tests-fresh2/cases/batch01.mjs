// Batch 1: Conditions 02-003, 02-004, 06-002 (3 conditions x 5 files = 15 files)

import { UADocument, buildXmpPacket } from '../lib/doc.mjs';
import { name, stream, pdfString } from '../lib/pdf.mjs';
import {
  makeId,
  makeKeyEntry,
  addRichMunicipalReportDE,
  addRichConservatoryGuideFR,
  addRichFerryTariffIT,
  addRichLabReportEN,
} from '../lib/helpers.mjs';

export function buildBatch01() {
  const results = [];

  // =========================================================================
  // 02-003: A circular mapping exists (RoleMap)
  // Already used: three unused tags in a circle, two used tags in a circle
  // =========================================================================
  {
    const pairA = makeId('02-003-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `02-003-A-${mode}`;
      const doc = new UADocument({
        title: 'Forstbulletin Gemeinde Tannwil 2026',
        lang: 'de-CH',
        author: 'Forstamt Tannwil',
        footerPrefix: 'Seite',
        seed,
        useObjectStreams: true,
        useIndirectDicts: true,
      });
      doc.roleMap = {
        AbsatzNotiz: isFail ? 'AbsatzNotiz' : 'P',
      };
      addRichMunicipalReportDE(doc, { town: 'Tannwil', year: '2026', extraPages: 1 });
      doc.addParagraph(
        'Hinweis des Forstamts: Sturmholz entlang des Bachwegs wird bis Ende März vollständig geräumt.',
        { tag: 'AbsatzNotiz' }
      );
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '02-003',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Single custom tag self-loop in indirect RoleMap (AbsatzNotiz -> AbsatzNotiz)'
            : 'Custom tag in indirect RoleMap maps directly to standard type P (AbsatzNotiz -> P)',
          page: null,
          where: 'StructTreeRoot /RoleMap /AbsatzNotiz',
          why: isFail
            ? 'The RoleMap entry maps AbsatzNotiz to itself, forming a circular mapping of length one.'
            : 'The RoleMap entry maps AbsatzNotiz directly to the standard structure type P without any cycle.',
          evidenceNeeded: 'file',
          samePixels: true,
          alsoTriggers: isFail ? ['02-001'] : [],
        }),
      });
    }

    const pairB = makeId('02-003-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `02-003-B-${mode}`;
      const doc = new UADocument({
        title: 'Guide saisonnier du Conservatoire botanique de Valclair',
        lang: 'fr-CH',
        author: 'Conservatoire botanique de Valclair',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
        useNumberTreeKids: true,
      });
      doc.roleMap = {
        Encadre: 'CadreNote',
        CadreNote: 'NoteMarge',
        NoteMarge: 'BlocInfo',
        BlocInfo: isFail ? 'CadreNote' : 'Div',
      };
      addRichConservatoryGuideFR(doc, { place: 'Valclair', year: '2026', pages: 3 });
      const enc = doc.createStructElem('Encadre', doc.docElemRef);
      doc.docChildren.push(enc.ref);
      doc.addParagraph(
        'Accès en transports publics : bus régional ligne 14 depuis la gare de Valclair, arrêt Serres.',
        { parent: enc }
      );
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '02-003',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Entry stem leading into a 3-tag RoleMap cycle (Encadre -> CadreNote -> NoteMarge -> BlocInfo -> CadreNote)'
            : 'Same 4-step RoleMap chain terminating cleanly at standard type Div (BlocInfo -> Div)',
          page: null,
          where: 'StructTreeRoot /RoleMap /BlocInfo',
          why: isFail
            ? 'Following Encadre through RoleMap enters a closed cycle among CadreNote, NoteMarge, and BlocInfo.'
            : 'Following Encadre through RoleMap terminates cleanly at the standard structure type Div.',
          evidenceNeeded: 'file',
          samePixels: true,
          alsoTriggers: isFail ? ['02-001'] : [],
        }),
      });
    }

    // Extra suspicious-looking correct file: 5-step acyclic chain + converging branch
    {
      const seed = '02-003-extra';
      const doc = new UADocument({
        title: 'Tariffario e orari di navigazione — Lago di Verbania Nord 2026',
        lang: 'it-CH',
        author: 'Società di Navigazione',
        footerPrefix: 'Pagina',
        seed,
        useInheritedResources: true,
      });
      doc.roleMap = {
        NotaTariffa: 'NotaBreve',
        NotaBreve: 'NotaGenerale',
        AvvisoPorto: 'NotaGenerale',
        NotaGenerale: 'BloccoTesto',
        BloccoTesto: 'TestoBase',
        TestoBase: 'P',
      };
      addRichFerryTariffIT(doc, { lake: 'Lago di Verbania Nord', year: '2026', pages: 2 });
      doc.addParagraph('Le corse serali del venerdì sono garantite anche in caso di pioggia moderata.', { tag: 'NotaTariffa' });
      doc.addParagraph('In caso di vento forte gli scali secondari possono essere sospesi senza preavviso.', { tag: 'AvvisoPorto' });
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '02-003',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Long 5-step acyclic RoleMap chain with two custom tags converging on a shared intermediate tag (DAG, no cycle)',
          page: null,
          where: 'StructTreeRoot /RoleMap',
          why: 'Although the RoleMap forms a deep converging graph, every chain is acyclic and terminates at standard type P.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 02-004: One or more standard types are remapped.
  // Already used: P remapped, unused standard type remapped
  // =========================================================================
  {
    const pairA = makeId('02-004-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `02-004-A-${mode}`;
      const doc = new UADocument({
        title: 'Alderbrook River Basin Water Quality Summary 2026',
        lang: 'en-GB',
        author: 'Alderbrook Monitoring Office',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
        useIndirectDicts: true,
      });
      doc.roleMap = isFail
        ? { LabNote: 'P', Span: 'P' }
        : { LabNote: 'P' };
      addRichLabReportEN(doc, { station: 'Alderbrook', year: '2026', pages: 2 });
      doc.addParagraph('Quality assurance blanks stayed below detection limits across all twelve monthly runs.', { tag: 'LabNote' });
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '02-004',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Actively used standard inline type Span remapped to P in indirect RoleMap'
            : 'Indirect RoleMap maps only custom tag LabNote to P without remapping Span',
          page: null,
          where: 'StructTreeRoot /RoleMap /Span',
          why: isFail
            ? 'The standard structure type Span is remapped to P in RoleMap, which PDF/UA-1 forbids.'
            : 'Only the non-standard tag LabNote appears as a key in RoleMap, leaving all standard types unmapped.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('02-004-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `02-004-B-${mode}`;
      const doc = new UADocument({
        title: 'Tariffario e cenni storici — Navigazione Lago di Bellavista 2026',
        lang: 'it-CH',
        author: 'Società di Navigazione Bellavista',
        footerPrefix: 'Pagina',
        seed,
        useMCR: true,
        useInheritedResources: true,
      });
      doc.roleMap = isFail
        ? { Citazione: 'BlockQuote', BlockQuote: 'P' }
        : { Citazione: 'BlockQuote' };
      addRichFerryTariffIT(doc, { lake: 'Lago di Bellavista', year: '2026', pages: 2 });
      const bq = doc.createStructElem('BlockQuote', doc.docElemRef);
      doc.docChildren.push(bq.ref);
      doc.addParagraph(
        '«La navigazione regolare ha trasformato i collegamenti tra i borghi rivieraschi fin dal 1894.»',
        { parent: bq }
      );
      doc.addParagraph('Estratto dagli archivi comunali di Bellavista, fascicolo 12.', { tag: 'Citazione' });
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '02-004',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'Actively used standard grouping type BlockQuote remapped to P in RoleMap'
            : 'RoleMap maps custom tag Citazione to BlockQuote without remapping BlockQuote itself',
          page: null,
          where: 'StructTreeRoot /RoleMap /BlockQuote',
          why: isFail
            ? 'The standard structure type BlockQuote is remapped to P in RoleMap.'
            : 'The RoleMap maps only the custom tag Citazione to BlockQuote and does not remap any standard type.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: case-variant / prefix-similar custom tags
    {
      const seed = '02-004-extra';
      const doc = new UADocument({
        title: 'Konzertprogramm Kammerchor Lindenberg 2026',
        lang: 'de-CH',
        author: 'Kammerchor Lindenberg',
        footerPrefix: 'Seite',
        seed,
        useNumberTreeKids: true,
      });
      doc.roleMap = {
        p_einleitung: 'P',
        H2_Abschnitt: 'H2',
        SpanHinweis: 'Span',
        FigureGrafik: 'Figure',
      };
      addRichMunicipalReportDE(doc, { town: 'Lindenberg', year: '2026', extraPages: 1 });
      doc.addParagraph('Vorverkauf ab 1. September an der Gemeindekanzlei Lindenberg.', { tag: 'p_einleitung' });
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '02-004',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Non-standard tags whose names resemble standard types by prefix or lowercase (p_einleitung, H2_Abschnitt, SpanHinweis, FigureGrafik)',
          page: null,
          where: 'StructTreeRoot /RoleMap',
          why: 'All RoleMap keys are distinct non-standard names mapped to standard structure types, so no standard type is remapped.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  // =========================================================================
  // 06-002: XMP metadata stream in the Catalog dictionary does not include
  //         the PDF/UA identifier.
  // Already used: wrong namespace, identifier left out
  // =========================================================================
  {
    const pairA = makeId('06-002-pairA');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `06-002-A-${mode}`;
      const doc = new UADocument({
        title: 'Rapport annuel de la Coopérative fruitière de Montjoux 2026',
        lang: 'fr-CH',
        author: 'Coopérative fruitière de Montjoux',
        footerPrefix: 'Page',
        seed,
        useObjectStreams: true,
        useInheritedResources: true,
      });
      doc.xmpOptions = {
        pdfuaPart: isFail ? 2 : 1,
      };
      addRichConservatoryGuideFR(doc, { place: 'Montjoux', year: '2026', pages: 2 });
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '06-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairA,
          mechanism: isFail
            ? 'Catalog XMP has pdfuaid namespace but sets pdfuaid:part to 2 instead of 1'
            : 'Catalog XMP sets pdfuaid:part to 1 in the http://www.aiim.org/pdfua/ns/id/ namespace',
          page: null,
          where: 'Catalog /Metadata XMP pdfuaid:part',
          why: isFail
            ? 'The Catalog XMP declares pdfuaid:part as 2 rather than the PDF/UA-1 identifier value 1.'
            : 'The Catalog XMP declares pdfuaid:part as 1 in the required PDF/UA identifier namespace.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    const pairB = makeId('06-002-pairB');
    for (const mode of ['fail', 'pass']) {
      const isFail = mode === 'fail';
      const seed = `06-002-B-${mode}`;
      const doc = new UADocument({
        title: 'Neuerwerbungsliste Regionalbibliothek Brückenau 2026',
        lang: 'de-CH',
        author: 'Regionalbibliothek Brückenau',
        footerPrefix: 'Seite',
        seed,
        useNumberTreeKids: true,
        useIndirectDicts: true,
        hooks: {
          mutatePage: (pg, pageDict, d) => {
            if (pg.index === 0) {
              const pageXmp = buildXmpPacket({
                title: d.title,
                lang: d.lang,
                author: d.author,
                date: d.date,
                includePdfuaId: isFail,
              });
              pageDict.Metadata = d.writer.add(stream({
                Type: name('Metadata'),
                Subtype: name('XML'),
              }, Buffer.from(pageXmp, 'utf8'), false));
            }
          },
        },
      });
      doc.xmpOptions = {
        includePdfuaId: !isFail,
      };
      addRichMunicipalReportDE(doc, { town: 'Brückenau', year: '2026', extraPages: 2 });
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '06-002',
          expected: isFail ? 'fail' : 'pass',
          control: !isFail,
          pairId: pairB,
          mechanism: isFail
            ? 'pdfuaid:part=1 placed in Page 1 /Metadata stream while omitted from Catalog /Metadata'
            : 'pdfuaid:part=1 placed in Catalog /Metadata while Page 1 /Metadata carries only Dublin Core metadata',
          page: null,
          where: 'Catalog /Metadata vs Page 1 /Metadata',
          why: isFail
            ? 'The PDF/UA-1 identifier appears only in Page 1 Metadata and is absent from the Catalog Metadata stream.'
            : 'The PDF/UA-1 identifier is present in the Catalog Metadata stream as required.',
          evidenceNeeded: 'file',
          samePixels: true,
        }),
      });
    }

    // Extra suspicious-looking correct file: custom prefix + RDF attribute form ua:part="1"
    {
      const seed = '06-002-extra';
      const doc = new UADocument({
        title: 'Northport Harbour Ferry Maintenance Schedule 2026',
        lang: 'en-GB',
        author: 'Northport Harbour Authority',
        footerPrefix: 'Page',
        seed,
        useMCR: true,
        hooks: {
          customXmp: (d) => `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
    xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/">
    <rdf:Description rdf:about=""
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:xmp="http://ns.adobe.com/xap/1.0/"
      xmlns:pdf="http://ns.adobe.com/pdf/1.3/"
      pdfuaid:part="1">
      <dc:format>application/pdf</dc:format>
      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${d.title}</rdf:li></rdf:Alt></dc:title>
      <dc:creator><rdf:Seq><rdf:li>${d.author}</rdf:li></rdf:Seq></dc:creator>
      <dc:language><rdf:Bag><rdf:li>${d.lang}</rdf:li></rdf:Bag></dc:language>
      <xmp:CreateDate>${d.date}</xmp:CreateDate>
      <xmp:ModifyDate>${d.date}</xmp:ModifyDate>
      <pdf:Producer>Typesetter 1.0</pdf:Producer>
    </rdf:Description>
    <rdf:Description rdf:about=""
      xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/"
      xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#"
      xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#">
      <pdfaExtension:schemas>
        <rdf:Bag>
          <rdf:li rdf:parseType="Resource">
            <pdfaSchema:schema>PDF/UA Universal Accessibility Schema</pdfaSchema:schema>
            <pdfaSchema:namespaceURI>http://www.aiim.org/pdfua/ns/id/</pdfaSchema:namespaceURI>
            <pdfaSchema:prefix>pdfuaid</pdfaSchema:prefix>
            <pdfaSchema:property>
              <rdf:Seq>
                <rdf:li rdf:parseType="Resource">
                  <pdfaProperty:name>part</pdfaProperty:name>
                  <pdfaProperty:valueType>Integer</pdfaProperty:valueType>
                  <pdfaProperty:category>internal</pdfaProperty:category>
                  <pdfaProperty:description>Part of ISO 14289 standard</pdfaProperty:description>
                </rdf:li>
              </rdf:Seq>
            </pdfaSchema:property>
          </rdf:li>
        </rdf:Bag>
      </pdfaExtension:schemas>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`,
        },
      });
      addRichLabReportEN(doc, { station: 'Northport', year: '2026', pages: 2 });
      results.push({
        buffer: doc.build(),
        entry: makeKeyEntry({
          seed,
          condition: '06-002',
          expected: 'pass',
          control: true,
          pairId: null,
          mechanism: 'Valid PDF/UA-1 identifier expressed as RDF attribute pdfuaid:part="1" with xmlns:pdfuaid declared on rdf:RDF',
          page: null,
          where: 'Catalog /Metadata XMP rdf:Description/@pdfuaid:part',
          why: 'In RDF/XML, pdfuaid:part="1" on rdf:Description with xmlns:pdfuaid declared on rdf:RDF is a valid PDF/UA-1 identifier.',
          evidenceNeeded: 'file',
          samePixels: null,
        }),
      });
    }
  }

  return results;
}
