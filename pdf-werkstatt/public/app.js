'use strict';

(() => {
  const TOKEN = document.querySelector('meta[name="werkstatt-token"]')?.content || '';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const state = {
    view: 'arrive',
    session: null,
    listenFirst: false,
    revealBanner: '',
    pageNumber: 1,
    pageData: null,
    activeStep: -1,
    playing: false,
    paused: false,
    playTimer: null,
    decisions: new Map(), // itemId -> { choice, text, order }
    activeTableCell: null, // { tableKey, row, col }
    compareSide: 'before',
    comparePlaying: false,
    compareStep: -1,
    compareTimer: null,
    comparePage: 1,
    comparePageData: null,
    compareDiffBefore: [],
    compareDiffAfter: [],
    untangleSideBySide: false,
    untangleRaf: null,
    sheetOpen: false,
    sheetReturnFocus: null,
    folderRows: [],
    pollTimer: null,
  };

  const $ = (id) => document.getElementById(id);

  function clear(elNode) {
    while (elNode.firstChild) elNode.removeChild(elNode.firstChild);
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

  async function apiJson(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set('X-Werkstatt-Token', TOKEN);
    if (
      options.body &&
      !(options.body instanceof ArrayBuffer) &&
      !(options.body instanceof Blob) &&
      !headers.has('Content-Type')
    ) {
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
  function isSpeechEnabled() {
    return Boolean($('chk-speech')?.checked);
  }

  function syncSpeechCheckboxes(checked) {
    for (const id of ['chk-speech', 'chk-listen-speech', 'chk-compare-speech']) {
      const box = $(id);
      if (box) box.checked = checked;
    }
    if (!checked) stopSpeech();
  }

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
    const useVoice = isSpeechEnabled() && 'speechSynthesis' in window;
    if (!useVoice || !text) {
      const delay = Math.min(2400, Math.max(700, text.length * 18));
      const timer = setTimeout(() => onEnd && onEnd(), delay);
      return { cancel: () => clearTimeout(timer) };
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
    if (isSpeechEnabled() && 'speechSynthesis' in window) {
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
  if (!['127.0.0.1', 'localhost'].includes(location.hostname)) {
    $('local-note').textContent = 'PDFs gehen nur an den Rechner, auf dem die Werkstatt läuft.';
  }

  function showView(name) {
    stopPlayback();
    stopComparePlayback();
    closeFindingsSheet();
    if (state.untangleRaf) {
      cancelAnimationFrame(state.untangleRaf);
      state.untangleRaf = null;
    }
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
          class: ex.listenQuestion ? 'btn-primary' : 'btn-quiet',
          text: ex.listenQuestion ? 'Zuerst anhören' : 'Beispiel öffnen',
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
    showArriveProgress(`Öffne «${title}»...`);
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
    showArriveProgress(`Lese «${file.name}»...`);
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
    state.listenFirst = Boolean(summary.story?.listenQuestion);
    state.revealBanner = '';

    renderWorkshopHeader();
    updateListenStageVisibility();
    showView('workshop');
    await loadPage(1);

    if (state.listenFirst) {
      updateListenStageLine();
      announce(
        `Zuerst zuhören. Frage: ${summary.story.listenQuestion} Drücken Sie auf Abspielen oder Weiter.`
      );
    }

    if (summary.analysisStatus === 'running') {
      startAnalysisPoll();
    }
  }

  function updateListenStageVisibility() {
    $('listen-stage').hidden = !state.listenFirst;
    $('workshop-main').hidden = state.listenFirst;
    if (state.listenFirst) {
      const q =
        state.session?.story?.listenQuestion ||
        'Verstehen Sie den Inhalt allein vom Zuhören?';
      $('listen-question').textContent = q;
      $('listen-reveal-row').classList.remove('is-ready');
      $('listen-reveal-hint').textContent =
        'Wenn Sie bereit sind, decken Sie die Seite mit dem roten Lesefaden auf.';
    }
  }

  function updateListenStageLine() {
    const steps = state.pageData?.script?.steps || [];
    const idx = state.activeStep;
    if (!steps.length) {
      $('listen-cue').textContent = '';
      $('listen-text').textContent = 'Auf dieser Seite ist kein Text gespeichert.';
      $('listen-progress').textContent = '';
      return;
    }
    if (idx < 0) {
      $('listen-cue').textContent = 'Bereit';
      $('listen-text').textContent =
        'Drücken Sie auf «Abspielen» oder «Weiter», um die erste Zeile zu hören.';
      $('listen-progress').textContent =
        state.session.pageCount > 1
          ? `Seite ${state.pageNumber} von ${state.session.pageCount}, ${steps.length} Zeilen`
          : `${steps.length} Zeilen auf dieser Seite`;
      return;
    }
    const step = steps[idx];
    $('listen-cue').textContent = step.cue || 'Absatz';
    $('listen-text').textContent = step.text || step.cue || '';
    const pageInfo =
      state.session.pageCount > 1 ? `Seite ${state.pageNumber} von ${state.session.pageCount}, ` : '';
    $('listen-progress').textContent = `${pageInfo}Zeile ${idx + 1} von ${steps.length}`;
  }

  function revealPageFromListen() {
    stopPlayback();
    state.listenFirst = false;
    state.revealBanner = state.session?.story?.revealNote || '';
    updateListenStageVisibility();
    const banner = $('reveal-banner');
    if (state.revealBanner) {
      banner.hidden = false;
      banner.textContent = state.revealBanner;
    } else {
      banner.hidden = true;
    }
    renderReadingThread();
    const summaryText = state.pageData?._threadSummary || 'Seite aufgedeckt.';
    announce(`Seite aufgedeckt. ${summaryText}`);
    $('doc-title').focus?.();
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
      `${s.pageCount} ${s.pageCount === 1 ? 'Seite' : 'Seiten'}`,
      s.language ? `Sprache ${s.language}` : 'Sprache fehlt',
    ];
    if (s.analysisStatus === 'running') {
      parts.push('Prüfung läuft...');
    } else if (s.counts.totalFindings > 0) {
      const fText = `${s.counts.totalFindings} ${s.counts.totalFindings === 1 ? 'Hinweis' : 'Hinweise'}`;
      const rText = s.counts.repairable ? `, ${s.counts.repairable} reparierbar` : '';
      parts.push(fText + rText);
    }
    $('doc-sub').textContent = parts.join(' | ');

    const notice = $('workshop-notice');
    if (s.issues && s.issues.length) {
      notice.hidden = false;
      notice.textContent = s.issues.join(' ');
    } else if (s.analysisStatus === 'running') {
      notice.hidden = false;
      notice.textContent = 'Das Vorleseskript ist bereit. Die Dateiregeln werden im Hintergrund geprüft.';
    } else {
      notice.hidden = true;
      notice.textContent = '';
    }

    const strip = $('page-strip');
    if (s.pageCount > 1) {
      strip.hidden = false;
      const sel = $('page-select');
      clear(sel);
      for (const p of s.pagesOverview) {
        const label = p.findingCount ? `${p.page} (${p.findingCount})` : String(p.page);
        sel.appendChild(el('option', { value: String(p.page), text: label }));
      }
      sel.value = String(state.pageNumber);
      $('page-count-label').textContent = `/ ${s.pageCount}`;
      $('btn-prev-page').disabled = state.pageNumber <= 1;
      $('btn-next-page').disabled = state.pageNumber >= s.pageCount;
    } else {
      strip.hidden = true;
    }

    $('nav-compare').hidden = !s.repaired;
  }

  async function loadPage(num, { keepStep = false, autoplay = false } = {}) {
    if (!state.session) return;
    if (!autoplay) stopPlayback();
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
      updateMobileCurrentLine();
      updateMobileSheetButton();
      if (state.listenFirst) updateListenStageLine();

      if (autoplay && state.playing && !state.paused) {
        if (data.script.steps.length) {
          runStepLoop(0);
        } else if (state.pageNumber < state.session.pageCount) {
          await loadPage(state.pageNumber + 1, { autoplay: true });
        } else {
          finishDocumentPlayback();
        }
      } else if (!state.listenFirst) {
        announce(`Seite ${num} von ${data.pageCount} geladen, ${data.script.steps.length} Schritte.`);
      }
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

  function collectPageFindingPairs(data) {
    const steps = data.script.steps || [];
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

    const allPairs = [...topPairs];
    for (const [idx, arr] of stepFindings) {
      for (const p of arr) allPairs.push({ ...p, stepIndex: idx });
    }
    for (const [idx, arr] of stepPlanItems) {
      for (const item of arr) allPairs.push({ finding: null, planItem: item, stepIndex: idx });
    }

    return { stepFindings, stepPlanItems, topPairs, allPairs };
  }

  function renderPageScript() {
    const data = state.pageData;
    if (!data) return;
    const { steps, language } = data.script;
    $('script-lang-note').textContent = `Seitensprache: ${language || 'nicht angegeben'}`;

    const list = $('script-list');
    clear(list);

    const { stepFindings, stepPlanItems, topPairs, allPairs } = collectPageFindingPairs(data);
    data._allFindingPairs = allPairs;

    const docBlock = $('doc-level-block');
    clear(docBlock);
    if (topPairs.length) {
      docBlock.hidden = false;
      for (const pair of topPairs) {
        docBlock.appendChild(buildInlineFindingCard(pair.finding, pair.planItem));
      }
    } else {
      docBlock.hidden = true;
    }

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

    data._stepHasFinding = new Set();

    steps.forEach((step, idx) => {
      const attached = stepFindings.get(idx) || [];
      const extraPlans = stepPlanItems.get(idx) || [];
      const hasFinding = attached.length > 0 || extraPlans.length > 0;
      if (hasFinding) data._stepHasFinding.add(idx);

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

      if (step.linkDesc) {
        li.appendChild(
          el('details', { class: 'genauer-details' }, [
            el('summary', { text: 'Genauer' }),
            el('div', { class: 'genauer-body' }, [
              el('p', { text: `Zusätzliche Linkbeschreibung in der Datei: «${step.linkDesc}».` }),
            ]),
          ])
        );
      }

      if (hasFinding) {
        const sheetBtn = el('button', {
          type: 'button',
          class: 'btn-quiet btn-compact mobile-inline-open',
          text: 'Hinweis prüfen',
        });
        sheetBtn.addEventListener('click', () => openFindingsSheet(sheetBtn, idx));
        li.appendChild(sheetBtn);
      }

      for (const pair of attached) {
        li.appendChild(buildInlineFindingCard(pair.finding, pair.planItem));
      }
      for (const item of extraPlans) {
        li.appendChild(buildInlineFindingCard(null, item));
      }

      list.appendChild(li);
    });
  }

  function buildInlineFindingCard(finding, planItem, { idPrefix = '' } = {}) {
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

    if (finding?.meaning) {
      card.appendChild(el('p', { class: 'finding-experience', text: finding.meaning }));
    } else if (finding?.label) {
      card.appendChild(el('p', { class: 'finding-experience', text: finding.label }));
    }

    if (planItem) {
      if (planItem.edit) {
        card.appendChild(buildDecisionBox(planItem, { idPrefix }));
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

    // Fachwörter, Kennzeichnungen und Matterhorn-Code gehören hinter «Genauer»
    const detailNodes = [];
    if (finding?.label && finding.label !== finding.meaning) {
      detailNodes.push(el('p', { text: finding.label }));
    }
    if (finding?.evidence && finding.evidence.length) {
      for (const ev of finding.evidence.slice(0, 3)) {
        detailNodes.push(el('p', { text: ev }));
      }
    }
    const code = finding?.condition || planItem?.condition;
    if (code) {
      detailNodes.push(el('p', { class: 'finding-code', text: `Matterhorn ${code}` }));
    }
    if (detailNodes.length) {
      card.appendChild(
        el('details', { class: 'genauer-details' }, [
          el('summary', { text: 'Genauer' }),
          el('div', { class: 'genauer-body' }, detailNodes),
        ])
      );
    }

    return card;
  }

  function buildDecisionBox(item, { idPrefix = '' } = {}) {
    const saved = state.decisions.get(item.id) || {
      choice: '',
      text: '',
      order: item.order ? item.order.map((_, i) => i) : null,
    };

    const box = el('div', { class: 'decision-box', 'data-plan-item-id': item.id });
    box.appendChild(el('p', { class: 'decision-question', text: item.title }));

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

    box.appendChild(
      el('div', { class: 'before-after-mini' }, [
        el('div', { class: 'ba-snippet' }, [
          el('div', { class: 'ba-label' }, [el('span', { text: 'Vorher' }), btnPlayBefore]),
          el('p', { class: 'ba-text', text: beforeText }),
        ]),
        el('div', { class: 'ba-snippet is-after' }, [
          el('div', { class: 'ba-label' }, [el('span', { text: 'Nachher' }), btnPlayAfter]),
          afterTextEl,
        ]),
      ])
    );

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

    if (item.order && Array.isArray(item.order)) {
      const orderWrap = el('div', { class: 'decision-input-wrap' });
      orderWrap.appendChild(el('p', { text: 'Neue Reihenfolge festlegen:' }));
      const ol = el('ol', { class: 'order-editor', 'aria-label': 'Neue Reihenfolge' });
      const liveMove = el('p', { class: 'sr-only', role: 'status' });
      const currentOrder = [...(saved.order || item.order.map((_, i) => i))];

      const renderOrderItems = (focusPos, focusDir) => {
        clear(ol);
        currentOrder.forEach((origIdx, pos) => {
          const text = item.order[origIdx];
          const btnUp = el('button', {
            type: 'button',
            class: 'btn-mini-play',
            text: 'Nach oben',
            disabled: pos === 0,
            'data-move-pos': pos,
            'data-move-dir': 'up',
            'aria-label': `Nach oben: ${text}`,
          });
          const btnDown = el('button', {
            type: 'button',
            class: 'btn-mini-play',
            text: 'Nach unten',
            disabled: pos === currentOrder.length - 1,
            'data-move-pos': pos,
            'data-move-dir': 'down',
            'aria-label': `Nach unten: ${text}`,
          });
          btnUp.addEventListener('click', () => {
            if (pos === 0) return;
            [currentOrder[pos - 1], currentOrder[pos]] = [currentOrder[pos], currentOrder[pos - 1]];
            updateDecision({ order: [...currentOrder] });
            renderOrderItems(pos - 1, 'up');
            liveMove.textContent = `${text} steht jetzt an Position ${pos}.`;
          });
          btnDown.addEventListener('click', () => {
            if (pos >= currentOrder.length - 1) return;
            [currentOrder[pos + 1], currentOrder[pos]] = [currentOrder[pos], currentOrder[pos + 1]];
            updateDecision({ order: [...currentOrder] });
            renderOrderItems(pos + 1, 'down');
            liveMove.textContent = `${text} steht jetzt an Position ${pos + 2}.`;
          });
          ol.appendChild(
            el('li', {}, [
              el('span', { text }),
              el('div', { class: 'order-move-bar' }, [btnUp, btnDown]),
            ])
          );
        });
        if (typeof focusPos === 'number') {
          const target =
            ol.querySelector(`button[data-move-pos="${focusPos}"][data-move-dir="${focusDir}"]:not(:disabled)`) ||
            ol.querySelector(`button[data-move-pos="${focusPos}"]:not(:disabled)`);
          if (target) target.focus();
        }
      };
      renderOrderItems();
      orderWrap.appendChild(ol);
      orderWrap.appendChild(liveMove);
      box.appendChild(orderWrap);
    } else if (item.ask) {
      const inputId = `${idPrefix}eingabe-${item.id}`;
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

    const fs = el('fieldset', { class: 'decision-fieldset' });
    fs.appendChild(el('legend', { text: 'Ihr Entscheid (nichts ist vorausgewählt)' }));
    const radioRow = el('div', { class: 'radio-row' });

    for (const val of ['übernehmen', 'nicht übernehmen']) {
      const input = el('input', {
        type: 'radio',
        name: `${idPrefix}decision-${item.id}`,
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

  // Smartphone-Sheet für Hinweise
  function updateMobileSheetButton() {
    const btn = $('btn-open-sheet');
    const pairs = state.pageData?._allFindingPairs || [];
    if (!pairs.length) {
      btn.hidden = true;
      return;
    }
    btn.hidden = false;
    btn.textContent = `Hinweise (${pairs.length})`;
  }

  function openFindingsSheet(triggerEl, focusStepIdx = null) {
    const pairs = state.pageData?._allFindingPairs || [];
    if (!pairs.length) return;
    state.sheetOpen = true;
    state.sheetReturnFocus = triggerEl || document.activeElement;

    const body = $('sheet-body');
    clear(body);
    for (const pair of pairs) {
      const card = buildInlineFindingCard(pair.finding, pair.planItem, { idPrefix: 'sheet-' });
      if (focusStepIdx !== null && pair.stepIndex === focusStepIdx) {
        card.setAttribute('data-sheet-focus', 'true');
      }
      body.appendChild(card);
    }

    $('sheet-backdrop').hidden = false;
    $('findings-sheet').hidden = false;
    renderApplyBar();

    const target = body.querySelector('[data-sheet-focus="true"]') || $('btn-close-sheet');
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ block: 'start' });
    }
    $('btn-close-sheet').focus();
  }

  function closeFindingsSheet() {
    if (!state.sheetOpen) return;
    state.sheetOpen = false;
    $('sheet-backdrop').hidden = true;
    $('findings-sheet').hidden = true;
    renderPageScript();
    renderApplyBar();
    if (state.sheetReturnFocus && typeof state.sheetReturnFocus.focus === 'function') {
      state.sheetReturnFocus.focus();
    }
    state.sheetReturnFocus = null;
  }

  // Tabellen-Erkunder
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
        text: 'Klicken Sie auf eine Zelle oder bewegen Sie sich mit den Pfeiltasten. Sie sehen und hören, welche Köpfe zugeordnet sind.',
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

    for (const b of tableEl.querySelectorAll('.explorer-cell-btn')) {
      b.classList.remove('is-selected', 'is-linked-header');
    }
    const activeBtn = tableEl.querySelector(`.explorer-cell-btn[data-row="${r}"][data-col="${c}"]`);
    if (activeBtn) activeBtn.classList.add('is-selected');

    for (const h of [...(cell.colHeaders || []), ...(cell.rowHeaders || [])]) {
      const hb = tableEl.querySelector(`.explorer-cell-btn[data-row="${h.row}"][data-col="${h.col}"]`);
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
      message = `Zeile ${r + 1}, Spalte ${c + 1} | ${headParts.join(' | ')} | Wert: «${cell.text}».`;
    }

    readout.textContent = message;
    if (cell.stepIndex >= 0) {
      selectStep(cell.stepIndex, { scroll: false, keepTableCell: true });
    } else {
      renderReadingThread();
    }
    if (isSpeechEnabled()) {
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
        ul.appendChild(el('li', { text: a.subtype ? `${a.subtype}: ${a.text}` : a.text }));
      }
      extras.appendChild(
        el('details', {}, [
          el('summary', {
            text: `Als Dekoration ausgeblendet (${artifacts.length}), wird nicht vorgelesen`,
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
            text: `Nicht gekennzeichnet (${unmarked.length}), weder Lesetext noch Dekoration`,
          }),
          ul,
        ])
      );
    }
  }

  function renderApplyBar() {
    const bar = $('apply-bar');
    const items = (state.session?.planItems || []).filter((i) => Boolean(i.edit));
    if (!items.length) {
      bar.hidden = true;
      $('sheet-foot').hidden = true;
      return;
    }
    bar.hidden = false;
    $('sheet-foot').hidden = false;

    let accepted = 0;
    let declined = 0;
    for (const item of items) {
      const d = state.decisions.get(item.id);
      if (d?.choice === 'übernehmen') accepted++;
      else if (d?.choice === 'nicht übernehmen') declined++;
    }
    const open = items.length - accepted - declined;

    const summary =
      accepted > 0
        ? `${accepted} ${accepted === 1 ? 'Änderung' : 'Änderungen'} zum Übernehmen gewählt` +
          (open ? ` (${open} offen)` : '') +
          '. Das Original bleibt unverändert.'
        : `${items.length} ${items.length === 1 ? 'Vorschlag' : 'Vorschläge'} zur Entscheidung.`;

    $('apply-summary').textContent = summary;
    $('sheet-apply-summary').textContent = summary;
    $('btn-apply').disabled = accepted === 0;
    $('btn-sheet-apply').disabled = accepted === 0;
  }

  // =========================================================================
  // DER SIGNATUR-LESEFADEN (Gewicht, Rhythmus, Richtung, Sprünge, Entwirrung)
  // =========================================================================
  const THREAD_W = 1000;
  const THREAD_H = 1414;

  function computeThreadPoints(steps) {
    const pts = [];
    (steps || []).forEach((step, idx) => {
      if (!step.box) return;
      const [x0, y0, x1, y1] = step.box;
      const px = Math.max(18, x0 * THREAD_W - (step.kind === 'table-cell' ? 5 : 12));
      const py = ((y0 + y1) / 2) * THREAD_H;
      pts.push({ idx, px, py, box: step.box, step });
    });
    return pts;
  }

  function isReadingJump(prev, curr) {
    const dx = curr.px - prev.px;
    const dy = curr.py - prev.py;
    // Tabellenzellen in derselben Zeile laufen normal von links nach rechts
    if (prev.step?.kind === 'table-cell' && curr.step?.kind === 'table-cell') {
      return dy < -30;
    }
    // Normaler Spaltenwechsel (unten links nach oben rechts): ruhig, kein Verheddern
    if (dx > 150 && dy < -140) return false;
    // Normale Rückkehr aus rechter Spalte in eine Fusszeile darunter: ruhig
    if (dx < -150 && dy > 80) return false;
    // Sprung nach oben innerhalb derselben Spalte oder nach links oben
    if (dy < -28) return true;
    // Quersprung über Spalten hinweg auf ähnlicher Höhe (Zickzack)
    if (Math.abs(dx) > 160 && Math.abs(dy) < 160) return true;
    return false;
  }

  function addArrowDefs(svg, prefix) {
    const defs = svgEl('defs');
    const makeMarker = (id, color) => {
      const m = svgEl('marker', {
        id,
        viewBox: '0 0 10 10',
        refX: '7.5',
        refY: '5',
        markerWidth: '5.5',
        markerHeight: '5.5',
        orient: 'auto-start-reverse',
      });
      m.appendChild(svgEl('path', { d: 'M 0 1.2 L 9 5 L 0 8.8 z', fill: color }));
      return m;
    };
    defs.appendChild(makeMarker(`${prefix}-arrow-calm`, 'var(--page-thread)'));
    defs.appendChild(makeMarker(`${prefix}-arrow-soft`, 'var(--page-thread-soft)'));
    defs.appendChild(makeMarker(`${prefix}-arrow-jump`, 'var(--page-thread-jump)'));
    defs.appendChild(makeMarker(`${prefix}-arrow-after`, 'var(--page-after)'));
    svg.appendChild(defs);
  }

  function segmentPathD(prev, curr, jump, idx) {
    const dx = curr.px - prev.px;
    const dy = curr.py - prev.py;
    if (jump) {
      // Gespannter Bogen bei Quersprüngen, damit der Knoten auf einen Blick auffällt
      const bow = (idx % 2 === 0 ? -1 : 1) * Math.min(85, Math.max(32, Math.abs(dx) * 0.16));
      const mx = (prev.px + curr.px) / 2;
      const my = (prev.py + curr.py) / 2 + bow;
      return `M ${prev.px.toFixed(1)} ${prev.py.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)}, ${curr.px.toFixed(1)} ${curr.py.toFixed(1)}`;
    }
    const c1x = prev.px + dx * 0.2 - (Math.abs(dy) > 25 ? 16 : 0);
    const c1y = prev.py + dy * 0.35;
    const c2x = curr.px - dx * 0.2 - (Math.abs(dy) > 25 ? 16 : 0);
    const c2y = curr.py - dy * 0.35;
    return `M ${prev.px.toFixed(1)} ${prev.py.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${curr.px.toFixed(1)} ${curr.py.toFixed(1)}`;
  }

  function drawThreadIntoSvg(
    svg,
    steps,
    {
      prefix = 'main',
      activeIdx = -1,
      findingSteps = new Set(),
      activeTableCell = null,
      tone = 'before', // 'before' | 'after'
      interactive = false,
      onSelectStep = null,
    } = {}
  ) {
    clear(svg);
    addArrowDefs(svg, prefix);

    const points = computeThreadPoints(steps);
    let jumpCount = 0;

    // 1. Aktives Element sanft hervorheben
    if (activeIdx >= 0 && steps[activeIdx]?.box) {
      const [x0, y0, x1, y1] = steps[activeIdx].box;
      const rx = Math.max(0, x0 * THREAD_W - 6);
      const ry = Math.max(0, y0 * THREAD_H - 5);
      const rw = Math.min(THREAD_W - rx, (x1 - x0) * THREAD_W + 12);
      const rh = Math.min(THREAD_H - ry, (y1 - y0) * THREAD_H + 10);

      svg.appendChild(
        svgEl('rect', {
          x: rx,
          y: ry,
          width: rw,
          height: rh,
          rx: 3,
          fill: 'var(--page-thread-wash)',
          stroke: 'var(--page-thread)',
          'stroke-width': 3,
        })
      );
      svg.appendChild(
        svgEl('line', {
          x1: rx,
          y1: ry,
          x2: rx,
          y2: ry + rh,
          stroke: 'var(--page-thread)',
          'stroke-width': 7,
        })
      );
    }

    // 2. Tabellen-Kopfverbindungen
    const activeCell =
      activeTableCell ||
      (activeIdx >= 0 && steps[activeIdx]?.tableMeta && !steps[activeIdx].tableMeta.isTableStart
        ? {
            box: steps[activeIdx].box,
            isHeader: steps[activeIdx].tableMeta.isHeader,
            colHeaders: steps[activeIdx].tableMeta.colHeaders || [],
            rowHeaders: steps[activeIdx].tableMeta.rowHeaders || [],
          }
        : null);

    if (activeCell && activeCell.box && !activeCell.isHeader) {
      const cx = ((activeCell.box[0] + activeCell.box[2]) / 2) * THREAD_W;
      const cy = ((activeCell.box[1] + activeCell.box[3]) / 2) * THREAD_H;
      for (const h of [...(activeCell.colHeaders || []), ...(activeCell.rowHeaders || [])]) {
        if (!h.box) continue;
        const hx = ((h.box[0] + h.box[2]) / 2) * THREAD_W;
        const hy = ((h.box[1] + h.box[3]) / 2) * THREAD_H;
        svg.appendChild(
          svgEl('rect', {
            x: h.box[0] * THREAD_W - 4,
            y: h.box[1] * THREAD_H - 4,
            width: (h.box[2] - h.box[0]) * THREAD_W + 8,
            height: (h.box[3] - h.box[1]) * THREAD_H + 8,
            rx: 2,
            fill: 'var(--page-after-wash)',
            stroke: 'var(--page-after)',
            'stroke-width': 2.6,
          })
        );
        svg.appendChild(
          svgEl('line', {
            x1: cx,
            y1: cy,
            x2: hx,
            y2: hy,
            stroke: 'var(--page-after)',
            'stroke-width': 2.6,
            'stroke-dasharray': '7 4',
          })
        );
      }
      if (!(activeCell.colHeaders || []).length) {
        const topY = Math.max(16, activeCell.box[1] * THREAD_H - 24);
        svg.appendChild(
          svgEl('line', {
            x1: cx,
            y1: activeCell.box[1] * THREAD_H - 4,
            x2: cx,
            y2: topY,
            stroke: 'var(--page-thread-jump)',
            'stroke-width': 3,
            'stroke-dasharray': '4 3',
          })
        );
        svg.appendChild(
          svgEl('circle', {
            cx,
            cy: topY,
            r: 5.5,
            fill: '#ffffff',
            stroke: 'var(--page-thread-jump)',
            'stroke-width': 2.8,
          })
        );
      }
    }

    // 3. Faden-Segmente mit Gewicht, Richtung und Sprung-Spannung
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const jump = isReadingJump(prev, curr);
      if (jump) jumpCount++;

      const isRead = tone === 'after' || activeIdx < 0 || curr.idx <= activeIdx;
      const d = segmentPathD(prev, curr, jump, i);

      // Heller Unterstrich, damit der Faden auf jedem PDF-Text klar bleibt
      svg.appendChild(
        svgEl('path', {
          d,
          fill: 'none',
          stroke: '#ffffff',
          'stroke-width': jump ? 7.5 : 5.2,
          'stroke-opacity': '0.78',
          'stroke-linecap': 'round',
        })
      );

      let strokeColor = 'var(--page-thread)';
      let markerId = `${prefix}-arrow-calm`;
      if (tone === 'after') {
        strokeColor = 'var(--page-after)';
        markerId = `${prefix}-arrow-after`;
      } else if (jump) {
        strokeColor = 'var(--page-thread-jump)';
        markerId = `${prefix}-arrow-jump`;
      } else if (!isRead) {
        strokeColor = 'var(--page-thread-soft)';
        markerId = `${prefix}-arrow-soft`;
      }

      svg.appendChild(
        svgEl('path', {
          d,
          fill: 'none',
          stroke: strokeColor,
          'stroke-width': jump ? 4.4 : isRead ? 3.2 : 2.3,
          'stroke-opacity': jump ? '0.96' : isRead ? '0.9' : '0.72',
          'stroke-dasharray': !isRead && !jump ? '7 5' : 'none',
          'stroke-linecap': 'round',
          'marker-end': `url(#${markerId})`,
        })
      );
    }

    // 4. Rhythmische Knoten und Nummernpunkte
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      const isAct = pt.idx === activeIdx;
      const hasF = findingSteps.has(pt.idx);
      const baseColor = tone === 'after' ? 'var(--page-after)' : 'var(--page-thread)';

      if (hasF) {
        const d = 9.5;
        const diamond = svgEl('polygon', {
          class: interactive ? 'thread-knot-btn' : '',
          points: `${pt.px},${pt.py - d} ${pt.px + d},${pt.py} ${pt.px},${pt.py + d} ${pt.px - d},${pt.py}`,
          fill: isAct ? baseColor : '#ffffff',
          stroke: baseColor,
          'stroke-width': 3,
        });
        if (interactive && onSelectStep) {
          diamond.addEventListener('click', () => onSelectStep(pt.idx));
        }
        svg.appendChild(diamond);
      } else if (isAct) {
        svg.appendChild(
          svgEl('circle', {
            cx: pt.px,
            cy: pt.py,
            r: 10.5,
            fill: baseColor,
            stroke: '#ffffff',
            'stroke-width': 3,
          })
        );
        const label = svgEl('text', {
          x: pt.px,
          y: pt.py + 4,
          'text-anchor': 'middle',
          fill: '#ffffff',
          'font-size': '11',
          'font-weight': '700',
          'font-family': 'system-ui, sans-serif',
        });
        label.textContent = String(i + 1);
        svg.appendChild(label);
      } else {
        svg.appendChild(
          svgEl('circle', {
            cx: pt.px,
            cy: pt.py,
            r: 4.2,
            fill: '#ffffff',
            stroke: baseColor,
            'stroke-width': 2.2,
          })
        );
      }
    }

    const summary =
      jumpCount > 0
        ? `Der Lesefaden springt ${jumpCount}-mal quer über die Seite.`
        : `Der Lesefaden läuft ruhig über ${points.length} Stellen von oben nach unten.`;

    return { totalPoints: points.length, jumpCount, summary };
  }

  function renderReadingThread() {
    const svg = $('reading-thread-svg');
    const data = state.pageData;
    if (!data) return;

    const steps = data.script.steps || [];
    const info = drawThreadIntoSvg(svg, steps, {
      prefix: 'main',
      activeIdx: state.activeStep,
      findingSteps: data._stepHasFinding || new Set(),
      activeTableCell: state.activeTableCell?.cell || null,
      tone: 'before',
      interactive: true,
      onSelectStep: (idx) => {
        stopPlayback();
        selectStep(idx, { scroll: true });
      },
    });
    data._threadSummary = info.summary;

    const cap = $('page-caption');
    if (state.activeStep >= 0 && steps[state.activeStep]) {
      const s = steps[state.activeStep];
      cap.textContent = `Seite ${data.pageNumber}, Schritt ${state.activeStep + 1} von ${steps.length}: ${s.cue || 'Absatz'} | ${info.summary}`;
    } else {
      cap.textContent = `Seite ${data.pageNumber}: ${info.summary}`;
    }
  }

  function updateMobileCurrentLine() {
    const steps = state.pageData?.script?.steps || [];
    const cueEl = $('mobile-line-cue');
    const textEl = $('mobile-line-text');
    if (!steps.length) {
      cueEl.textContent = '';
      textEl.textContent = 'Kein gespeicherter Text auf dieser Seite.';
      return;
    }
    if (state.activeStep < 0) {
      cueEl.textContent = `Seite ${state.pageNumber}, bereit`;
      textEl.textContent = steps[0].text || steps[0].cue || '';
      return;
    }
    const step = steps[state.activeStep];
    cueEl.textContent = `${step.cue || 'Absatz'} (${state.activeStep + 1}/${steps.length})`;
    textEl.textContent = step.text || step.cue || '';
  }

  // Schritt auswählen
  function selectStep(idx, { scroll = true, keepTableCell = false } = {}) {
    const steps = state.pageData?.script?.steps || [];
    if (!steps.length) return;
    const clamped = Math.max(0, Math.min(steps.length - 1, idx));
    state.activeStep = clamped;
    if (!keepTableCell) state.activeTableCell = null;

    if (state.listenFirst) {
      updateListenStageLine();
    } else {
      const list = $('script-list');
      for (const li of list.children) {
        const isAct = Number(li.dataset.stepIndex) === clamped;
        li.classList.toggle('is-active', isAct);
        if (isAct && scroll) {
          li.scrollIntoView({
            block: 'center',
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          });
        }
      }
      renderReadingThread();
      updateMobileCurrentLine();
    }
    updateStepCounter();
  }

  function updateStepCounter() {
    const steps = state.pageData?.script?.steps || [];
    if (!steps.length) {
      $('step-counter').textContent = '0/0';
      return;
    }
    const cur = state.activeStep >= 0 ? state.activeStep + 1 : 0;
    $('step-counter').textContent = `${cur}/${steps.length}`;
  }

  // Kontinuierliche Wiedergabe über alle Seiten des Dokuments
  function startPlayback() {
    const steps = state.pageData?.script?.steps || [];
    if (!steps.length) {
      if (state.session && state.pageNumber < state.session.pageCount) {
        state.playing = true;
        state.paused = false;
        updatePlayerButtons();
        loadPage(state.pageNumber + 1, { autoplay: true });
      }
      return;
    }

    if (state.playing && !state.paused) return;
    const wasPaused = state.paused;
    state.playing = true;
    state.paused = false;
    updatePlayerButtons();

    let startIdx = 0;
    if (state.activeStep >= 0 && state.activeStep < steps.length - 1) {
      startIdx = wasPaused ? state.activeStep : state.activeStep + 1;
    } else if (
      state.activeStep === steps.length - 1 &&
      !wasPaused &&
      state.session &&
      state.pageNumber < state.session.pageCount
    ) {
      startIdx = steps.length;
    }
    runStepLoop(startIdx);
  }

  function finishDocumentPlayback() {
    state.playing = false;
    state.paused = false;
    updatePlayerButtons();
    if (state.listenFirst) {
      $('listen-reveal-row').classList.add('is-ready');
      $('listen-reveal-hint').textContent =
        'Sie haben alles gehört. Decken Sie jetzt die Seite mit dem roten Lesefaden auf.';
      announce('Ende erreicht. Sie können jetzt die Seite aufdecken.');
    } else {
      announce('Ende des Dokuments erreicht.');
    }
  }

  function runStepLoop(idx) {
    if (!state.playing || state.paused) return;
    const steps = state.pageData?.script?.steps || [];
    if (idx >= steps.length) {
      if (state.session && state.pageNumber < state.session.pageCount) {
        announce(`Weiter zu Seite ${state.pageNumber + 1} von ${state.session.pageCount}.`);
        loadPage(state.pageNumber + 1, { autoplay: true });
        return;
      }
      finishDocumentPlayback();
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
    const isPlaying = state.playing && !state.paused;
    for (const [playId, pauseId, stopId] of [
      ['btn-play', 'btn-pause', 'btn-stop'],
      ['btn-listen-play', 'btn-listen-pause', 'btn-listen-stop'],
    ]) {
      if ($(playId)) $(playId).disabled = isPlaying;
      if ($(pauseId)) $(pauseId).disabled = !isPlaying;
      if ($(stopId)) $(stopId).disabled = !state.playing && state.activeStep < 0;
    }
  }

  function stepPrev() {
    stopPlayback();
    const target = state.activeStep > 0 ? state.activeStep - 1 : 0;
    selectStep(target, { scroll: true });
  }

  function stepNext() {
    stopPlayback();
    const steps = state.pageData?.script?.steps || [];
    if (!steps.length) return;
    if (state.activeStep >= steps.length - 1) {
      if (state.listenFirst) {
        $('listen-reveal-row').classList.add('is-ready');
        $('listen-reveal-hint').textContent =
          'Sie haben alles gehört. Decken Sie jetzt die Seite mit dem roten Lesefaden auf.';
      }
      return;
    }
    selectStep(state.activeStep + 1, { scroll: true });
  }

  // Bericht laden
  async function handleReportUpload(file) {
    if (!file || !state.session) return;
    $('workshop-error').hidden = true;
    announce(`Lade Bericht «${file.name}»...`);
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
            closeFindingsSheet();
            return;
          }
          entry.order = ord;
        } else if (item.ask) {
          const val = String(d.text || '').trim();
          if (!val) {
            $('workshop-error').hidden = false;
            $('workshop-error').textContent = `Bitte ergänzen Sie Ihre Eingabe für «${item.title}».`;
            const field =
              document.getElementById(`sheet-eingabe-${item.id}`) ||
              document.getElementById(`eingabe-${item.id}`);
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
    const sheetBtn = $('btn-sheet-apply');
    btn.disabled = true;
    sheetBtn.disabled = true;
    btn.textContent = 'Prüfe und schreibe neue PDF...';
    announce('Repariere Lesestruktur und prüfe alle Seiten bei 144 dpi...');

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
      closeFindingsSheet();
      state.session = await apiJson(`/api/session/${state.session.sessionId}`);
      await openCompareView(result.changedPages?.[0] || state.pageNumber);
    } catch (err) {
      closeFindingsSheet();
      $('workshop-error').hidden = false;
      $('workshop-error').textContent = err.message;
    } finally {
      btn.textContent = 'Ausgewählte Änderungen übernehmen';
      renderApplyBar();
    }
  }

  // =========================================================================
  // ANSICHT 3: VORHER UND NACHHER (NUR DIE GEÄNDERTE STELLE + ENTWIRRUNG)
  // =========================================================================
  function computeChangedPassage(beforeSteps, afterSteps) {
    const maxLen = Math.max(beforeSteps.length, afterSteps.length);
    let firstDiff = -1;
    let lastDiff = -1;
    for (let i = 0; i < maxLen; i++) {
      const b = beforeSteps[i];
      const a = afterSteps[i];
      const diff = !b || !a || b.cue !== a.cue || b.text !== a.text;
      if (diff) {
        if (firstDiff === -1) firstDiff = i;
        lastDiff = i;
      }
    }
    if (firstDiff === -1) {
      return {
        before: beforeSteps.slice(0, 3),
        after: afterSteps.slice(0, 3),
      };
    }
    const sliceStart =
      firstDiff > 0 && beforeSteps[firstDiff - 1]?.kind === 'heading' ? firstDiff - 1 : firstDiff;
    const sliceEnd = Math.min(lastDiff + 1, sliceStart + 6);
    return {
      before: beforeSteps.slice(sliceStart, sliceEnd),
      after: afterSteps.slice(sliceStart, sliceEnd),
    };
  }

  async function openCompareView(pageNum) {
    const s = state.session;
    if (!s?.repaired) return;
    state.comparePage = pageNum || s.repaired.changedPages?.[0] || 1;
    state.compareSide = 'before';
    state.compareStep = -1;
    state.untangleSideBySide = prefersReducedMotion();

    $('compare-sub').textContent =
      `${s.displayName} → ${s.repaired.pdfFilename} · ${s.repaired.changes} ${s.repaired.changes === 1 ? 'Änderung' : 'Änderungen'} übernommen.`;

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

    const changedList = $('proof-changed-list');
    clear(changedList);
    for (const item of s.repaired.appliedItems || []) {
      changedList.appendChild(
        el('li', {
          text: `${item.title}${item.page ? ` (Seite ${item.page})` : ''}`,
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
            text: `${item.title}${item.page ? ` (Seite ${item.page})` : ''}: ${item.edit ? 'nicht übernommen' : 'im Ausgangsprogramm prüfen'}`,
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

    $('full-compare-details').open = false;

    showView('compare');
    await loadComparePage(state.comparePage);
    announce('Reparatur erfolgreich geprüft. Hören Sie jetzt zuerst Vorher und dann Nachher.');
  }

  async function loadComparePage(num) {
    stopComparePlayback();
    state.comparePage = num;
    const data = await apiJson(`/api/session/${state.session.sessionId}/page/${num}`);
    state.comparePageData = data;
    renderCompareDiffHero();
    renderUntangleStage();
    renderCompareScripts();
  }

  function renderCompareDiffHero() {
    const beforeSteps = state.comparePageData?.script?.steps || [];
    const afterSteps = state.comparePageData?.afterScript?.steps || [];
    const passage = computeChangedPassage(beforeSteps, afterSteps);
    state.compareDiffBefore = passage.before;
    state.compareDiffAfter = passage.after;

    const bList = $('diff-lines-before');
    const aList = $('diff-lines-after');
    clear(bList);
    clear(aList);

    passage.before.forEach((st, i) => {
      bList.appendChild(
        el('li', { class: 'diff-line', 'data-diff-side': 'before', 'data-diff-idx': i }, [
          st.cue ? el('span', { class: 'script-cue', text: st.cue }) : null,
          st.text ? el('span', { class: 'script-text', text: st.text }) : null,
        ])
      );
    });
    passage.after.forEach((st, i) => {
      aList.appendChild(
        el('li', { class: 'diff-line', 'data-diff-side': 'after', 'data-diff-idx': i }, [
          st.cue ? el('span', { class: 'script-cue', text: st.cue }) : null,
          st.text ? el('span', { class: 'script-text', text: st.text }) : null,
        ])
      );
    });
  }

  // Spielt nur die geänderte Stelle: erst Vorher, kurze Pause, dann Nachher
  function playComparePair() {
    stopComparePlayback();
    const before = state.compareDiffBefore;
    const after = state.compareDiffAfter;
    if (!before.length && !after.length) return;

    state.comparePlaying = true;
    $('btn-compare-stop').disabled = false;
    $('btn-compare-pair').disabled = true;

    const playList = (list, side, onDone) => {
      $('diff-card-before').classList.toggle('is-playing', side === 'before');
      $('diff-card-after').classList.toggle('is-playing', side === 'after');
      $('compare-active-label').textContent =
        side === 'before' ? 'Spielt gerade: So klang es vorher.' : 'Spielt gerade: So klingt es jetzt.';

      const runAt = (i) => {
        if (!state.comparePlaying) return;
        highlightDiffLine(side, i);
        if (i >= list.length) {
          highlightDiffLine(side, -1);
          onDone();
          return;
        }
        const st = list[i];
        state.compareTimer = speakText(st.spoken, st.lang, () => {
          if (!state.comparePlaying) return;
          runAt(i + 1);
        });
      };
      runAt(0);
    };

    playList(before, 'before', () => {
      if (!state.comparePlaying) return;
      $('compare-active-label').textContent = 'Jetzt die reparierte Fassung...';
      const pauseTimer = setTimeout(() => {
        if (!state.comparePlaying) return;
        playList(after, 'after', () => {
          stopComparePlayback();
          $('compare-active-label').textContent = 'Vergleich fertig. Sie können ihn jederzeit erneut abspielen.';
          announce('Vergleich fertig.');
        });
      }, 650);
      state.compareTimer = { cancel: () => clearTimeout(pauseTimer) };
    });
  }

  function highlightDiffLine(side, idx) {
    for (const li of document.querySelectorAll('.diff-line')) {
      const match = li.dataset.diffSide === side && Number(li.dataset.diffIdx) === idx;
      li.classList.toggle('is-active', match);
    }
  }

  // Entwirrungs-Darstellung des Fadens (Animation oder Nebeneinander bei reduzierter Bewegung)
  function renderUntangleStage() {
    const beforeSteps = state.comparePageData?.script?.steps || [];
    const afterSteps = state.comparePageData?.afterScript?.steps || [];
    const imgUrl = `/api/session/${state.session.sessionId}/page/${state.comparePage}/image?token=${encodeURIComponent(TOKEN)}`;

    $('untangle-img').src = imgUrl;
    $('untangle-img').alt = `Seitenbild von Seite ${state.comparePage}`;
    $('side-img-before').src = imgUrl;
    $('side-img-before').alt = `Seite ${state.comparePage} vor der Reparatur`;
    $('side-img-after').src = imgUrl;
    $('side-img-after').alt = `Seite ${state.comparePage} nach der Reparatur`;

    const beforeInfo = drawThreadIntoSvg($('side-svg-before'), beforeSteps, {
      prefix: 'side-b',
      tone: 'before',
    });
    const afterInfo = drawThreadIntoSvg($('side-svg-after'), afterSteps, {
      prefix: 'side-a',
      tone: 'after',
    });
    $('side-caption-before').textContent = beforeInfo.summary;
    $('side-caption-after').textContent = afterInfo.summary;

    $('untangle-summary').textContent = `Vorher: ${beforeInfo.summary} Nachher: ${afterInfo.summary}`;

    updateUntangleLayoutMode();
    if (!state.untangleSideBySide) {
      animateUntangle();
    }
  }

  function updateUntangleLayoutMode() {
    const sbs = state.untangleSideBySide;
    $('untangle-single').hidden = sbs;
    $('untangle-sidebyside').hidden = !sbs;
    $('btn-replay-untangle').hidden = sbs || prefersReducedMotion();
    $('btn-toggle-sidebyside').setAttribute('aria-pressed', String(sbs));
    $('btn-toggle-sidebyside').textContent = sbs ? 'Als Animation' : 'Nebeneinander';
  }

  function animateUntangle() {
    if (state.untangleRaf) {
      cancelAnimationFrame(state.untangleRaf);
      state.untangleRaf = null;
    }
    const beforeSteps = state.comparePageData?.script?.steps || [];
    const afterSteps = state.comparePageData?.afterScript?.steps || [];
    const svg = $('untangle-svg');

    if (prefersReducedMotion()) {
      state.untangleSideBySide = true;
      updateUntangleLayoutMode();
      return;
    }

    const bPts = computeThreadPoints(beforeSteps);
    const aPts = computeThreadPoints(afterSteps);
    const count = Math.min(bPts.length, aPts.length);
    if (count < 2) {
      drawThreadIntoSvg(svg, afterSteps, { prefix: 'untangle', tone: 'after' });
      $('untangle-caption').textContent = 'Reparierter Lesefaden.';
      return;
    }

    // Zuerst 750ms den verhedderten Vorher-Faden zeigen, dann über 1200ms sanft entwirren
    drawThreadIntoSvg(svg, beforeSteps, { prefix: 'untangle', tone: 'before' });
    $('untangle-caption').textContent = 'Vorher: verhedderter Lesefaden...';

    const startDelay = 750;
    const duration = 1250;
    const t0 = performance.now() + startDelay;

    const frame = (now) => {
      if (state.view !== 'compare' || state.untangleSideBySide) return;
      if (now < t0) {
        state.untangleRaf = requestAnimationFrame(frame);
        return;
      }
      const raw = Math.min(1, (now - t0) / duration);
      // Sanftes Cubic-Ease-In-Out
      const ease = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;

      if (raw >= 1) {
        const info = drawThreadIntoSvg(svg, afterSteps, { prefix: 'untangle', tone: 'after' });
        $('untangle-caption').textContent = `Nachher: ${info.summary}`;
        state.untangleRaf = null;
        return;
      }

      clear(svg);
      addArrowDefs(svg, 'untangle');
      const interp = [];
      for (let i = 0; i < count; i++) {
        interp.push({
          idx: i,
          px: bPts[i].px + (aPts[i].px - bPts[i].px) * ease,
          py: bPts[i].py + (aPts[i].py - bPts[i].py) * ease,
          step: aPts[i].step,
        });
      }
      const color = ease < 0.5 ? 'var(--page-thread)' : 'var(--page-after)';
      const marker = ease < 0.5 ? 'untangle-arrow-calm' : 'untangle-arrow-after';
      for (let i = 1; i < interp.length; i++) {
        const d = segmentPathD(interp[i - 1], interp[i], isReadingJump(interp[i - 1], interp[i]), i);
        svg.appendChild(
          svgEl('path', {
            d,
            fill: 'none',
            stroke: '#ffffff',
            'stroke-width': 6,
            'stroke-opacity': '0.75',
            'stroke-linecap': 'round',
          })
        );
        svg.appendChild(
          svgEl('path', {
            d,
            fill: 'none',
            stroke: color,
            'stroke-width': 3.6,
            'stroke-linecap': 'round',
            'marker-end': `url(#${marker})`,
          })
        );
      }
      for (const pt of interp) {
        svg.appendChild(
          svgEl('circle', {
            cx: pt.px,
            cy: pt.py,
            r: 4.5,
            fill: '#ffffff',
            stroke: color,
            'stroke-width': 2.4,
          })
        );
      }
      $('untangle-caption').textContent = 'Der Lesefaden entwirrt sich...';
      state.untangleRaf = requestAnimationFrame(frame);
    };

    state.untangleRaf = requestAnimationFrame(frame);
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

  function toggleComparePlay() {
    if (state.comparePlaying) {
      const nextSide = state.compareSide === 'before' ? 'after' : 'before';
      const resumeAt = Math.max(0, state.compareStep);
      stopComparePlayback({ keepStep: true });
      state.compareSide = nextSide;
      startCompareLoop(resumeAt);
      return;
    }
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
        const finishedSide = state.compareSide;
        state.comparePlaying = false;
        state.compareSide = finishedSide === 'before' ? 'after' : 'before';
        state.compareStep = -1;
        highlightCompareStep(-1);
        updateCompareButtons();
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
    $('diff-card-before').classList.remove('is-playing');
    $('diff-card-after').classList.remove('is-playing');
    highlightDiffLine('', -1);
    $('btn-compare-pair').disabled = false;
    if (!keepStep) {
      state.compareStep = -1;
      highlightCompareStep(-1);
    }
    updateCompareButtons();
  }

  function updateCompareButtons() {
    const btn = $('btn-compare-play');
    const stopBtn = $('btn-compare-stop');
    if (state.comparePlaying) {
      btn.textContent =
        state.compareSide === 'before' ? 'Auf Nachher umschalten' : 'Auf Vorher umschalten';
      stopBtn.disabled = false;
    } else {
      btn.textContent =
        state.compareSide === 'before'
          ? 'Ganzes Skript: Vorher abspielen'
          : 'Ganzes Skript: Nachher abspielen';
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
      progress.textContent = `Prüfe ${i + 1} von ${files.length}: ${f.name}...`;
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
            el('td', { text: '-' }),
            el('td', { colspan: '3', text: row.error }),
            el('td', { text: '-' }),
          ])
        );
        continue;
      }
      const s = row.summary;
      const openBtn = el('button', {
        type: 'button',
        class: 'btn-quiet btn-compact',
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

  function syncSlimBarHeight() {
    const bar = $('slim-bar');
    if (bar && bar.offsetHeight > 0) {
      document.documentElement.style.setProperty('--slim-bar-h', `${bar.offsetHeight}px`);
    }
  }

  function init() {
    initTheme();
    loadExamples();
    window.addEventListener('resize', syncSlimBarHeight);
    if ('ResizeObserver' in window && $('slim-bar')) {
      new ResizeObserver(syncSlimBarHeight).observe($('slim-bar'));
    }

    $('btn-home').addEventListener('click', () => showView('arrive'));
    $('nav-arrive').addEventListener('click', () => showView('arrive'));
    $('nav-workshop').addEventListener('click', () => state.session && showView('workshop'));
    $('nav-compare').addEventListener('click', () => state.session?.repaired && showView('compare'));
    $('nav-folder').addEventListener('click', () => showView('folder'));
    $('btn-back-start').addEventListener('click', () => {
      $('tools-menu').open = false;
      showView('arrive');
    });
    $('btn-return-workshop').addEventListener('click', () => showView('workshop'));

    // Ohne Seitenbild hören umschalten
    $('btn-mode-listen').addEventListener('click', () => {
      $('tools-menu').open = false;
      stopPlayback();
      state.listenFirst = true;
      state.activeStep = -1;
      updateListenStageVisibility();
      updateListenStageLine();
    });
    $('btn-reveal-page').addEventListener('click', revealPageFromListen);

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

    // Bericht laden
    $('btn-load-report').addEventListener('click', () => {
      $('tools-menu').open = false;
      $('report-file-input').click();
    });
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

    // Player (Werkstatt + Zuerst zuhören)
    $('btn-play').addEventListener('click', startPlayback);
    $('btn-pause').addEventListener('click', pausePlayback);
    $('btn-stop').addEventListener('click', stopPlayback);
    $('btn-step-prev').addEventListener('click', stepPrev);
    $('btn-step-next').addEventListener('click', stepNext);

    $('btn-listen-play').addEventListener('click', startPlayback);
    $('btn-listen-pause').addEventListener('click', pausePlayback);
    $('btn-listen-stop').addEventListener('click', stopPlayback);
    $('btn-listen-prev').addEventListener('click', stepPrev);
    $('btn-listen-next').addEventListener('click', stepNext);

    for (const id of ['chk-speech', 'chk-listen-speech', 'chk-compare-speech']) {
      $(id).addEventListener('change', (e) => syncSpeechCheckboxes(e.target.checked));
    }

    // Smartphone-Sheet
    $('btn-open-sheet').addEventListener('click', () => openFindingsSheet($('btn-open-sheet')));
    $('btn-close-sheet').addEventListener('click', closeFindingsSheet);
    $('sheet-backdrop').addEventListener('click', closeFindingsSheet);

    // Übernehmen
    $('btn-apply').addEventListener('click', applyApprovedDecisions);
    $('btn-sheet-apply').addEventListener('click', applyApprovedDecisions);

    // Vergleichs-Player & Entwirrung
    $('btn-compare-pair').addEventListener('click', playComparePair);
    $('btn-compare-play').addEventListener('click', toggleComparePlay);
    $('btn-compare-stop').addEventListener('click', () => stopComparePlayback());
    $('compare-page-select').addEventListener('change', (e) => {
      const n = Number(e.target.value);
      if (Number.isInteger(n)) loadComparePage(n);
    });
    $('btn-replay-untangle').addEventListener('click', () => {
      state.untangleSideBySide = false;
      updateUntangleLayoutMode();
      animateUntangle();
    });
    $('btn-toggle-sidebyside').addEventListener('click', () => {
      state.untangleSideBySide = !state.untangleSideBySide;
      updateUntangleLayoutMode();
      if (!state.untangleSideBySide) animateUntangle();
    });

    // Escape stoppt Sprachausgabe oder schliesst Sheet/Menü
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (state.sheetOpen) {
          closeFindingsSheet();
          return;
        }
        if ($('tools-menu')?.open) {
          $('tools-menu').open = false;
          return;
        }
        if (state.playing || state.comparePlaying) {
          stopPlayback();
          stopComparePlayback();
          announce('Wiedergabe gestoppt.');
        }
      }
    });
  }

  init();
})();
