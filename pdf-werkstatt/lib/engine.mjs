import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { read as readPdf } from '../../pdf-guide/reader.mjs';
import { run as runGuide } from '../../pdf-guide/guide.mjs';
import { json as formatJson } from '../../pdf-guide/packets.mjs';
import { runPlan, reportData } from '../../pdf-repair/plan.mjs';
import { runSteps } from '../../pdf-repair/steps.mjs';
import { buildPageScript } from './script.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const EXAMPLES_DIR = resolve(__dirname, '..', 'examples');
export const MAX_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_JSON_BYTES = 16 * 1024 * 1024;

export const EXAMPLES = [
  {
    id: 'notfall',
    file: 'notfall-klingenthal.pdf',
    twinFile: 'notfall-klingenthal.twin.pdf',
    reportFile: 'notfall-klingenthal.report.json',
    title: 'Notfallplan im Gebäude',
    subtitle: 'Werkgebäude Klingenthal, 1 Seite',
    focus: 'Es brennt. Sie hören den Notfallplan, sehen ihn aber nicht. Wohin gehen Sie?',
    listenQuestion: 'Es brennt. Wohin müssen Sie gehen?',
    revealNote: 'Der rote Faden zeigt, warum sich die Anweisungen widersprechen: Er springt quer zwischen Feuer und Sturm hin und her.',
  },
  {
    id: 'hallenbad',
    file: 'hallenbad-tarife.pdf',
    twinFile: 'hallenbad-tarife.twin.pdf',
    reportFile: 'hallenbad-tarife.report.json',
    title: 'Eintrittspreise Hallenbad',
    subtitle: 'Hallenbad Brückenau, 1 Seite',
    focus: 'Sie möchten wissen, was ein 10er-Abo für Kinder kostet.',
    listenQuestion: 'Was kostet ein 10er-Abo für Kinder?',
    revealNote: 'Die drei Preisspalten sind nicht als Spaltenköpfe gespeichert. Deshalb stehen alle Beträge beim Vorlesen ohne Tarifname da.',
  },
  {
    id: 'schluessel',
    file: 'schluessel-brief.pdf',
    twinFile: 'schluessel-brief.twin.pdf',
    reportFile: 'schluessel-brief.report.json',
    title: 'Schlüsselübergabe Gemeindesaal',
    subtitle: 'Gemeindeverwaltung Schilfau, 1 Seite',
    focus: 'Sie sollen einen Schlüssel holen. Der Brief erklärt den Weg.',
    listenQuestion: 'Wo ist der Eingang, und wie lautet der Code für den Schlüsseltresor?',
    revealNote: 'Der gesamte Plan mit der Osttür und dem Code 4829 steckt als unbeschriebenes Bild im PDF. Wer zuhört, bleibt vor verschlossener Tür.',
  },
];

export function sanitizeFilename(name, fallback = 'dokument.pdf') {
  const base = basename(String(name || fallback))
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, '_')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 120);
  if (!base) return fallback;
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

export function isPdfBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 8) return false;
  // Suche %PDF- innerhalb der ersten 1024 Bytes (gemäss PDF-Spezifikation)
  const head = buf.subarray(0, Math.min(buf.length, 1024)).toString('latin1');
  return head.includes('%PDF-');
}

function classifyFinding(f) {
  const sources = Array.isArray(f.sources) && f.sources.length ? f.sources : [f.source].filter(Boolean);
  const provenByFile = sources.some((s) => s === 'rule' || s === 'filerule') && f.certainty !== 'unsure';
  return provenByFile ? 'file' : 'review';
}

function normalizeFinding(f, idx) {
  return {
    id: f.id || `hinweis-${idx + 1}`,
    condition: f.condition || '',
    label: f.label || f.condition || 'Hinweis',
    page: f.page ?? null,
    place: {
      object: f.place?.object || null,
      anchor: f.place?.anchor || null,
      box: Array.isArray(f.place?.box) && f.place.box.length === 4 ? f.place.box : null,
    },
    meaning: f.meaning || '',
    repair: f.repair || '',
    source: f.source || 'rule',
    sources: Array.isArray(f.sources) ? f.sources : [f.source || 'rule'],
    certainty: f.certainty || 'sure',
    category: classifyFinding(f),
    evidence: Array.isArray(f.evidence) ? f.evidence : f.evidence ? [String(f.evidence)] : [],
  };
}

function nextRepairedPath(originalPath) {
  const dir = dirname(originalPath);
  const ext = extname(originalPath) || '.pdf';
  const stem = basename(originalPath, ext);
  let candidate = join(dir, `${stem}-repariert${ext}`);
  let n = 2;
  while (existsSync(candidate)) {
    candidate = join(dir, `${stem}-repariert-${n}${ext}`);
    n++;
  }
  return candidate;
}

export class WerkstattEngine {
  constructor() {
    this.tempRoot = mkdtempSync(join(tmpdir(), 'pdf-werkstatt-'));
    this.sessions = new Map();
  }

  cleanup() {
    try {
      rmSync(this.tempRoot, { recursive: true, force: true });
    } catch {
      // Ignorieren beim Beenden
    }
    this.sessions.clear();
  }

  getSession(id) {
    if (typeof id !== 'string' || !/^[a-f0-9]{16,32}$/.test(id)) return null;
    return this.sessions.get(id) || null;
  }

  async openFromBuffer(buffer, displayName, { preloadedReport = null, story = null } = {}) {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw new Error('Die Datei ist leer.');
    }
    if (buffer.length > MAX_PDF_BYTES) {
      throw new Error('Die PDF-Datei ist grösser als 50 MB.');
    }
    if (!isPdfBuffer(buffer)) {
      throw new Error('Diese Datei ist keine gültige PDF-Datei.');
    }

    const id = randomBytes(12).toString('hex');
    const dir = join(this.tempRoot, `s-${id}`);
    const fileDir = join(dir, 'datei');
    const pagesDir = join(dir, 'seiten');
    mkdirSync(fileDir, { recursive: true, mode: 0o700 });
    mkdirSync(pagesDir, { recursive: true, mode: 0o700 });

    const safeName = sanitizeFilename(displayName);
    const pdfPath = join(fileDir, safeName);
    writeFileSync(pdfPath, buffer, { mode: 0o600 });

    let readResult;
    try {
      readResult = readPdf(pdfPath);
    } catch (err) {
      rmSync(dir, { recursive: true, force: true });
      throw new Error(`Die PDF-Datei konnte nicht gelesen werden: ${err.message}`);
    }

    const { document } = readResult;
    const session = {
      id,
      dir,
      pagesDir,
      pdfPath,
      displayName: String(displayName || safeName).slice(0, 180),
      safeName,
      document,
      pageScripts: new Map(),
      analysisStatus: 'pending',
      analysisError: null,
      report: null,
      reportPath: null,
      plan: null,
      planPath: null,
      repaired: null,
      story,
    };

    this.sessions.set(id, session);

    if (preloadedReport) {
      this._applyReportObject(session, preloadedReport);
      session.analysisStatus = 'done';
    } else if (document.pages.length <= 25) {
      await this._runLocalAnalysis(session);
    } else {
      // Bei sehr langen Dokumenten (z. B. 100 Seiten): sofort öffnen, Prüfung läuft im Hintergrund
      session.analysisStatus = 'running';
      setImmediate(() => {
        this._runLocalAnalysis(session).catch((err) => {
          session.analysisStatus = 'error';
          session.analysisError = err.message;
        });
      });
    }

    return this.getSummary(session);
  }

  async openExample(exampleId) {
    const ex = EXAMPLES.find((e) => e.id === exampleId);
    if (!ex) throw new Error('Unbekanntes Beispiel.');
    const pdfPath = join(EXAMPLES_DIR, ex.file);
    const buf = readFileSync(pdfPath);
    let preloadedReport = null;
    if (ex.reportFile) {
      preloadedReport = JSON.parse(readFileSync(join(EXAMPLES_DIR, ex.reportFile), 'utf8'));
    }
    const story = ex.listenQuestion
      ? {
          id: ex.id,
          title: ex.title,
          listenQuestion: ex.listenQuestion,
          revealNote: ex.revealNote || '',
        }
      : null;
    return this.openFromBuffer(buf, ex.file, { preloadedReport, story });
  }

  async _runLocalAnalysis(session) {
    session.analysisStatus = 'running';
    session.analysisError = null;
    const guideOut = join(session.dir, `guide-${Date.now()}`);
    try {
      const report = await runGuide({ file: session.pdfPath, out: guideOut, provider: 'none' });
      this._applyReportObject(session, report);
      session.analysisStatus = 'done';
    } catch (err) {
      session.analysisStatus = 'error';
      session.analysisError = err.message;
    }
  }

  _applyReportObject(session, reportObj) {
    // Validiert über pdf-repair/plan.mjs (reportData)
    reportData(reportObj, session.document.pages.length);
    const stamp = Date.now() + '-' + randomBytes(3).toString('hex');
    const reportPath = join(session.dir, `report-${stamp}.json`);
    writeFileSync(reportPath, formatJson(reportObj), { mode: 0o600 });
    const planOut = join(session.dir, `plan-${stamp}`);
    let plan = null;
    try {
      plan = runPlan({ file: session.pdfPath, report: reportPath, out: planOut });
    } catch (err) {
      // z. B. wenn PDF verschlüsselt/beschädigt oder plan abgelehnt
      plan = {
        version: 1,
        planId: null,
        pageCount: session.document.pages.length,
        items: [],
        error: err.message,
      };
    }
    session.report = reportObj;
    session.reportPath = reportPath;
    session.plan = plan;
    session.planPath = plan.planId ? join(planOut, 'plan.json') : null;
  }

  loadExternalReport(sessionId, jsonBuffer) {
    const session = this.getSession(sessionId);
    if (!session) throw new Error('Sitzung nicht gefunden.');
    if (!Buffer.isBuffer(jsonBuffer) || jsonBuffer.length === 0) {
      throw new Error('Die Berichtsdatei ist leer.');
    }
    if (jsonBuffer.length > MAX_JSON_BYTES) {
      throw new Error('Die Berichtsdatei ist zu gross.');
    }
    let parsed;
    try {
      parsed = JSON.parse(jsonBuffer.toString('utf8'));
    } catch {
      throw new Error('Die Datei ist kein gültiges JSON.');
    }
    // Falls bereits lokale Fundstellen da sind, sinnvoll zusammenführen ohne Duplikate
    if (session.report && Array.isArray(session.report.findings) && Array.isArray(parsed?.findings)) {
      const existingIds = new Set(parsed.findings.map((f) => f.id).filter(Boolean));
      const mergedFindings = [...parsed.findings];
      for (const f of session.report.findings) {
        if (!f.id || !existingIds.has(f.id)) {
          mergedFindings.push(f);
        }
      }
      parsed = { ...parsed, findings: mergedFindings };
    }
    this._applyReportObject(session, parsed);
    session.analysisStatus = 'done';
    return this.getSummary(session);
  }

  renderPageImage(sessionId, pageNumber, variant = 'original') {
    const session = this.getSession(sessionId);
    if (!session) throw new Error('Sitzung nicht gefunden.');
    const num = Number(pageNumber);
    if (!Number.isInteger(num) || num < 1 || num > session.document.pages.length) {
      throw new Error('Ungültige Seitenzahl.');
    }
    const targetPdf =
      variant === 'repaired' && session.repaired?.pdfPath ? session.repaired.pdfPath : session.pdfPath;
    const prefix = join(session.pagesDir, `${variant}-p${num}`);
    const outFile = `${prefix}.jpg`;
    if (!existsSync(outFile)) {
      execFileSync(
        'pdftoppm',
        [
          '-cropbox',
          '-singlefile',
          '-scale-to',
          '1100',
          '-jpeg',
          '-jpegopt',
          'quality=83',
          '-f',
          String(num),
          '-l',
          String(num),
          targetPdf,
          prefix,
        ],
        { stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000, maxBuffer: 8 * 1024 * 1024 }
      );
    }
    return readFileSync(outFile);
  }

  getPageData(sessionId, pageNumber) {
    const session = this.getSession(sessionId);
    if (!session) throw new Error('Sitzung nicht gefunden.');
    const num = Number(pageNumber);
    if (!Number.isInteger(num) || num < 1 || num > session.document.pages.length) {
      throw new Error('Ungültige Seitenzahl.');
    }

    if (!session.pageScripts.has(num)) {
      const page = session.document.pages[num - 1];
      session.pageScripts.set(num, buildPageScript(page, session.document.language || 'de-CH'));
    }
    const script = session.pageScripts.get(num);

    const allFindings = (session.report?.findings ?? []).map(normalizeFinding);
    const pageFindings = allFindings.filter((f) => f.page === num);
    const docFindings = allFindings.filter((f) => f.page === null);

    const allPlanItems = session.plan?.items ?? [];
    const pagePlanItems = allPlanItems.filter((item) => item.page === num);
    const docPlanItems = allPlanItems.filter((item) => item.page === null);

    let afterScript = null;
    if (session.repaired?.document) {
      const afterPage = session.repaired.document.pages[num - 1];
      if (afterPage) {
        afterScript = buildPageScript(afterPage, session.repaired.document.language || 'de-CH');
      }
    }

    return {
      sessionId: session.id,
      pageNumber: num,
      pageCount: session.document.pages.length,
      script,
      afterScript,
      findings: pageFindings,
      docFindings: num === 1 ? docFindings : [],
      planItems: pagePlanItems,
      docPlanItems: num === 1 ? docPlanItems : [],
      analysisStatus: session.analysisStatus,
    };
  }

  applyDecisions(sessionId, decisionsList) {
    const session = this.getSession(sessionId);
    if (!session) throw new Error('Sitzung nicht gefunden.');
    if (!session.plan || !session.planPath || !session.plan.planId) {
      throw new Error('Für dieses Dokument liegt kein Reparaturplan vor.');
    }
    if (!Array.isArray(decisionsList) || !decisionsList.length) {
      throw new Error('Bitte wählen Sie mindestens eine Entscheidung aus.');
    }

    const stamp = Date.now() + '-' + randomBytes(3).toString('hex');
    const decisionsObj = {
      version: 1,
      planId: session.plan.planId,
      decisions: decisionsList,
    };
    const decisionsPath = join(session.dir, `entscheidungen-${stamp}.json`);
    writeFileSync(decisionsPath, formatJson(decisionsObj), { mode: 0o600 });

    const outPdfPath = nextRepairedPath(session.pdfPath);
    const result = runSteps({
      file: session.pdfPath,
      plan: session.planPath,
      decisions: decisionsPath,
      out: outPdfPath,
    });

    if (!result.created) {
      return {
        created: false,
        message: 'Nichts übernommen. Es wurde keine neue Datei geschrieben.',
      };
    }

    const receiptPath = `${outPdfPath}.nachweis.md`;
    const receiptMarkdown = existsSync(receiptPath) ? readFileSync(receiptPath, 'utf8') : '';
    const afterRead = readPdf(outPdfPath);

    // Nachprüfung mit lokalen Regeln für «Was noch offen ist»
    const openItems = (session.plan.items ?? []).filter((item) => {
      const d = decisionsList.find((x) => x.id === item.id);
      return !d || d.choice !== 'übernehmen';
    });
    const appliedItems = (session.plan.items ?? []).filter((item) => {
      const d = decisionsList.find((x) => x.id === item.id);
      return d && d.choice === 'übernehmen';
    });

    // Vergleiche Vorher/Nachher pro betroffener Seite
    const changedPages = [
      ...new Set(appliedItems.map((i) => i.page).filter((p) => Number.isInteger(p))),
    ];
    if (!changedPages.length) changedPages.push(1);

    session.repaired = {
      pdfPath: outPdfPath,
      pdfFilename: basename(outPdfPath),
      receiptPath,
      receiptFilename: `${basename(outPdfPath)}.nachweis.md`,
      decisionsPath,
      decisionsFilename: `${basename(session.safeName, '.pdf')}-entscheidungen.json`,
      receiptMarkdown,
      document: afterRead.document,
      changes: result.changes,
      pages: result.pages,
      appliedItems,
      openItems,
      changedPages,
    };

    return {
      created: true,
      changes: result.changes,
      pages: result.pages,
      pdfFilename: session.repaired.pdfFilename,
      decisionsFilename: session.repaired.decisionsFilename,
      receiptFilename: session.repaired.receiptFilename,
      receiptMarkdown,
      appliedItems,
      openItems,
      changedPages,
    };
  }

  getSummary(session) {
    const findings = (session.report?.findings ?? []).map(normalizeFinding);
    const items = session.plan?.items ?? [];
    const fileFindings = findings.filter((f) => f.category === 'file');
    const reviewFindings = findings.filter((f) => f.category === 'review');
    const repairableItems = items.filter((i) => Boolean(i.edit));
    const outsideItems = items.filter((i) => !i.edit);

    const pagesOverview = session.document.pages.map((p) => {
      const pf = findings.filter((f) => f.page === p.number);
      const pi = items.filter((i) => i.page === p.number);
      return {
        page: p.number,
        language: p.language || session.document.language || 'de-CH',
        findingCount: pf.length,
        repairableCount: pi.filter((i) => Boolean(i.edit)).length,
        outsideCount: pi.filter((i) => !i.edit).length,
      };
    });

    return {
      sessionId: session.id,
      displayName: session.displayName,
      safeName: session.safeName,
      title: session.document.title || null,
      language: session.document.language || null,
      pageCount: session.document.pages.length,
      issues: session.document.issues ?? [],
      analysisStatus: session.analysisStatus,
      analysisError: session.analysisError,
      counts: {
        totalFindings: findings.length,
        fileFindings: fileFindings.length,
        reviewFindings: reviewFindings.length,
        repairable: repairableItems.length,
        needsHuman: outsideItems.length,
      },
      findings,
      planId: session.plan?.planId || null,
      planItems: items,
      planError: session.plan?.error || null,
      pagesOverview,
      story: session.story || null,
      repaired: session.repaired
        ? {
            pdfFilename: session.repaired.pdfFilename,
            decisionsFilename: session.repaired.decisionsFilename,
            receiptFilename: session.repaired.receiptFilename,
            changes: session.repaired.changes,
            changedPages: session.repaired.changedPages,
            appliedItems: session.repaired.appliedItems,
            openItems: session.repaired.openItems,
            receiptMarkdown: session.repaired.receiptMarkdown,
          }
        : null,
    };
  }
}
