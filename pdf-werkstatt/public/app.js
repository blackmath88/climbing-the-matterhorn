'use strict';

(() => {
  const TOKEN = document.querySelector('meta[name="werkstatt-token"]')?.content || '';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const state = {
    view: 'arrive',
    session: null,
    pageNumber: 1,
    pageData: null,
    activeStep: -1,
    playing: false,
    paused: false,
    playTimer: null,
    decisions: new Map(), // itemId -> { choice, text, order }
    activeTableCell: null, // { tableKey, row, col }
    compareSide: 'before', // 'before' | 'after'
    comparePlaying: false,
    compareStep: -1,
    compareTimer: null,
    comparePage: 1,
    comparePageData: null,
    folderRows: [],
    pollTimer: null,
  };

  const $ = (id) => document.getElementById(id);

  // Hilfsfunktionen für sicheres DOM ohne innerHTML
  function clear(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = String(v);
      else if (k.startsWith('data-')) node.setAttribute(k, String(v));
      else if (k.startsWith('aria-')) node.setAttribute(k, String(v));
      else if (k in node && k !== 'list') node[k] = v;
      else node.setAttribute(k, String(v));
    }
    for (const child of Array.isArray(children) ? children : [children]) {
      if (child === null || child === undefined) continue;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
  }

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== null && v !== undefined) node.setAttribute(k, String(v));
    }
    return node;
  }

  function announce(msg) {
    const bar = $('live-status');
    bar.textContent = '';
    if (!msg) return;
    requestAnimationFrame(() => {
      bar.textContent = msg;
    });
  }

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // API-Helfer mit Sitzungstoken
  async function apiJson(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set('X-Werkstatt-Token', TOKEN);
    if (options.body && !(options.body instanceof ArrayBuffer) && !(options.body instanceof Blob) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json; charset=utf-8');
    }
    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Anfrage fehlgeschlagen (${res.status}).`);
    }
    return data;
  }

  // Sprachausgabe (nur auf ausdrücklichen Wunsch, sofort stoppbar)
  function stopSpeech() {
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignorieren
      }
    }
  }

  function speakText(text, lang, onEnd) {
    stopSpeech();
    const useVoice = $('chk-speech')?.checked && 'speechSynthesis' in window;
    if (!useVoice || !text) {
      const delay = Math.min(2400, Math.max(650, text.length * 16));
      const timer = setTimeout(() => onEnd && onEnd(), delay);
      return {
        cancel: () => clearTimeout(timer),
      };
    }
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (onEnd) onEnd();
    };
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = lang || 'de-CH';
    utt.onend = finish;
    utt.onerror = finish;
    // Sicherheits-Fallback falls Browser ohne Stimmen-Engine kein onend feuert
    const fallback = setTimeout(finish, Math.max(4000, text.length * 120));
    try {
      window.speechSynthesis.speak(utt);
    } catch {
      clearTimeout(fallback);
      finish();
    }
    return {
      cancel: () => {
        finished = true;
        clearTimeout(fallback);
        stopSpeech();
      },
    };
  }

  function speakSnippet(text, lang) {
    stopPlayback();
    stopComparePlayback();
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        utt.lang = lang || state.session?.language || 'de-CH';
        window.speechSynthesis.speak(utt);
      } catch {
        // Ignorieren
      }
    }
    announce(`Vorgelesen: ${text}`);
  }

  // Theme-Umschalter (Hell / Dunkel)
  function initTheme() {
    const saved = localStorage.getItem('werkstatt-theme');
    const prefersDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initial = saved === 'dark' || saved === 'light' ? saved : prefersDark ? 'dark' : 'light';
    applyTheme(initial);
    $('btn-theme').addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try {
        localStorage.setItem('werkstatt-theme', next);
      } catch {
        // Ignorieren
      }
    });
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const btn = $('btn-theme');
    btn.textContent = theme === 'dark' ? 'Hell' : 'Dunkel';
    btn.setAttribute('aria-pressed', String(theme === 'dark'));
  }

  // Ansichts-Wechsel
  function showView(name) {
    stopPlayback();
    stopComparePlayback();
    if (state.view !== name) window.scrollTo(0, 0);
    state.view = name;
    for (const v of ['arrive', 'workshop', 'compare', 'folder']) {
      $(`view-${v}`).hidden = v !== name;
      const navBtn = $(`nav-${v}`);
      if (navBtn) {
        if (v === name) navBtn.setAttribute('aria-current', 'page');
        else navBtn.removeAttribute('aria-current');
      }
    }
    $('nav-workshop').hidden = !state.session;
    $('nav-compare').hidden = !state.session?.repaired;
    $('hauptinhalt').focus({ preventScroll: true });
  }

  // Beispiele laden
  async function loadExamples() {
    try {
      const data = await apiJson('/api/examples');
      const list = $('example-list');
      clear(list);
      for (const ex of data.examples || []) {
        const btn = el('button', {
          type: 'button',
          class: 'btn-quiet',
          text: 'Beispiel öffnen',
          'data-example-id': ex.id,
        });
        btn.addEventListener('click', () => openExample(ex.id, ex.title));

        const row = el('li', { class: 'example-row' }, [
          el('div', { class: 'example-info' }, [
            el('div', { class: 'example-title', text: ex.title }),
            el('div', { class: 'example-sub', text: ex.subtitle }),
            el('p', { class: 'example-focus', text: ex.focus }),
          ]),
          btn,
        ]);
        list.appendChild(row);
      }
    } catch (err) {
      showArriveError(err.message);
    }
  }

  function showArriveProgress(msg) {
    const p = $('arrive-progress');
    p.hidden = !msg;
    p.textContent = msg || '';
    if (msg) announce(msg);
  }

  function showArriveError(msg) {
    const e = $('arrive-error');
    e.hidden = !msg;
    e.textContent = msg || '';
  }

  async function openExample(id, title) {
    showArriveError('');
    showArriveProgress(`Öffne Beispiel «${title}» und lese die Lesestruktur…`);
    try {
      const summary = await apiJson('/api/open-example', {
        method: 'POST',
        body: JSON.stringify({ id }),
      });
      showArriveProgress('');
      await enterWorkshop(summary);
    } catch (err) {
      showArriveProgress('');
      showArriveError(err.message);
    }
  }

  async function openUploadedFile(file) {
    showArriveError('');
    if (!file) return;
    showArriveProgress(`Lese «${file.name}» und baue das Vorleseskript…`);
    try {
      const buf = await file.arrayBuffer();
      const summary = await apiJson('/api/open-upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/pdf',
          'X-File-Name': encodeURIComponent(file.name),
        },
        body: buf,
      });
      showArriveProgress('');
      await enterWorkshop(summary);
    } catch (err) {
      showArriveProgress('');
      showArriveError(err.message);
    }
  }

  // Werkstatt betreten
  async function enterWorkshop(summary) {
    clearPoll();
    state.session = summary;
    state.pageNumber = 1;
    state.decisions = new Map();
    state.activeStep = -1;
    state.activeTableCell = null;

    renderWorkshopHeader();
    showView('workshop');
    await loadPage(1);

    if (summary.analysisStatus === 'running') {
      startAnalysisPoll();
    }
  }

  function clearPoll() {
    if (state.pollTimer) {
      clearTimeout(state.pollTimer);
      state.pollTimer = null;
    }
  }

  function startAnalysisPoll() {
    clearPoll();
    if (!state.session) return;
    const sessionId = state.session.sessionId;
    state.pollTimer = setTimeout(async () => {
      if (!state.session || state.session.sessionId !== sessionId) return;
      try {
        const updated = await apiJson(`/api/session/${sessionId}`);
        state.session = updated;
        renderWorkshopHeader();
        if (updated.analysisStatus === 'running') {
          startAnalysisPoll();
        } else {
          await loadPage(state.pageNumber, { keepStep: true });
          announce('Prüfung der lokalen Dateiregeln abgeschlossen.');
        }
      } catch {
        // Still abbrechen
      }
    }, 900);
  }

  function renderWorkshopHeader() {
    const s = state.session;
    if (!s) return;
    $('doc-title').textContent = s.title || s.displayName;

    const parts = [
      s.displayName,
      `${s.pageCount} ${s.pageCount === 1 ? 'Seite' : 'Seiten'}`,
      s.language ? `Sprache: ${s.language}` : 'Dokumentsprache nicht angegeben',
    ];
    if (s.analysisStatus === 'running') {
      parts.push('Dateiregeln werden im Hintergrund geprüft…');
    } else if (s.counts.totalFindings === 0) {
      parts.push('Keine Hinweise aus den lokalen Regeln');
    } else {
      const fText = `${s.counts.totalFindings} ${s.counts.totalFindings === 1 ? 'Hinweis' : 'Hinweise'}`;
      const rText = s.counts.repairable
        ? `, davon ${s.counts.repairable} direkt reparierbar`
        : '';
      parts.push(fText + rText);
    }
    $('doc-sub').textContent = parts.join(' · ');

    const notice = $('workshop-notice');
    if (s.issues && s.issues.length) {
      notice.hidden = false;
      notice.textContent = s.issues.join(' ');
    } else if (s.analysisStatus === 'running') {
      notice.hidden = false;
      notice.textContent =
        'Das Vorleseskript ist bereit. Die lokalen Dateiregeln werden für alle Seiten im Hintergrund geprüft.';
    } else {
      notice.hidden = true;
      notice.textContent = '';
    }

    // Seitenleiste
    const strip = $('page-strip');
    if (s.pageCount > 1) {
      strip.hidden = false;
      const sel = $('page-select');
      clear(sel);
      for (const p of s.pagesOverview) {
        const label = p.findingCount
          ? `${p.page} (${p.findingCount} ${p.findingCount === 1 ? 'Hinweis' : 'Hinweise'})`
          : String(p.page);
        sel.appendChild(el('option', { value: String(p.page), text: label }));
      }
      sel.value = String(state.pageNumber);
      $('page-count-label').textContent = `von ${s.pageCount}`;
      $('btn-prev-page').disabled = state.pageNumber <= 1;
      $('btn-next-page').disabled = state.pageNumber >= s.pageCount;

      const pagesWithFindings = s.pagesOverview.filter((p) => p.findingCount > 0).map((p) => p.page);
      $('page-finding-hint').textContent = pagesWithFindings.length
        ? `Hinweise auf ${pagesWithFindings.length === 1 ? 'Seite' : 'den Seiten'} ${pagesWithFindings.join(', ')}`
        : '';
    } else {
      strip.hidden = true;
    }

    $('nav-compare').hidden = !s.repaired;
  }

  // Seite laden (lazy per Seite!)
  async function loadPage(num, { keepStep = false } = {}) {
    if (!state.session) return;
    stopPlayback();
    state.pageNumber = num;
    state.activeTableCell = null;
    if (!keepStep) state.activeStep = -1;

    renderWorkshopHeader();
    $('workshop-error').hidden = true;

    const img = $('page-image');
    img.alt = `Seitenbild von Seite ${num}`;
    img.src = `/api/session/${state.session.sessionId}/page/${num}/image?token=${encodeURIComponent(TOKEN)}`;

    try {
      const data = await apiJson(`/api/session/${state.session.sessionId}/page/${num}`);
      state.pageData = data;
      renderPageScript();
      renderTableExplorer();
      renderPageExtras();
      renderApplyBar();
      renderReadingThread();
      updateStepCounter();
      announce(`Seite ${num} von ${data.pageCount} geladen, ${data.script.steps.length} Vorleseschritte.`);
    } catch (err) {
      $('workshop-error').hidden = false;
      $('workshop-error').textContent = err.message;
    }
  }

  // Zuordnung von Fundstellen & Plan-Einträgen zu Vorleseschritten
  function boxOverlap(a, b) {
    if (!a || !b) return 0;
    const x = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]));
    const y = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const areaA = Math.max(1e-6, (a[2] - a[0]) * (a[3] - a[1]));
    const areaB = Math.max(1e-6, (b[2] - b[0]) * (b[3] - b[1]));
    return (x * y) / Math.min(areaA, areaB);
  }

  function findStepIndexFor(steps, objectId, box) {
    if (objectId) {
      const exact = steps.findIndex((s) => s.objectId === objectId);
      if (exact !== -1) return exact;
      const anc = steps.findIndex((s) => (s.ancestorIds || []).includes(objectId));
      if (anc !== -1) return anc;
    }
    if (box) {
      let bestIdx = -1;
      let bestScore = 0.25;
      for (let i = 0; i < steps.length; i++) {
        const sc = boxOverlap(steps[i].box, box);
        if (sc > bestScore) {
          bestScore = sc;
          bestIdx = i;
        }
      }
      if (bestIdx !== -1) return bestIdx;
    }
    return -1;
  }

  function renderPageScript() {
    const data = state.pageData;
    if (!data) return;
    const { steps, language } = data.script;
    $('script-lang-note').textContent = `Seitensprache: ${language || 'nicht angegeben'}`;

    const list = $('script-list');
    clear(list);

    // Zuordnung: pro Schritt verknüpfte Fundstellen + Reparaturvorschläge
    const stepFindings = new Map();
    const stepPlanItems = new Map();
    const unmatchedFindings = [...(data.docFindings || [])];
    const unmatchedPlanItems = [...(data.docPlanItems || [])];

    const planByFindingId = new Map();
    const consumedPlanIds = new Set();

    for (const item of [...(data.planItems || []), ...(data.docPlanItems || [])]) {
      for (const fid of item.from || []) {
        if (!planByFindingId.has(fid)) planByFindingId.set(fid, item);
      }
    }

    for (const f of data.findings || []) {
      const linkedPlan = planByFindingId.get(f.id) || null;
      const targetObj = f.place?.object || linkedPlan?.object || null;
      const targetBox = f.place?.box || linkedPlan?.box || null;
      const idx = findStepIndexFor(steps, targetObj, targetBox);
      if (idx !== -1) {
        if (!stepFindings.has(idx)) stepFindings.set(idx, []);
        stepFindings.get(idx).push({ finding: f, planItem: linkedPlan });
        if (linkedPlan) consumedPlanIds.add(linkedPlan.id);
      } else {
        unmatchedFindings.push(f);
      }
    }

    for (const item of data.planItems || []) {
      if (consumedPlanIds.has(item.id)) continue;
      const idx = findStepIndexFor(steps, item.object, item.box);
      if (idx !== -1) {
        if (!stepPlanItems.has(idx)) stepPlanItems.set(idx, []);
        stepPlanItems.get(idx).push(item);
        consumedPlanIds.add(item.id);
      } else {
        unmatchedPlanItems.push(item);
      }
    }

    // Dokumentweite / nicht einem Einzelschritt zugeordnete Hinweise oben auf der Seite
    const docBlock = $('doc-level-block');
    clear(docBlock);
    const topPairs = [];
    for (const f of unmatchedFindings) {
      const linkedPlan = planByFindingId.get(f.id) || null;
      if (linkedPlan) consumedPlanIds.add(linkedPlan.id);
      topPairs.push({ finding: f, planItem: linkedPlan });
    }
    for (const item of unmatchedPlanItems) {
      if (!consumedPlanIds.has(item.id)) {
        topPairs.push({ finding: null, planItem: item });
      }
    }
    if (topPairs.length) {
      docBlock.hidden = false;
      for (const pair of topPairs) {
        docBlock.appendChild(buildInlineFindingCard(pair.finding, pair.planItem));
      }
    } else {
      docBlock.hidden = true;
    }

    // Schritte rendern
    if (!steps.length) {
      list.appendChild(
        el('li', { class: 'script-item' }, [
          el('p', {
            class: 'script-text',
            text: 'Auf dieser Seite ist kein Text in der Lesestruktur gespeichert.',
          }),
        ])
      );
      return;
    }

    state.pageData._stepHasFinding = new Set();

    steps.forEach((step, idx) => {
      const attached = stepFindings.get(idx) || [];
      const extraPlans = stepPlanItems.get(idx) || [];
      const hasFinding = attached.length > 0 || extraPlans.length > 0;
      if (hasFinding) state.pageData._stepHasFinding.add(idx);

      const li = el('li', {
        class: `script-item${hasFinding ? ' has-finding' : ''}${idx === state.activeStep ? ' is-active' : ''}`,
        'data-step-index': idx,
        'data-kind': step.kind,
      });

      const btnChildren = [];
      if (step.cue) {
        btnChildren.push(el('span', { class: 'script-cue', text: step.cue }));
      }
      if (step.text) {
        btnChildren.push(el('span', { class: 'script-text', text: step.text }));
      }
      if (step.lang && step.lang !== language) {
        btnChildren.push(el('span', { class: 'script-lang-tag', text: `Sprache: ${step.lang}` }));
      }

      const rowBtn = el('button', { type: 'button', class: 'script-row-btn' }, btnChildren);
      rowBtn.addEventListener('click', () => {
        stopPlayback();
        selectStep(idx, { scroll: false });
      });
      li.appendChild(rowBtn);

      for (const pair of attached) {
        li.appendChild(buildInlineFindingCard(pair.finding, pair.planItem));
      }
      for (const item of extraPlans) {
        li.appendChild(buildInlineFindingCard(null, item));
      }

      list.appendChild(li);
    });
  }

  function buildInlineFindingCard(finding, planItem) {
    const isReview = finding ? finding.category === 'review' : false;
    const originText = finding
      ? isReview
        ? 'Bitte kurz prüfen'
        : 'Die Datei belegt es'
      : 'Hinweis aus dem Reparaturplan';

    const card = el('div', {
      class: `inline-finding${isReview ? ' is-review' : ''}`,
      'data-condition': finding?.condition || planItem?.condition || '',
    });

    card.appendChild(el('div', { class: 'finding-origin', text: originText }));

    if (finding) {
      if (finding.meaning) {
        card.appendChild(el('p', { class: 'finding-experience', text: finding.meaning }));
      }
      const whatParts = [];
      if (finding.label && finding.label !== finding.meaning) whatParts.push(finding.label);
      if (finding.evidence && finding.evidence.length) {
        whatParts.push(finding.evidence.slice(0, 2).join(' · '));
      }
      if (whatParts.length) {
        card.appendChild(el('p', { class: 'finding-what', text: whatParts.join(' — ') }));
      }
    }

    if (planItem) {
      if (planItem.edit) {
        card.appendChild(buildDecisionBox(planItem));
      } else {
        const refBox = el('div', { class: 'refusal-box' }, [
          el('p', {
            class: 'refusal-why',
            text: planItem.certainty || 'Hier wird nichts geändert.',
          }),
          el('p', {
            text:
              planItem.change ||
              'Prüfen Sie diese Stelle im Ausgangsprogramm und exportieren Sie danach eine neue PDF.',
          }),
        ]);
        card.appendChild(refBox);
      }
    }

    const code = finding?.condition || planItem?.condition;
    if (code) {
      card.appendChild(el('div', { class: 'finding-code', text: `Matterhorn ${code}` }));
    }

    return card;
  }

  function buildDecisionBox(item) {
    const saved = state.decisions.get(item.id) || {
      choice: '',
      text: '',
      order: item.order ? item.order.map((_, i) => i) : null,
    };

    const box = el('div', { class: 'decision-box', 'data-plan-item-id': item.id });
    box.appendChild(el('p', { class: 'decision-question', text: item.title }));

    // Vorher / Nachher als zwei abspielbare Kurzskripte
    const beforeText = item.before || '';
    const afterTextEl = el('p', { class: 'ba-text', text: item.after || '' });

    const btnPlayBefore = el('button', {
      type: 'button',
      class: 'btn-mini-play',
      text: 'Anhören',
      'aria-label': `Vorher anhören: ${beforeText}`,
    });
    btnPlayBefore.addEventListener('click', () => speakSnippet(beforeText));

    const btnPlayAfter = el('button', {
      type: 'button',
      class: 'btn-mini-play',
      text: 'Anhören',
      'aria-label': `Nachher anhören: ${afterTextEl.textContent}`,
    });
    btnPlayAfter.addEventListener('click', () => speakSnippet(afterTextEl.textContent));

    const baGrid = el('div', { class: 'before-after-mini' }, [
      el('div', { class: 'ba-snippet' }, [
        el('div', { class: 'ba-label' }, [el('span', { text: 'Vorher' }), btnPlayBefore]),
        el('p', { class: 'ba-text', text: beforeText }),
      ]),
      el('div', { class: 'ba-snippet is-after' }, [
        el('div', { class: 'ba-label' }, [el('span', { text: 'Nachher' }), btnPlayAfter]),
        afterTextEl,
      ]),
    ]);
    box.appendChild(baGrid);

    const updateDecision = (patch) => {
      const current = state.decisions.get(item.id) || {
        choice: '',
        text: '',
        order: item.order ? item.order.map((_, i) => i) : null,
      };
      const next = { ...current, ...patch };
      state.decisions.set(item.id, next);
      renderApplyBar();
    };

    // Eingabefeld / Auswahl / Reihenfolge (dynamisch aus buildPlan — keine fest verdrahteten Reparaturtypen)
    if (item.order && Array.isArray(item.order)) {
      const orderWrap = el('div', { class: 'decision-input-wrap' });
      orderWrap.appendChild(el('p', { text: 'Neue Reihenfolge festlegen:' }));
      const ol = el('ol', { class: 'order-editor', 'aria-label': 'Neue Reihenfolge' });
      const liveMove = el('p', { class: 'sr-only', role: 'status' });

      const currentOrder = saved.order || item.order.map((_, i) => i);

      const renderOrderItems = () => {
        clear(ol);
        currentOrder.forEach((origIdx, pos) => {
          const text = item.order[origIdx];
          const btnUp = el('button', {
            type: 'button',
            class: 'btn-mini-play',
            text: 'Nach oben',
            disabled: pos === 0,
            'aria-label': `Nach oben: ${text}`,
          });
          const btnDown = el('button', {
            type: 'button',
            class: 'btn-mini-play',
            text: 'Nach unten',
            disabled: pos === currentOrder.length - 1,
            'aria-label': `Nach unten: ${text}`,
          });
          btnUp.addEventListener('click', () => {
            if (pos === 0) return;
            [currentOrder[pos - 1], currentOrder[pos]] = [currentOrder[pos], currentOrder[pos - 1]];
            updateDecision({ order: [...currentOrder] });
            renderOrderItems();
            liveMove.textContent = `${text} steht jetzt an Position ${pos}.`;
          });
          btnDown.addEventListener('click', () => {
            if (pos >= currentOrder.length - 1) return;
            [currentOrder[pos + 1], currentOrder[pos]] = [currentOrder[pos], currentOrder[pos + 1]];
            updateDecision({ order: [...currentOrder] });
            renderOrderItems();
            liveMove.textContent = `${text} steht jetzt an Position ${pos + 2}.`;
          });
          ol.appendChild(
            el('li', {}, [
              el('span', { text }),
              el('div', { class: 'order-move-bar' }, [btnUp, btnDown]),
            ])
          );
        });
      };
      renderOrderItems();
      orderWrap.appendChild(ol);
      orderWrap.appendChild(liveMove);
      box.appendChild(orderWrap);
    } else if (item.ask) {
      const inputId = `eingabe-${item.id}`;
      const wrap = el('div', { class: 'decision-input-wrap' });
      wrap.appendChild(el('label', { for: inputId, text: item.ask }));

      if (item.options && Array.isArray(item.options)) {
        const select = el('select', { id: inputId, autocomplete: 'off' });
        select.appendChild(el('option', { value: '', text: 'Bitte wählen' }));
        for (const opt of item.options) {
          select.appendChild(el('option', { value: opt, text: opt }));
        }
        select.value = saved.text || '';
        select.addEventListener('change', () => {
          updateDecision({ text: select.value });
          if (select.value) {
            afterTextEl.textContent =
              item.edit?.op === 'cell'
                ? `Tabellenkopf für: ${select.value}.`
                : `Überschrift der Ebene ${select.value}. Der sichtbare Text bleibt gleich.`;
          } else {
            afterTextEl.textContent = item.after || '';
          }
        });
        wrap.appendChild(select);
      } else {
        const textarea = el('textarea', {
          id: inputId,
          rows: 2,
          maxLength: 2000,
          autocomplete: 'off',
        });
        textarea.value = saved.text || '';
        textarea.addEventListener('input', () => {
          updateDecision({ text: textarea.value });
        });
        wrap.appendChild(textarea);
      }
      box.appendChild(wrap);
    }

    // Radio-Auswahl: nichts ist vorausgewählt!
    const fs = el('fieldset', { class: 'decision-fieldset' });
    fs.appendChild(el('legend', { text: 'Ihr Entscheid (nichts ist vorausgewählt)' }));
    const radioRow = el('div', { class: 'radio-row' });

    for (const val of ['übernehmen', 'nicht übernehmen']) {
      const input = el('input', {
        type: 'radio',
        name: `decision-${item.id}`,
        value: val,
        autocomplete: 'off',
        checked: saved.choice === val,
      });
      input.addEventListener('change', () => {
        if (input.checked) updateDecision({ choice: val });
      });
      radioRow.appendChild(el('label', { class: 'radio-choice' }, [input, document.createTextNode(val)]));
    }

    fs.appendChild(radioRow);
    box.appendChild(fs);
    return box;
  }

  // Tabellen-Erkunder (Zelle für Zelle)
  function renderTableExplorer() {
    const container = $('table-explorer');
    clear(container);
    const tables = state.pageData?.script?.tables || [];
    if (!tables.length) {
      container.hidden = true;
      return;
    }
    container.hidden = false;
    container.appendChild(el('h3', { text: 'Tabelle Zelle für Zelle erkunden' }));
    container.appendChild(
      el('p', {
        class: 'table-explorer-hint',
        text: 'Klicken Sie auf eine Zelle oder bewegen Sie sich mit den Pfeiltasten. Sie sehen und hören, welche Spalten- und Zeilenköpfe zugeordnet sind.',
      })
    );

    const readout = el('div', {
      class: 'table-readout',
      id: 'table-readout',
      text: 'Wählen Sie eine Tabellenzelle, um ihre zugeordneten Köpfe zu prüfen.',
    });
    container.appendChild(readout);

    for (const tbl of tables) {
      const wrap = el('div', { class: 'table-grid-scroll' });
      const tableEl = el('table', { class: 'explorer-grid' });
      const tbody = el('tbody');

      const btnMatrix = [];
      for (let r = 0; r < tbl.rows; r++) {
        const tr = el('tr');
        btnMatrix[r] = [];
        for (let c = 0; c < tbl.cols; c++) {
          const cell = tbl.cells[r]?.[c];
          if (!cell) {
            tr.appendChild(el('td', { text: '' }));
            continue;
          }
          const cellTag = cell.isHeader ? 'th' : 'td';
          const btn = el('button', {
            type: 'button',
            class: 'explorer-cell-btn',
            text: cell.text || '(leer)',
            'data-table-key': tbl.tableKey,
            'data-row': r,
            'data-col': c,
          });
          btn.addEventListener('click', () => selectTableCell(tbl, r, c, readout, tableEl));
          btn.addEventListener('keydown', (ev) => {
            let nr = r;
            let nc = c;
            if (ev.key === 'ArrowRight') nc = Math.min(tbl.cols - 1, c + 1);
            else if (ev.key === 'ArrowLeft') nc = Math.max(0, c - 1);
            else if (ev.key === 'ArrowDown') nr = Math.min(tbl.rows - 1, r + 1);
            else if (ev.key === 'ArrowUp') nr = Math.max(0, r - 1);
            else return;
            ev.preventDefault();
            const targetBtn = btnMatrix[nr]?.[nc];
            if (targetBtn) {
              targetBtn.focus();
              selectTableCell(tbl, nr, nc, readout, tableEl);
            }
          });
          btnMatrix[r][c] = btn;
          tr.appendChild(el(cellTag, {}, btn));
        }
        tbody.appendChild(tr);
      }

      tableEl.appendChild(tbody);
      wrap.appendChild(tableEl);
      container.appendChild(wrap);
    }
  }

  function selectTableCell(tbl, r, c, readout, tableEl) {
    const cell = tbl.cells[r]?.[c];
    if (!cell) return;
    state.activeTableCell = { tableKey: tbl.tableKey, row: r, col: c, cell };

    // Markierungen aktualisieren
    for (const b of tableEl.querySelectorAll('.explorer-cell-btn')) {
      b.classList.remove('is-selected', 'is-linked-header');
    }
    const activeBtn = tableEl.querySelector(
      `.explorer-cell-btn[data-row="${r}"][data-col="${c}"]`
    );
    if (activeBtn) activeBtn.classList.add('is-selected');

    for (const h of [...(cell.colHeaders || []), ...(cell.rowHeaders || [])]) {
      const hb = tableEl.querySelector(
        `.explorer-cell-btn[data-row="${h.row}"][data-col="${h.col}"]`
      );
      if (hb) hb.classList.add('is-linked-header');
    }

    let message = '';
    if (cell.isHeader) {
      const scope =
        cell.scope === '/Column'
          ? 'Spaltenkopf'
          : cell.scope === '/Row'
            ? 'Zeilenkopf'
            : 'Kopfzelle ohne Richtung';
      message = `${scope} (Zeile ${r + 1}, Spalte ${c + 1}): «${cell.text}».`;
    } else {
      const cols = (cell.colHeaders || []).map((h) => h.text).filter(Boolean);
      const rows = (cell.rowHeaders || []).map((h) => h.text).filter(Boolean);
      const headParts = [];
      headParts.push(cols.length ? `Spaltenkopf: ${cols.join(' / ')}` : 'Kein Spaltenkopf zugeordnet');
      if (rows.length) headParts.push(`Zeilenkopf: ${rows.join(' / ')}`);
      message = `Zeile ${r + 1}, Spalte ${c + 1} · ${headParts.join(' · ')} · Wert: «${cell.text}».`;
    }

    readout.textContent = message;
    if (cell.stepIndex >= 0) {
      selectStep(cell.stepIndex, { scroll: false, keepTableCell: true });
    } else {
      renderReadingThread();
    }
    if ($('chk-speech')?.checked) {
      speakSnippet(message, state.pageData?.script?.language);
    } else {
      announce(message);
    }
  }

  function renderPageExtras() {
    const extras = $('page-extras');
    clear(extras);
    const { artifacts = [], unmarked = [] } = state.pageData?.script || {};
    if (!artifacts.length && !unmarked.length) {
      extras.hidden = true;
      return;
    }
    extras.hidden = false;
    if (artifacts.length) {
      const ul = el('ul');
      for (const a of artifacts.slice(0, 12)) {
        ul.appendChild(
          el('li', { text: a.subtype ? `${a.subtype}: ${a.text}` : a.text })
        );
      }
      extras.appendChild(
        el('details', {}, [
          el('summary', {
            text: `Als Dekoration ausgeblendet (${artifacts.length}) — wird nicht vorgelesen`,
          }),
          ul,
        ])
      );
    }
    if (unmarked.length) {
      const ul = el('ul');
      for (const u of unmarked.slice(0, 12)) {
        ul.appendChild(el('li', { text: u.text }));
      }
      extras.appendChild(
        el('details', {}, [
          el('summary', {
            text: `Nicht gekennzeichnet (${unmarked.length}) — weder Lesetext noch Dekoration`,
          }),
          ul,
        ])
      );
    }
  }

  // Übernehmen-Leiste
  function renderApplyBar() {
    const bar = $('apply-bar');
    const items = (state.session?.planItems || []).filter((i) => Boolean(i.edit));
    if (!items.length) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;

    let accepted = 0;
    let declined = 0;
    for (const item of items) {
      const d = state.decisions.get(item.id);
      if (d?.choice === 'übernehmen') accepted++;
      else if (d?.choice === 'nicht übernehmen') declined++;
    }
    const open = items.length - accepted - declined;

    $('apply-summary').textContent =
      accepted > 0
        ? `${accepted} ${accepted === 1 ? 'Änderung' : 'Änderungen'} zum Übernehmen gewählt` +
          (open ? ` (${open} noch offen)` : '') +
          '. Das Original bleibt unverändert.'
        : `${items.length} ${items.length === 1 ? 'Vorschlag' : 'Vorschläge'} zur Entscheidung. Wählen Sie bei den gewünschten Stellen «übernehmen».`;

    $('btn-apply').disabled = accepted === 0;
  }

  // DER LESEFADEN (SVG-Overlay auf dem Seitenbild)
  function renderReadingThread() {
    const svg = $('reading-thread-svg');
    clear(svg);
    const data = state.pageData;
    if (!data) return;

    const W = 1000;
    const H = 1414;
    const steps = data.script.steps || [];
    const points = [];

    steps.forEach((step, idx) => {
      if (!step.box) return;
      const [x0, y0, x1, y1] = step.box;
      // Buchbinder-Einstiegspunkt am linken Rand der Zeile (Text bleibt frei lesbar)
      const px = Math.max(12, x0 * W - (step.kind === 'table-cell' ? 4 : 10));
      const py = ((y0 + y1) / 2) * H;
      points.push({ idx, px, py, box: step.box, step });
    });

    const activeIdx = state.activeStep;

    // 1. Aktives Element auf der Seite sanft beleuchten (immer dunkle Tinte auf weissem PDF-Papier)
    if (activeIdx >= 0 && steps[activeIdx]?.box) {
      const [x0, y0, x1, y1] = steps[activeIdx].box;
      const rx = Math.max(0, x0 * W - 6);
      const ry = Math.max(0, y0 * H - 5);
      const rw = Math.min(W - rx, (x1 - x0) * W + 12);
      const rh = Math.min(H - ry, (y1 - y0) * H + 10);

      svg.appendChild(
        svgEl('rect', {
          x: rx,
          y: ry,
          width: rw,
          height: rh,
          rx: 3,
          fill: 'var(--page-thread-wash)',
          stroke: 'var(--page-thread)',
          'stroke-width': 2.5,
        })
      );
      // Linker Lesezeichen-Strich
      svg.appendChild(
        svgEl('line', {
          x1: rx,
          y1: ry,
          x2: rx,
          y2: ry + rh,
          stroke: 'var(--page-thread)',
          'stroke-width': 6,
        })
      );
    }

    // 2. Tabellen-Kopfverbindungen (orthogonale Fäden zu Spalten-/Zeilenköpfen)
    const activeCell =
      state.activeTableCell?.cell ||
      (activeIdx >= 0 && steps[activeIdx]?.tableMeta && !steps[activeIdx].tableMeta.isTableStart
        ? {
            box: steps[activeIdx].box,
            isHeader: steps[activeIdx].tableMeta.isHeader,
            colHeaders: steps[activeIdx].tableMeta.colHeaders || [],
            rowHeaders: steps[activeIdx].tableMeta.rowHeaders || [],
          }
        : null);

    if (activeCell && activeCell.box && !activeCell.isHeader) {
      const cx = ((activeCell.box[0] + activeCell.box[2]) / 2) * W;
      const cy = ((activeCell.box[1] + activeCell.box[3]) / 2) * H;
      for (const h of [...(activeCell.colHeaders || []), ...(activeCell.rowHeaders || [])]) {
        if (!h.box) continue;
        const hx = ((h.box[0] + h.box[2]) / 2) * W;
        const hy = ((h.box[1] + h.box[3]) / 2) * H;
        svg.appendChild(
          svgEl('rect', {
            x: h.box[0] * W - 4,
            y: h.box[1] * H - 4,
            width: (h.box[2] - h.box[0]) * W + 8,
            height: (h.box[3] - h.box[1]) * H + 8,
            rx: 2,
            fill: 'var(--page-after-wash)',
            stroke: 'var(--page-after)',
            'stroke-width': 2.2,
          })
        );
        svg.appendChild(
          svgEl('line', {
            x1: cx,
            y1: cy,
            x2: hx,
            y2: hy,
            stroke: 'var(--page-after)',
            'stroke-width': 2.2,
            'stroke-dasharray': '6 4',
          })
        );
      }
      // Wenn kein Spaltenkopf zugeordnet ist: sichtbarer offener Fadenstummel oberhalb der Zelle
      if (!(activeCell.colHeaders || []).length) {
        const topY = Math.max(12, activeCell.box[1] * H - 20);
        svg.appendChild(
          svgEl('line', {
            x1: cx,
            y1: activeCell.box[1] * H - 4,
            x2: cx,
            y2: topY,
            stroke: 'var(--page-thread)',
            'stroke-width': 2.2,
            'stroke-dasharray': '3 3',
          })
        );
        svg.appendChild(
          svgEl('circle', {
            cx,
            cy: topY,
            r: 4.5,
            fill: '#ffffff',
            stroke: 'var(--page-thread)',
            'stroke-width': 2.2,
          })
        );
      }
    }

    // 3. Geschwungener Lesefaden (Buchbinder-Faden) über die ganze Seite
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const dx = curr.px - prev.px;
      const dy = curr.py - prev.py;
      const c1x = prev.px + dx * 0.25 - (Math.abs(dy) > 20 ? 16 : 0);
      const c1y = prev.py + dy * 0.35;
      const c2x = curr.px - dx * 0.25 - (Math.abs(dy) > 20 ? 16 : 0);
      const c2y = curr.py - dy * 0.35;
      const isRead = activeIdx >= 0 && curr.idx <= activeIdx;

      svg.appendChild(
        svgEl('path', {
          d: `M ${prev.px.toFixed(1)} ${prev.py.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${curr.px.toFixed(1)} ${curr.py.toFixed(1)}`,
          fill: 'none',
          stroke: isRead ? 'var(--page-thread)' : 'var(--page-thread-soft)',
          'stroke-width': isRead ? 2.4 : 1.6,
          'stroke-opacity': isRead ? '0.82' : '0.65',
          'stroke-dasharray': isRead ? 'none' : '5 5',
          'stroke-linecap': 'round',
        })
      );
    }

    // 4. Knoten auf dem Faden (Fundstellen als Raute, aktiver Schritt als gefüllter Punkt)
    const findingSteps = data._stepHasFinding || new Set();
    for (const pt of points) {
      const isAct = pt.idx === activeIdx;
      const hasF = findingSteps.has(pt.idx);
      if (hasF) {
        const d = 7.5;
        const diamond = svgEl('polygon', {
          class: 'thread-knot-btn',
          points: `${pt.px},${pt.py - d} ${pt.px + d},${pt.py} ${pt.px},${pt.py + d} ${pt.px - d},${pt.py}`,
          fill: isAct ? 'var(--page-thread)' : '#ffffff',
          stroke: 'var(--page-thread)',
          'stroke-width': 2.4,
        });
        diamond.addEventListener('click', () => {
          stopPlayback();
          selectStep(pt.idx, { scroll: true });
        });
        svg.appendChild(diamond);
      } else if (isAct) {
        svg.appendChild(
          svgEl('circle', {
            cx: pt.px,
            cy: pt.py,
            r: 6,
            fill: 'var(--page-thread)',
            stroke: '#ffffff',
            'stroke-width': 2.5,
          })
        );
      }
    }

    // Bildunterschrift
    const cap = $('page-caption');
    if (activeIdx >= 0 && steps[activeIdx]) {
      const s = steps[activeIdx];
      cap.textContent = `Seite ${data.pageNumber} · Schritt ${activeIdx + 1} von ${steps.length}: ${s.cue || 'Absatz'}`;
    } else {
      cap.textContent = `Seite ${data.pageNumber} · Lesefaden über ${points.length} verortete Stellen.`;
    }
  }

  // Schritt auswählen
  function selectStep(idx, { scroll = true, keepTableCell = false } = {}) {
    const steps = state.pageData?.script?.steps || [];
    if (!steps.length) return;
    const clamped = Math.max(0, Math.min(steps.length - 1, idx));
    state.activeStep = clamped;
    if (!keepTableCell) state.activeTableCell = null;

    const list = $('script-list');
    for (const li of list.children) {
      const isAct = Number(li.dataset.stepIndex) === clamped;
      li.classList.toggle('is-active', isAct);
      if (isAct && scroll) {
        li.scrollIntoView({
          block: 'nearest',
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
      }
    }

    renderReadingThread();
    updateStepCounter();
  }

  function updateStepCounter() {
    const steps = state.pageData?.script?.steps || [];
    if (!steps.length) {
      $('step-counter').textContent = '0 Schritte';
      return;
    }
    const cur = state.activeStep >= 0 ? state.activeStep + 1 : 0;
    $('step-counter').textContent = `Schritt ${cur} von ${steps.length}`;
  }

  // Wiedergabe (Abspielen / Pause / Stopp / Schritt)
  function startPlayback() {
    const steps = state.pageData?.script?.steps || [];
    if (!steps.length) return;

    if (state.playing && !state.paused) return;
    state.playing = true;
    state.paused = false;
    updatePlayerButtons();

    const startIdx =
      state.activeStep >= 0 && state.activeStep < steps.length - 1
        ? state.activeStep + (state.paused ? 0 : 1)
        : 0;

    runStepLoop(state.activeStep < 0 || state.activeStep >= steps.length - 1 ? 0 : startIdx);
  }

  function runStepLoop(idx) {
    if (!state.playing || state.paused) return;
    const steps = state.pageData?.script?.steps || [];
    if (idx >= steps.length) {
      state.playing = false;
      state.paused = false;
      updatePlayerButtons();
      announce(`Ende von Seite ${state.pageNumber} erreicht.`);
      return;
    }

    selectStep(idx, { scroll: true });
    const step = steps[idx];
    const handle = speakText(step.spoken, step.lang, () => {
      if (!state.playing || state.paused) return;
      runStepLoop(idx + 1);
    });
    state.playTimer = handle;
  }

  function pausePlayback() {
    if (!state.playing) return;
    state.paused = true;
    if (state.playTimer) {
      state.playTimer.cancel();
      state.playTimer = null;
    }
    stopSpeech();
    updatePlayerButtons();
    announce('Wiedergabe pausiert.');
  }

  function stopPlayback() {
    state.playing = false;
    state.paused = false;
    if (state.playTimer) {
      state.playTimer.cancel();
      state.playTimer = null;
    }
    stopSpeech();
    updatePlayerButtons();
  }

  function updatePlayerButtons() {
    $('btn-play').disabled = state.playing && !state.paused;
    $('btn-pause').disabled = !state.playing || state.paused;
    $('btn-stop').disabled = !state.playing && state.activeStep < 0;
  }

  // Bericht laden (report.json)
  async function handleReportUpload(file) {
    if (!file || !state.session) return;
    $('workshop-error').hidden = true;
    announce(`Lade Bericht «${file.name}»…`);
    try {
      const buf = await file.arrayBuffer();
      const summary = await apiJson(`/api/session/${state.session.sessionId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: buf,
      });
      state.session = summary;
      renderWorkshopHeader();
      await loadPage(state.pageNumber, { keepStep: true });
      announce(`Bericht geladen: ${summary.counts.totalFindings} Hinweise.`);
    } catch (err) {
      $('workshop-error').hidden = false;
      $('workshop-error').textContent = err.message;
    }
  }

  // Entscheidungen übernehmen -> Reparatur ausführen
  async function applyApprovedDecisions() {
    if (!state.session) return;
    $('workshop-error').hidden = true;
    const repairable = (state.session.planItems || []).filter((i) => Boolean(i.edit));
    const decisions = [];

    for (const item of repairable) {
      const d = state.decisions.get(item.id);
      if (!d || !d.choice) continue;
      const entry = { id: item.id, choice: d.choice };
      if (d.choice === 'übernehmen') {
        if (item.order) {
          const ord = d.order || item.order.map((_, i) => i);
          if (ord.every((v, i) => v === i)) {
            $('workshop-error').hidden = false;
            $('workshop-error').textContent =
              'Die Reihenfolge wurde noch nicht verändert. Verschieben Sie mindestens einen Eintrag.';
            return;
          }
          entry.order = ord;
        } else if (item.ask) {
          const val = String(d.text || '').trim();
          if (!val) {
            $('workshop-error').hidden = false;
            $('workshop-error').textContent = `Bitte ergänzen Sie Ihre Eingabe für «${item.title}».`;
            const field = document.getElementById(`eingabe-${item.id}`);
            if (field) field.focus();
            return;
          }
          entry.text = val;
        }
      }
      decisions.push(entry);
    }

    if (!decisions.some((d) => d.choice === 'übernehmen')) {
      $('workshop-error').hidden = false;
      $('workshop-error').textContent = 'Bitte wählen Sie mindestens eine Änderung mit «übernehmen» aus.';
      return;
    }

    const btn = $('btn-apply');
    btn.disabled = true;
    btn.textContent = 'Prüfe und schreibe neue PDF…';
    announce('Repariere Lesestruktur und prüfe alle Seiten bei 144 dpi…');

    try {
      const result = await apiJson(`/api/session/${state.session.sessionId}/apply`, {
        method: 'POST',
        body: JSON.stringify({ decisions }),
      });
      if (!result.created) {
        $('workshop-error').hidden = false;
        $('workshop-error').textContent = result.message || 'Es wurde keine Datei geschrieben.';
        return;
      }
      // Aktualisierte Sitzung holen und Vergleichsansicht öffnen
      state.session = await apiJson(`/api/session/${state.session.sessionId}`);
      await openCompareView(result.changedPages?.[0] || state.pageNumber);
    } catch (err) {
      $('workshop-error').hidden = false;
      $('workshop-error').textContent = err.message;
    } finally {
      btn.textContent = 'Ausgewählte Änderungen übernehmen';
      renderApplyBar();
    }
  }

  // ANSICHT 3: VORHER / NACHHER VERGLEICH
  async function openCompareView(pageNum) {
    const s = state.session;
    if (!s?.repaired) return;
    state.comparePage = pageNum || s.repaired.changedPages?.[0] || 1;
    state.compareSide = 'before';
    state.compareStep = -1;

    $('compare-sub').textContent =
      `${s.displayName} → ${s.repaired.pdfFilename} · ${s.repaired.changes} ${s.repaired.changes === 1 ? 'Änderung' : 'Änderungen'} übernommen.`;

    // Seitenauswahl falls mehrere Seiten
    const pageWrap = $('compare-page-controls');
    const pageSel = $('compare-page-select');
    clear(pageSel);
    if (s.pageCount > 1) {
      pageWrap.hidden = false;
      for (let p = 1; p <= s.pageCount; p++) {
        const changed = (s.repaired.changedPages || []).includes(p);
        pageSel.appendChild(
          el('option', { value: String(p), text: changed ? `${p} (geändert)` : String(p) })
        );
      }
      pageSel.value = String(state.comparePage);
    } else {
      pageWrap.hidden = true;
    }

    // Nachweis & Downloads
    const changedList = $('proof-changed-list');
    clear(changedList);
    for (const item of s.repaired.appliedItems || []) {
      changedList.appendChild(
        el('li', {
          text: `${item.title} (${item.condition}${item.page ? `, Seite ${item.page}` : ''})`,
        })
      );
    }

    const openList = $('proof-open-list');
    clear(openList);
    const openItems = s.repaired.openItems || [];
    if (!openItems.length) {
      openList.appendChild(el('li', { text: 'Keine weiteren Hinweise aus diesem Plan offen.' }));
    } else {
      for (const item of openItems) {
        openList.appendChild(
          el('li', {
            text: `${item.title} (${item.condition}${item.page ? `, Seite ${item.page}` : ''}) — ${item.edit ? 'nicht übernommen' : 'im Ausgangsprogramm prüfen'}`,
          })
        );
      }
    }

    $('proof-raw').textContent = s.repaired.receiptMarkdown || '';

    const q = `?token=${encodeURIComponent(TOKEN)}`;
    $('dl-pdf').href = `/api/session/${s.sessionId}/download/pdf${q}`;
    $('dl-pdf').download = s.repaired.pdfFilename;
    $('dl-decisions').href = `/api/session/${s.sessionId}/download/decisions${q}`;
    $('dl-decisions').download = s.repaired.decisionsFilename;
    $('dl-receipt').href = `/api/session/${s.sessionId}/download/receipt${q}`;
    $('dl-receipt').download = s.repaired.receiptFilename;

    showView('compare');
    await loadComparePage(state.comparePage);
    announce('Reparatur erfolgreich geprüft. Sie können jetzt Vorher und Nachher direkt vergleichen.');
  }

  async function loadComparePage(num) {
    stopComparePlayback();
    state.comparePage = num;
    const data = await apiJson(`/api/session/${state.session.sessionId}/page/${num}`);
    state.comparePageData = data;
    renderCompareScripts();
  }

  function renderCompareScripts() {
    const beforeSteps = state.comparePageData?.script?.steps || [];
    const afterSteps = state.comparePageData?.afterScript?.steps || [];
    const maxLen = Math.max(beforeSteps.length, afterSteps.length);

    const beforeUl = $('compare-script-before');
    const afterUl = $('compare-script-after');
    clear(beforeUl);
    clear(afterUl);

    for (let i = 0; i < maxLen; i++) {
      const b = beforeSteps[i];
      const a = afterSteps[i];
      const diff = !b || !a || b.cue !== a.cue || b.text !== a.text;

      if (b) {
        beforeUl.appendChild(
          el('li', { class: `compare-step${diff ? ' is-changed' : ''}`, 'data-c-idx': i }, [
            b.cue ? el('span', { class: 'script-cue', text: b.cue }) : null,
            b.text ? el('span', { class: 'script-text', text: b.text }) : null,
          ])
        );
      }
      if (a) {
        afterUl.appendChild(
          el('li', { class: `compare-step${diff ? ' is-changed' : ''}`, 'data-c-idx': i }, [
            a.cue ? el('span', { class: 'script-cue', text: a.cue }) : null,
            a.text ? el('span', { class: 'script-text', text: a.text }) : null,
          ])
        );
      }
    }
    updateCompareButtons();
  }

  // Ein Abspielknopf, der zwischen Vorher und Nachher umschaltet
  function toggleComparePlay() {
    if (state.comparePlaying) {
      // Umschalten auf die andere Version an derselben Stelle!
      const nextSide = state.compareSide === 'before' ? 'after' : 'before';
      const resumeAt = Math.max(0, state.compareStep);
      stopComparePlayback({ keepStep: true });
      state.compareSide = nextSide;
      startCompareLoop(resumeAt);
      return;
    }
    // Startet die aktuell gewählte Seite (erst Vorher, beim nächsten Mal Nachher)
    startCompareLoop(0);
  }

  function startCompareLoop(startIdx) {
    const steps =
      state.compareSide === 'before'
        ? state.comparePageData?.script?.steps || []
        : state.comparePageData?.afterScript?.steps || [];
    if (!steps.length) return;

    state.comparePlaying = true;
    updateCompareButtons();

    const stepAt = (idx) => {
      if (!state.comparePlaying) return;
      if (idx >= steps.length) {
        // Automatisch auf die andere Version vorbereiten
        const finishedSide = state.compareSide;
        state.comparePlaying = false;
        state.compareSide = finishedSide === 'before' ? 'after' : 'before';
        state.compareStep = -1;
        highlightCompareStep(-1);
        updateCompareButtons();
        announce(
          finishedSide === 'before'
            ? 'Vorher fertig. Klicken Sie erneut, um Nachher zu hören.'
            : 'Nachher fertig.'
        );
        return;
      }
      state.compareStep = idx;
      highlightCompareStep(idx);
      const st = steps[idx];
      state.compareTimer = speakText(st.spoken, st.lang, () => {
        if (!state.comparePlaying) return;
        stepAt(idx + 1);
      });
    };

    stepAt(Math.min(startIdx, steps.length - 1));
  }

  function highlightCompareStep(idx) {
    $('compare-col-before').classList.toggle(
      'is-playing',
      state.comparePlaying && state.compareSide === 'before'
    );
    $('compare-col-after').classList.toggle(
      'is-playing',
      state.comparePlaying && state.compareSide === 'after'
    );
    const activeList =
      state.compareSide === 'before' ? $('compare-script-before') : $('compare-script-after');
    const inactiveList =
      state.compareSide === 'before' ? $('compare-script-after') : $('compare-script-before');

    for (const li of inactiveList.children) li.classList.remove('is-active');
    for (const li of activeList.children) {
      const isAct = Number(li.dataset.cIdx) === idx;
      li.classList.toggle('is-active', isAct);
      if (isAct) {
        li.scrollIntoView({
          block: 'nearest',
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
      }
    }
  }

  function stopComparePlayback({ keepStep = false } = {}) {
    state.comparePlaying = false;
    if (state.compareTimer) {
      state.compareTimer.cancel();
      state.compareTimer = null;
    }
    stopSpeech();
    if (!keepStep) {
      state.compareStep = -1;
      highlightCompareStep(-1);
    }
    updateCompareButtons();
  }

  function updateCompareButtons() {
    const btn = $('btn-compare-play');
    const stopBtn = $('btn-compare-stop');
    const label = $('compare-active-label');
    if (state.comparePlaying) {
      btn.textContent =
        state.compareSide === 'before' ? 'Auf Nachher umschalten' : 'Auf Vorher umschalten';
      label.textContent =
        state.compareSide === 'before'
          ? 'Spielt gerade: Vorher (Original)'
          : 'Spielt gerade: Nachher (Repariert)';
      stopBtn.disabled = false;
    } else {
      btn.textContent =
        state.compareSide === 'before' ? 'Vorher abspielen' : 'Nachher abspielen';
      label.textContent =
        state.compareSide === 'before'
          ? 'Bereit für Vorher. Der Knopf wechselt danach auf Nachher.'
          : 'Bereit für Nachher. Hören Sie denselben Abschnitt nach der Reparatur.';
      stopBtn.disabled = true;
    }
  }

  // ANSICHT 4: ORDNER PRÜFEN
  async function handleFolderFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const progress = $('folder-progress');
    progress.hidden = false;

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      progress.textContent = `Prüfe ${i + 1} von ${files.length}: ${f.name}…`;
      try {
        const buf = await f.arrayBuffer();
        const summary = await apiJson('/api/open-upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/pdf',
            'X-File-Name': encodeURIComponent(f.name),
          },
          body: buf,
        });
        state.folderRows.push({ ok: true, summary });
      } catch (err) {
        state.folderRows.push({ ok: false, name: f.name, error: err.message });
      }
      renderFolderTable();
    }
    progress.textContent = `${files.length} ${files.length === 1 ? 'Datei' : 'Dateien'} gesichtet.`;
    announce(progress.textContent);
  }

  function renderFolderTable() {
    const wrap = $('folder-results-wrap');
    const tbody = $('folder-tbody');
    clear(tbody);
    if (!state.folderRows.length) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;

    for (const row of state.folderRows) {
      if (!row.ok) {
        tbody.appendChild(
          el('tr', {}, [
            el('td', { text: row.name }),
            el('td', { text: '—' }),
            el('td', { colspan: '3', text: row.error }),
            el('td', { text: '—' }),
          ])
        );
        continue;
      }
      const s = row.summary;
      const openBtn = el('button', {
        type: 'button',
        class: 'btn-quiet',
        text: 'Öffnen',
      });
      openBtn.addEventListener('click', () => enterWorkshop(s));

      const foundText =
        s.counts.totalFindings === 0
          ? 'Keine'
          : `${s.counts.totalFindings} (${s.counts.fileFindings} belegt, ${s.counts.reviewFindings} prüfen)`;
      const repText = s.counts.repairable ? `${s.counts.repairable}` : 'Keine';
      const humanText = s.counts.needsHuman ? `${s.counts.needsHuman}` : 'Keine';

      tbody.appendChild(
        el('tr', {}, [
          el('td', { 'data-label': 'Datei', text: s.displayName }),
          el('td', { 'data-label': 'Seiten', text: String(s.pageCount) }),
          el('td', { 'data-label': 'Gefunden', text: foundText }),
          el('td', { 'data-label': 'Reparierbar', text: repText }),
          el('td', { 'data-label': 'Braucht einen Menschen', text: humanText }),
          el('td', { 'data-label': 'Öffnen' }, openBtn),
        ])
      );
    }
  }

  // Drag-and-Drop Hilfsfunktion
  function bindDropzone(zone, onFiles) {
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('is-dragover');
    });
    zone.addEventListener('dragleave', () => {
      zone.classList.remove('is-dragover');
    });
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('is-dragover');
      if (e.dataTransfer?.files?.length) {
        onFiles(e.dataTransfer.files);
      }
    });
  }

  // Initialisierung
  function init() {
    initTheme();
    loadExamples();

    // Navigation
    $('btn-home').addEventListener('click', () => showView('arrive'));
    $('nav-arrive').addEventListener('click', () => showView('arrive'));
    $('nav-workshop').addEventListener('click', () => state.session && showView('workshop'));
    $('nav-compare').addEventListener('click', () => state.session?.repaired && showView('compare'));
    $('nav-folder').addEventListener('click', () => showView('folder'));
    $('btn-back-start').addEventListener('click', () => showView('arrive'));
    $('btn-return-workshop').addEventListener('click', () => showView('workshop'));

    // Einzeldatei wählen / ablegen
    $('btn-pick-pdf').addEventListener('click', () => $('single-file-input').click());
    $('single-file-input').addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (f) openUploadedFile(f);
    });
    bindDropzone($('single-dropzone'), (files) => openUploadedFile(files[0]));

    // Ordner-Ansicht
    $('btn-pick-folder').addEventListener('click', () => $('folder-file-input').click());
    $('folder-file-input').addEventListener('change', (e) => {
      const files = e.target.files;
      if (files?.length) handleFolderFiles(files);
      e.target.value = '';
    });
    bindDropzone($('folder-dropzone'), (files) => handleFolderFiles(files));

    // Bericht laden (report.json)
    $('btn-load-report').addEventListener('click', () => $('report-file-input').click());
    $('report-file-input').addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (f) handleReportUpload(f);
    });

    // Seitenwechsel
    $('btn-prev-page').addEventListener('click', () => {
      if (state.pageNumber > 1) loadPage(state.pageNumber - 1);
    });
    $('btn-next-page').addEventListener('click', () => {
      if (state.session && state.pageNumber < state.session.pageCount) {
        loadPage(state.pageNumber + 1);
      }
    });
    $('page-select').addEventListener('change', (e) => {
      const n = Number(e.target.value);
      if (Number.isInteger(n)) loadPage(n);
    });

    // Player
    $('btn-play').addEventListener('click', startPlayback);
    $('btn-pause').addEventListener('click', pausePlayback);
    $('btn-stop').addEventListener('click', stopPlayback);
    $('btn-step-prev').addEventListener('click', () => {
      stopPlayback();
      const target = state.activeStep > 0 ? state.activeStep - 1 : 0;
      selectStep(target, { scroll: true });
    });
    $('btn-step-next').addEventListener('click', () => {
      stopPlayback();
      const steps = state.pageData?.script?.steps || [];
      const target = state.activeStep < steps.length - 1 ? state.activeStep + 1 : steps.length - 1;
      selectStep(target, { scroll: true });
    });
    $('chk-speech').addEventListener('change', () => {
      if (!$('chk-speech').checked) stopSpeech();
    });

    // Übernehmen
    $('btn-apply').addEventListener('click', applyApprovedDecisions);

    // Vergleichs-Player
    $('btn-compare-play').addEventListener('click', toggleComparePlay);
    $('btn-compare-stop').addEventListener('click', () => stopComparePlayback());
    $('compare-page-select').addEventListener('change', (e) => {
      const n = Number(e.target.value);
      if (Number.isInteger(n)) loadComparePage(n);
    });

    // Escape stoppt jede Sprachausgabe sofort
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && (state.playing || state.comparePlaying)) {
        stopPlayback();
        stopComparePlayback();
        announce('Wiedergabe gestoppt.');
      }
    });
  }

  init();
})();
