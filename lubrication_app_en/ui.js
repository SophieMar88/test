/* ===== Interface ===== */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f = (v, d = 2) => fin(v) ? v.toFixed(d).replace('-', '−') : '–';
const STEPS = [['procedure', 'Procedure'], ['donnees', 'Data'], ['evaluation', 'Evaluation'], ['calibration', 'Calibration'], ['validation', 'Validation'], ['utilisation', 'Use'], ['rapport', 'Report']];
const RANK = { ok: 0, caveat: 1, complete: 2, redo: 3 };
const VTXT = { ok: 'Usable', caveat: 'Usable with caveats', complete: 'To complete', redo: 'To redo' };
const S = { raw: '', name: '', tbl: null, map: null, recs: [], issues: [], groups: [], group: null, vgroup: null, crit: Object.assign({}, CRIT), step: 'procedure', tol: null, kref: null, an: null, ff: null, gAn: {}, u: null, msg: '', loadErr: '' };
let dl = null;

/* ---------- SVG charts ---------- */
let chartId = 0;
function niceTicks(lo, hi, n = 6) {
  const span = hi - lo, st0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(st0))), nr = st0 / mag;
  const st = (nr < 1.5 ? 1 : nr < 3 ? 2 : nr < 7 ? 5 : 10) * mag, t = [];
  for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + 1e-9; v += st) t.push(+v.toPrecision(12));
  return t;
}
function chart(o) {
  const W = o.w || 600, H = o.h || 320, m = { l: 54, r: 14, t: 12, b: 44 }, iw = W - m.l - m.r, ih = H - m.t - m.b, id = 'cl' + (++chartId);
  const [x0, x1] = o.xlim, [y0, y1] = o.ylim, X = v => m.l + (v - x0) / (x1 - x0) * iw, Y = v => m.t + ih - (v - y0) / (y1 - y0) * ih;
  let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(o.alt || 'chart')}"><defs><clipPath id="${id}"><rect x="${m.l}" y="${m.t}" width="${iw}" height="${ih}"/></clipPath></defs>`;
  const decOf = a => { const st = a.length > 1 ? Math.abs(a[1] - a[0]) : 1; return st >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(st) - 1e-9)); };
  const yt = niceTicks(y0, y1, 5), xt = niceTicks(x0, x1, 6), yd = decOf(yt), xd = decOf(xt);
  for (const t of yt) s += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}"/><text class="tick" x="${m.l - 6}" y="${Y(t) + 3.5}" text-anchor="end">${f(t, yd)}</text>`;
  for (const t of xt) s += `<line class="grid" x1="${X(t)}" x2="${X(t)}" y1="${m.t}" y2="${m.t + ih}"/><text class="tick" x="${X(t)}" y="${m.t + ih + 15}" text-anchor="middle">${Math.abs(t) >= 10000 ? t / 1000 + ' k' : f(t, xd)}</text>`;
  s += `<g clip-path="url(#${id})">`;
  for (const q of o.series) {
    const cl = `var(--${q.c || 'c1'})`;
    if (q.t === 'span') s += `<rect x="${X(Math.max(q.x0, x0))}" y="${m.t}" width="${Math.max(0, X(Math.min(q.x1, x1)) - X(Math.max(q.x0, x0)))}" height="${ih}" style="fill:${cl}" opacity="${q.op || .1}"/>` + (q.label && X(Math.min(q.x1, x1)) - X(Math.max(q.x0, x0)) > 70 ? `<text class="zone" x="${X(Math.max(q.x0, x0)) + 4}" y="${m.t + 12}">${esc(q.label)}</text>` : '');
    else if (q.t === 'band') { const up = q.x.map((v, i) => `${X(v)},${Y(q.hi[i])}`), dn = q.x.map((v, i) => `${X(v)},${Y(q.lo[i])}`).reverse(); s += `<polygon points="${up.concat(dn).join(' ')}" style="fill:${cl}" opacity=".18"/>`; }
    else if (q.t === 'line') s += `<polyline fill="none" style="stroke:${cl}" stroke-width="${q.w || 2}" ${q.dash ? 'stroke-dasharray="5 4"' : ''} points="${q.x.map((v, i) => `${X(v)},${Y(q.y[i])}`).join(' ')}"/>`;
    else if (q.t === 'h') s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(q.y)}" y2="${Y(q.y)}" style="stroke:${cl}" stroke-dasharray="4 4"/>` + (q.label ? `<text class="zone" style="fill:${cl}" x="${W - m.r - 4}" y="${Y(q.y) - 4}" text-anchor="end">${esc(q.label)}</text>` : '');
    else if (q.t === 'v') s += `<line y1="${m.t}" y2="${m.t + ih}" x1="${X(q.x)}" x2="${X(q.x)}" style="stroke:${cl}" stroke-dasharray="${q.dash || '4 4'}"/>` + (q.label ? `<text class="zone" style="fill:${cl}" x="${X(q.x) + 3}" y="${m.t + ih - 4}">${esc(q.label)}</text>` : '');
    else if (q.t === 'pts') q.x.forEach((v, i) => {
      if (!fin(q.y[i])) return; const cx = X(v), cy = Y(q.y[i]), r = q.r || 3.6;
      if (q.e) s += `<line x1="${cx}" x2="${cx}" y1="${Y(q.y[i] - q.e)}" y2="${Y(q.y[i] + q.e)}" style="stroke:${cl}" stroke-width="1"/>`;
      if (q.shape === 's') s += `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" style="fill:${q.hollow ? 'none' : cl};stroke:${cl}" stroke-width="1.4"/>`;
      else if (q.shape === 'd') s += `<path d="M${cx},${cy - r - 1}L${cx + r + 1},${cy}L${cx},${cy + r + 1}L${cx - r - 1},${cy}Z" style="fill:${q.hollow ? 'none' : cl};stroke:${cl}" stroke-width="1.4"/>`;
      else s += `<circle cx="${cx}" cy="${cy}" r="${r}" style="fill:${q.hollow ? 'none' : cl};stroke:${cl}" stroke-width="1.4"/>`;
    });
  }
  s += `</g><line class="axis" x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${m.t + ih}"/><line class="axis" x1="${m.l}" x2="${W - m.r}" y1="${m.t + ih}" y2="${m.t + ih}"/>`;
  s += `<text class="alabel" x="${m.l + iw / 2}" y="${H - 6}" text-anchor="middle">${esc(o.xl || '')}</text><text class="alabel" transform="translate(13 ${m.t + ih / 2}) rotate(-90)" text-anchor="middle">${esc(o.yl || '')}</text></svg>`;
  const leg = (o.legend || []).map(l => `<span class="lg"><i class="sw ${l.shape || 'o'}" style="--sc:var(--${l.c})"></i>${esc(l.label)}</span>`).join('');
  return `<figure class="fig">${s}${leg ? `<figcaption class="legend">${leg}</figcaption>` : ''}</figure>`;
}
const BCOL = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
function blenderColors(samples) { const m = {}; let i = 0; for (const s of samples) if (!(s.blender in m)) m[s.blender] = BCOL[i++ % 6]; return m; }
function curveX(xmax, n = 160) { return Array.from({ length: n + 1 }, (_, i) => xmax * i / n); }


/* ---------- reading an .xlsx workbook (no library) ---------- */
async function inflateRaw(u8) {
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot read .xlsx files: export the “Data” sheet as CSV.');
  const ds = new DecompressionStream('deflate-raw');
  return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(ds)).arrayBuffer());
}
async function unzip(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf); let e = u8.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Unreadable .xlsx file.');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const files = {}, td = new TextDecoder();
  for (let i = 0; i < n; i++) {
    const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    const name = td.decode(u8.subarray(p + 46, p + 46 + nl)), l2 = dv.getUint16(lho + 26, true), x2 = dv.getUint16(lho + 28, true);
    files[name] = { method: dv.getUint16(p + 10, true), size: dv.getUint32(p + 20, true), start: lho + 30 + l2 + x2 }; p += 46 + nl + xl + cl;
  }
  return async name => { const fl = files[name]; if (!fl) return null; const d = u8.subarray(fl.start, fl.start + fl.size); return td.decode(fl.method === 0 ? d : await inflateRaw(d)); };
}
async function xlsxToText(buf) {
  const rd = await unzip(buf), dp = new DOMParser(), xml = s => dp.parseFromString(s, 'application/xml');
  const wbx = xml(await rd('xl/workbook.xml')), rels = xml(await rd('xl/_rels/workbook.xml.rels'));
  const sheets = [...wbx.getElementsByTagName('sheet')].map(sh => ({ name: sh.getAttribute('name'), rid: sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') }));
  const target = rid => { const r = [...rels.getElementsByTagName('Relationship')].find(x => x.getAttribute('Id') === rid); if (!r) return null; const t = r.getAttribute('Target'); return t.startsWith('/') ? t.slice(1) : 'xl/' + t; };
  const pick = sheets.find(s => /^data$/i.test(s.name)) || sheets.find(s => /data/i.test(s.name) && !/instruction|example|plan/i.test(s.name)) || sheets.find(s => !/instruction|example|plan/i.test(s.name)) || sheets[0];
  const ssx = await rd('xl/sharedStrings.xml'), shared = ssx ? [...xml(ssx).getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
  const sx = await rd(target(pick.rid)); if (!sx) throw new Error('Data sheet not found.');
  const rows = []; let maxc = 0;
  for (const rw of xml(sx).getElementsByTagName('row')) {
    const arr = [];
    for (const c of rw.getElementsByTagName('c')) {
      const ref = c.getAttribute('r') || '', col = ref.replace(/[0-9]/g, ''); let idx = 0; for (const ch of col) idx = idx * 26 + (ch.charCodeAt(0) - 64); idx--;
      const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], is = c.getElementsByTagName('is')[0];
      let val = '';
      if (t === 's' && v) val = shared[Number(v.textContent)] || ''; else if (t === 'inlineStr' && is) val = [...is.getElementsByTagName('t')].map(x => x.textContent).join(''); else if (v) val = v.textContent;
      if (idx >= 0) { arr[idx] = String(val).replace(/[\t\r\n]+/g, ' '); maxc = Math.max(maxc, idx + 1); }
    }
    rows.push(arr);
  }
  return { text: rows.map(r => Array.from({ length: maxc }, (_, i) => r[i] || '').join('\t')).join('\n'), sheet: pick.name };
}
async function loadFile(fl) {
  try {
    if (/\.xlsx$/i.test(fl.name)) { const r = await xlsxToText(await fl.arrayBuffer()); load(r.text, fl.name + ' (sheet ' + r.sheet + ')'); }
    else load(await fl.text(), fl.name);
  } catch (e) { S.loadErr = e.message || 'Could not read the file.'; render(); }
}
function b64bytes(b) { const bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

/* ---------- state and computations ---------- */
function load(text, name) {
  S.loadErr = '';
  const t = parseTable(text);
  if (!t) { S.loadErr = 'No data rows found: fill in the “Data” sheet of the template from row 2, then re-import the file.'; render(); return; }
  S.raw = text; S.name = name; S.tbl = t; S.map = autoMap(t.header); rebuild(); if (S.step === 'procedure') S.step = 'donnees'; render();
}
function rebuild() {
  const b = buildRecords(S.tbl, S.map); S.recs = b.recs; S.issues = b.issues; S.groups = groupsOf(S.recs);
  const cand = S.groups.filter(g => g.calib > 0).sort((a, b) => b.calib - a.calib);
  if (!S.group || !S.groups.some(g => g.name === S.group)) S.group = cand.length ? cand[0].name : null;
  S.vgroup = null; S.tol = null; S.kref = null; S.u = null; analyze();
}
const calibRecs = g => S.recs.filter(r => r.group === g && r.role === 'calib');
function analyze() {
  S.an = S.ff = null; S.gAn = {};
  if (!S.group) return;
  const cr = calibRecs(S.group), bl = cr.filter(r => r.stage === 'blend');
  S.an = analyzeBlend(bl, 0.5, S.crit);
  const ffr = cr.filter(r => r.stage === 'ff');
  if (ffr.length) S.ff = analyzeFF(ffr, S.an, 0.5, S.crit);
  for (const g of S.groups) { const r = calibRecs(g.name).filter(x => x.stage === 'blend'); if (r.length >= 4) S.gAn[g.name] = analyzeBlend(r, 0.5, S.crit); }
}
const okFit = () => S.an && S.an.fit && S.an.stats;
function overall() {
  const vs = [S.an && S.an.verdict, S.ff && S.ff.verdict].filter(Boolean);
  if (!vs.length) return null; return vs.reduce((a, b) => RANK[b.code] > RANK[a.code] ? b : a);
}
function noise() { return S.an && fin(S.an.noise) ? S.an.noise : NaN; }
function tolerance() { if (fin(S.tol)) return S.tol; const n = noise(); return fin(n) ? Math.max(0.05, Math.round(2 * n * 100) / 100) : 0.15; }

/* ---------- HTML building blocks ---------- */
const pill = (lv) => `<span class="pill ${lv}">${{ ok: 'OK', warn: 'Caveat', bad: 'Blocking', info: 'Info' }[lv]}</span>`;
function banner(code, title, text) { return `<div class="banner ${code}"><div class="bt">${esc(title)}</div><div class="bx">${text}</div></div>`; }
function checksTable(checks) {
  return `<div class="tablewrap"><table class="checks"><thead><tr><th>Check</th><th>Status</th><th>Finding</th><th>Action</th></tr></thead><tbody>` +
    checks.map(c => `<tr class="lv-${c.level}"><td>${esc(c.title)}</td><td>${pill(c.level)}</td><td>${esc(c.msg)}</td><td>${esc(c.action || '')}</td></tr>`).join('') + `</tbody></table></div>`;
}
function table(head, rows, cls = '') { return `<div class="tablewrap"><table class="${cls}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
function groupSelect(id, val, opts) { return `<select id="${id}" data-bind="${id}">${opts.map(o => `<option value="${esc(o)}" ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`; }
const noData = '<p class="empty">Load data first (step 2).</p>';
const noModel = '<p class="empty">No blend model could be fitted for this group: see the “Evaluation” step.</p>';


/* ---------- step 0: procedure ---------- */
function viewProc() {
  return `<section class="card hero"><h2>Procedure: what to measure, in which order, and how to record it</h2>
  <p class="lead">Four series of experiments are enough to calibrate, validate and use the lubrication models. Run the experiments, fill in the Excel template, then import it: the app evaluates your data and tells you whether to complete or redo them.</p>
  <ol class="flow"><li><b>Blend</b><span>batches at several K levels</span></li><li><b>Compress and measure</b><span>TS at several porosities</span></li><li><b>Fill in</b><span>the Excel template</span></li><li><b>Import</b><span>into the app, Data step</span></li></ol>
  <div class="row"><button class="btn primary" data-act="xlsxdl">Download the Excel template (.xlsx)</button><button class="btn" data-act="tplcopy">Copy the CSV template</button><button class="btn ghost" data-act="step" data-k="donnees">Import my data →</button></div>
  <div class="flash" role="status">${esc(S.msg)}</div>
  <p class="small">The workbook has four sheets: <b>Instructions</b> (how to fill in, TS and porosity calculations, column dictionary), <b>Data</b> (to fill in), <b>Filled example</b> and <b>Experiment plan</b> (computes the revolutions and times to test from V, H and N).</p></section>
  <section class="card"><h2>1. Experiments to run</h2>${table(['Series', 'When', 'Minimum design', 'What it gives'], [
    ['<b>A. Lubrication curve</b> in the lab', 'always', '6 to 8 K levels (increasing R): one unblended (t = 0), 3 to 4 in the decay, 2 on the plateau. Duplicates on at least 3 levels. 3 to 4 porosities per sample, from 0.10 to 0.20.', 'σmax, σmin, γ, β (KM model)'],
    ['<b>B. High intensity</b>', 'if mini-blender or Fr &gt; 1', 'at least 3 speeds, 4 to 5 times per speed, plus an unblended point. Record the blender radius.', 'check of n = ½, transfer to a bin'],
    ['<b>C. Feed frame</b>', 'if the feed frame is studied', 'at least 2 blend K levels × 3 paddle speeds, 2 tablets per condition. Measure the residence time.', 'λFF, paddle-speed window'],
    ['<b>D. Validation batches</b>', 'always', '3 to 5 batches at another scale or in another blender, set at the predicted revolutions; 2 feed-frame batches. Mark them <code>role = valid</code>.', 'verdict “validated / not validated”']])}
  <p class="small">To choose the R values of series A, use the “Experiment plan” sheet of the Excel template: for your blender it gives the revolutions and time of each level from a provisional γ.</p></section>
  <section class="card"><h2>2. What to record</h2>${table(['Item', 'Excel column', 'How'], [
    ['Identification', '<code>id</code>, <code>formulation</code>, <code>lubricant_pct</code>, <code>role</code>', 'one id per sample; same id on several rows for a TS–porosity profile'],
    ['Blending process', '<code>V_cm3</code>, <code>H</code>, <code>N_rpm</code>, <code>t_min</code> (or <code>R_rev</code>), <code>radius_m</code>', 'volume, headspace (1 − powder / volume), speed, time; radius if high intensity'],
    ['Tensile strength', '<code>TS_MPa</code>', 'TS = 2F / (π·D·t): F breaking force (N), D diameter and t thickness (mm)'],
    ['Tablet porosity', '<code>porosity</code>', 'ε = 1 − ρ<sub>tablet</sub> / ρ<sub>true</sub>, with ρ<sub>tablet</sub> = mass / (π·D²·t/4)'],
    ['Feed frame', '<code>stage = ff</code>, <code>blend_K</code>, <code>ff_rpm</code>, <code>rp_m</code>, <code>tF_s</code>, <code>Np</code>', 'blend K, paddle speed and radius, residence time, number of paddles']])}</section>
  <section class="card"><h2>3. What makes the data usable</h2><ul class="rules">
    <li>At least <b>6 K levels</b>, including one unblended and at least two on the plateau (K at least 3/γ).</li>
    <li>At least <b>3 levels replicated</b> in duplicate: without replicates, the measurement noise is unknown.</li>
    <li>Porosities that <b>bracket 0.15</b> (e.g. 0.10 to 0.20), not a single porosity different from 0.15.</li>
    <li>A repeatability scatter <b>below 10%</b> (CV), and a TS that does not increase when K increases.</li>
    <li>One group (formulation × concentration) per model: changing either one requires recalibration.</li></ul></section>
  <section class="card"><h2>4. After import: what does the verdict say?</h2>${table(['Verdict', 'Meaning', 'Action in the lab'], [
    ['<span class="vtag ok">Usable</span>', 'sufficient data of good quality', 'none: go on to calibration'],
    ['<span class="vtag caveat">Usable with caveats</span>', 'model can be calibrated, a few weak points', 'read the caveats; check with a validation batch'],
    ['<span class="vtag complete">To complete</span>', 'levels are missing (plateau, start, replicates…)', 'do not redo existing batches: measure the levels suggested by the app, then re-import'],
    ['<span class="vtag redo">To redo</span>', 'scatter, signal or fit insufficient, or outliers', 'redo or re-measure the flagged batches and points']])}
  <div class="row"><button class="btn primary" data-act="step" data-k="donnees">Import my data →</button><button class="btn ghost" data-act="step" data-k="evaluation">See the evaluation example</button></div></section>`;
}

/* ---------- step 1: data ---------- */
function viewData() {
  const hdr = S.tbl ? S.tbl.header : [];
  let h = `<section class="card"><h2>Import laboratory data</h2>
  <p class="lead">The filled Excel template (.xlsx, “Data” sheet) or a CSV (comma, semicolon or tab separated), one row per tablet or batch. The template can be downloaded in the “Procedure” step. The app recognises the usual column names and computes K, Fr and K_FF. Everything stays in your browser.</p>
  <div class="row">
    <label class="btn primary" for="file">Choose an Excel or CSV file</label><input id="file" type="file" accept=".xlsx,.csv,.tsv,.txt" hidden>
    <button class="btn" data-act="example" data-k="complet">Complete example (fictitious)</button>
    <button class="btn" data-act="example" data-k="completer">Example to complete</button>
    <button class="btn" data-act="example" data-k="refaire">Example to redo</button>
  </div>
  <div id="drop" class="drop">or drop the file here, or paste its content:</div>
  <textarea id="paste" rows="3" placeholder="id,formulation,lubricant_pct,stage,blender,... (paste here, then click Analyse)" spellcheck="false"></textarea>
  <div class="row"><button class="btn" data-act="paste">Analyse the pasted text</button>
  <button class="btn ghost" data-act="tplcopy">Copy a template file</button>${dl ? '<button class="btn ghost" data-act="tpldl">Download the template (.csv)</button>' : ''}</div>
  <div id="flash" class="flash" role="status">${esc(S.msg)}</div>
  ${S.loadErr ? `<p class="err">${esc(S.loadErr)}</p>` : ''}
  <details class="fmt"><summary>Expected column format</summary>
  ${table(['Column', 'Purpose', 'Required'], [
    ['<code>TS_MPa</code>', 'Measured TS (MPa). With <code>porosity</code> on several rows of the same <code>id</code>: TS–porosity profile, TS read at ε = 0.15.', 'yes'],
    ['<code>V_cm3</code>, <code>H</code>, <code>N_rpm</code>, <code>t_min</code> (or <code>R_rev</code>)', 'Volume, headspace, speed and time (or number of revolutions): K = V<sup>1/3</sup>·H·R.', 'yes (blend stage)'],
    ['<code>radius_m</code>', 'Blender radius: computes Fr (high-intensity blending if Fr &gt; 1).', 'no'],
    ['<code>formulation</code>, <code>lubricant_pct</code>', 'Define the group: one model is fitted per group.', 'recommended'],
    ['<code>role</code>', '<code>calib</code> (default) or <code>valid</code>: batches reserved for external validation.', 'recommended'],
    ['<code>stage</code> = <code>ff</code> + <code>blend_K</code>, <code>ff_rpm</code>, <code>rp_m</code>, <code>tF_s</code>, <code>Np</code>', 'Feed-frame rows: TS after the pass, blend K and feed-frame settings.', 'for the feed frame'],
    ['<code>blender</code>, <code>blender_type</code>', 'Blender name; “turbula” applies the factor 1.5 to V<sup>1/3</sup>.', 'no'],
    ['<code>id</code>', 'Sample identifier (to locate points to redo).', 'recommended']])}</details></section>`;
  if (!S.tbl) return h + '</section>';
  h += `<section class="card"><h2>File content <span class="muted">${esc(S.name)}</span></h2>
  <div class="stats"><div><b>${S.recs.length}</b><span>valid rows</span></div><div><b>${S.issues.length}</b><span>ignored rows</span></div><div><b>${S.groups.length}</b><span>group(s)</span></div><div><b>${S.recs.filter(r => r.stage === 'ff').length}</b><span>feed-frame rows</span></div></div>`;
  if (S.issues.length) h += `<details><summary>${S.issues.length} ignored row(s)</summary><ul class="small">${S.issues.slice(0, 40).map(i => `<li>row ${i.line}: ${esc(i.msg)}</li>`).join('')}</ul></details>`;
  h += `<h3>Group to analyse</h3><p class="small">One model is fitted per formulation and lubricant concentration. <code>valid</code> batches of another group are used to test transfer (step 5).</p>
  ${table(['Group', 'Calibration rows', 'Validation rows', 'Analysis'], S.groups.map(g => [esc(g.name), g.calib, g.valid, g.calib > 0 ? `<label class="radio"><input type="radio" name="grp" data-bind="grp" value="${esc(g.name)}" ${g.name === S.group ? 'checked' : ''}> analyse</label>` : '<span class="muted">validation only</span>']))}
  <details><summary>Column mapping (editable)</summary><div class="mapgrid">${FIELDS.map(([k, lab]) => `<label>${esc(lab)}<select data-bind="map" data-f="${k}"><option value="-1">— not used —</option>${hdr.map((c, i) => `<option value="${i}" ${S.map[k] === i ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`).join('')}</div></details>
  <h3>Preview</h3>${table(hdr.map(esc), S.tbl.rows.slice(0, 8).map(r => r.map(esc)), 'small')}</section>`;
  if (S.an && S.an.samples && S.an.samples.length) {
    const bc = blenderColors(S.an.samples);
    h += `<section class="card"><h2>Quick look: TS versus K</h2>` + chart({ xl: 'Effective K (K·Fr^n if Fr > 1)', yl: 'TS at ε = 0.15 (MPa)', xlim: [0, Math.max(...S.an.samples.map(s => s.x)) * 1.05], ylim: [0, Math.max(...S.an.samples.map(s => s.TS)) * 1.1],
      series: Object.keys(bc).map(b => ({ t: 'pts', c: bc[b], x: S.an.samples.filter(s => s.blender === b).map(s => s.x), y: S.an.samples.filter(s => s.blender === b).map(s => s.TS) })), legend: Object.keys(bc).map(b => ({ c: bc[b], label: b })), alt: 'TS versus K' }) + '</section>';
  }
  return h;
}

/* ---------- step 2: evaluation ---------- */
const CRITF = [['minLevels', 'Minimum number of K levels', 1], ['cvWarn', 'Repeatability CV: caveat (%)', 1], ['cvBad', 'Repeatability CV: redo (%)', 1], ['snrWarn', 'Minimum signal/noise', 1], ['lofWarn', 'Maximum residual SD / repeatability', 0.1], ['seGammaWarn', 'Relative error on γ: caveat (%)', 1], ['zOut', 'Outlier threshold (SDs)', 0.1]];
function viewEval() {
  const an = S.an; if (!an) return noData;
  const ov = overall();
  const msg = { ok: 'The data allow the model to be calibrated: go on to calibration.', caveat: 'The model can be calibrated, but keep the caveats below in mind when using it.', complete: 'Do not redo the existing batches: add the missing measurements listed below, then re-import the file.', redo: 'Measurement quality is insufficient: redo (or re-measure) the flagged points and batches before using the model.' }[ov.code];
  const deci = { ok: 'Decision: the experiment does not need to be redone.', caveat: 'Decision: the experiment does not need to be redone, but checks are advised.', complete: 'Decision: complete the experiment.', redo: 'Decision: redo the experiment.' }[ov.code];
  let h = banner(ov.code, `${VTXT[ov.code]}`, `<b>${deci}</b> ${msg}`);
  const todo = [...an.checks, ...(S.ff ? S.ff.checks : [])].filter(c => c.level !== 'ok' && c.level !== 'info' && c.action).sort((a, b) => (b.level === 'bad') - (a.level === 'bad'));
  if (todo.length) h += `<section class="card"><h2>To do</h2><ol class="todo">${todo.map(c => `<li class="lv-${c.level}"><b>${esc(c.title)}.</b> ${esc(c.action)}</li>`).join('')}</ol></section>`;
  h += `<section class="card"><h2>Checks on the blend measurements <span class="vtag ${an.verdict.code}">${esc(an.verdict.label)}</span></h2>${checksTable(an.checks)}`;
  if (an.excluded.length) h += `<details><summary>${an.excluded.length} row(s) excluded from the calculation</summary><ul class="small">${an.excluded.map(e => `<li>row ${e.line}: ${esc(e.msg)}</li>`).join('')}</ul></details>`;
  h += '</section>';
  if (an.fit && an.samples) {
    const bc = blenderColors(an.samples), xmax = Math.max(...an.samples.map(s => s.x), 4 / an.fit.g) * 1.04, g = an.fit.g, cx = curveX(xmax);
    const sg = an.suggest ? an.suggest.x.filter(x => x <= xmax) : [];
    h += `<section class="card"><h2>Curve coverage</h2><p class="small">The three zones must contain measurements: the start (σmax), the decay (γ) and the plateau (σmin). The orange lines suggest the K values to add.</p>` +
      chart({ xl: 'Effective K', yl: 'TS at ε = 0.15 (MPa)', xlim: [0, xmax], ylim: [0, Math.max(...an.samples.map(s => s.TS), an.fit.smax) * 1.12], alt: 'Zone coverage',
        series: [{ t: 'span', x0: 0, x1: 0.15 / g, c: 'c3', label: 'start', op: .16 }, { t: 'span', x0: 0.3 / g, x1: 2.5 / g, c: 'c1', label: 'decay', op: .1 }, { t: 'span', x0: 3 / g, x1: xmax, c: 'c3', label: 'plateau', op: .12 },
          { t: 'line', c: 'c1', x: cx, y: cx.map(v => predKM(an.fit, v)), w: 1.6 }, ...sg.map(x => ({ t: 'v', x, c: 'c2' })),
          ...Object.keys(bc).map(b => ({ t: 'pts', c: bc[b], x: an.samples.filter(s => s.blender === b).map(s => s.x), y: an.samples.filter(s => s.blender === b).map(s => s.TS) })),
          { t: 'pts', c: 'c4', hollow: true, r: 7, x: an.outliers.map(s => s.x), y: an.outliers.map(s => s.TS) }],
        legend: [...Object.keys(bc).map(b => ({ c: bc[b], label: b })), { c: 'c4', label: 'outlier', shape: 'o' }, { c: 'c2', label: 'K to add', shape: 's' }] }) + '</section>';
    if (an.suggest && an.suggest.x.length && ['complete', 'caveat'].includes(an.verdict.code)) {
      h += `<section class="card"><h2>Levels to add</h2><p class="small">Values derived from the current γ (provisional estimate if the plateau is missing). Measure each level in duplicate.</p>` +
        table(['Blender', 'K per revolution', ...an.suggest.x.map(x => 'K ≈ ' + Math.round(x))], an.suggest.perBlender.map(p => [esc(p.blender), f(p.kpr, 2), ...p.R.map(r => 'R ≈ ' + Math.round(r) + (fin(p.N) && p.N > 0 ? ` (${f(r / p.N, 1)} min)` : ''))])) + '</section>';
    }
  }
  if (S.ff) h += `<section class="card"><h2>Checks on the feed frame <span class="vtag ${S.ff.verdict.code}">${esc(S.ff.verdict.label)}</span></h2>${checksTable(S.ff.checks)}</section>`;
  else h += `<section class="card"><h2>Feed frame</h2><p class="small">No <code>stage = ff</code> row in this group: the feed-frame model is not evaluated.</p></section>`;
  h += `<details class="card crit"><summary>Evaluation criteria (editable)</summary><div class="critgrid">${CRITF.map(([k, lab, st]) => `<label>${esc(lab)}<input type="number" step="${st}" value="${S.crit[k]}" data-bind="crit" data-k="${k}"></label>`).join('')}</div><p class="small">These thresholds are working proposals to be validated by your team; they drive the verdict.</p></details>`;
  return h;
}

/* ---------- step 3: calibration ---------- */
function paramRow(name, v, se, df, d = 3, extra = '') { const t = tq(df); return [name, f(v, d), fin(se) ? '± ' + f(se, d) : '–', fin(se) && fin(t) ? `[${f(v - t * se, d)}; ${f(v + t * se, d)}]` : '–', extra]; }
function viewCalib() {
  const an = S.an; if (!an) return noData; if (!okFit()) return noModel;
  const p = an.fit, st = an.stats, df = st.df, beta = (p.smax - p.smin) / p.smax;
  const vb = Math.pow(p.smin / (p.smax * p.smax), 2) * st.cov[0][0] + Math.pow(1 / p.smax, 2) * st.cov[1][1] - 2 * (p.smin / (p.smax ** 3)) * st.cov[0][1], seB = Math.sqrt(Math.max(vb, 0));
  let h = `<section class="card"><h2>Blend model (Kushner–Moore) <span class="vtag ${an.verdict.code}">${esc(an.verdict.label)}</span></h2>
  <p class="eq">σ(K) = σmin + (σmax − σmin)·exp(−γ·K<sub>eff</sub>), with K<sub>eff</sub> = V<sup>1/3</sup>·H·R · Fr<sup>n</sup> (n = ½ if Fr &gt; 1, otherwise 0)</p>
  ${table(['Parameter', 'Value', 'Standard error', '95% CI', 'Comment'], [
    paramRow('σmax (MPa)', p.smax, st.se[0], df, 3, 'TS without blending'), paramRow('σmin (MPa)', p.smin, st.se[1], df, 3, 'plateau'), paramRow('γ', p.g, st.se[2], df, 5, 'rate of TS loss'),
    ['β = (σmax − σmin)/σmax', f(beta, 3), '± ' + f(seB, 3), '–', 'sensitivity to lubrication'], ['K for 95% of the loss', f(3 / p.g, 0), '', '', '= 3/γ']])}
  <div class="stats"><div><b>${f(an.rmse, 3)}</b><span>RMSE (MPa)</span></div><div><b>${f(an.rep.sd, 3)}</b><span>repeatability (MPa)</span></div><div><b>${f(an.snr, 0)}</b><span>signal / noise</span></div><div><b>${an.samples.length}</b><span>samples</span></div></div>`;
  const bc = blenderColors(an.samples), xmax = Math.max(...an.samples.map(s => s.x)) * 1.05, cx = curveX(xmax), ci = cx.map(v => predCI(p, st, v));
  h += chart({ xl: 'Effective K', yl: 'TS at ε = 0.15 (MPa)', xlim: [0, xmax], ylim: [0, Math.max(...an.samples.map(s => s.TS), p.smax) * 1.12], alt: 'Model fit',
    series: [{ t: 'band', c: 'c1', x: cx, lo: cx.map((v, i) => predKM(p, v) - ci[i]), hi: cx.map((v, i) => predKM(p, v) + ci[i]) }, { t: 'line', c: 'c1', x: cx, y: cx.map(v => predKM(p, v)) }, { t: 'h', y: p.smax, c: 'c3', label: 'σmax' }, { t: 'h', y: p.smin, c: 'c3', label: 'σmin' },
      ...Object.keys(bc).map(b => ({ t: 'pts', c: bc[b], x: an.samples.filter(s => s.blender === b).map(s => s.x), y: an.samples.filter(s => s.blender === b).map(s => s.TS) }))],
    legend: [{ c: 'c1', label: 'fitted model and 95% CI', shape: 's' }, ...Object.keys(bc).map(b => ({ c: bc[b], label: b }))] });
  h += '</section>';
  if (an.nFit) {
    const nf = an.nFit, km = an.samples.filter(s => !(fin(s.Fr) && s.Fr > 1));
    let kmRow = '';
    if (km.length >= 6) { const f0 = fitExp(km.map(s => s.K), km.map(s => s.TS)); if (f0) kmRow = `<tr><td>Plain KM (Fr ≤ 1 only, ${km.length} points)</td><td>${f(f0.smax)}</td><td>${f(f0.smin)}</td><td>${f(f0.g, 5)}</td></tr>`; }
    h += `<section class="card"><h2>High-intensity extension (Fr &gt; 1)</h2><p class="small">Exponent test: free n = <b>${f(nf.n, 2)} ± ${f(nf.se, 2)}</b>. ${Math.abs(nf.n - .5) <= 2 * nf.se || !fin(nf.se) ? 'The ½ exponent of the extended model is consistent with the data.' : 'The ½ exponent departs from the data: discuss before use.'}</p>
    <div class="tablewrap"><table><thead><tr><th>Fit</th><th>σmax</th><th>σmin</th><th>γ</th></tr></thead><tbody>${kmRow}<tr><td>Extended model, all data</td><td>${f(p.smax)}</td><td>${f(p.smin)}</td><td>${f(p.g, 5)}</td></tr></tbody></table></div>` +
      chart({ w: 520, h: 230, xl: 'imposed exponent n', yl: 'residual sum of squares', xlim: [0, 1.5], ylim: [0, Math.min(Math.max(...nf.profile.map(q => q[1])), nf.profile.reduce((a, q) => Math.min(a, q[1]), Infinity) * 25 + 0.01)], alt: 'Profile of exponent n',
        series: [{ t: 'line', c: 'c5', x: nf.profile.map(q => q[0]), y: nf.profile.map(q => q[1]) }, { t: 'v', x: 0.5, c: 'c2', label: 'n = ½' }, { t: 'pts', c: 'c4', x: [nf.n], y: [nf.profile.reduce((a, q) => Math.min(a, q[1]), Infinity)] }] }) + '</section>';
  }
  if (S.ff && S.ff.lam) {
    const ff = S.ff, rows = ff.rows, rp = rows[0].s.rp, tF = rows[0].s.tF, Np = rows[0].s.Np, xm = Math.max(...rows.map(r => r.s.K), 100) * 1.1, cx2 = curveX(xm), kf50 = 2 * Math.PI * rp * 50 / 60 * tF * Np;
    h += `<section class="card"><h2>Feed frame <span class="vtag ${ff.verdict.code}">${esc(ff.verdict.label)}</span></h2>
    <p class="eq">σ<sub>F</sub> = σmin + (σ<sub>B</sub>(K) − σmin)·exp(−λ<sub>FF</sub>·K<sub>FF</sub>), K<sub>FF</sub> = 2π·r<sub>p</sub>·(rpm/60)·t<sub>F</sub>·N<sub>p</sub></p>
    ${table(['Parameter', 'Value', 'Standard error', 'Comment'], [['λFF (m⁻¹)', f(ff.lam, 4), '± ' + f(ff.lamSe, 4), 'fitted on all conditions'], ['RMSE (MPa)', f(ff.rmse, 3), '', ''], ['repeatability (MPa)', f(ff.sd, 3), '', ff.sdDf + ' df']])}` +
      chart({ w: 560, h: 280, xl: 'Blend K', yl: 'TS at ε = 0.15 (MPa)', xlim: [0, xm], ylim: [0, p.smax * 1.12], alt: 'Feed-frame effect',
        series: [{ t: 'line', c: 'c4', x: cx2, y: cx2.map(v => predKM(p, v)) }, { t: 'line', c: 'c1', x: cx2, y: cx2.map(v => p.smin + (predKM(p, v) - p.smin) * Math.exp(-ff.lam * kf50)) },
          { t: 'pts', c: 'c1', x: rows.filter(r => r.s.ffrpm === 50).map(r => r.s.K), y: rows.filter(r => r.s.ffrpm === 50).map(r => r.sF) }],
        legend: [{ c: 'c4', label: 'blender only', shape: 's' }, { c: 'c1', label: 'after feed frame at 50 rpm (model) and measurements at 50 rpm', shape: 's' }] });
    if (ff.lamByCond && ff.lamByCond.length >= 2) h += `<p class="small">λ per condition (ln of the ratio (σF − σmin)/(σB − σmin) divided by K<sub>FF</sub>): should stay constant.</p>` +
      chart({ w: 520, h: 230, xl: 'K_FF (m)', yl: 'λ of the condition (m⁻¹)', xlim: [0, Math.max(...ff.lamByCond.map(v => v.Kff)) * 1.1], ylim: [0, Math.max(...ff.lamByCond.map(v => v.lam), ff.lam) * 1.5], alt: 'λ per condition',
        series: [{ t: 'h', y: ff.lam, c: 'c2', label: 'global λ' }, { t: 'pts', c: 'c1', x: ff.lamByCond.map(v => v.Kff), y: ff.lamByCond.map(v => v.lam) }] });
    h += '</section>';
  }
  const gs = Object.keys(S.gAn).filter(k => S.gAn[k].fit);
  if (gs.length >= 2) {
    const kr = S.kref || Math.round(1 / p.g / 10) * 10 || 100;
    h += `<section class="card"><h2>Compare formulations</h2><div class="row"><label class="inl">Reference K <input type="number" id="kref" value="${kr}" data-bind="kref" step="10" min="0"></label></div>` +
      table(['Group', 'Verdict', 'σmax', 'σmin', 'β', 'γ', 'K (95% of the loss)', 'TS at K = ' + kr], gs.map(k => { const a = S.gAn[k], q = a.fit; return [esc(k), `<span class="vtag ${a.verdict.code}">${esc(a.verdict.label)}</span>`, f(q.smax), f(q.smin), f((q.smax - q.smin) / q.smax), f(q.g, 5), f(3 / q.g, 0), f(predKM(q, kr))]; })) +
      chart({ w: 560, h: 260, xl: 'K', yl: 'TS at ε = 0.15 (MPa)', xlim: [0, Math.max(...gs.map(k => 4 / S.gAn[k].fit.g))], ylim: [0, Math.max(...gs.map(k => S.gAn[k].fit.smax)) * 1.12], alt: 'Formulation comparison',
        series: gs.map((k, i) => { const xm2 = Math.max(...gs.map(k2 => 4 / S.gAn[k2].fit.g)), c2 = curveX(xm2); return { t: 'line', c: BCOL[i % 6], x: c2, y: c2.map(v => predKM(S.gAn[k].fit, v)) }; }), legend: gs.map((k, i) => ({ c: BCOL[i % 6], label: k, shape: 's' })) }) +
      '<p class="small">Lower β and γ indicate a formulation less sensitive to over-lubrication.</p></section>';
  }
  return h;
}

/* ---------- step 4: validation ---------- */
function viewValid() {
  const an = S.an; if (!an) return noData; if (!okFit()) return noModel;
  const tol = tolerance(), p = an.fit, st = an.stats, parts = [];
  let h = '';
  const loo = looByLevel(an), lm = metrics(loo.map(l => ({ meas: l.meas, pred: l.pred }))), n = noise();
  h += `<section class="card"><h2>Acceptance criterion</h2><div class="row"><label class="inl">Tolerated difference between predicted and measured (MPa) <input type="number" step="0.01" min="0.01" id="tol" value="${tol}" data-bind="tol"></label></div><p class="small">Default proposal: 2 repeatability SDs (${f(2 * n, 2)} MPa). Replace it with the tolerance of your specification. A model is “validated” if all external batches are within tolerance, “validated with caveats” if at least 80% are and the RMSE stays ≤ ${f(S.crit.valRatio * 1.5, 2)} times the repeatability.</p></section>`;
  h += `<section class="card"><h2>Internal validation</h2><div class="stats"><div><b>${f(an.rmse, 3)}</b><span>fit RMSE (MPa)</span></div><div><b>${f(lm.rmse, 3)}</b><span>leave-one-level-out RMSE (MPa)</span></div><div><b>${f(lm.rmse / n, 1)}</b><span>ratio to repeatability</span></div></div>`;
  const bc = blenderColors(an.samples), xmax = Math.max(...an.samples.map(s => s.x)) * 1.05;
  h += `<div class="two">` + chart({ w: 440, h: 260, xl: 'Effective K', yl: 'residual (MPa)', xlim: [0, xmax], ylim: [-Math.max(tol * 2, ...an.samples.map(s => Math.abs(s.res)) ) * 1.2, Math.max(tol * 2, ...an.samples.map(s => Math.abs(s.res))) * 1.2], alt: 'Residuals',
    series: [{ t: 'span', x0: 0, x1: xmax, c: 'c6', op: 0 }, { t: 'h', y: tol, c: 'c2' }, { t: 'h', y: -tol, c: 'c2' }, { t: 'h', y: 0, c: 'c3' }, ...Object.keys(bc).map(b => ({ t: 'pts', c: bc[b], x: an.samples.filter(s => s.blender === b).map(s => s.x), y: an.samples.filter(s => s.blender === b).map(s => s.res) }))] }) +
    chart({ w: 440, h: 260, xl: 'Measured TS, level left out of the fit (MPa)', yl: 'Predicted TS (MPa)', xlim: [0, p.smax * 1.1], ylim: [0, p.smax * 1.1], alt: 'Cross-validation',
      series: [{ t: 'line', c: 'c3', x: [0, 10], y: [0, 10], dash: true }, { t: 'pts', c: 'c1', e: tol, x: loo.map(l => l.meas), y: loo.map(l => l.pred) }] }) + '</div></section>';
  // external
  const vgs = S.groups.filter(g => g.valid > 0 && S.recs.some(r => r.group === g.name && r.role === 'valid' && r.stage === 'blend')).map(g => g.name);
  let ext = null, vg = null;
  if (vgs.length) {
    vg = S.vgroup && vgs.includes(S.vgroup) ? S.vgroup : (vgs.includes(S.group) ? S.group : vgs[0]);
    const vr = S.recs.filter(r => r.group === vg && r.role === 'valid' && r.stage === 'blend');
    const rows = externalBlend(an, vr, 0.5); ext = verdictValidation(rows, n, tol, S.crit); ext.rows = rows;
    h += `<section class="card"><h2>External validation of the blend <span class="vtag ${ext.code}">${esc(ext.label)}</span></h2>
    <div class="row"><label class="inl">Validation batches of group ${groupSelect('vgrp', vg, vgs)}</label></div>`;
    if (vg !== S.group) h += `<p class="warnline">This group differs from the calibrated group: the test measures the transfer of the model to another formulation or concentration.</p>`;
    h += `<div class="stats"><div><b>${ext.inTol} / ${ext.n}</b><span>batches within tolerance</span></div><div><b>${f(ext.m.rmse, 3)}</b><span>RMSE (MPa)</span></div><div><b>${f(ext.m.max, 3)}</b><span>maximum deviation (MPa)</span></div><div><b>${f(ext.ratio, 1)}</b><span>RMSE / repeatability</span></div></div>`;
    h += `<div class="two">` + table(['Batch', 'Blender', 'Eff. K', 'Measured', 'Predicted ± CI', 'Deviation', ''], rows.map(r => [esc(r.s.id || 'row ' + r.s.line), esc(r.s.blender), f(r.x, 0), f(r.meas), f(r.pred) + ' ± ' + f(r.ci, 2), f(r.err), Math.abs(r.err) <= tol ? '<span class="pill ok">OK</span>' : '<span class="pill bad">Out of tolerance</span>'])) +
      chart({ w: 400, h: 280, xl: 'Measured TS (MPa)', yl: 'Predicted TS (MPa)', xlim: [0, p.smax * 1.1], ylim: [0, p.smax * 1.1], alt: 'External validation', series: [{ t: 'line', c: 'c3', x: [0, 10], y: [0, 10], dash: true }, { t: 'pts', c: 'c4', shape: 'd', e: tol, x: rows.map(r => r.meas), y: rows.map(r => r.pred) }] }) + '</div></section>';
  } else h += `<section class="card"><h2>External validation of the blend</h2><p class="warnline">No <code>role = valid</code> batch in the file: only internal validation is possible. Plan at least one batch at another scale or in another blender.</p></section>`;
  // feed frame
  let ffv = null;
  if (S.ff && S.ff.lam) {
    const ff = S.ff, lm2 = ff.locoM, tolF = tol;
    const vr = S.recs.filter(r => r.group === S.group && r.role === 'valid' && r.stage === 'ff');
    h += `<section class="card"><h2>Feed-frame validation</h2><div class="stats"><div><b>${f(lm2.rmse, 3)}</b><span>leave-one-condition-out RMSE (MPa)</span></div><div><b>${f(lm2.rmse / ff.sd, 1)}</b><span>ratio to repeatability</span></div><div><b>${f(lm2.max, 3)}</b><span>maximum deviation (MPa)</span></div></div>` +
      chart({ w: 460, h: 260, xl: 'Measured TS (MPa)', yl: 'Predicted TS, condition left out (MPa)', xlim: [0, p.smax * 1.1], ylim: [0, p.smax * 1.1], alt: 'Feed-frame cross-validation', series: [{ t: 'line', c: 'c3', x: [0, 10], y: [0, 10], dash: true }, { t: 'pts', c: 'c1', e: tolF, x: ff.loco.map(l => l.meas), y: ff.loco.map(l => l.pred) }] });
    if (vr.length) {
      const d = deriveSamples(vr).samples.filter(s => s.stage === 'ff').map(s => { const Kf = kff(s), pred = p.smin + (predKM(p, s.K * frFactor(s, 0.5)) - p.smin) * Math.exp(-ff.lam * Kf); return { s, pred, meas: s.TS, err: pred - s.TS }; });
      ffv = verdictValidation(d, ff.sd, tolF, S.crit);
      h += `<h3>Feed-frame validation batches <span class="vtag ${ffv.code}">${esc(ffv.label)}</span></h3>` + table(['Batch', 'Blend K', 'rpm', 'Measured', 'Predicted', 'Deviation', ''], d.map(r => [esc(r.s.id || 'row ' + r.s.line), f(r.s.K, 0), f(r.s.ffrpm, 0), f(r.meas), f(r.pred), f(r.err), Math.abs(r.err) <= tolF ? '<span class="pill ok">OK</span>' : '<span class="pill bad">Out of tolerance</span>']));
    } else h += '<p class="warnline">No feed-frame <code>role = valid</code> batch: validation limited to cross-validation.</p>';
    h += '</section>';
  }
  S._val = { ext, ffv, lm, vg };
  const codes = [ext && ext.code, ffv && ffv.code].filter(Boolean);
  const worst = codes.length ? codes.reduce((a, b) => RANK[b] > RANK[a] ? b : a) : null;
  const top = worst ? banner(worst, worst === 'ok' ? 'Model validated' : worst === 'caveat' ? 'Model validated with caveats' : 'Model not validated', worst === 'redo' ? 'At least one external batch is outside the tolerance. Check the range of use (formulation, concentration, blender) or recalibrate with data covering that range.' : 'External batches are predicted within the chosen tolerance.')
    : banner('caveat', 'External validation not possible', 'Only internal validation was done. Add <code>valid</code> batches to conclude.');
  return top + h;
}

/* ---------- step 5: use ---------- */
function initU() {
  if (S.u || !okFit()) return;
  const sm = S.an.samples, byB = new Map(); for (const s of sm) if (!byB.has(s.blender)) byB.set(s.blender, s);
  const vs = S.recs.filter(r => r.group === S.group && r.role === 'valid' && r.stage === 'blend'); for (const s of vs) if (!byB.has(s.blender)) byB.set(s.blender, s);
  const rows = [...byB.values()].slice(0, 4).map(s => ({ name: s.blender, V: fin(s.V) ? s.V : 1000, H: fin(s.H) ? s.H : 0.5, N: fin(s.N) ? s.N : 20, r: fin(s.r) ? s.r : 0.15, turb: !!s.turb }));
  const r0 = rows[0] || { V: 1000, H: .5, N: 20, r: .15, turb: false };
  const ffr = S.ff && S.ff.rows && S.ff.rows[0] ? S.ff.rows[0].s : { rp: .05, tF: 20, Np: 10 };
  const xs = sm.map(s => s.x);
  S.u = { u1: { V: r0.V, H: r0.H, N: r0.N, t: 5, r: r0.r, turb: r0.turb }, target: Math.round((S.an.fit.smin + 0.35 * (S.an.fit.smax - S.an.fit.smin)) * 10) / 10, rows,
    ff: { K: Math.round(0.25 / S.an.fit.g / 10) * 10 || 100, tsMin: Math.round((S.an.fit.smin + 0.5 * (S.an.fit.smax - S.an.fit.smin)) * 10) / 10, rpmMin: 15, rp: ffr.rp, tF: ffr.tF, Np: ffr.Np },
    dom: { form: S.groups.find(g => g.name === S.group).form, lub: S.groups.find(g => g.name === S.group).lub, eps: 0.15, x: Math.round(Math.max(...xs) * 0.8) } };
}
const numIn = (id, v, lab, step = 'any') => `<label class="inl">${lab}<input type="number" class="u-in" id="${id}" value="${v}" step="${step}"></label>`;
function viewUse() {
  if (!S.an) return noData; if (!okFit()) return noModel;
  initU(); const u = S.u;
  let h = `<p class="lead">The calculations below use the calibrated model of group <b>${esc(S.group)}</b> (evaluation verdict: ${esc(S.an.verdict.label.toLowerCase())}). Change the inputs: the results update.</p>`;
  h += `<section class="card"><h2>1. What TS for this blending process?</h2><div class="inputs">${numIn('a-V', u.u1.V, 'V (cm³)')}${numIn('a-H', u.u1.H, 'H', 0.01)}${numIn('a-N', u.u1.N, 'N (rpm)')}${numIn('a-t', u.u1.t, 't (min)')}${numIn('a-r', u.u1.r, 'radius (m)', 0.01)}<label class="inl chk"><input type="checkbox" class="u-in" id="a-turb" ${u.u1.turb ? 'checked' : ''}> Turbula (×1.5)</label></div><div id="o-1"></div></section>`;
  h += `<section class="card"><h2>2. How to reach a target TS, and transfer from one blender to another?</h2><div class="inputs">${numIn('b-target', u.target, 'Target TS (MPa)', 0.05)}</div>
  <div class="tablewrap"><table class="edit"><thead><tr><th>Blender</th><th>V (cm³)</th><th>H</th><th>N (rpm)</th><th>radius (m)</th><th>Turbula</th></tr></thead><tbody>${u.rows.map((r, i) => `<tr><td><input class="u-in name" data-i="${i}" data-k="name" value="${esc(r.name)}"></td><td><input type="number" class="u-in" data-i="${i}" data-k="V" value="${r.V}"></td><td><input type="number" step="0.01" class="u-in" data-i="${i}" data-k="H" value="${r.H}"></td><td><input type="number" class="u-in" data-i="${i}" data-k="N" value="${r.N}"></td><td><input type="number" step="0.01" class="u-in" data-i="${i}" data-k="r" value="${r.r}"></td><td><input type="checkbox" class="u-in" data-i="${i}" data-k="turb" ${r.turb ? 'checked' : ''}></td></tr>`).join('')}</tbody></table></div><div id="o-2"></div></section>`;
  h += `<section class="card"><h2>3. Which feed-frame settings?</h2>`;
  if (S.ff && S.ff.lam) h += `<div class="inputs">${numIn('c-K', u.ff.K, 'Effective blend K', 'any')}${numIn('c-ts', u.ff.tsMin, 'Minimum TS (MPa)', 0.05)}${numIn('c-rm', u.ff.rpmMin, 'Minimum rpm (filling)')}${numIn('c-rp', u.ff.rp, 'r_p (m)', 0.005)}${numIn('c-tf', u.ff.tF, 't_F (s)')}${numIn('c-np', u.ff.Np, 'N_p')}</div><div id="o-3"></div>`;
  else h += '<p class="empty">No feed-frame model calibrated for this group (<code>stage = ff</code> rows required).</p>';
  h += `</section><section class="card"><h2>4. Is this scenario within the model’s range?</h2><p class="small">If the formulation, lubricant concentration or porosity change, the model is no longer valid: recalibrate.</p><div class="inputs"><label class="inl">Formulation <input class="u-in" id="d-form" value="${esc(u.dom.form)}"></label><label class="inl">Lubricant (%) <input class="u-in" id="d-lub" value="${esc(u.dom.lub)}" size="5"></label>${numIn('d-eps', u.dom.eps, 'Porosity ε', 0.01)}${numIn('d-x', u.dom.x, 'Effective K')}</div><div id="o-4"></div></section>`;
  return h;
}
function kOf(V, H, N, t, turb) { return (turb ? 1.5 : 1) * Math.cbrt(V) * H * N * t; }
const frOf = (N, r) => Math.pow(2 * Math.PI * N / 60, 2) * r / G;
function updateU() {
  if (!okFit() || !S.u) return; const u = S.u, p = S.an.fit, st = S.an.stats, g = id => { const e = document.getElementById(id); return e ? e.value : ''; };
  const nv = id => Number(String(g(id)).replace(',', '.'));
  // 1
  const a = { V: nv('a-V'), H: nv('a-H'), N: nv('a-N'), t: nv('a-t'), r: nv('a-r'), turb: document.getElementById('a-turb').checked }; u.u1 = a;
  const K = kOf(a.V, a.H, a.N, a.t, a.turb), Fr = frOf(a.N, a.r), fac = Fr > 1 ? Math.sqrt(Fr) : 1, x = K * fac, ts = predKM(p, x), ci = predCI(p, st, x);
  const xs = S.an.samples.map(s => s.x), warn = [];
  if (x > Math.max(...xs) * 1.05) warn.push('Effective K beyond the measured range (' + f(Math.max(...xs), 0) + '): extrapolation.');
  if (x < Math.min(...xs) * 0.95 && x > 0) warn.push('Effective K below the measured range.');
  if (Fr > 1 && !S.an.samples.some(s => fin(s.Fr) && s.Fr > 1)) warn.push('Fr > 1 but no high-intensity measurement: n = ½ not verified.');
  $('#o-1').innerHTML = fin(ts) ? `<div class="stats"><div><b>${f(K, 0)}</b><span>K = V^(1/3)·H·R</span></div><div><b>${f(Fr, 2)}</b><span>Fr (n = ${Fr > 1 ? '½' : '0'})</span></div><div><b>${f(x, 0)}</b><span>effective K</span></div><div class="big"><b>${f(ts, 2)} ± ${f(ci, 2)}</b><span>predicted TS (MPa, 95% model CI)</span></div></div>${warn.map(w => `<p class="warnline">${esc(w)}</p>`).join('')}` : '<p class="empty">Incomplete inputs.</p>';
  // 2
  u.target = nv('b-target'); document.querySelectorAll('#view .edit .u-in').forEach(inp => { const r = u.rows[+inp.dataset.i]; if (!r) return; const k = inp.dataset.k; r[k] = k === 'name' ? inp.value : k === 'turb' ? inp.checked : Number(inp.value); });
  const xt = invKM(p, u.target);
  if (!fin(xt)) $('#o-2').innerHTML = `<p class="warnline">The target must lie between σmin (${f(p.smin)} MPa) and σmax (${f(p.smax)} MPa).</p>`;
  else {
    const inside = xt >= Math.min(...xs) * 0.95 && xt <= Math.max(...xs) * 1.05;
    $('#o-2').innerHTML = `<p class="small">Target effective K: <b>${f(xt, 0)}</b> ${inside ? '(within the measured range)' : '<span class="warnline">(outside the measured range)</span>'}.</p>` + table(['Blender', 'Fr', 'n', 'Required K', 'Revolutions R', 'Time (min)'], u.rows.map(r => {
      const Fr2 = frOf(r.N, r.r), fc = Fr2 > 1 ? Math.sqrt(Fr2) : 1, Kr = xt / fc, R = Kr / ((r.turb ? 1.5 : 1) * Math.cbrt(r.V) * r.H); return [esc(r.name), f(Fr2, 2), Fr2 > 1 ? '½' : '0', f(Kr, 0), f(R, 1), f(R / r.N, 2)];
    }));
  }
  // 3
  if (S.ff && S.ff.lam && document.getElementById('c-K')) {
    const ff = S.ff, c = u.ff; c.K = nv('c-K'); c.tsMin = nv('c-ts'); c.rpmMin = nv('c-rm'); c.rp = nv('c-rp'); c.tF = nv('c-tf'); c.Np = nv('c-np');
    const sB = predKM(p, c.K), rmax = rpmMax(S.an, ff, c.K, c.tsMin, c.rp, c.tF, c.Np), per = 2 * Math.PI * c.rp / 60 * c.tF * c.Np, rtop = Math.max(100, (isFinite(rmax) ? rmax : 0) * 1.4);
    const rr = Array.from({ length: 101 }, (_, i) => rtop * i / 100), kffs = ff.rows.map(r => r.Kff), warn = [];
    const kfMax = rmax * per; if (fin(kfMax) && kfMax > Math.max(...kffs) * 1.05) warn.push('Required K_FF beyond the measured range (' + f(Math.max(...kffs), 0) + ' m): extrapolation.');
    const win = rmax > c.rpmMin;
    $('#o-3').innerHTML = `<div class="stats"><div><b>${f(sB, 2)}</b><span>TS of the blend alone (MPa)</span></div><div><b>${!isFinite(rmax) ? '∞' : rmax <= 0 ? 'impossible' : f(rmax, 1)}</b><span>maximum rpm for TS ≥ ${f(c.tsMin, 2)}</span></div><div class="big"><b>${win ? f(c.rpmMin, 0) + ' to ' + (isFinite(rmax) ? f(rmax, 1) : '∞') + ' rpm' : 'no window'}</b><span>paddle-speed range</span></div></div>
    ${win ? '' : '<p class="warnline">No window: reduce the blend K, the residence time or the number of paddles, or accept a lower minimum TS.</p>'}${warn.map(w => `<p class="warnline">${esc(w)}</p>`).join('')}` +
      chart({ w: 560, h: 270, xl: 'paddle speed (rpm)', yl: 'TS after feed frame (MPa)', xlim: [0, rtop], ylim: [0, p.smax * 1.1], alt: 'Operating window',
        series: [...(win ? [{ t: 'span', x0: c.rpmMin, x1: rmax, c: 'c3', op: .16, label: 'window' }] : []), { t: 'line', c: 'c1', x: rr, y: rr.map(r => p.smin + (sB - p.smin) * Math.exp(-ff.lam * per * r)) }, { t: 'h', y: c.tsMin, c: 'c4', label: 'min TS' }, { t: 'v', x: c.rpmMin, c: 'c2', label: 'min rpm' }] }) +
      table(['Blend K', 'Blend TS', 'Maximum rpm', 'Window'], [0.5, 1, 1.5, 2].map(m => { const k2 = c.K * m, rm = rpmMax(S.an, ff, k2, c.tsMin, c.rp, c.tF, c.Np); return [f(k2, 0), f(predKM(p, k2)), !isFinite(rm) ? '∞' : rm <= 0 ? 'impossible (blend TS below the minimum TS)' : f(rm, 1), rm > c.rpmMin ? 'yes' : 'no']; }));
  }
  // 4
  const d = u.dom; d.form = g('d-form'); d.lub = g('d-lub'); d.eps = nv('d-eps'); d.x = nv('d-x');
  const grp = S.groups.find(q => q.name === S.group), chk = [];
  chk.push(['Formulation', d.form.trim().toLowerCase() === grp.form.trim().toLowerCase() ? 'ok' : 'bad', d.form.trim().toLowerCase() === grp.form.trim().toLowerCase() ? 'same as calibration' : 'different from “' + grp.form + '”: recalibrate']);
  chk.push(['Lubricant', String(d.lub).trim() === String(grp.lub).trim() ? 'ok' : 'bad', String(d.lub).trim() === String(grp.lub).trim() ? 'same concentration' : 'concentration different from ' + grp.lub + '%: recalibrate (not accounted for by the model)']);
  chk.push(['Reference porosity', Math.abs(d.eps - 0.15) <= 0.01 ? 'ok' : 'warn', Math.abs(d.eps - 0.15) <= 0.01 ? 'ε = 0.15' : 'the model describes TS at ε = 0.15 only']);
  const xmin = Math.min(...xs), xmax2 = Math.max(...xs);
  chk.push(['Effective K range', d.x >= xmin * 0.95 && d.x <= xmax2 * 1.05 ? 'ok' : 'warn', d.x >= xmin * 0.95 && d.x <= xmax2 * 1.05 ? 'within the measured range (' + f(xmin, 0) + ' to ' + f(xmax2, 0) + ')' : 'outside the measured range (' + f(xmin, 0) + ' to ' + f(xmax2, 0) + '): extrapolation']);
  const lv = chk.some(c => c[1] === 'bad') ? 'redo' : chk.some(c => c[1] === 'warn') ? 'caveat' : 'ok';
  $('#o-4').innerHTML = banner(lv, lv === 'redo' ? 'Out of range: recalibrate' : lv === 'caveat' ? 'Extrapolation: check with a batch' : 'Within the model range', '') + table(['Criterion', 'Status', 'Finding'], chk.map(c => [c[0], pill(c[1]), esc(c[2])]));
}

/* ---------- step 6: report ---------- */
function buildReport() {
  const an = S.an; if (!an) return 'No data analysed.';
  const L = [], ov = overall(), d = new Date().toLocaleDateString('en-GB');
  L.push('# Lubrication calibration report', '', 'Date: ' + d + ' · File: ' + S.name + ' · Group: ' + S.group, '');
  L.push('## 1. Data evaluation', '', '**Verdict: ' + (ov ? ov.label : '–') + '**', '');
  for (const c of [...an.checks, ...(S.ff ? S.ff.checks : [])]) L.push('- [' + { ok: 'OK', warn: 'Caveat', bad: 'Blocking', info: 'Info' }[c.level] + '] ' + c.title + ': ' + c.msg + (c.action ? ' → ' + c.action : ''));
  if (okFit()) {
    const p = an.fit, st = an.stats, t = tq(st.df);
    L.push('', '## 2. Calibration', '', '| Parameter | Value | 95% CI |', '|---|---|---|');
    L.push('| σmax (MPa) | ' + f(p.smax, 3) + ' | [' + f(p.smax - t * st.se[0], 3) + '; ' + f(p.smax + t * st.se[0], 3) + '] |', '| σmin (MPa) | ' + f(p.smin, 3) + ' | [' + f(p.smin - t * st.se[1], 3) + '; ' + f(p.smin + t * st.se[1], 3) + '] |', '| γ | ' + f(p.g, 5) + ' | [' + f(p.g - t * st.se[2], 5) + '; ' + f(p.g + t * st.se[2], 5) + '] |', '| β | ' + f((p.smax - p.smin) / p.smax, 3) + ' | |');
    L.push('', 'RMSE = ' + f(an.rmse, 3) + ' MPa; repeatability = ' + f(an.rep.sd, 3) + ' MPa; ' + an.samples.length + ' samples.');
    if (an.nFit) L.push('', 'Free exponent n: ' + f(an.nFit.n, 2) + ' ± ' + f(an.nFit.se, 2) + ' (n = ½ expected).');
    if (S.ff && S.ff.lam) L.push('', 'Feed frame: λFF = ' + f(S.ff.lam, 4) + ' ± ' + f(S.ff.lamSe, 4) + ' m⁻¹ (RMSE ' + f(S.ff.rmse, 3) + ' MPa).');
    if (!S._val) { try { viewValid(); } catch (e) { /* ignore */ } }
    const v = S._val || {};
    L.push('', '## 3. Validation', '', 'Tolerance used: ' + f(tolerance(), 2) + ' MPa.', 'Internal validation (leave-one-level-out): RMSE = ' + f(v.lm ? v.lm.rmse : NaN, 3) + ' MPa.');
    L.push(v.ext ? 'External validation of the blend (' + v.vg + '): ' + v.ext.label + ' — ' + v.ext.inTol + '/' + v.ext.n + ' batches within tolerance, RMSE ' + f(v.ext.m.rmse, 3) + ' MPa.' : 'External validation of the blend: not done (no role = valid batch).');
    if (S.ff && S.ff.locoM) L.push('Feed frame (leave-one-condition-out): RMSE = ' + f(S.ff.locoM.rmse, 3) + ' MPa' + (v.ffv ? '; external batches: ' + v.ffv.label : '') + '.');
    L.push('', '## 4. Use', '', 'K = V^(1/3)·H·R (× 1.5 on V^(1/3) for a Turbula); effective K = K·Fr^n (n = ½ if Fr > 1); σ = σmin + (σmax − σmin)·exp(−γ·effective K).', 'Target K = −(1/γ)·ln[(target σ − σmin)/(σmax − σmin)]; R = K / (V^(1/3)·H); time = R / N.');
    L.push('Range of validity: group “' + S.group + '”, effective K between ' + f(Math.min(...an.samples.map(s => s.x)), 0) + ' and ' + f(Math.max(...an.samples.map(s => s.x)), 0) + ', reference porosity 0.15.');
  }
  L.push('', '_Report generated by the Lubrication calibrator; evaluation thresholds and tolerances to be validated by the team._');
  return L.join('\n');
}
function viewReport() {
  if (!S.an) return noData;
  const txt = buildReport();
  return `<section class="card"><h2>Summary report</h2><div class="row"><button class="btn primary" data-act="repcopy">Copy the report</button>${dl ? '<button class="btn" data-act="repdl">Download (.md)</button>' : ''}</div><div id="flash2" class="flash" role="status">${esc(S.msg)}</div><pre class="report" id="reptxt">${esc(txt)}</pre></section>`;
}

/* ---------- rendering, events ---------- */
function stepBadge(k) {
  if (k === 'evaluation') { const o = overall(); return o ? o.code : ''; }
  if (k === 'validation' && S._val) { const c = [S._val.ext && S._val.ext.code, S._val.ffv && S._val.ffv.code].filter(Boolean); return c.length ? c.reduce((a, b) => RANK[b] > RANK[a] ? b : a) : ''; }
  return '';
}
function render() {
  $('#steps').innerHTML = STEPS.map(([k, l], i) => `<button class="step ${S.step === k ? 'on' : ''}" data-act="step" data-k="${k}"><span class="num">${i + 1}</span>${l}<i class="dot ${stepBadge(k)}"></i></button>`).join('');
  const views = { procedure: viewProc, donnees: viewData, evaluation: viewEval, calibration: viewCalib, validation: viewValid, utilisation: viewUse, rapport: viewReport };
  $('#view').innerHTML = views[S.step]();
  if (S.step === 'utilisation') updateU();
  const fi = $('#file'); if (fi) fi.addEventListener('change', e => { const fl = e.target.files[0]; if (fl) loadFile(fl); });
  const dr = $('#drop'); if (dr) { dr.addEventListener('dragover', e => { e.preventDefault(); dr.classList.add('over'); }); dr.addEventListener('dragleave', () => dr.classList.remove('over')); dr.addEventListener('drop', e => { e.preventDefault(); const fl = e.dataTransfer.files[0]; if (fl) loadFile(fl); }); }
  const nb = stepBadge('validation'); const vd = document.querySelector('[data-k="validation"] .dot'); if (vd && nb) vd.className = 'dot ' + nb;
}
function flash(msg) { S.msg = msg; document.querySelectorAll('.flash').forEach(e => e.textContent = msg); setTimeout(() => { if (S.msg === msg) { S.msg = ''; document.querySelectorAll('.flash').forEach(e => e.textContent = ''); } }, 3500); }
async function copyText(t, ok) { try { await navigator.clipboard.writeText(t); flash(ok); } catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); let done = false; try { done = document.execCommand('copy'); } catch (e2) { /* ignore */ } ta.remove(); flash(done ? ok : 'Copy refused: select the text and copy it manually.'); } }
async function saveXlsx() {
  const blob = new Blob([b64bytes(TEMPLATE_XLSX_B64)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  if (dl) { await saveFile('lubrication_data_template.xlsx', blob); return; }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'lubrication_data_template.xlsx'; document.body.appendChild(a); a.click(); a.remove(); flash('Download started. If nothing happens, open the app from claude.ai or from the local file.'); } catch (e) { flash('Download unavailable in this view.'); }
}
async function saveFile(name, data) { try { await dl.save({ filename: name, data }); flash('File offered for download.'); } catch (e) { flash(e && e.code === 'declined' ? 'Download declined.' : 'Download unavailable: use Copy.'); } }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  if (a === 'step') { S.step = b.dataset.k; render(); window.scrollTo(0, 0); }
  else if (a === 'example') { load(genExample(b.dataset.k), { complet: 'complete-example-fictitious.csv', completer: 'example-to-complete-fictitious.csv', refaire: 'example-to-redo-fictitious.csv' }[b.dataset.k]); S.step = 'evaluation'; render(); }
  else if (a === 'paste') { const t = $('#paste').value; if (t.trim()) load(t, 'pasted text'); else flash('Text area is empty.'); }
  else if (a === 'tplcopy') copyText(TEMPLATE, 'Template copied: paste it into a spreadsheet or a .csv file.');
  else if (a === 'xlsxdl') saveXlsx();
  else if (a === 'tpldl') saveFile('lubrication_data_template.csv', TEMPLATE);
  else if (a === 'repcopy') copyText(buildReport(), 'Report copied.');
  else if (a === 'repdl') saveFile('lubrication_calibration_report.md', buildReport());
});
document.addEventListener('change', e => {
  const t = e.target, b = t.dataset && t.dataset.bind; if (!b) return;
  if (b === 'grp') { S.group = t.value; S.vgroup = null; S.tol = null; S.kref = null; S.u = null; analyze(); render(); }
  else if (b === 'map') { S.map[t.dataset.f] = Number(t.value); const sg = S.group; rebuild(); S.group = S.groups.some(g => g.name === sg) ? sg : S.group; analyze(); render(); }
  else if (b === 'crit') { S.crit[t.dataset.k] = Number(t.value); analyze(); render(); }
  else if (b === 'tol') { S.tol = Math.max(0.01, Number(t.value)); render(); }
  else if (b === 'vgrp') { S.vgroup = t.value; render(); }
  else if (b === 'kref') { S.kref = Number(t.value); render(); }
});
document.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('u-in')) updateU(); });
(async () => { try { dl = await claude.use('downloads'); } catch (e) { dl = null; } if (['procedure', 'donnees', 'rapport'].includes(S.step)) render(); })();
load(genExample('complet'), 'complete-example-fictitious.csv'); S.step = 'procedure'; render();
