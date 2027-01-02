// Municipal PDF/UA-1 document layout engine & pixel-identical twin generator
import zlib from 'node:zlib';
import { PdfDocumentWriter, PROFILES, buildXmpPacket, pdfStr, pdfName } from './pdf-writer.mjs';
import { drawBarChart, drawLineChart, drawHorizontalStackedBar, drawMunicipalCrest, drawIcon } from './charts.mjs';

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN_L = 54;
const MARGIN_R = 54;
const MARGIN_T = 66;
const MARGIN_B = 64;
const CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R;

function fmt(n) {
  return Number(n).toFixed(2).replace(/\.00$/, '');
}

function roundBox(b) {
  return b.map((v) => Math.round(v * 10) / 10);
}

const PAGE_LABELS = {
  'de-CH': (p, t) => `Seite ${p} von ${t}`,
  'fr-CH': (p, t) => `Page ${p} sur ${t}`,
  'it-CH': (p, t) => `Pagina ${p} di ${t}`,
  'en-GB': (p, t) => `Page ${p} of ${t}`,
};

export function renderDocumentTwin({ docSpec, fonts, applyMistakes, seed }) {
  const profile = PROFILES[docSpec.profile];
  const writer = new PdfDocumentWriter({ profileName: docSpec.profile, seed });

  const mistakesById = new Map();
  if (applyMistakes && docSpec.mistakes) {
    for (const m of docSpec.mistakes) {
      mistakesById.set(m.id, m);
    }
  }
  const hasMistake = (id) => mistakesById.has(id);
  const recordedMistakes = []; // { ...m, page, box }
  const recordMistake = (id, pageNum, box) => {
    const m = mistakesById.get(id);
    if (!m) return;
    recordedMistakes.push({
      condition: m.condition,
      page: pageNum,
      box: roundBox(box),
      where: m.where,
      why: m.why,
      readerImpact: m.readerImpact,
      acceptAlso: m.acceptAlso || [],
      _id: id,
    });
  };

  // Check for ToUnicode corruption mistakes (31-028 / 31-029)
  let regCorrupt = null;
  for (const m of mistakesById.values()) {
    if (m.condition === '31-028' || m.condition === '31-029') {
      const targetChar = m.char || 'ä';
      const gid = fonts.regular.unicodeToGid.get(targetChar.codePointAt(0));
      if (gid !== undefined) {
        regCorrupt = regCorrupt || new Map();
        regCorrupt.set(gid, m.condition === '31-028' ? '0000' : 'FEFF');
      }
    }
  }

  // Embed fonts
  const f1Ref = writer.embedFont(fonts.regular, { stemV: 80, corruptToUnicode: regCorrupt });
  const f2Ref = writer.embedFont(fonts.bold, { stemV: 120 });

  // Build structure tree in memory first, then allocate PDF objects
  let nextElemId = 1;
  function makeElem(stdTag, {
    parent = null,
    lang = null,
    alt = null,
    actualText = null,
    id = null,
    attrs = null, // array of raw PDF dict strings
    forceRawTag = null, // bypass alias
  } = {}) {
    let tag = forceRawTag || (profile.tagAlias && profile.tagAlias[stdTag]) || stdTag;
    const elem = {
      uid: nextElemId++,
      stdTag,
      tag,
      parent,
      children: [], // child struct elems, or { type: 'mcid', pageIdx, mcid }, or { type: 'objr', pageIdx, annotRef }
      lang,
      alt,
      actualText,
      id,
      attrs: attrs ? [...attrs] : [],
      objNum: null,
    };
    if (parent) parent.children.push(elem);
    return elem;
  }

  const rootDocElem = makeElem('Document', { forceRawTag: 'Document' });
  let bodyParent = rootDocElem;
  if (profile.deepNesting) {
    const partElem = makeElem('Part', { parent: rootDocElem, forceRawTag: 'Part' });
    bodyParent = makeElem('Sect', { parent: partElem, forceRawTag: 'Sect' });
  }

  // Pages state
  const pages = []; // { pageIdx, ops: [], nextMcid: 0, mcidOwners: [], annots: [], footnotes: [], tabsOverride: null, headerMistake: null, footerMistake: null }
  const outlines = []; // { title, level, pageIdx, y }
  const tocEntries = []; // { title, level, targetPageIdx, targetY, linkPlaceholder }
  const formWidgets = []; // objNums of widget annots
  let nextNoteNum = 1;

  function addPage() {
    const pageIdx = pages.length;
    const page = {
      pageIdx,
      ops: [],
      nextMcid: 0,
      mcidOwners: [], // index = mcid, value = structElem
      annots: [], // { subtype, rect, ... , structElem, objNum, structParentKey }
      footnotes: [], // { num, text, lang, mistakeId }
      y: PAGE_H - MARGIN_T,
      tabsOverride: null,
    };
    pages.push(page);
    return page;
  }

  let curPage = addPage();

  function footnoteReserve(page) {
    if (page.footnotes.length === 0) return 0;
    let h = 16; // separator + padding
    for (const fn of page.footnotes) {
      const lines = fonts.regular.wrapText(`${fn.num} ${fn.text}`, 8, CONTENT_W - 10);
      h += lines.length * 10.5 + 3;
    }
    return h;
  }

  function bottomLimit(page) {
    return MARGIN_B + footnoteReserve(page);
  }

  function ensureSpace(neededHeight) {
    if (curPage.y - neededHeight < bottomLimit(curPage)) {
      curPage = addPage();
      return true;
    }
    return false;
  }

  function emitArtifact(page, drawOps, subtype = null) {
    if (subtype) {
      page.ops.push(`/Artifact << /Type /Pagination /Subtype /${subtype} >> BDC`);
    } else {
      page.ops.push('/Artifact BMC');
    }
    page.ops.push(drawOps);
    page.ops.push('EMC');
  }

  function emitTagged(page, structElem, drawOps, { bdcTag = null } = {}) {
    const mcid = page.nextMcid++;
    page.mcidOwners[mcid] = structElem;
    structElem.children.push({ type: 'mcid', pageIdx: page.pageIdx, mcid });
    const tag = bdcTag || structElem.tag;
    page.ops.push(`${pdfName(tag)} << /MCID ${mcid} >> BDC`);
    page.ops.push(drawOps);
    page.ops.push('EMC');
    return mcid;
  }

  function emitUntagged(page, drawOps) {
    page.ops.push(drawOps);
  }

  // Helper: draw text lines at x, starting baseline yTop, returning new y
  function drawTextOps({ fontKey, fontObj, size, x, y, lines, lineHeight, color = [0.12, 0.14, 0.18] }) {
    const ops = [];
    ops.push(`q ${fmt(color[0])} ${fmt(color[1])} ${fmt(color[2])} rg`);
    let cy = y;
    for (const line of lines) {
      ops.push(`BT /${fontKey} ${fmt(size)} Tf ${fmt(x)} ${fmt(cy)} Td ${fontObj.encodeTextHex(line)} Tj ET`);
      cy -= lineHeight;
    }
    ops.push('Q');
    return { ops: ops.join('\n'), endY: cy };
  }

  // Current section container
  let curSect = bodyParent;
  function startSection(lang = null) {
    if (profile.useNonStruct) {
      const ns = makeElem('NonStruct', { parent: bodyParent, forceRawTag: 'NonStruct' });
      curSect = makeElem('Sect', { parent: ns, lang, forceRawTag: 'Sect' });
    } else {
      curSect = makeElem('Sect', { parent: bodyParent, lang, forceRawTag: 'Sect' });
    }
  }
  startSection();

  // Track headings for TOC resolution (two-pass: we record TOC page & slots, then fill page numbers/links!)
  const headingAnchors = new Map(); // blockId -> { pageIdx, y, title, level }
  const deferredTocSlots = []; // { page, slotIdx, entry, y, rect, structElem, mistakeLinkNoContents, mistakeLinkNotInTag }

  // Render Title Banner on Page 1
  function renderHeaderBanner(spec) {
    const p = curPage;
    const bannerH = 74;
    const bx = MARGIN_L;
    const by = p.y - bannerH;
    const accent = spec.accentColor || [0.11, 0.31, 0.52];

    // Background accent bar & rule (Artifact, or 01-001 mistake!)
    const bgOps = [
      'q',
      `${fmt(accent[0])} ${fmt(accent[1])} ${fmt(accent[2])} rg`,
      `${fmt(bx)} ${fmt(by + bannerH - 4)} ${fmt(CONTENT_W)} 4 re f`,
      '0.95 0.96 0.98 rg',
      `${fmt(bx)} ${fmt(by)} ${fmt(CONTENT_W)} ${fmt(bannerH - 4)} re f`,
      '0.80 0.84 0.88 RG 0.5 w',
      `${fmt(bx)} ${fmt(by)} m ${fmt(bx + CONTENT_W)} ${fmt(by)} l S`,
      'Q',
    ].join('\n');

    if (spec.bannerArtifactMistakeId && hasMistake(spec.bannerArtifactMistakeId)) {
      const fakeP = makeElem('P', { parent: curSect });
      emitTagged(p, fakeP, bgOps);
      recordMistake(spec.bannerArtifactMistakeId, p.pageIdx + 1, [bx, by, bx + CONTENT_W, by + bannerH]);
    } else {
      emitArtifact(p, bgOps);
    }

    // Municipal crest Figure
    const crestX = bx + 12;
    const crestY = by + 16;
    const crestSize = 36;
    const crestOps = drawMunicipalCrest({ x: crestX, y: crestY, size: crestSize, accent });
    const crestBox = [crestX, crestY, crestX + crestSize * 0.85, crestY + crestSize];
    const crestAlt = spec.crestAlt || 'Wappen der Stadt Talbruck: Blauer Schild mit weisser Brücke und goldenem Stern';
    const crestElem = makeElem('Figure', {
      parent: curSect,
      alt: crestAlt,
      attrs: [`<< /O /Layout /BBox [${roundBox(crestBox).join(' ')}] >>`],
      forceRawTag: 'Figure',
    });
    emitTagged(p, crestElem, crestOps);

    // Authority line (P)
    const authX = bx + 54;
    const authY = by + bannerH - 22;
    const authText = spec.authority || 'Stadt Talbruck · Kanton Felsberg';
    const authElem = makeElem('P', { parent: curSect });
    emitTagged(
      p,
      authElem,
      drawTextOps({
        fontKey: 'F2',
        fontObj: fonts.bold,
        size: 8.5,
        x: authX,
        y: authY,
        lines: [authText],
        lineHeight: 11,
        color: accent,
      }).ops
    );

    // Document H1 title (or 14-002 starts at H2!)
    const titleLines = fonts.bold.wrapText(spec.title, 15.5, CONTENT_W - 66);
    const firstHeadingMistake = spec.firstHeadingMistakeId && hasMistake(spec.firstHeadingMistakeId);
    const h1Tag = firstHeadingMistake ? 'H2' : 'H1';
    const h1Elem = makeElem(h1Tag, { parent: curSect });
    const titleY = authY - 19;
    const titleRes = drawTextOps({
      fontKey: 'F2',
      fontObj: fonts.bold,
      size: 15.5,
      x: authX,
      y: titleY,
      lines: titleLines,
      lineHeight: 18,
      color: [0.08, 0.11, 0.16],
    });
    emitTagged(p, h1Elem, titleRes.ops);
    if (firstHeadingMistake) {
      recordMistake(spec.firstHeadingMistakeId, p.pageIdx + 1, [authX, titleY - (titleLines.length - 1) * 18 - 3, bx + CONTENT_W - 10, titleY + 15]);
    }
    outlines.push({ title: spec.title, level: 1, pageIdx: p.pageIdx, y: by + bannerH });

    // Subtitle / Metadata line
    if (spec.subtitle) {
      const subElem = makeElem('P', { parent: curSect });
      const subY = by + 10;
      emitTagged(
        p,
        subElem,
        drawTextOps({
          fontKey: 'F1',
          fontObj: fonts.regular,
          size: 8.5,
          x: authX,
          y: subY,
          lines: [spec.subtitle],
          lineHeight: 11,
          color: [0.32, 0.37, 0.44],
        }).ops
      );
    }

    p.y = by - 16;
  }

  renderHeaderBanner(docSpec);

  // Render blocks
  function renderHeading(block, parentElem, x = MARGIN_L, width = CONTENT_W) {
    const sizes = { 1: 14, 2: 12, 3: 10.5, 4: 9.5 };
    const size = sizes[block.level] || 11;
    const lh = size * 1.3;
    const lines = fonts.bold.wrapText(block.text, size, width);
    const needed = lines.length * lh + 26; // keep with next
    if (x === MARGIN_L) ensureSpace(needed);

    const p = curPage;
    p.y -= block.level === 2 ? 10 : 6;
    const topY = p.y;
    const baseY = topY - size;
    const box = [x, baseY - (lines.length - 1) * lh - 3, x + width, topY + 2];

    if (block.id) {
      headingAnchors.set(block.id, { pageIdx: p.pageIdx, y: topY + 8, title: block.text, level: block.level });
    }
    if (block.level <= 2) {
      outlines.push({ title: block.text, level: block.level, pageIdx: p.pageIdx, y: topY + 8 });
    }

    // Check heading-specific mistakes
    let stdTag = `H${block.level}`;
    let forceRawTag = null;
    const mId = block.mistakeId;
    const mObj = mId ? mistakesById.get(mId) : null;

    if (mObj) {
      if (mObj.condition === '14-001') {
        stdTag = 'P';
        recordMistake(mId, p.pageIdx + 1, box);
      } else if (mObj.condition === '14-003') {
        // Skipped heading level (e.g., H2 -> H4 or H1 -> H3)
        stdTag = `H${Math.min(6, block.level + 1)}`;
        recordMistake(mId, p.pageIdx + 1, box);
      } else if (mObj.condition === '14-007') {
        stdTag = 'H';
        forceRawTag = 'H';
        recordMistake(mId, p.pageIdx + 1, box);
      } else if (mObj.condition === '02-001') {
        // Unmapped custom tag
        forceRawTag = 'AmtTitelUnmapped';
        recordMistake(mId, p.pageIdx + 1, box);
      } else if (mObj.condition === '02-002') {
        // Custom tag role-mapped to P instead of H2
        forceRawTag = 'SectionHeadingBad';
        recordMistake(mId, p.pageIdx + 1, box);
      }
    }

    const elem = makeElem(stdTag, { parent: parentElem, lang: block.lang || null, forceRawTag });
    const res = drawTextOps({
      fontKey: 'F2',
      fontObj: fonts.bold,
      size,
      x,
      y: baseY,
      lines,
      lineHeight: lh,
      color: block.level === 2 ? (docSpec.accentColor || [0.11, 0.31, 0.52]) : [0.12, 0.15, 0.20],
    });
    emitTagged(p, elem, res.ops);

    // Subtle rule under H2
    if (block.level === 2) {
      const ruleY = res.endY + lh - 5;
      emitArtifact(p, `q 0.84 0.87 0.91 RG 0.5 w ${fmt(x)} ${fmt(ruleY)} m ${fmt(x + width)} ${fmt(ruleY)} l S Q`);
      p.y = ruleY - 7;
    } else {
      p.y = res.endY + lh - 8;
    }

    // Harmless empty paragraph habit in office-writer profile
    if (profile.addHarmlessEmptyP && block.level === 2 && !mObj) {
      makeElem('P', { parent: parentElem });
    }

    return elem;
  }

  function renderParagraph(block, parentElem, x = MARGIN_L, width = CONTENT_W) {
    const size = block.size || 9.5;
    const lh = size * 1.42;
    const fontKey = block.bold ? 'F2' : 'F1';
    const fontObj = block.bold ? fonts.bold : fonts.regular;

    // Support inline segments OR plain text + optional footnoteRef + optional inlineLangSpan + optional link
    const fullText = block.text + (block.footnote ? ` ${block.footnote.mark}` : '');
    const lines = fontObj.wrapText(fullText, size, width);
    const needed = lines.length * lh + 6;
    if (x === MARGIN_L) ensureSpace(needed);

    const p = curPage;
    const topY = p.y;
    const baseY = topY - size;
    const box = [x, baseY - (lines.length - 1) * lh - 3, x + width, topY + 2];

    const mId = block.mistakeId;
    const mObj = mId ? mistakesById.get(mId) : null;

    // Determine language attribute (handle 11-007 wrong language!)
    let elemLang = block.lang || null;
    if (mObj && mObj.condition === '11-007') {
      // Omit foreign language tag or set wrong language!
      elemLang = mObj.wrongLang || null; // null means it inherits wrong doc Lang (e.g. de-CH on fr-CH text!)
      recordMistake(mId, p.pageIdx + 1, box);
    }

    // Handle 01-002 (real content marked as Artifact)
    if (mObj && mObj.condition === '01-002') {
      const res = drawTextOps({ fontKey, fontObj, size, x, y: baseY, lines, lineHeight: lh });
      emitArtifact(p, res.ops);
      recordMistake(mId, p.pageIdx + 1, box);
      p.y = res.endY + lh - 9;
      return;
    }

    // Handle 01-005 (untagged content)
    if (mObj && mObj.condition === '01-005') {
      const res = drawTextOps({ fontKey, fontObj, size, x, y: baseY, lines, lineHeight: lh });
      emitUntagged(p, res.ops);
      recordMistake(mId, p.pageIdx + 1, box);
      p.y = res.endY + lh - 9;
      return;
    }

    // Handle 01-003 (Artifact nested inside tagged content)
    if (mObj && mObj.condition === '01-003') {
      const pElem = makeElem('P', { parent: parentElem, lang: elemLang });
      const mcid = p.nextMcid++;
      p.mcidOwners[mcid] = pElem;
      pElem.children.push({ type: 'mcid', pageIdx: p.pageIdx, mcid });
      const res = drawTextOps({ fontKey, fontObj, size, x, y: baseY, lines, lineHeight: lh });
      p.ops.push(`${pdfName(pElem.tag)} << /MCID ${mcid} >> BDC`);
      p.ops.push('/Artifact BMC');
      p.ops.push(res.ops);
      p.ops.push('EMC');
      p.ops.push('EMC');
      recordMistake(mId, p.pageIdx + 1, box);
      p.y = res.endY + lh - 9;
      return;
    }

    // Handle 04-001 (meaning conveyed by color alone)
    if (block.statusBadge) {
      // Draw a colored status dot + text; in correct twin, Span carries /ActualText with status meaning;
      // in flawed twin (04-001), /ActualText is dropped so color carries meaning alone!
      const pElem = makeElem('P', { parent: parentElem, lang: elemLang });
      const dotColor = block.statusBadge.color;
      const dotX = x;
      const dotY = baseY + 1;
      const dotOps = `q ${fmt(dotColor[0])} ${fmt(dotColor[1])} ${fmt(dotColor[2])} rg ${fmt(dotX)} ${fmt(dotY)} 7 7 re f Q`;
      if (mObj && mObj.condition === '04-001') {
        emitArtifact(p, dotOps);
        const res = drawTextOps({ fontKey, fontObj, size, x: x + 12, y: baseY, lines: fontObj.wrapText(block.text, size, width - 12), lineHeight: lh });
        emitTagged(p, pElem, res.ops);
        recordMistake(mId, p.pageIdx + 1, box);
        p.y = res.endY + lh - 9;
      } else {
        const badgeSpan = makeElem('Span', {
          parent: pElem,
          actualText: `[${block.statusBadge.meaning}] `,
          forceRawTag: 'Span',
        });
        emitTagged(p, badgeSpan, dotOps);
        const res = drawTextOps({ fontKey, fontObj, size, x: x + 12, y: baseY, lines: fontObj.wrapText(block.text, size, width - 12), lineHeight: lh });
        emitTagged(p, pElem, res.ops);
        p.y = res.endY + lh - 9;
      }
      return;
    }

    // Normal paragraph (possibly with footnote reference or inline foreign span or external link)
    const pElem = makeElem(block.quote ? 'BlockQuote' : 'P', {
      parent: parentElem,
      lang: elemLang,
      forceRawTag: block.quote ? 'BlockQuote' : null,
    });

    if (block.footnote) {
      // Draw main text lines, then draw superscript footnote mark at end of last line
      const mainLines = fontObj.wrapText(block.text, size, width - 14);
      const res = drawTextOps({ fontKey, fontObj, size, x, y: baseY, lines: mainLines, lineHeight: lh });
      emitTagged(p, pElem, res.ops);

      const lastLine = mainLines[mainLines.length - 1];
      const lastLineY = baseY - (mainLines.length - 1) * lh;
      const markX = x + fontObj.measureWidth(lastLine, size) + 2;
      const markY = lastLineY + 2.5;
      const markStr = block.footnote.mark;
      const markW = fonts.bold.measureWidth(markStr, 7);
      const markBox = [markX - 1, markY - 2, markX + markW + 1, markY + 8];
      const markOps = `q 0.11 0.31 0.52 rg BT /F2 7 Tf ${fmt(markX)} ${fmt(markY)} Td ${fonts.bold.encodeTextHex(markStr)} Tj ET Q`;

      const refMistakeId = block.footnote.refMistakeId;
      const refMistake = refMistakeId ? mistakesById.get(refMistakeId) : null;
      if (refMistake && refMistake.condition === '19-002') {
        const badSpan = makeElem('Span', { parent: pElem, forceRawTag: 'Span' });
        emitTagged(p, badSpan, markOps);
        recordMistake(refMistakeId, p.pageIdx + 1, markBox);
      } else {
        const refElem = makeElem('Reference', { parent: pElem, forceRawTag: 'Reference' });
        emitTagged(p, refElem, markOps);
      }

      const noteMistakeId = block.footnote.noteMistakeId || null;
      const noteMObj = noteMistakeId ? mistakesById.get(noteMistakeId) : null;
      let noteTag = 'Note';
      let noteId = `fn-${nextNoteNum++}`;
      if (noteMObj) {
        if (noteMObj.condition === '19-001') {
          noteTag = 'P';
          noteId = null;
        } else if (noteMObj.condition === '19-003') {
          noteId = null;
        } else if (noteMObj.condition === '19-004') {
          noteId = 'fn-1';
        }
      }
      // Place <Note> immediately after the citing paragraph in logical reading order
      const fnElem = makeElem(noteTag, {
        parent: parentElem,
        lang: block.footnote.lang || null,
        id: noteId,
        forceRawTag: noteTag === 'Note' ? 'Note' : null,
      });

      p.footnotes.push({
        num: block.footnote.mark,
        text: block.footnote.text,
        lang: block.footnote.lang || null,
        mistakeId: noteMistakeId,
        structElem: fnElem,
      });
      p.y = res.endY + lh - 9;
    } else if (block.inlineSpan) {
      // Paragraph with a trailing inline foreign-language phrase properly tagged with <Span /Lang ...>
      const mainLines = fontObj.wrapText(block.text, size, width);
      const res = drawTextOps({ fontKey, fontObj, size, x, y: baseY, lines: mainLines, lineHeight: lh });
      emitTagged(p, pElem, res.ops);

      const spanLines = fonts.regular.wrapText(block.inlineSpan.text, size, width);
      const spanY = res.endY;
      const spanBox = [x, spanY - (spanLines.length - 1) * lh - 3, x + width, spanY + size];
      const spanMId = block.inlineSpan.mistakeId;
      const spanM = spanMId ? mistakesById.get(spanMId) : null;
      let spanLang = block.inlineSpan.lang;
      if (spanM && spanM.condition === '11-007') {
        spanLang = spanM.wrongLang || null;
        recordMistake(spanMId, p.pageIdx + 1, spanBox);
      }
      const spanElem = makeElem('Span', { parent: pElem, lang: spanLang, forceRawTag: 'Span' });
      const sRes = drawTextOps({ fontKey: 'F1', fontObj: fonts.regular, size, x, y: spanY, lines: spanLines, lineHeight: lh, color: [0.18, 0.22, 0.28] });
      emitTagged(p, spanElem, sRes.ops);
      p.y = sRes.endY + lh - 9;
    } else if (block.link) {
      // Paragraph with an external URI link on its own line below the intro text
      const mainLines = fontObj.wrapText(block.text, size, width);
      const res = drawTextOps({ fontKey, fontObj, size, x, y: baseY, lines: mainLines, lineHeight: lh });
      emitTagged(p, pElem, res.ops);

      const linkY = res.endY;
      const linkText = block.link.label;
      const linkW = fonts.regular.measureWidth(linkText, size);
      const linkRect = [x, linkY - 2, x + linkW, linkY + size + 1];
      const linkOps = [
        'q 0.08 0.30 0.56 rg 0.08 0.30 0.56 RG 0.5 w',
        `BT /F1 ${fmt(size)} Tf ${fmt(x)} ${fmt(linkY)} Td ${fonts.regular.encodeTextHex(linkText)} Tj ET`,
        `${fmt(x)} ${fmt(linkY - 1.5)} m ${fmt(x + linkW)} ${fmt(linkY - 1.5)} l S Q`,
      ].join('\n');

      const lmId = block.link.mistakeId;
      const lmObj = lmId ? mistakesById.get(lmId) : null;

      if (lmObj && lmObj.condition === '28-011') {
        // Link annotation NOT nested inside <Link>
        emitTagged(p, pElem, linkOps);
        p.annots.push({
          subtype: 'Link',
          rect: linkRect,
          uri: block.link.uri,
          contents: block.link.contents || block.link.label,
          structElem: null, // orphaned!
        });
        recordMistake(lmId, p.pageIdx + 1, linkRect);
      } else {
        const linkElem = makeElem('Link', { parent: pElem, forceRawTag: 'Link' });
        emitTagged(p, linkElem, linkOps);
        const omitContents = lmObj && lmObj.condition === '28-012';
        if (omitContents) recordMistake(lmId, p.pageIdx + 1, linkRect);
        p.annots.push({
          subtype: 'Link',
          rect: linkRect,
          uri: block.link.uri,
          contents: omitContents ? null : (block.link.contents || block.link.label),
          structElem: linkElem,
        });
      }
      p.y = linkY - lh + 4;
    } else {
      const res = drawTextOps({ fontKey, fontObj, size, x, y: baseY, lines, lineHeight: lh });
      emitTagged(p, pElem, res.ops);
      p.y = res.endY + lh - 9;
    }
  }

  function renderToc(block, parentElem) {
    const p = curPage;
    const hElem = renderHeading({ level: 2, text: block.title || 'Inhaltsverzeichnis' }, parentElem);
    const tocElem = makeElem('TOC', { parent: parentElem, forceRawTag: 'TOC' });

    const mId = block.mistakeId;
    const mObj = mId ? mistakesById.get(mId) : null;

    for (let i = 0; i < block.items.length; i++) {
      const item = block.items[i];
      ensureSpace(18);
      const tp = curPage;
      const y = tp.y - 10;
      const rect = [MARGIN_L, y - 3, MARGIN_L + CONTENT_W, y + 10];

      // 09-006 mistake: put a <P> directly inside <TOC> instead of <TOCI>
      let entryParent;
      if (mObj && mObj.condition === '09-006' && i === 0) {
        entryParent = makeElem('P', { parent: tocElem });
        recordMistake(mId, tp.pageIdx + 1, rect);
      } else {
        entryParent = makeElem('TOCI', { parent: tocElem, forceRawTag: 'TOCI' });
      }

      const linkElem = makeElem('Link', { parent: entryParent, forceRawTag: 'Link' });
      const slotIdx = tp.ops.length;
      tp.ops.push(''); // placeholder filled after all pages laid out
      deferredTocSlots.push({
        page: tp,
        slotIdx,
        item,
        y,
        rect,
        linkElem,
        mistakeId: item.mistakeId || null,
      });
      tp.y = y - 8;
    }
    curPage.y -= 8;
  }

  function renderList(block, parentElem, x = MARGIN_L, width = CONTENT_W) {
    const size = 9.5;
    const lh = 13.5;
    const mId = block.mistakeId;
    const mObj = mId ? mistakesById.get(mId) : null;

    // 16-003: visual list tagged as plain <P> paragraphs (identical drawing ops!)
    if (mObj && mObj.condition === '16-003') {
      const firstPage = curPage.pageIdx + 1;
      const startY = curPage.y;
      let lastY = startY;
      const lblW = 18;
      for (let i = 0; i < block.items.length; i++) {
        const lblText = block.ordered ? `${i + 1}.` : '•';
        const lines = fonts.regular.wrapText(block.items[i], size, width - lblW - 6);
        ensureSpace(lines.length * lh + 4);
        const p = curPage;
        const baseY = p.y - size;
        const pElem = makeElem('P', { parent: parentElem });
        const lblOps = drawTextOps({ fontKey: 'F2', fontObj: fonts.bold, size, x: x + 4, y: baseY, lines: [lblText], lineHeight: lh }).ops;
        const bodyRes = drawTextOps({ fontKey: 'F1', fontObj: fonts.regular, size, x: x + lblW + 4, y: baseY, lines, lineHeight: lh });
        emitTagged(p, pElem, lblOps + '\n' + bodyRes.ops);
        lastY = bodyRes.endY + lh - 7;
        p.y = lastY;
      }
      recordMistake(mId, firstPage, [x, Math.max(MARGIN_B, lastY), x + width, startY]);
      curPage.y -= 5;
      return;
    }

    // Normal <L> list (can span across a page break!)
    const listAttrs = [];
    if (block.ordered) {
      if (mObj && mObj.condition === '16-001') {
        // Missing /ListNumbering on ordered list!
      } else {
        listAttrs.push(`<< /O /List /ListNumbering /${block.numbering || 'Decimal'} >>`);
      }
    } else {
      listAttrs.push('<< /O /List /ListNumbering /Disc >>');
    }

    const lElem = makeElem('L', { parent: parentElem, attrs: listAttrs, forceRawTag: 'L' });
    const startPage = curPage.pageIdx + 1;
    const startY = curPage.y;
    let recordedListMistake = false;

    for (let i = 0; i < block.items.length; i++) {
      const lblText = block.ordered ? `${i + 1}.` : '•';
      const bodyText = block.items[i];
      const lblW = 18;
      const lines = fonts.regular.wrapText(bodyText, size, width - lblW - 6);
      ensureSpace(lines.length * lh + 4);
      const p = curPage;
      const baseY = p.y - size;
      const itemBox = [x, baseY - (lines.length - 1) * lh - 3, x + width, baseY + size + 1];

      if (mObj && mObj.condition === '16-001' && !recordedListMistake) {
        recordMistake(mId, p.pageIdx + 1, itemBox);
        recordedListMistake = true;
      }

      // 09-005: <P> directly inside <L> instead of <LI>
      if (mObj && mObj.condition === '09-005' && i === 0) {
        const badP = makeElem('P', { parent: lElem });
        const lblOps = drawTextOps({ fontKey: 'F2', fontObj: fonts.bold, size, x: x + 4, y: baseY, lines: [lblText], lineHeight: lh }).ops;
        const bodyRes = drawTextOps({ fontKey: 'F1', fontObj: fonts.regular, size, x: x + lblW + 4, y: baseY, lines, lineHeight: lh });
        emitTagged(p, badP, lblOps + '\n' + bodyRes.ops);
        recordMistake(mId, p.pageIdx + 1, itemBox);
        p.y = bodyRes.endY + lh - 7;
        continue;
      }

      const liElem = makeElem('LI', { parent: lElem, forceRawTag: 'LI' });
      const lblElem = makeElem('Lbl', { parent: liElem, forceRawTag: 'Lbl' });
      const lBodyElem = makeElem('LBody', { parent: liElem, forceRawTag: 'LBody' });

      const lblOps = drawTextOps({ fontKey: 'F2', fontObj: fonts.bold, size, x: x + 4, y: baseY, lines: [lblText], lineHeight: lh }).ops;
      emitTagged(p, lblElem, lblOps);

      const bodyRes = drawTextOps({ fontKey: 'F1', fontObj: fonts.regular, size, x: x + lblW + 4, y: baseY, lines, lineHeight: lh });
      emitTagged(p, lBodyElem, bodyRes.ops);
      p.y = bodyRes.endY + lh - 7;
    }
    curPage.y -= 5;
  }

  function renderTable(block, parentElem, x = MARGIN_L, width = CONTENT_W) {
    const colCount = block.headers.length;
    const colWidths = block.colWidths
      ? block.colWidths.map((w) => w * width)
      : new Array(colCount).fill(width / colCount);
    const cellPadX = 6;
    const cellPadY = 4.5;
    const fontSize = block.fontSize || 8.5;
    const lh = fontSize * 1.32;
    const accent = docSpec.accentColor || [0.11, 0.31, 0.52];

    const mId = block.mistakeId;
    const mObj = mId ? mistakesById.get(mId) : null;

    // 09-002: nest Table inside preceding H2/H3? Handled if block.nestInsideElem passed, else parentElem
    const tableParent = block.nestInsideElem || parentElem;
    const tableElem = makeElem('Table', { parent: tableParent, forceRawTag: 'Table' });
    if (block.nestInsideElem && mObj && mObj.condition === '09-002') {
      // recorded below with table box
    }

    // Caption (belongs to <Table>!)
    if (block.caption) {
      ensureSpace(44);
      const cp = curPage;
      const capLines = fonts.bold.wrapText(block.caption, 8.5, width);
      const capBaseY = cp.y - 8.5;
      const capBox = [x, capBaseY - (capLines.length - 1) * 11 - 2, x + width, capBaseY + 10];
      const capMId = block.captionMistakeId;
      const capM = capMId ? mistakesById.get(capMId) : null;
      const capElem = makeElem(capM && capM.condition === '13-003' ? 'P' : 'Caption', {
        parent: capM && capM.condition === '13-003' ? parentElem : tableElem,
      });
      if (capM && capM.condition === '13-003') {
        recordMistake(capMId, cp.pageIdx + 1, capBox);
      }
      const capRes = drawTextOps({ fontKey: 'F2', fontObj: fonts.bold, size: 8.5, x, y: capBaseY, lines: capLines, lineHeight: 11, color: [0.22, 0.27, 0.34] });
      emitTagged(cp, capElem, capRes.ops);
      cp.y = capRes.endY + 11 - 7;
    }

    function measureRow(cells, isHeader) {
      const fObj = isHeader ? fonts.bold : fonts.regular;
      let maxLines = 1;
      const wrapped = cells.map((cell, ci) => {
        const lines = fObj.wrapText(String(cell), fontSize, colWidths[ci] - cellPadX * 2);
        if (lines.length > maxLines) maxLines = lines.length;
        return lines;
      });
      return { wrapped, height: maxLines * lh + cellPadY * 2 };
    }

    const headerMeasured = measureRow(block.headers, true);
    ensureSpace(headerMeasured.height + 24);

    const firstTablePage = curPage.pageIdx + 1;
    const firstTableTopY = curPage.y;

    function drawHeaderRow(isContinuation) {
      const p = curPage;
      const rh = headerMeasured.height;
      const rowBottom = p.y - rh;

      // Header background & borders (Artifact)
      const bgOps = [
        `q ${fmt(accent[0])} ${fmt(accent[1])} ${fmt(accent[2])} rg`,
        `${fmt(x)} ${fmt(rowBottom)} ${fmt(width)} ${fmt(rh)} re f`,
        '0.75 0.80 0.85 RG 0.5 w',
        `${fmt(x)} ${fmt(rowBottom)} ${fmt(width)} ${fmt(rh)} re S Q`,
      ].join('\n');
      emitArtifact(p, bgOps, isContinuation ? 'Header' : null);

      let trElem = null;
      if (!isContinuation) {
        const theadElem = makeElem('THead', { parent: tableElem, forceRawTag: 'THead' });
        trElem = makeElem('TR', { parent: theadElem, forceRawTag: 'TR' });
      }

      let cx = x;
      for (let ci = 0; ci < colCount; ci++) {
        const cw = colWidths[ci];
        const lines = headerMeasured.wrapped[ci];
        const textY = p.y - cellPadY - fontSize + 1;
        const cellBox = [cx, rowBottom, cx + cw, p.y];
        const textOps = drawTextOps({
          fontKey: 'F2',
          fontObj: fonts.bold,
          size: fontSize,
          x: cx + cellPadX,
          y: textY,
          lines,
          lineHeight: lh,
          color: [1, 1, 1],
        }).ops;

        if (isContinuation) {
          emitArtifact(p, textOps, 'Header');
        } else {
          let cellTag = 'TH';
          let cellAttrs = ['<< /O /Table /Scope /Column >>'];
          if (mObj && mObj.condition === '15-002' && ci === 0) {
            cellTag = 'TD';
            cellAttrs = [];
            recordMistake(mId, p.pageIdx + 1, [x, rowBottom, x + width, p.y]);
          } else if (mObj && mObj.condition === '15-003' && ci === 1) {
            cellAttrs = []; // Missing /Scope on TH!
            recordMistake(mId, p.pageIdx + 1, cellBox);
          } else if (mObj && mObj.condition === '01-006' && ci === 0) {
            // Semantically wrong Scope (/Row on a column header!)
            cellAttrs = ['<< /O /Table /Scope /Row >>'];
            recordMistake(mId, p.pageIdx + 1, cellBox);
          }
          const thElem = makeElem(cellTag, { parent: trElem, attrs: cellAttrs, forceRawTag: cellTag });
          emitTagged(p, thElem, textOps);
        }
        cx += cw;
      }
      p.y = rowBottom;
    }

    drawHeaderRow(false);
    if (block.nestInsideElem && mObj && mObj.condition === '09-002') {
      recordMistake(mId, firstTablePage, [x, curPage.y, x + width, firstTableTopY]);
    }

    const tbodyElem = makeElem('TBody', { parent: tableElem, forceRawTag: 'TBody' });

    for (let ri = 0; ri < block.rows.length; ri++) {
      const row = block.rows[ri];
      const measured = measureRow(row, false);
      if (curPage.y - measured.height < bottomLimit(curPage)) {
        curPage = addPage();
        drawHeaderRow(true);
      }

      const p = curPage;
      const rh = measured.height;
      const rowBottom = p.y - rh;
      const isTotal = block.lastRowBold && ri === block.rows.length - 1;
      const bg = isTotal ? '0.91 0.94 0.97' : ri % 2 === 1 ? '0.97 0.98 0.99' : '1 1 1';

      // Row background & gridlines (Artifact)
      const gridOps = [
        `q ${bg} rg ${fmt(x)} ${fmt(rowBottom)} ${fmt(width)} ${fmt(rh)} re f`,
        '0.82 0.85 0.89 RG 0.4 w',
        `${fmt(x)} ${fmt(rowBottom)} ${fmt(width)} ${fmt(rh)} re S`,
      ];
      let gx = x;
      for (let ci = 0; ci < colCount - 1; ci++) {
        gx += colWidths[ci];
        gridOps.push(`${fmt(gx)} ${fmt(rowBottom)} m ${fmt(gx)} ${fmt(p.y)} l S`);
      }
      gridOps.push('Q');
      emitArtifact(p, gridOps.join('\n'));

      // 09-004: put <TD> directly inside <TBody> without <TR> on row 0
      const omitTr = mObj && mObj.condition === '09-004' && ri === 0;
      const trElem = omitTr ? tbodyElem : makeElem('TR', { parent: tbodyElem, forceRawTag: 'TR' });
      if (omitTr) {
        recordMistake(mId, p.pageIdx + 1, [x, rowBottom, x + width, p.y]);
      }

      let cx = x;
      for (let ci = 0; ci < colCount; ci++) {
        const cw = colWidths[ci];
        const lines = measured.wrapped[ci];
        const textY = p.y - cellPadY - fontSize + 1;
        const isRowHeader = block.hasRowHeaders && ci === 0;
        const alignRight = block.rightAlignCols && block.rightAlignCols.includes(ci);
        const fKey = isRowHeader || isTotal ? 'F2' : 'F1';
        const fObj = isRowHeader || isTotal ? fonts.bold : fonts.regular;

        const cellOps = [];
        cellOps.push('q 0.12 0.15 0.20 rg');
        let cy = textY;
        for (const line of lines) {
          const lw = fObj.measureWidth(line, fontSize);
          const lx = alignRight ? cx + cw - cellPadX - lw : cx + cellPadX;
          cellOps.push(`BT /${fKey} ${fmt(fontSize)} Tf ${fmt(lx)} ${fmt(cy)} Td ${fObj.encodeTextHex(line)} Tj ET`);
          cy -= lh;
        }
        cellOps.push('Q');

        let cellTag = isRowHeader ? 'TH' : 'TD';
        let cellAttrs = isRowHeader ? ['<< /O /Table /Scope /Row >>'] : [];

        if (isRowHeader && mObj && mObj.condition === '15-001' && ri === 0) {
          cellTag = 'TD';
          cellAttrs = [];
          recordMistake(mId, p.pageIdx + 1, [cx, rowBottom, cx + cw, p.y]);
        }

        const cellElem = makeElem(cellTag, { parent: trElem, attrs: cellAttrs, forceRawTag: cellTag });
        emitTagged(p, cellElem, cellOps.join('\n'));
        cx += cw;
      }
      p.y = rowBottom;
    }
    curPage.y -= 10;
  }

  function renderChart(block, parentElem, x = MARGIN_L, width = CONTENT_W) {
    const chartH = block.height || 175;
    ensureSpace(chartH + (block.caption ? 26 : 12));
    const p = curPage;
    const chartY = p.y - chartH;
    const box = [x, chartY, x + width, p.y];

    let ops = '';
    if (block.chartType === 'bar') {
      ops = drawBarChart({ x, y: chartY, w: width, h: chartH, ...block, fontReg: fonts.regular, fontBold: fonts.bold });
    } else if (block.chartType === 'line') {
      ops = drawLineChart({ x, y: chartY, w: width, h: chartH, ...block, fontReg: fonts.regular, fontBold: fonts.bold });
    } else if (block.chartType === 'stacked') {
      ops = drawHorizontalStackedBar({ x, y: chartY, w: width, h: chartH, ...block, fontReg: fonts.regular, fontBold: fonts.bold });
    }

    const wrapper = makeElem('Div', { parent: parentElem, forceRawTag: 'Div' });
    const mId = block.mistakeId;
    const mObj = mId ? mistakesById.get(mId) : null;

    if (mObj && mObj.condition === '13-001') {
      // Graphic tagged as <P> instead of <Figure>
      const badP = makeElem('P', { parent: wrapper });
      emitTagged(p, badP, ops);
      recordMistake(mId, p.pageIdx + 1, box);
    } else if (mObj && mObj.condition === '13-004') {
      // <Figure> missing /Alt
      const figElem = makeElem('Figure', {
        parent: wrapper,
        alt: null,
        attrs: [`<< /O /Layout /BBox [${roundBox(box).join(' ')}] >>`],
        forceRawTag: 'Figure',
      });
      emitTagged(p, figElem, ops);
      recordMistake(mId, p.pageIdx + 1, box);
    } else if (mObj && mObj.condition === '13-005') {
      // <Figure> uses /ActualText instead of /Alt
      const figElem = makeElem('Figure', {
        parent: wrapper,
        alt: null,
        actualText: block.alt,
        attrs: [`<< /O /Layout /BBox [${roundBox(box).join(' ')}] >>`],
        forceRawTag: 'Figure',
      });
      emitTagged(p, figElem, ops);
      recordMistake(mId, p.pageIdx + 1, box);
    } else {
      const figElem = makeElem('Figure', {
        parent: wrapper,
        alt: block.alt,
        attrs: [`<< /O /Layout /BBox [${roundBox(box).join(' ')}] >>`],
        forceRawTag: 'Figure',
      });
      emitTagged(p, figElem, ops);
    }

    p.y = chartY - 6;

    if (block.caption) {
      const capLines = fonts.regular.wrapText(block.caption, 8.5, width);
      const capBaseY = p.y - 8.5;
      const capBox = [x, capBaseY - (capLines.length - 1) * 11 - 2, x + width, capBaseY + 10];
      const capMId = block.captionMistakeId;
      const capM = capMId ? mistakesById.get(capMId) : null;
      const capElem = makeElem(capM && capM.condition === '13-003' ? 'P' : 'Caption', {
        parent: wrapper,
      });
      if (capM && capM.condition === '13-003') {
        recordMistake(capMId, p.pageIdx + 1, capBox);
      }
      const capRes = drawTextOps({ fontKey: 'F1', fontObj: fonts.regular, size: 8.5, x, y: capBaseY, lines: capLines, lineHeight: 11, color: [0.30, 0.35, 0.42] });
      emitTagged(p, capElem, capRes.ops);
      p.y = capRes.endY + 11 - 12;
    } else {
      p.y -= 6;
    }
  }

  function renderSideBox(block, parentElem) {
    const pad = 12;
    const innerW = CONTENT_W - pad * 2 - (block.icon ? 28 : 0);
    const titleLines = fonts.bold.wrapText(block.title, 10, innerW);
    const bodyLines = fonts.regular.wrapText(block.text, 9, innerW);
    const boxH = pad * 2 + titleLines.length * 13 + 4 + bodyLines.length * 12.5;
    ensureSpace(boxH + 10);

    const p = curPage;
    const bx = MARGIN_L;
    const by = p.y - boxH;
    const accent = docSpec.accentColor || [0.11, 0.31, 0.52];

    // Box background & left accent stripe (Artifact)
    const bgOps = [
      'q 0.94 0.96 0.99 rg 0.80 0.85 0.91 RG 0.6 w',
      `${fmt(bx)} ${fmt(by)} ${fmt(CONTENT_W)} ${fmt(boxH)} re B`,
      `${fmt(accent[0])} ${fmt(accent[1])} ${fmt(accent[2])} rg`,
      `${fmt(bx)} ${fmt(by)} 4 ${fmt(boxH)} re f Q`,
    ].join('\n');
    emitArtifact(p, bgOps);

    const boxSect = makeElem('Sect', { parent: parentElem, lang: block.lang || null, forceRawTag: 'Sect' });

    let tx = bx + pad + 4;
    if (block.icon) {
      const iconX = bx + pad + 4;
      const iconY = by + boxH - pad - 18;
      const iconOps = drawIcon({ type: block.icon, x: iconX, y: iconY, size: 18, color: accent });
      const iconBox = [iconX, iconY, iconX + 18, iconY + 18];
      const iconFig = makeElem('Figure', {
        parent: boxSect,
        alt: block.iconAlt || 'Hinweissymbol',
        attrs: [`<< /O /Layout /BBox [${roundBox(iconBox).join(' ')}] >>`],
        forceRawTag: 'Figure',
      });
      emitTagged(p, iconFig, iconOps);
      tx += 26;
    }

    const titleY = by + boxH - pad - 10;
    const titleElem = makeElem('P', { parent: boxSect });
    const tRes = drawTextOps({ fontKey: 'F2', fontObj: fonts.bold, size: 10, x: tx, y: titleY, lines: titleLines, lineHeight: 13, color: accent });
    emitTagged(p, titleElem, tRes.ops);

    const bodyElem = makeElem('P', { parent: boxSect });
    const bRes = drawTextOps({ fontKey: 'F1', fontObj: fonts.regular, size: 9, x: tx, y: tRes.endY - 2, lines: bodyLines, lineHeight: 12.5 });
    emitTagged(p, bodyElem, bRes.ops);

    p.y = by - 12;
  }

  function renderTwoColumns(block, parentElem) {
    const gap = 18;
    const colW = (CONTENT_W - gap) / 2;
    const size = 9;
    const lh = 12.8;

    const leftLines = fonts.regular.wrapText(block.leftText, size, colW);
    const rightLines = fonts.regular.wrapText(block.rightText, size, colW);
    const leftTitleH = block.leftTitle ? 16 : 0;
    const rightTitleH = block.rightTitle ? 16 : 0;
    const totalH = Math.max(leftTitleH + leftLines.length * lh, rightTitleH + rightLines.length * lh) + 10;
    ensureSpace(totalH + 6);

    const p = curPage;
    const topY = p.y;
    const lx = MARGIN_L;
    const rx = MARGIN_L + colW + gap;
    const box = [lx, topY - totalH, MARGIN_L + CONTENT_W, topY];

    // Subtle center divider (Artifact)
    emitArtifact(p, `q 0.86 0.88 0.91 RG 0.4 w ${fmt(lx + colW + gap / 2)} ${fmt(topY - totalH + 6)} m ${fmt(lx + colW + gap / 2)} ${fmt(topY - 2)} l S Q`);

    const mId = block.mistakeId;
    const mObj = mId ? mistakesById.get(mId) : null;

    const colDiv = makeElem('Div', { parent: parentElem, forceRawTag: 'Div' });
    const leftDiv = makeElem('Div', { parent: colDiv, forceRawTag: 'Div' });
    const rightDiv = makeElem('Div', { parent: colDiv, forceRawTag: 'Div' });

    // Draw left column
    let ly = topY;
    if (block.leftTitle) {
      const lhElem = makeElem('H3', { parent: leftDiv });
      const res = drawTextOps({ fontKey: 'F2', fontObj: fonts.bold, size: 10, x: lx, y: ly - 10, lines: [block.leftTitle], lineHeight: 13 });
      emitTagged(p, lhElem, res.ops);
      ly -= 16;
    }
    const lpElem = makeElem('P', { parent: leftDiv });
    const lRes = drawTextOps({ fontKey: 'F1', fontObj: fonts.regular, size, x: lx, y: ly - size, lines: leftLines, lineHeight: lh });
    emitTagged(p, lpElem, lRes.ops);

    // Draw right column
    let ry = topY;
    if (block.rightTitle) {
      const rhElem = makeElem('H3', { parent: rightDiv });
      const res = drawTextOps({ fontKey: 'F2', fontObj: fonts.bold, size: 10, x: rx, y: ry - 10, lines: [block.rightTitle], lineHeight: 13 });
      emitTagged(p, rhElem, res.ops);
      ry -= 16;
    }
    const rpElem = makeElem('P', { parent: rightDiv });
    const rRes = drawTextOps({ fontKey: 'F1', fontObj: fonts.regular, size, x: rx, y: ry - size, lines: rightLines, lineHeight: lh });
    emitTagged(p, rpElem, rRes.ops);

    // 09-001: swap reading order in structure tree (right column before left column!) — pixels identical!
    if (mObj && mObj.condition === '09-001') {
      colDiv.children = [rightDiv, leftDiv];
      recordMistake(mId, p.pageIdx + 1, box);
    }

    p.y = topY - totalH - 6;
  }

  function renderFormFields(block, parentElem) {
    const fieldH = 22;
    const needed = block.fields.length * (fieldH + 10) + 12;
    ensureSpace(needed);
    const p = curPage;

    for (const f of block.fields) {
      ensureSpace(fieldH + 10);
      const fp = curPage;
      const fy = fp.y - fieldH;
      const labelW = 165;
      const inputX = MARGIN_L + labelW;
      const inputW = f.type === 'checkbox' ? 14 : CONTENT_W - labelW;
      const inputY = f.type === 'checkbox' ? fy + 4 : fy + 1;
      const inputH = f.type === 'checkbox' ? 14 : 18;
      const rect = [inputX, inputY, inputX + inputW, inputY + inputH];

      const rowDiv = makeElem('Div', { parent: parentElem, forceRawTag: 'Div' });
      const lblElem = makeElem('P', { parent: rowDiv });
      const lblOps = drawTextOps({
        fontKey: 'F2',
        fontObj: fonts.bold,
        size: 9,
        x: MARGIN_L,
        y: fy + 6,
        lines: [f.label],
        lineHeight: 12,
      }).ops;
      emitTagged(fp, lblElem, lblOps);

      const fmId = f.mistakeId;
      const fmObj = fmId ? mistakesById.get(fmId) : null;

      let formElem = null;
      if (fmObj && fmObj.condition === '28-010') {
        // Widget NOT nested inside <Form>
        recordMistake(fmId, fp.pageIdx + 1, rect);
      } else {
        formElem = makeElem('Form', { parent: rowDiv, forceRawTag: 'Form' });
      }

      const omitTu = fmObj && fmObj.condition === '28-005';
      if (omitTu) recordMistake(fmId, fp.pageIdx + 1, rect);

      fp.annots.push({
        subtype: 'Widget',
        fieldType: f.type === 'checkbox' ? 'Btn' : 'Tx',
        fieldName: f.name,
        tu: omitTu ? null : f.tooltip,
        defaultValue: f.value || '',
        rect,
        structElem: formElem,
      });

      fp.y = fy - 8;
    }

    // Page-level Tabs mistakes (28-008 / 28-009)
    if (block.tabsMistakeId && hasMistake(block.tabsMistakeId)) {
      const tm = mistakesById.get(block.tabsMistakeId);
      curPage.tabsOverride = tm.condition === '28-008' ? 'OMIT' : 'R';
      recordMistake(block.tabsMistakeId, curPage.pageIdx + 1, [0, 0, PAGE_W, PAGE_H]);
    }
    curPage.y -= 6;
  }

  function renderNoteAnnotation(block, parentElem) {
    ensureSpace(34);
    const p = curPage;
    const ay = p.y - 24;
    const rect = [MARGIN_L, ay, MARGIN_L + CONTENT_W, ay + 22];

    const mId = block.mistakeId;
    const mObj = mId ? mistakesById.get(mId) : null;

    let annotElem = null;
    if (mObj && mObj.condition === '28-002') {
      // FreeText annotation NOT nested in <Annot>
      recordMistake(mId, p.pageIdx + 1, rect);
    } else {
      annotElem = makeElem('Annot', { parent: parentElem, forceRawTag: 'Annot' });
    }

    const omitContents = mObj && mObj.condition === '28-004';
    if (omitContents) recordMistake(mId, p.pageIdx + 1, rect);

    p.annots.push({
      subtype: 'FreeText',
      rect,
      displayText: block.text,
      contents: omitContents ? null : (block.contents || block.text),
      structElem: annotElem,
    });

    p.y = ay - 10;
  }

  // Execute document blocks
  let lastHeadingElem = null;
  for (const block of docSpec.blocks) {
    if (block.type === 'pageBreak') {
      curPage = addPage();
      continue;
    }
    if (block.type === 'section') {
      startSection(block.lang || null);
      continue;
    }
    if (block.type === 'heading') {
      lastHeadingElem = renderHeading(block, curSect);
    } else if (block.type === 'paragraph') {
      renderParagraph(block, curSect);
    } else if (block.type === 'toc') {
      renderToc(block, curSect);
    } else if (block.type === 'list') {
      renderList(block, curSect);
    } else if (block.type === 'table') {
      const mObj = block.mistakeId ? mistakesById.get(block.mistakeId) : null;
      const nestInH = mObj && mObj.condition === '09-002' && lastHeadingElem ? lastHeadingElem : null;
      renderTable({ ...block, nestInsideElem: nestInH }, curSect);
    } else if (block.type === 'chart') {
      renderChart(block, curSect);
    } else if (block.type === 'sideBox') {
      renderSideBox(block, curSect);
    } else if (block.type === 'twoColumns') {
      renderTwoColumns(block, curSect);
    } else if (block.type === 'form') {
      renderFormFields(block, curSect);
    } else if (block.type === 'annot') {
      renderNoteAnnotation(block, curSect);
    }
  }

  // Resolve deferred TOC entries now that all target pages are known
  for (const slot of deferredTocSlots) {
    const anchor = headingAnchors.get(slot.item.targetId) || { pageIdx: 0, y: PAGE_H - MARGIN_T };
    const targetPageNum = anchor.pageIdx + 1;
    const p = slot.page;
    const title = slot.item.title;
    const pgStr = String(targetPageNum);
    const titleW = fonts.regular.measureWidth(title, 9.5);
    const pgW = fonts.bold.measureWidth(pgStr, 9.5);
    const dotStartX = MARGIN_L + titleW + 6;
    const dotEndX = MARGIN_L + CONTENT_W - pgW - 6;

    // Emit tagged title + page number inside <Link>, and dot leader as /Artifact
    const mcid = p.nextMcid++;
    p.mcidOwners[mcid] = slot.linkElem;
    slot.linkElem.children.push({ type: 'mcid', pageIdx: p.pageIdx, mcid });

    const ops = [];
    ops.push(`${pdfName(slot.linkElem.tag)} << /MCID ${mcid} >> BDC`);
    ops.push(`q 0.10 0.24 0.44 rg BT /F1 9.5 Tf ${fmt(MARGIN_L)} ${fmt(slot.y)} Td ${fonts.regular.encodeTextHex(title)} Tj ET`);
    ops.push(`BT /F2 9.5 Tf ${fmt(MARGIN_L + CONTENT_W - pgW)} ${fmt(slot.y)} Td ${fonts.bold.encodeTextHex(pgStr)} Tj ET Q`);
    ops.push('EMC');

    if (dotEndX > dotStartX + 8) {
      ops.push('/Artifact BMC');
      ops.push(`q 0.72 0.76 0.80 RG 0.5 w [1.5 2.5] 0 d ${fmt(dotStartX)} ${fmt(slot.y + 2)} m ${fmt(dotEndX)} ${fmt(slot.y + 2)} l S Q`);
      ops.push('EMC');
    }
    p.ops[slot.slotIdx] = ops.join('\n');

    const lmId = slot.mistakeId;
    const lmObj = lmId ? mistakesById.get(lmId) : null;
    const omitContents = lmObj && lmObj.condition === '28-012';
    const orphanLink = lmObj && lmObj.condition === '28-011';
    if (omitContents || orphanLink) recordMistake(lmId, p.pageIdx + 1, slot.rect);

    p.annots.push({
      subtype: 'Link',
      rect: slot.rect,
      destPageIdx: anchor.pageIdx,
      destY: anchor.y,
      contents: omitContents ? null : `${title} (${(PAGE_LABELS[docSpec.language] || PAGE_LABELS['de-CH'])(targetPageNum, pages.length)})`,
      structElem: orphanLink ? null : slot.linkElem,
    });
  }

  // Render footnotes at bottom of each page + running headers and footers
  const totalPages = pages.length;
  const pageLabelFn = PAGE_LABELS[docSpec.language] || PAGE_LABELS['de-CH'];
  let dupNoteIdUsed = null;

  for (let pi = 0; pi < totalPages; pi++) {
    const p = pages[pi];

    // 1) Footnotes
    if (p.footnotes.length > 0) {
      const reserve = footnoteReserve(p);
      let fy = MARGIN_B + reserve - 4;
      emitArtifact(p, `q 0.75 0.78 0.82 RG 0.5 w ${fmt(MARGIN_L)} ${fmt(fy)} m ${fmt(MARGIN_L + 160)} ${fmt(fy)} l S Q`);
      fy -= 11;

      for (const fn of p.footnotes) {
        const lines = fonts.regular.wrapText(`${fn.num} ${fn.text}`, 8, CONTENT_W - 10);
        const fnBox = [MARGIN_L, fy - (lines.length - 1) * 10.5 - 2, MARGIN_L + CONTENT_W, fy + 9];
        const mObj = fn.mistakeId ? mistakesById.get(fn.mistakeId) : null;
        if (mObj && (mObj.condition === '19-001' || mObj.condition === '19-003' || mObj.condition === '19-004')) {
          recordMistake(fn.mistakeId, pi + 1, fnBox);
        }
        const res = drawTextOps({ fontKey: 'F1', fontObj: fonts.regular, size: 8, x: MARGIN_L, y: fy, lines, lineHeight: 10.5, color: [0.25, 0.30, 0.36] });
        emitTagged(p, fn.structElem, res.ops);
        fy = res.endY - 3;
      }
    }

    // 2) Running Header (pages 2..N)
    if (pi > 0) {
      const hdrY = PAGE_H - 38;
      const hdrText = docSpec.runningHeader || `${docSpec.authority || 'Stadt Talbruck'}  |  ${docSpec.shortTitle || docSpec.title}`;
      const hdrOps = [
        'q 0.42 0.46 0.52 rg 0.84 0.87 0.90 RG 0.4 w',
        `BT /F1 7.5 Tf ${fmt(MARGIN_L)} ${fmt(hdrY)} Td ${fonts.regular.encodeTextHex(hdrText)} Tj ET`,
        `${fmt(MARGIN_L)} ${fmt(hdrY - 5)} m ${fmt(MARGIN_L + CONTENT_W)} ${fmt(hdrY - 5)} l S Q`,
      ].join('\n');
      const hdrBox = [MARGIN_L, hdrY - 5, MARGIN_L + CONTENT_W, hdrY + 9];

      if (docSpec.headerMistakePage === pi + 1 && docSpec.headerMistakeId && hasMistake(docSpec.headerMistakeId)) {
        const hm = mistakesById.get(docSpec.headerMistakeId);
        if (hm.condition === '18-001') {
          const badHdr = makeElem('P', { parent: curSect });
          emitTagged(p, badHdr, hdrOps);
          recordMistake(docSpec.headerMistakeId, pi + 1, hdrBox);
        } else if (hm.condition === '18-002') {
          // Artifact WITHOUT /Subtype /Header
          emitArtifact(p, hdrOps, null);
          recordMistake(docSpec.headerMistakeId, pi + 1, hdrBox);
        } else {
          emitArtifact(p, hdrOps, 'Header');
        }
      } else {
        emitArtifact(p, hdrOps, 'Header');
      }
    }

    // 3) Running Footer (all pages)
    const ftrY = 34;
    const ftrLeft = docSpec.runningFooter || `${docSpec.docCode || 'TB-2026'} · ${docSpec.authority || 'Stadt Talbruck'}`;
    const ftrRight = pageLabelFn(pi + 1, totalPages);
    const ftrRW = fonts.regular.measureWidth(ftrRight, 7.5);
    const ftrOps = [
      'q 0.42 0.46 0.52 rg 0.84 0.87 0.90 RG 0.4 w',
      `${fmt(MARGIN_L)} ${fmt(ftrY + 11)} m ${fmt(MARGIN_L + CONTENT_W)} ${fmt(ftrY + 11)} l S`,
      `BT /F1 7.5 Tf ${fmt(MARGIN_L)} ${fmt(ftrY)} Td ${fonts.regular.encodeTextHex(ftrLeft)} Tj ET`,
      `BT /F1 7.5 Tf ${fmt(MARGIN_L + CONTENT_W - ftrRW)} ${fmt(ftrY)} Td ${fonts.regular.encodeTextHex(ftrRight)} Tj ET Q`,
    ].join('\n');
    const ftrBox = [MARGIN_L, ftrY - 2, MARGIN_L + CONTENT_W, ftrY + 12];

    if (docSpec.footerMistakePage === pi + 1 && docSpec.footerMistakeId && hasMistake(docSpec.footerMistakeId)) {
      const fm = mistakesById.get(docSpec.footerMistakeId);
      if (fm.condition === '18-001') {
        const badFtr = makeElem('P', { parent: curSect });
        emitTagged(p, badFtr, ftrOps);
        recordMistake(docSpec.footerMistakeId, pi + 1, ftrBox);
      } else if (fm.condition === '18-002') {
        emitArtifact(p, ftrOps, null);
        recordMistake(docSpec.footerMistakeId, pi + 1, ftrBox);
      } else {
        emitArtifact(p, ftrOps, 'Footer');
      }
    } else {
      emitArtifact(p, ftrOps, 'Footer');
    }
  }

  // Record document-level mistakes (metadata, ViewerPreferences, Lang, Suspects, RoleMap, ToUnicode)
  let includePdfUaId = true;
  let includeXmpTitle = true;
  let effectiveTitle = docSpec.title;
  let displayDocTitleMode = 'true'; // 'true' | 'false' | 'omit'
  let includeCatalogLang = true;
  let suspectsTrue = false;
  const extraRoleMap = {};

  for (const m of mistakesById.values()) {
    const docBox = [0, 0, PAGE_W, PAGE_H];
    if (m.condition === '06-002') {
      includePdfUaId = false;
      recordMistake(m.id, 1, docBox);
    } else if (m.condition === '06-003') {
      includeXmpTitle = false;
      recordMistake(m.id, 1, docBox);
    } else if (m.condition === '06-004') {
      effectiveTitle = m.badTitle || 'Untitled_final_v2.docx';
      recordMistake(m.id, 1, docBox);
    } else if (m.condition === '07-001') {
      displayDocTitleMode = 'omit';
      recordMistake(m.id, 1, docBox);
    } else if (m.condition === '07-002') {
      displayDocTitleMode = 'false';
      recordMistake(m.id, 1, docBox);
    } else if (m.condition === '11-001') {
      includeCatalogLang = false;
      recordMistake(m.id, 1, docBox);
    } else if (m.condition === '01-007') {
      suspectsTrue = true;
      recordMistake(m.id, 1, docBox);
    } else if (m.condition === '02-002') {
      extraRoleMap['SectionHeadingBad'] = 'P';
    } else if (m.condition === '02-004') {
      extraRoleMap['P'] = 'Span'; // Remapping a standard type!
      recordMistake(m.id, 1, docBox);
    } else if (m.condition === '31-028' || m.condition === '31-029') {
      recordMistake(m.id, 1, docBox);
    }
  }

  // ---- Allocate PDF Objects ----
  const catalogNum = writer.allocObj(null, { compressible: false });
  const pagesRootNum = writer.allocObj(null);
  const structTreeRootNum = writer.allocObj(null);

  const pageObjNums = pages.map(() => writer.allocObj(null));
  const resourcesDict = `<< /Font << /F1 ${writer.ref(f1Ref)} /F2 ${writer.ref(f2Ref)} >> /ProcSet [/PDF /Text] >>`;

  // Allocate annotations & appearance streams
  let nextStructParentKey = pages.length; // 0..pages.length-1 are page MCID arrays
  const parentTreeEntries = new Map(); // key -> PDF value string

  for (let pi = 0; pi < pages.length; pi++) {
    const p = pages[pi];
    for (const a of p.annots) {
      const annotNum = writer.allocObj(null);
      a.objNum = annotNum;
      const rStr = `[${roundBox(a.rect).join(' ')}]`;
      let spEntry = '';
      if (a.structElem) {
        a.structParentKey = nextStructParentKey++;
        spEntry = ` /StructParent ${a.structParentKey}`;
        a.structElem.children.push({ type: 'objr', pageIdx: pi, annotNum });
      }

      if (a.subtype === 'Link') {
        const actionOrDest = a.uri
          ? `/A << /Type /Action /S /URI /URI ${pdfStr(a.uri)} >>`
          : `/Dest [${writer.ref(pageObjNums[a.destPageIdx])} /XYZ 0 ${fmt(a.destY)} 0]`;
        const cEntry = a.contents != null ? ` /Contents ${pdfStr(a.contents)}` : '';
        writer.setObj(
          annotNum,
          `<< /Type /Annot /Subtype /Link /Rect ${rStr} /Border [0 0 0] /F 4 ${actionOrDest}${cEntry}${spEntry} /P ${writer.ref(pageObjNums[pi])} >>`
        );
      } else if (a.subtype === 'Widget') {
        const w = a.rect[2] - a.rect[0];
        const h = a.rect[3] - a.rect[1];
        let apOps;
        if (a.fieldType === 'Btn') {
          apOps = `q 1 1 1 rg 0.30 0.36 0.44 RG 0.8 w 0.5 0.5 ${fmt(w - 1)} ${fmt(h - 1)} re B Q`;
        } else {
          const valOps = a.defaultValue
            ? `0.15 0.18 0.22 rg BT /F1 8.5 Tf 4 5 Td ${fonts.regular.encodeTextHex(a.defaultValue)} Tj ET`
            : '';
          apOps = `q 0.99 0.99 1 rg 0.45 0.52 0.60 RG 0.7 w 0.5 0.5 ${fmt(w - 1)} ${fmt(h - 1)} re B ${valOps} Q`;
        }
        const apBuf = zlib.deflateSync(Buffer.from(apOps, 'latin1'), { level: 6 });
        const apNum = writer.allocObj(
          `<< /Type /XObject /Subtype /Form /BBox [0 0 ${fmt(w)} ${fmt(h)}] /Resources ${resourcesDict} /Length ${apBuf.length} /Filter /FlateDecode >>`,
          { stream: apBuf, compressible: false }
        );
        const tuEntry = a.tu != null ? ` /TU ${pdfStr(a.tu)}` : '';
        const vEntry = a.fieldType === 'Tx' ? ` /V ${pdfStr(a.defaultValue)} /DA (/F1 8.5 Tf 0 g)` : ' /V /Off /AS /Off';
        const apDict = a.fieldType === 'Btn'
          ? `<< /N << /Off ${writer.ref(apNum)} >> >>`
          : `<< /N ${writer.ref(apNum)} >>`;
        writer.setObj(
          annotNum,
          `<< /Type /Annot /Subtype /Widget /FT /${a.fieldType} /T ${pdfStr(a.fieldName)}${tuEntry}${vEntry} /Rect ${rStr} /F 4 /AP ${apDict}${spEntry} /P ${writer.ref(pageObjNums[pi])} >>`
        );
        formWidgets.push(annotNum);
      } else if (a.subtype === 'FreeText') {
        const w = a.rect[2] - a.rect[0];
        const h = a.rect[3] - a.rect[1];
        const apOps = [
          `q 1 0.98 0.88 rg 0.78 0.66 0.25 RG 0.8 w 0.5 0.5 ${fmt(w - 1)} ${fmt(h - 1)} re B`,
          `0.24 0.19 0.06 rg BT /F1 8.5 Tf 8 7 Td ${fonts.regular.encodeTextHex(a.displayText)} Tj ET Q`,
        ].join('\n');
        const apBuf = zlib.deflateSync(Buffer.from(apOps, 'latin1'), { level: 6 });
        const apNum = writer.allocObj(
          `<< /Type /XObject /Subtype /Form /BBox [0 0 ${fmt(w)} ${fmt(h)}] /Resources ${resourcesDict} /Length ${apBuf.length} /Filter /FlateDecode >>`,
          { stream: apBuf, compressible: false }
        );
        const cEntry = a.contents != null ? ` /Contents ${pdfStr(a.contents)}` : '';
        writer.setObj(
          annotNum,
          `<< /Type /Annot /Subtype /FreeText /Rect ${rStr} /F 4 /DA (/F1 8.5 Tf 0 g)${cEntry} /AP << /N ${writer.ref(apNum)} >>${spEntry} /P ${writer.ref(pageObjNums[pi])} >>`
        );
      }
    }
  }

  // Write Page objects and Content Streams
  for (let pi = 0; pi < pages.length; pi++) {
    const p = pages[pi];
    const contentRaw = Buffer.from(p.ops.join('\n'), 'latin1');
    const contentComp = zlib.deflateSync(contentRaw, { level: 6 });
    const contentNum = writer.allocObj(
      `<< /Length ${contentComp.length} /Filter /FlateDecode >>`,
      { stream: contentComp, compressible: false }
    );

    const parts = [
      '/Type /Page',
      `/Parent ${writer.ref(pagesRootNum)}`,
      `/Contents ${writer.ref(contentNum)}`,
      `/StructParents ${pi}`,
    ];
    if (!profile.inheritedResources) {
      parts.push(`/MediaBox [0 0 ${PAGE_W} ${PAGE_H}]`);
      parts.push(`/Resources ${resourcesDict}`);
    }
    if (p.annots.length > 0) {
      parts.push(`/Annots [${p.annots.map((a) => writer.ref(a.objNum)).join(' ')}]`);
      if (p.tabsOverride === 'OMIT') {
        // 28-008: intentionally omit /Tabs
      } else if (p.tabsOverride === 'R') {
        parts.push('/Tabs /R');
      } else {
        parts.push('/Tabs /S');
      }
    }
    writer.setObj(pageObjNums[pi], `<< ${parts.join(' ')} >>`);
  }

  // Pages root
  const pagesRootParts = [
    '/Type /Pages',
    `/Kids [${pageObjNums.map((n) => writer.ref(n)).join(' ')}]`,
    `/Count ${pages.length}`,
  ];
  if (profile.inheritedResources) {
    pagesRootParts.push(`/MediaBox [0 0 ${PAGE_W} ${PAGE_H}]`);
    pagesRootParts.push(`/Resources ${resourcesDict}`);
  }
  writer.setObj(pagesRootNum, `<< ${pagesRootParts.join(' ')} >>`);

  // Allocate all Structure Elements
  const allElems = [];
  function collectElems(el) {
    el.objNum = writer.allocObj(null);
    allElems.push(el);
    for (const ch of el.children) {
      if (ch && ch.uid) collectElems(ch);
    }
  }
  collectElems(rootDocElem);

  const idTreeEntries = []; // [idStr, objNum]
  for (const el of allElems) {
    const parentRef = el.parent ? writer.ref(el.parent.objNum) : writer.ref(structTreeRootNum);
    const parts = [
      '/Type /StructElem',
      `/S ${pdfName(el.tag)}`,
      `/P ${parentRef}`,
    ];

    // Find if all direct mcid children are on one page (for /Pg when not using /MCR)
    const mcidPages = new Set();
    for (const ch of el.children) {
      if (ch.type === 'mcid') mcidPages.add(ch.pageIdx);
    }
    const useMcrHere = profile.useMCR || mcidPages.size > 1;
    if (!useMcrHere && mcidPages.size === 1) {
      const onlyPage = Array.from(mcidPages)[0];
      parts.push(`/Pg ${writer.ref(pageObjNums[onlyPage])}`);
    }

    if (el.children.length > 0) {
      const kItems = el.children.map((ch) => {
        if (ch.uid) return writer.ref(ch.objNum);
        if (ch.type === 'mcid') {
          if (useMcrHere) {
            return `<< /Type /MCR /Pg ${writer.ref(pageObjNums[ch.pageIdx])} /MCID ${ch.mcid} >>`;
          }
          return String(ch.mcid);
        }
        if (ch.type === 'objr') {
          return `<< /Type /OBJR /Pg ${writer.ref(pageObjNums[ch.pageIdx])} /Obj ${writer.ref(ch.annotNum)} >>`;
        }
        return '';
      });
      parts.push(`/K [${kItems.join(' ')}]`);
    }

    if (el.lang) parts.push(`/Lang ${pdfStr(el.lang)}`);
    if (el.alt != null) parts.push(`/Alt ${pdfStr(el.alt)}`);
    if (el.actualText != null) parts.push(`/ActualText ${pdfStr(el.actualText)}`);
    if (el.id) {
      parts.push(`/ID ${pdfStr(el.id)}`);
      idTreeEntries.push([el.id, el.objNum]);
    }
    if (el.attrs.length === 1) {
      parts.push(`/A ${el.attrs[0]}`);
    } else if (el.attrs.length > 1) {
      parts.push(`/A [${el.attrs.join(' ')}]`);
    }

    writer.setObj(el.objNum, `<< ${parts.join(' ')} >>`);
  }

  // Build ParentTree entries
  for (let pi = 0; pi < pages.length; pi++) {
    const p = pages[pi];
    const arr = p.mcidOwners.map((el) => (el ? writer.ref(el.objNum) : 'null'));
    const arrObj = writer.allocObj(`[${arr.join(' ')}]`);
    parentTreeEntries.set(pi, writer.ref(arrObj));
  }
  for (let pi = 0; pi < pages.length; pi++) {
    for (const a of pages[pi].annots) {
      if (a.structElem && a.structParentKey !== undefined) {
        parentTreeEntries.set(a.structParentKey, writer.ref(a.structElem.objNum));
      }
    }
  }

  const sortedKeys = Array.from(parentTreeEntries.keys()).sort((a, b) => a - b);
  let parentTreeNum;
  if (profile.useParentTreeKids && sortedKeys.length > 4) {
    // Number tree with /Kids!
    const leafSize = 4;
    const kidNums = [];
    for (let i = 0; i < sortedKeys.length; i += leafSize) {
      const slice = sortedKeys.slice(i, i + leafSize);
      const numsStr = slice.map((k) => `${k} ${parentTreeEntries.get(k)}`).join(' ');
      const kidNum = writer.allocObj(
        `<< /Limits [${slice[0]} ${slice[slice.length - 1]}] /Nums [${numsStr}] >>`
      );
      kidNums.push(kidNum);
    }
    parentTreeNum = writer.allocObj(`<< /Kids [${kidNums.map((n) => writer.ref(n)).join(' ')}] >>`);
  } else {
    const numsStr = sortedKeys.map((k) => `${k} ${parentTreeEntries.get(k)}`).join(' ');
    parentTreeNum = writer.allocObj(`<< /Nums [${numsStr}] >>`);
  }

  // RoleMap
  const combinedRoleMap = { ...profile.roleMap, ...extraRoleMap };
  const roleMapEntries = Object.entries(combinedRoleMap)
    .map(([k, v]) => `${pdfName(k)} ${pdfName(v)}`)
    .join(' ');

  // IDTree (if any Note IDs exist; deduplicate keys in IDTree if 19-004 planted)
  let idTreePart = '';
  if (idTreeEntries.length > 0) {
    const uniqueIdMap = new Map();
    for (const [id, objNum] of idTreeEntries) {
      if (!uniqueIdMap.has(id)) uniqueIdMap.set(id, objNum);
    }
    const sortedIds = Array.from(uniqueIdMap.entries()).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const namesStr = sortedIds.map(([id, num]) => `${pdfStr(id)} ${writer.ref(num)}`).join(' ');
    const idTreeNum = writer.allocObj(`<< /Names [${namesStr}] >>`);
    idTreePart = ` /IDTree ${writer.ref(idTreeNum)}`;
  }

  writer.setObj(
    structTreeRootNum,
    `<< /Type /StructTreeRoot /K [${writer.ref(rootDocElem.objNum)}] /ParentTree ${writer.ref(parentTreeNum)} /ParentTreeNextKey ${nextStructParentKey} /RoleMap << ${roleMapEntries} >>${idTreePart} >>`
  );

  // Outlines (Bookmarks)
  let outlinesNum = null;
  if (outlines.length > 0) {
    outlinesNum = writer.allocObj(null);
    const itemNums = outlines.map(() => writer.allocObj(null));
    for (let i = 0; i < outlines.length; i++) {
      const o = outlines[i];
      const parts = [
        `/Title ${pdfStr(o.title)}`,
        `/Parent ${writer.ref(outlinesNum)}`,
        `/Dest [${writer.ref(pageObjNums[o.pageIdx])} /XYZ 0 ${fmt(o.y)} 0]`,
      ];
      if (i > 0) parts.push(`/Prev ${writer.ref(itemNums[i - 1])}`);
      if (i < outlines.length - 1) parts.push(`/Next ${writer.ref(itemNums[i + 1])}`);
      writer.setObj(itemNums[i], `<< ${parts.join(' ')} >>`);
    }
    writer.setObj(
      outlinesNum,
      `<< /Type /Outlines /First ${writer.ref(itemNums[0])} /Last ${writer.ref(itemNums[itemNums.length - 1])} /Count ${outlines.length} >>`
    );
  }

  // XMP Metadata stream (uncompressed for strict PDF/UA compliance)
  const xmpXml = buildXmpPacket({
    title: effectiveTitle,
    lang: docSpec.language,
    producer: profile.producer,
    creator: profile.creator,
    createDate: docSpec.createDate || '2026-09-15T10:00:00+02:00',
    includePdfUaId,
    includeTitle: includeXmpTitle,
    includeLangOnTitle: includeCatalogLang,
  });
  const xmpBuf = Buffer.from(xmpXml, 'utf8');
  const metadataNum = writer.allocObj(
    `<< /Type /Metadata /Subtype /XML /Length ${xmpBuf.length} >>`,
    { stream: xmpBuf, compressible: false }
  );

  // Info dictionary
  const infoNum = writer.allocObj(
    `<< /Title ${pdfStr(effectiveTitle)} /Author ${pdfStr(docSpec.authority || 'Stadt Talbruck')} /Creator ${pdfStr(profile.creator)} /Producer ${pdfStr(profile.producer)} /CreationDate (D:20260915100000+02'00') /ModDate (D:20260915100000+02'00') >>`,
    { compressible: false }
  );

  // Catalog
  const catParts = [
    '/Type /Catalog',
    `/Pages ${writer.ref(pagesRootNum)}`,
    `/StructTreeRoot ${writer.ref(structTreeRootNum)}`,
    `/Metadata ${writer.ref(metadataNum)}`,
    suspectsTrue ? '/MarkInfo << /Marked true /Suspects true >>' : '/MarkInfo << /Marked true >>',
  ];
  if (includeCatalogLang) {
    catParts.push(`/Lang ${pdfStr(docSpec.language)}`);
  }
  if (displayDocTitleMode === 'true') {
    catParts.push('/ViewerPreferences << /DisplayDocTitle true >>');
  } else if (displayDocTitleMode === 'false') {
    catParts.push('/ViewerPreferences << /DisplayDocTitle false >>');
  } else {
    catParts.push('/ViewerPreferences << /FitWindow false >>');
  }
  if (outlinesNum) {
    catParts.push(`/Outlines ${writer.ref(outlinesNum)}`);
  }
  if (formWidgets.length > 0) {
    const acroNum = writer.allocObj(
      `<< /Fields [${formWidgets.map((n) => writer.ref(n)).join(' ')}] /DR ${resourcesDict} /DA (/F1 8.5 Tf 0 g) >>`
    );
    catParts.push(`/AcroForm ${writer.ref(acroNum)}`);
  }
  writer.setObj(catalogNum, `<< ${catParts.join(' ')} >>`, { compressible: false });

  // Verify every configured mistake was actually applied!
  if (applyMistakes && docSpec.mistakes) {
    const appliedIds = new Set(recordedMistakes.map((r) => r._id));
    for (const m of docSpec.mistakes) {
      if (!appliedIds.has(m.id)) {
        throw new Error(`Document ${docSpec.documentId}: mistake ${m.id} (${m.condition}) was never triggered!`);
      }
    }
  }

  const pdfBytes = writer.serialize({ catalogNum, infoNum });
  const cleanMistakes = recordedMistakes.map(({ _id, ...rest }) => rest);

  return {
    pdfBytes,
    pages: pages.length,
    mistakes: cleanMistakes,
  };
}
