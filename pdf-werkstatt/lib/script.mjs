// Wandelt die Lesestruktur einer Seite aus pdf-guide/reader.mjs in ein
// fortlaufendes Vorleseskript um — in exakt derselben Reihenfolge.

const clean = (s) =>
  typeof s === 'string'
    ? s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim()
    : '';

// Der Leser trennt Textstücke, meist Zeilen, mit « | ». Das wird nicht vorgelesen.
const contentText = (node) => clean(node.actualText || String(node.text || '').replaceAll(' | ', ' '));

const firstBox = (node) => {
  if (!node) return null;
  if (Array.isArray(node.box) && node.box.length === 4) return node.box;
  for (const child of node.items ?? []) {
    const b = firstBox(child);
    if (b) return b;
  }
  return null;
};

const unionBox = (boxes) => {
  const valid = boxes.filter((b) => Array.isArray(b) && b.length === 4);
  if (!valid.length) return null;
  return [
    Math.min(...valid.map((b) => b[0])),
    Math.min(...valid.map((b) => b[1])),
    Math.max(...valid.map((b) => b[2])),
    Math.max(...valid.map((b) => b[3])),
  ];
};

const collectVisibleText = (node) => {
  if (!node) return '';
  if (node.kind === 'content') return contentText(node);
  if (node.kind === 'object') return '';
  if (node.kind === 'tag') {
    const a = node.attributes ?? {};
    if (typeof a['/ActualText'] === 'string' && a['/ActualText'].trim()) {
      return clean(a['/ActualText']);
    }
    const parts = [];
    for (const child of node.items ?? []) {
      const t = collectVisibleText(child);
      if (t) parts.push(t);
    }
    return parts.join(' ').trim();
  }
  return '';
};

const collectObjectDesc = (node) => {
  if (!node) return '';
  if (node.kind === 'object') {
    const a = node.attributes ?? {};
    return clean(a['/TU'] || a['/Contents'] || a['/T'] || '');
  }
  if (node.kind === 'tag') {
    const parts = [];
    for (const child of node.items ?? []) {
      const t = collectObjectDesc(child);
      if (t) parts.push(t);
    }
    return parts.join(' ').trim();
  }
  return '';
};

const collectText = (node) => {
  if (!node) return '';
  if (node.kind === 'content') {
    return contentText(node);
  }
  if (node.kind === 'object') {
    const a = node.attributes ?? {};
    return clean(a['/TU'] || a['/Contents'] || a['/T'] || '');
  }
  if (node.kind === 'tag') {
    const a = node.attributes ?? {};
    if (typeof a['/ActualText'] === 'string' && a['/ActualText'].trim()) {
      return clean(a['/ActualText']);
    }
    if (node.role === '/Link') {
      const alt = clean(a['/Alt'] || '');
      if (alt) return alt;
      const visible = collectVisibleText(node);
      const desc = collectObjectDesc(node);
      if (visible && desc) {
        const vl = visible.toLowerCase();
        const dl = desc.toLowerCase();
        if (vl === dl || dl.includes(vl)) return desc;
        if (vl.includes(dl)) return visible;
        return visible;
      }
      return visible || desc;
    }
    const parts = [];
    for (const child of node.items ?? []) {
      const t = collectText(child);
      if (t) parts.push(t);
    }
    return parts.join(' ').trim();
  }
  return '';
};

const resolvedAttr = (node, key) => {
  const list = node?.attributes?.resolved;
  if (!Array.isArray(list)) return null;
  for (const entry of list) {
    if (entry && typeof entry === 'object' && entry[key] !== undefined) {
      return entry[key];
    }
  }
  return null;
};

const listKindLabel = (node) => {
  const numbering = resolvedAttr(node, '/ListNumbering');
  if (
    numbering === '/Decimal' ||
    numbering === '/UpperRoman' ||
    numbering === '/LowerRoman' ||
    numbering === '/UpperAlpha' ||
    numbering === '/LowerAlpha'
  ) {
    return 'Nummerierte Liste';
  }
  if (numbering === '/Disc' || numbering === '/Circle' || numbering === '/Square') {
    return 'Aufzählungsliste';
  }
  return 'Liste';
};

function extractTableStructure(tableNode) {
  const rowNodes = [];
  const walkRows = (n, section) => {
    for (const child of n.items ?? []) {
      if (child.kind !== 'tag') continue;
      if (child.role === '/THead') walkRows(child, 'head');
      else if (child.role === '/TBody') walkRows(child, 'body');
      else if (child.role === '/TFoot') walkRows(child, 'foot');
      else if (child.role === '/TR') rowNodes.push({ node: child, section });
      else walkRows(child, section);
    }
  };
  walkRows(tableNode, 'body');

  const grid = [];
  const thById = new Map();
  let maxCols = 0;

  for (let r = 0; r < rowNodes.length; r++) {
    const { node: tr, section } = rowNodes[r];
    if (!grid[r]) grid[r] = [];
    let c = 0;
    const cellNodes = (tr.items ?? []).filter(
      (x) => x.kind === 'tag' && (x.role === '/TH' || x.role === '/TD')
    );
    for (const cell of cellNodes) {
      while (grid[r][c]) c++;
      const colSpan = Math.max(1, Number(resolvedAttr(cell, '/ColSpan')) || 1);
      const rowSpan = Math.max(1, Number(resolvedAttr(cell, '/RowSpan')) || 1);
      const scope = resolvedAttr(cell, '/Scope') || null;
      const headersAttr = resolvedAttr(cell, '/Headers');
      const headersIds = Array.isArray(headersAttr)
        ? headersAttr.map((x) => clean(String(x))).filter(Boolean)
        : typeof headersAttr === 'string' && headersAttr.trim()
          ? [clean(headersAttr)]
          : [];
      const cellId = clean(cell.attributes?.['/ID'] || '');
      const text = collectText(cell);
      const box = cell.box || firstBox(cell);
      const cellInfo = {
        objectId: cell.id || null,
        role: cell.role,
        isHeader: cell.role === '/TH',
        section,
        row: r,
        col: c,
        rowSpan,
        colSpan,
        scope,
        headersIds,
        cellId,
        text,
        box,
        colHeaders: [],
        rowHeaders: [],
        stepIndex: -1,
      };
      if (cellInfo.isHeader && cellId) {
        thById.set(cellId, cellInfo);
      }
      for (let dr = 0; dr < rowSpan; dr++) {
        if (!grid[r + dr]) grid[r + dr] = [];
        for (let dc = 0; dc < colSpan; dc++) {
          grid[r + dr][c + dc] = cellInfo;
        }
      }
      c += colSpan;
      if (c > maxCols) maxCols = c;
    }
  }

  // Zugehörige Kopfzellen pro Datenzelle bestimmen (ehrlich anhand /TH, /Scope, /Headers)
  const seenCells = new Set();
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < maxCols; c++) {
      const cell = grid[r]?.[c];
      if (!cell || seenCells.has(cell)) continue;
      seenCells.add(cell);
      if (cell.isHeader) continue;

      if (cell.headersIds.length) {
        for (const hid of cell.headersIds) {
          const h = thById.get(hid);
          if (!h) continue;
          if (h.row < cell.row) {
            cell.colHeaders.push({ text: h.text, box: h.box, objectId: h.objectId, row: h.row, col: h.col });
          } else {
            cell.rowHeaders.push({ text: h.text, box: h.box, objectId: h.objectId, row: h.row, col: h.col });
          }
        }
      } else {
        // Spaltenköpfe oberhalb in derselben Spalte
        const addedCol = new Set();
        for (let rr = 0; rr < cell.row; rr++) {
          const h = grid[rr]?.[cell.col];
          if (!h || !h.isHeader || addedCol.has(h)) continue;
          if (h.scope === '/Column' || h.scope === '/Both' || (!h.scope && (h.section === 'head' || h.row === 0))) {
            addedCol.add(h);
            cell.colHeaders.push({ text: h.text, box: h.box, objectId: h.objectId, row: h.row, col: h.col });
          }
        }
        // Zeilenköpfe links in derselben Zeile
        const addedRow = new Set();
        for (let cc = 0; cc < cell.col; cc++) {
          const h = grid[cell.row]?.[cc];
          if (!h || !h.isHeader || addedRow.has(h)) continue;
          if (h.scope === '/Row' || h.scope === '/Both' || (!h.scope && h.col === 0)) {
            addedRow.add(h);
            cell.rowHeaders.push({ text: h.text, box: h.box, objectId: h.objectId, row: h.row, col: h.col });
          }
        }
      }
    }
  }

  return {
    tableId: tableNode.id || null,
    rows: grid.length,
    cols: maxCols,
    grid,
    box: tableNode.box || unionBox(Array.from(seenCells).map((x) => x.box)),
  };
}

export function buildPageScript(page, docLanguage = 'de-CH') {
  const steps = [];
  const tables = [];
  const tableCellLookup = new Map();
  let tableCounter = 0;

  const pushStep = (step) => {
    const idx = steps.length;
    steps.push({
      index: idx,
      cue: step.cue || '',
      text: step.text || '',
      spoken: step.spoken || [step.cue, step.text].filter(Boolean).join('. '),
      lang: step.lang || page.language || docLanguage || 'de-CH',
      box: step.box || null,
      objectId: step.objectId || null,
      ancestorIds: step.ancestorIds || [],
      role: step.role || null,
      kind: step.kind || 'text',
      tableMeta: step.tableMeta || null,
      missingDesc: Boolean(step.missingDesc),
      linkDesc: step.linkDesc || null,
    });
    return idx;
  };

  const walk = (node, lang, ancestors = [], currentTable = null) => {
    if (!node) return;
    const effectiveLang = node.language || lang || page.language || docLanguage || 'de-CH';

    if (node.kind === 'tag') {
      const role = node.role || '';
      const nextAncestors = node.id ? [...ancestors, node.id] : ancestors;
      const alt = clean(node.attributes?.['/Alt'] || '');
      const actual = clean(node.attributes?.['/ActualText'] || '');

      // Überschriften H1..H6 oder H
      const hMatch = role.match(/^\/H(\d+)?$/);
      if (hMatch) {
        const level = hMatch[1] ? Number(hMatch[1]) : null;
        const cue = level ? `Überschrift, Ebene ${level}` : 'Überschrift';
        const text = collectText(node);
        const box = node.box || firstBox(node);
        if (text || box) {
          pushStep({
            cue,
            text: text || '(ohne Text)',
            spoken: text ? `${cue}. ${text}` : cue,
            lang: effectiveLang,
            box,
            objectId: node.id,
            ancestorIds: nextAncestors,
            role,
            kind: 'heading',
          });
        }
        return;
      }

      // Abbildungen / Grafiken
      if (role === '/Figure') {
        const box = node.box || firstBox(node);
        const innerText = collectText(node);
        if (alt) {
          pushStep({
            cue: 'Bild',
            text: alt,
            spoken: `Bild: ${alt}`,
            lang: effectiveLang,
            box,
            objectId: node.id,
            ancestorIds: nextAncestors,
            role,
            kind: 'figure',
          });
        } else if (actual) {
          pushStep({
            cue: 'Bild (Ersatztext)',
            text: actual,
            spoken: `Bild, Ersatztext: ${actual}`,
            lang: effectiveLang,
            box,
            objectId: node.id,
            ancestorIds: nextAncestors,
            role,
            kind: 'figure',
          });
        } else {
          pushStep({
            cue: 'Bild, ohne Beschreibung',
            text: innerText || '',
            spoken: innerText ? `Bild, ohne Beschreibung. ${innerText}` : 'Bild, ohne Beschreibung',
            lang: effectiveLang,
            box,
            objectId: node.id,
            ancestorIds: nextAncestors,
            role,
            kind: 'figure',
            missingDesc: true,
          });
        }
        return;
      }

      // Formeln
      if (role === '/Formula') {
        const box = node.box || firstBox(node);
        const innerText = collectText(node);
        if (alt) {
          pushStep({
            cue: 'Formel',
            text: alt,
            spoken: `Formel: ${alt}`,
            lang: effectiveLang,
            box,
            objectId: node.id,
            ancestorIds: nextAncestors,
            role,
            kind: 'formula',
          });
        } else {
          pushStep({
            cue: 'Formel, ohne Beschreibung',
            text: innerText || '',
            spoken: innerText ? `Formel, ohne Beschreibung. ${innerText}` : 'Formel, ohne Beschreibung',
            lang: effectiveLang,
            box,
            objectId: node.id,
            ancestorIds: nextAncestors,
            role,
            kind: 'formula',
            missingDesc: true,
          });
        }
        return;
      }

      // Tabelle
      if (role === '/Table') {
        const tStruct = extractTableStructure(node);
        const tIndex = tableCounter++;
        const tableKey = tStruct.tableId || `table-${page.number}-${tIndex}`;
        const cue = `Tabelle, ${tStruct.rows} ${tStruct.rows === 1 ? 'Zeile' : 'Zeilen'}, ${tStruct.cols} ${tStruct.cols === 1 ? 'Spalte' : 'Spalten'}`;
        pushStep({
          cue,
          text: '',
          spoken: cue,
          lang: effectiveLang,
          box: tStruct.box,
          objectId: node.id,
          ancestorIds: nextAncestors,
          role,
          kind: 'table-start',
          tableMeta: { tableKey, rows: tStruct.rows, cols: tStruct.cols, isTableStart: true },
        });

        const uniqueCells = new Map();
        for (const row of tStruct.grid) {
          for (const cell of row ?? []) {
            if (cell && cell.objectId && !uniqueCells.has(cell.objectId)) {
              uniqueCells.set(cell.objectId, cell);
            }
          }
        }
        for (const [cid, cinfo] of uniqueCells) {
          tableCellLookup.set(cid, { tableKey, cell: cinfo, rows: tStruct.rows, cols: tStruct.cols });
        }

        const tableCtx = { tableKey, struct: tStruct };
        for (const child of node.items ?? []) {
          walk(child, effectiveLang, nextAncestors, tableCtx);
        }

        tables.push({
          tableKey,
          objectId: node.id || null,
          rows: tStruct.rows,
          cols: tStruct.cols,
          box: tStruct.box,
          cells: tStruct.grid.map((row) =>
            (row ?? []).map((cell) =>
              cell
                ? {
                    objectId: cell.objectId,
                    role: cell.role,
                    isHeader: cell.isHeader,
                    row: cell.row,
                    col: cell.col,
                    rowSpan: cell.rowSpan,
                    colSpan: cell.colSpan,
                    scope: cell.scope,
                    text: cell.text,
                    box: cell.box,
                    colHeaders: cell.colHeaders,
                    rowHeaders: cell.rowHeaders,
                    stepIndex: cell.stepIndex,
                  }
                : null
            )
          ),
        });
        return;
      }

      // Tabellenzellen (TH / TD)
      if ((role === '/TH' || role === '/TD') && currentTable) {
        const looked = node.id ? tableCellLookup.get(node.id) : null;
        const cell = looked?.cell || null;
        const text = collectText(node);
        const box = node.box || firstBox(node);
        let cue = role === '/TH' ? 'Kopfzelle' : 'Zelle';
        const headerParts = [];
        if (cell) {
          if (cell.isHeader) {
            const scopeLabel =
              cell.scope === '/Column'
                ? 'Spaltenkopf'
                : cell.scope === '/Row'
                  ? 'Zeilenkopf'
                  : cell.scope === '/Both'
                    ? 'Spalten- und Zeilenkopf'
                    : 'Tabellenkopf';
            cue = `${scopeLabel}, Zeile ${cell.row + 1}, Spalte ${cell.col + 1}`;
          } else {
            const colNames = cell.colHeaders.map((h) => h.text).filter(Boolean);
            const rowNames = cell.rowHeaders.map((h) => h.text).filter(Boolean);
            if (colNames.length) headerParts.push(`Spalte ${colNames.join(' / ')}`);
            if (rowNames.length) headerParts.push(`Zeile ${rowNames.join(' / ')}`);
            cue = headerParts.length
              ? headerParts.join(', ')
              : `Zelle, Zeile ${cell.row + 1}, Spalte ${cell.col + 1}, ohne Kopf`;
          }
        }
        const idx = pushStep({
          cue,
          text: text || '(leer)',
          spoken: text ? `${cue}: ${text}` : cue,
          lang: effectiveLang,
          box,
          objectId: node.id,
          ancestorIds: nextAncestors,
          role,
          kind: 'table-cell',
          tableMeta: cell
            ? {
                tableKey: currentTable.tableKey,
                row: cell.row,
                col: cell.col,
                rows: currentTable.struct.rows,
                cols: currentTable.struct.cols,
                isHeader: cell.isHeader,
                scope: cell.scope,
                colHeaders: cell.colHeaders,
                rowHeaders: cell.rowHeaders,
              }
            : null,
        });
        if (cell) cell.stepIndex = idx;
        return;
      }

      // Listen
      if (role === '/L') {
        const itemCount = (node.items ?? []).filter((x) => x.kind === 'tag' && x.role === '/LI').length;
        const kindLabel = listKindLabel(node);
        const cue = itemCount ? `${kindLabel}, ${itemCount} ${itemCount === 1 ? 'Eintrag' : 'Einträge'}` : kindLabel;
        pushStep({
          cue,
          text: '',
          spoken: cue,
          lang: effectiveLang,
          box: node.box || firstBox(node),
          objectId: node.id,
          ancestorIds: nextAncestors,
          role,
          kind: 'list-start',
        });
        for (const child of node.items ?? []) {
          walk(child, effectiveLang, nextAncestors, currentTable);
        }
        return;
      }

      // Listeneintrag
      if (role === '/LI') {
        const text = collectText(node);
        const box = node.box || firstBox(node);
        if (text) {
          pushStep({
            cue: 'Listenpunkt',
            text,
            spoken: text,
            lang: effectiveLang,
            box,
            objectId: node.id,
            ancestorIds: nextAncestors,
            role,
            kind: 'list-item',
          });
          return;
        }
      }

      // Legende (Caption)
      if (role === '/Caption') {
        const text = collectText(node);
        const box = node.box || firstBox(node);
        if (text || box) {
          pushStep({
            cue: 'Legende',
            text: text || '(ohne Text)',
            spoken: text ? `Legende: ${text}` : 'Legende',
            lang: effectiveLang,
            box,
            objectId: node.id,
            ancestorIds: nextAncestors,
            role,
            kind: 'caption',
          });
        }
        return;
      }

      // Anmerkung / Fussnote (Note)
      if (role === '/Note') {
        const text = collectText(node);
        const box = node.box || firstBox(node);
        const noteId = clean(node.attributes?.['/ID'] || '');
        const cue = noteId ? `Anmerkung (${noteId})` : 'Anmerkung';
        if (text || box) {
          pushStep({
            cue,
            text: text || '(ohne Text)',
            spoken: text ? `Anmerkung: ${text}` : 'Anmerkung',
            lang: effectiveLang,
            box,
            objectId: node.id,
            ancestorIds: nextAncestors,
            role,
            kind: 'note',
          });
        }
        return;
      }

      // Link: sichtbarer Text und Beschreibung nicht doppelt vorlesen
      if (role === '/Link') {
        const visible = collectVisibleText(node);
        const desc = collectObjectDesc(node);
        let text = alt;
        let linkDesc = null;
        if (!text) {
          if (visible && desc) {
            const vl = visible.toLowerCase();
            const dl = desc.toLowerCase();
            if (vl === dl || dl.includes(vl)) {
              text = desc;
            } else if (vl.includes(dl)) {
              text = visible;
            } else {
              text = visible;
              linkDesc = desc;
            }
          } else {
            text = visible || desc;
          }
        }
        const box = node.box || firstBox(node);
        if (text || box) {
          pushStep({
            cue: text ? 'Link' : 'Link, ohne Beschreibung',
            text: text || '',
            spoken: text ? `Link: ${text}` : 'Link, ohne Beschreibung',
            lang: effectiveLang,
            box,
            objectId: node.id,
            ancestorIds: nextAncestors,
            role,
            kind: 'link',
            missingDesc: !text,
            linkDesc,
          });
        }
        return;
      }

      // Zitat (BlockQuote)
      if (role === '/BlockQuote') {
        const hasComplex = (node.items ?? []).some(
          (x) => x.kind === 'tag' && !['/Span', '/Reference'].includes(x.role)
        );
        if (!hasComplex) {
          const text = collectText(node);
          const box = node.box || firstBox(node);
          if (text) {
            pushStep({
              cue: 'Zitat',
              text,
              spoken: `Zitat: ${text}`,
              lang: effectiveLang,
              box,
              objectId: node.id,
              ancestorIds: nextAncestors,
              role,
              kind: 'quote',
            });
            return;
          }
        }
      }

      // Einfacher Absatz (P) ohne eingebettete Block-Strukturen
      if (role === '/P') {
        const hasBlockChild = (node.items ?? []).some(
          (x) =>
            x.kind === 'tag' &&
            !['/Span', '/Reference', '/Code', '/Quote', '/Em', '/Strong', '/Sub', '/Sup'].includes(x.role)
        );
        if (!hasBlockChild) {
          const text = actual || collectText(node);
          const box = node.box || firstBox(node);
          if (text) {
            pushStep({
              cue: '',
              text,
              spoken: text,
              lang: effectiveLang,
              box,
              objectId: node.id,
              ancestorIds: nextAncestors,
              role,
              kind: 'paragraph',
            });
            return;
          }
        }
      }

      // Wenn ein Tag einen eigenen /Alt oder /ActualText hat und keine Kinder
      if (!(node.items?.length) && (alt || actual)) {
        const text = alt || actual;
        pushStep({
          cue: role.replace(/^\//, ''),
          text,
          spoken: text,
          lang: effectiveLang,
          box: node.box || null,
          objectId: node.id,
          ancestorIds: nextAncestors,
          role,
          kind: 'text',
        });
        return;
      }

      // Container: Kinder in exakter reader.mjs-Reihenfolge durchlaufen
      for (const child of node.items ?? []) {
        walk(child, effectiveLang, nextAncestors, currentTable);
      }
      return;
    }

    if (node.kind === 'content') {
      const text = contentText(node);
      if (text) {
        pushStep({
          cue: '',
          text,
          spoken: text,
          lang: effectiveLang,
          box: node.box || null,
          objectId: node.id || ancestors[ancestors.length - 1] || null,
          ancestorIds: ancestors,
          role: null,
          kind: 'text',
        });
      }
      return;
    }

    if (node.kind === 'object') {
      const a = node.attributes ?? {};
      const subtype = String(a['/Subtype'] || '').replace(/^\//, '');
      const label = clean(a['/TU'] || a['/Contents'] || a['/T'] || '');
      const cue =
        subtype === 'Link'
          ? label
            ? 'Link'
            : 'Link, ohne Beschreibung'
          : subtype === 'Widget'
            ? label
              ? 'Eingabefeld'
              : 'Eingabefeld, ohne Bezeichnung'
            : subtype || 'Interaktives Element';
      pushStep({
        cue,
        text: label,
        spoken: label ? `${cue}: ${label}` : cue,
        lang: effectiveLang,
        box: node.box || null,
        objectId: node.id || ancestors[ancestors.length - 1] || null,
        ancestorIds: ancestors,
        role: subtype ? `/${subtype}` : null,
        kind: 'object',
        missingDesc: !label,
      });
    }
  };

  for (const root of page.tree ?? []) {
    walk(root, page.language || docLanguage || 'de-CH', [], null);
  }

  const artifacts = (page.artifacts ?? [])
    .filter((a) => clean(a.text))
    .map((a) => ({
      text: clean(a.text),
      subtype: String(a.attributes?.['/Subtype'] || '').replace(/^\//, '') || null,
      box: a.box || null,
    }));

  const unmarked = (page.unmarked ?? [])
    .filter((u) => clean(u.text))
    .map((u) => ({
      text: clean(u.text),
      box: u.box || null,
    }));

  return {
    pageNumber: page.number,
    language: page.language || docLanguage || 'de-CH',
    steps,
    tables,
    artifacts,
    unmarked,
  };
}

// Extrahiert die reine Text-Reihenfolge direkt aus einem reader.mjs-Seitenbaum,
// um im Test zu beweisen, dass buildPageScript dieselbe Reihenfolge wie reader.mjs hat.
export function readerTextOrder(page) {
  const out = [];
  const walk = (node) => {
    if (!node) return;
    if (node.kind === 'tag') {
      const alt = clean(node.attributes?.['/Alt'] || '');
      const actual = clean(node.attributes?.['/ActualText'] || '');
      if (node.role === '/Figure' || node.role === '/Formula') {
        if (alt) {
          out.push(alt);
          return;
        }
        if (actual) {
          out.push(actual);
          return;
        }
      }
      if (actual) {
        out.push(actual);
        return;
      }
      for (const c of node.items ?? []) walk(c);
      return;
    }
    if (node.kind === 'content') {
      const t = contentText(node);
      if (t) out.push(t);
      return;
    }
    if (node.kind === 'object') {
      const a = node.attributes ?? {};
      const t = clean(a['/TU'] || a['/Contents'] || a['/T'] || '');
      if (t) out.push(t);
    }
  };
  for (const r of page.tree ?? []) walk(r);
  return out;
}
