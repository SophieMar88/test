'use strict';
/* ===== Engine: import, evaluation, calibration, validation ===== */
const G = 9.81;
const T975 = [NaN,12.706,4.303,3.182,2.776,2.571,2.447,2.365,2.306,2.262,2.228,2.201,2.179,2.160,2.145,2.131,2.120,2.110,2.101,2.093,2.086,2.080,2.074,2.069,2.064,2.060,2.056,2.052,2.048,2.045,2.042];
const tq = df => df < 1 ? NaN : (df <= 30 ? T975[df] : 1.96);
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const sum = a => a.reduce((s, v) => s + v, 0);
const fin = v => typeof v === 'number' && isFinite(v);

const CRIT = { // evaluation criteria (editable in the interface)
  minLevels: 6, minLevelsBad: 4, cvWarn: 10, cvBad: 25, snrWarn: 10, snrBad: 5,
  lofWarn: 2, lofBad: 3.5, seGammaWarn: 20, seGammaBad: 40, zOut: 3.5,
  valRatio: 1.5, // validation RMSE <= valRatio x repeatability
  ffLamCvWarn: 25, ffLamCvBad: 50, ffSeWarn: 15, ffSeBad: 30
};

/* ---------- small numerical helpers ---------- */
function inv(M) {
  const n = M.length;
  const A = M.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-14) return null;
    [A[c], A[p]] = [A[p], A[c]];
    const d = A[c][c];
    for (let j = 0; j < 2 * n; j++) A[c][j] /= d;
    for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c]; if (f) for (let j = 0; j < 2 * n; j++) A[r][j] -= f * A[c][j]; }
  }
  return A.map(r => r.slice(n));
}
function linFor(x, y, g) {
  const n = x.length; let se = 0, sy = 0, see = 0, sey = 0;
  for (let i = 0; i < n; i++) { const e = Math.exp(-g * x[i]); se += e; sy += y[i]; see += e * e; sey += e * y[i]; }
  const den = n * see - se * se;
  if (Math.abs(den) < 1e-10 * n * n) return null;
  const d = (n * sey - se * sy) / den, b0 = (sy - d * se) / n;
  let sse = 0;
  for (let i = 0; i < n; i++) { const r = y[i] - (b0 + d * Math.exp(-g * x[i])); sse += r * r; }
  return { smin: b0, d, sse };
}
/* y = smin + (smax-smin)*exp(-g x) ; smin,smax linear for a given g -> 1D search on g */
function fitExp(x, y) {
  const n = x.length, xmax = Math.max(...x);
  if (n < 4 || !(xmax > 0)) return null;
  const cost = lg => { const f = linFor(x, y, Math.exp(lg)); return (!f || f.d <= 0 || f.smin < 0) ? Infinity : f.sse; };
  const N = 240, lo = Math.log(0.02 / xmax), hi = Math.log(200 / xmax);
  let bi = -1, bc = Infinity;
  for (let i = 0; i <= N; i++) { const c = cost(lo + (hi - lo) * i / N); if (c < bc) { bc = c; bi = i; } }
  if (bi < 0) return null;
  let a = lo + (hi - lo) * Math.max(0, bi - 1) / N, b = lo + (hi - lo) * Math.min(N, bi + 1) / N;
  const gr = 0.6180339887; let c1 = b - gr * (b - a), c2 = a + gr * (b - a), f1 = cost(c1), f2 = cost(c2);
  for (let k = 0; k < 60; k++) {
    if (f1 < f2) { b = c2; c2 = c1; f2 = f1; c1 = b - gr * (b - a); f1 = cost(c1); }
    else { a = c1; c1 = c2; f1 = f2; c2 = a + gr * (b - a); f2 = cost(c2); }
  }
  const g = Math.exp((a + b) / 2), f = linFor(x, y, g);
  if (!f || f.d <= 0) return null;
  return { smax: f.smin + f.d, smin: f.smin, g, sse: f.sse, n };
}
function fitStats(fit, x) {
  const { smax, smin, g } = fit, d = smax - smin, n = x.length, df = n - 3;
  const s2 = fit.sse / Math.max(df, 1);
  const J = x.map(v => { const e = Math.exp(-g * v); return [e, 1 - e, -d * v * e]; });
  const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const r of J) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) M[a][b] += r[a] * r[b];
  const iv = inv(M), cov = iv ? iv.map(r => r.map(v => v * s2)) : null;
  return { df, s: Math.sqrt(s2), cov, se: cov ? cov.map((r, i) => Math.sqrt(Math.max(r[i], 0))) : [NaN, NaN, NaN] };
}
const predKM = (p, x) => p.smin + (p.smax - p.smin) * Math.exp(-p.g * x);
function predCI(p, st, x) {
  if (!st || !st.cov || !(st.df >= 1)) return NaN;
  const e = Math.exp(-p.g * x), d = p.smax - p.smin, gr = [e, 1 - e, -d * x * e];
  let v = 0; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) v += gr[a] * st.cov[a][b] * gr[b];
  return tq(st.df) * Math.sqrt(Math.max(v, 0));
}
const invKM = (p, ts) => (ts > p.smin && ts < p.smax) ? -Math.log((ts - p.smin) / (p.smax - p.smin)) / p.g : NaN;

/* ---------- file reading ---------- */
function parseTable(text) {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim() !== '');
  if (lines.length < 2) return null;
  const cnt = (s, ch) => s.split(ch).length - 1;
  const delim = cnt(lines[0], '\t') > 0 ? '\t' : cnt(lines[0], ';') > 0 ? ';' : ',';
  const split = l => {
    const out = []; let cur = '', q = false;
    for (const ch of l) { if (ch === '"') q = !q; else if (ch === delim && !q) { out.push(cur); cur = ''; } else cur += ch; }
    out.push(cur); return out.map(s => s.trim());
  };
  return { delim, header: split(lines[0]), rows: lines.slice(1).map(split) };
}
function toNum(s, delim) {
  if (typeof s === 'number') return s;
  if (s === undefined || s === null) return NaN;
  let t = String(s).trim(); if (t === '' || /^(na|nan|n\/a|-)$/i.test(t)) return NaN;
  if (delim !== ',') t = t.replace(',', '.');
  return Number(t);
}
const FIELDS = [ // [field, label, aliases]
  ['id', 'Sample ID', ['id', 'sample', 'sample_id']],
  ['form', 'Formulation', ['formulation', 'formula', 'mix']],
  ['lub', 'Lubricant (%)', ['lubricant_pct', 'lub_pct', 'mgst', 'mgst_pct', 'lubricant']],
  ['stage', 'Stage (blend / ff)', ['stage']],
  ['blender', 'Blender', ['blender', 'equipment']],
  ['btype', 'Blender type', ['blender_type', 'type']],
  ['role', 'Role (calib / valid)', ['role', 'set', 'usage']],
  ['V', 'Volume V (cm³)', ['v_cm3', 'v', 'volume', 'volume_cm3']],
  ['H', 'Headspace H (0–1)', ['h', 'headspace']],
  ['N', 'Speed N (rpm)', ['n_rpm', 'rpm', 'speed']],
  ['t', 'Time (min)', ['t_min', 'time_min', 'time']],
  ['R', 'Revolutions R', ['r_rev', 'revs', 'revolutions']],
  ['r', 'Blender radius (m)', ['radius_m', 'r_m', 'radius']],
  ['eps', 'Porosity ε', ['porosity', 'eps', 'epsilon']],
  ['TS', 'TS (MPa)', ['ts_mpa', 'ts', 'tensile_strength']],
  ['blendK', 'Blend K (feed frame)', ['blend_k', 'k_blend']],
  ['ffrpm', 'Paddle speed (rpm)', ['ff_rpm', 'feedframe_rpm', 'paddle_rpm']],
  ['rp', 'Paddle radius (m)', ['rp_m', 'paddle_radius_m']],
  ['tF', 'Residence time (s)', ['tf_s', 'residence_s']],
  ['Np', 'Number of paddles', ['np', 'n_paddles', 'paddles']]
];
function autoMap(header) {
  const map = {}; const low = header.map(h => h.toLowerCase().trim());
  for (const [f, , al] of FIELDS) { const i = low.findIndex(h => al.includes(h)); map[f] = i; }
  return map;
}
function buildRecords(tbl, map) {
  const recs = [], issues = [];
  const g = (row, f) => (map[f] >= 0 ? row[map[f]] : undefined);
  const str = (row, f) => { const v = g(row, f); return v === undefined || v === '' ? '' : String(v).trim(); };
  const num = (row, f) => toNum(g(row, f), tbl.delim);
  tbl.rows.forEach((row, i) => {
    const line = i + 2;
    const stageRaw = str(row, 'stage').toLowerCase();
    const stage = /^(ff|feed|feedframe|feed frame|feed_frame)/.test(stageRaw) ? 'ff' : 'blend';
    const role = /^(v|val|valid|validation)/.test(str(row, 'role').toLowerCase()) ? 'valid' : 'calib';
    const bt = str(row, 'btype').toLowerCase();
    const turb = bt.includes('turbula');
    const V = num(row, 'V'), H = num(row, 'H'), N = num(row, 'N'), t = num(row, 't'), Rr = num(row, 'R');
    const R = fin(Rr) ? Rr : (fin(N) && fin(t) ? N * t : NaN);
    let K = NaN;
    if (fin(V) && fin(H) && fin(R)) K = (turb ? 1.5 : 1) * Math.cbrt(V) * H * R;
    const blendK = num(row, 'blendK');
    const r = num(row, 'r');
    const Fr = fin(N) && fin(r) && N > 0 ? Math.pow(2 * Math.PI * N / 60, 2) * r / G : NaN;
    const rec = {
      line, id: str(row, 'id'), form: str(row, 'form') || '(not specified)', lub: str(row, 'lub'), stage, role,
      blender: str(row, 'blender') || '(not specified)', turb, V, H, N, t, R, r, Fr, eps: num(row, 'eps'), TS: num(row, 'TS'),
      K: stage === 'ff' ? (fin(blendK) ? blendK : K) : K,
      ffrpm: num(row, 'ffrpm'), rp: num(row, 'rp'), tF: num(row, 'tF'), Np: num(row, 'Np')
    };
    rec.group = rec.form + ' | ' + (rec.lub === '' ? '?%' : rec.lub + '%');
    if (!fin(rec.TS) || rec.TS <= 0) { issues.push({ line, msg: 'TS missing or ≤ 0' }); return; }
    if (!fin(rec.K)) { issues.push({ line, msg: stage === 'ff' ? 'blend K not found (blend_K or V, H, N, t)' : 'K cannot be computed (V, H and N×t or R required)' }); return; }
    if (stage === 'ff' && !(fin(rec.ffrpm) && fin(rec.rp) && fin(rec.tF) && fin(rec.Np))) { issues.push({ line, msg: 'feed frame: ff_rpm, rp_m, tF_s and Np required' }); return; }
    recs.push(rec);
  });
  return { recs, issues };
}

/* ---------- samples: TS-porosity profiles -> TS at ε = 0.15 ---------- */
const EPS_REF = 0.15;
function deriveSamples(recs) {
  const bykey = new Map();
  for (const r of recs) {
    const k = r.stage + '|' + (r.id || ('#' + r.blender + '|' + r.N + '|' + r.K.toPrecision(4) + '|' + r.ffrpm)) ;
    if (!bykey.has(k)) bykey.set(k, []); bykey.get(k).push(r);
  }
  const samples = [], excluded = [], profNotes = { n: 0, lowR2: [], extrap: [], two: [] };
  let anon = 0;
  for (const [, rows] of bykey) {
    const head = rows[0];
    const withEps = rows.filter(r => fin(r.eps));
    const distinct = [...new Set(withEps.map(r => r.eps.toFixed(4)))];
    let ts, note = '';
    if (distinct.length >= 2) {
      const e = withEps.map(r => r.eps), ly = withEps.map(r => Math.log(r.TS));
      const me = mean(e), my = mean(ly); let sxx = 0, sxy = 0, syy = 0;
      for (let i = 0; i < e.length; i++) { sxx += (e[i] - me) ** 2; sxy += (e[i] - me) * (ly[i] - my); syy += (ly[i] - my) ** 2; }
      const b = sxy / sxx, a = my - b * me; const sseP = Math.max(syy - b * sxy, 0), r2 = e.length > 2 ? Math.sqrt(sseP / (e.length - 2)) : 0;
      ts = Math.exp(a + b * EPS_REF); profNotes.n++;
      if (distinct.length === 2) profNotes.two.push(head.id || head.line);
      if (r2 > 0.12 && distinct.length >= 3) profNotes.lowR2.push(head.id || head.line);
      if (EPS_REF < Math.min(...e) - 0.005 || EPS_REF > Math.max(...e) + 0.005) profNotes.extrap.push(head.id || head.line);
    } else {
      const r0 = rows[0];
      if (fin(r0.eps) && Math.abs(r0.eps - EPS_REF) > 0.01) { excluded.push({ line: r0.line, msg: 'single porosity (' + r0.eps + ') ≠ 0.15: TS not usable (add a TS–porosity profile)' }); continue; }
      ts = mean(rows.map(r => r.TS));
    }
    samples.push(Object.assign({}, head, { TS: ts, uid: ++anon }));
  }
  return { samples, excluded, profNotes };
}

/* ---------- levels, repeatability ---------- */
const frFactor = (s, n) => (fin(s.Fr) && s.Fr > 1 ? Math.pow(s.Fr, n) : 1);
function levelKey(s) { return s.blender + '|' + (fin(s.N) ? s.N : '') + '|' + s.K.toPrecision(3); }
function makeLevels(samples) {
  const m = new Map();
  for (const s of samples) { const k = levelKey(s); if (!m.has(k)) m.set(k, []); m.get(k).push(s); }
  return [...m.entries()].map(([key, rows]) => ({ key, rows, x: rows[0].x, mean: mean(rows.map(r => r.TS)), n: rows.length })).sort((a, b) => a.x - b.x);
}
function repeatability(levels) {
  let ss = 0, df = 0; const cvs = [];
  for (const L of levels) if (L.n >= 2) {
    const m = L.mean; const v = sum(L.rows.map(r => (r.TS - m) ** 2)); ss += v; df += L.n - 1;
    cvs.push({ x: L.x, cv: 100 * Math.sqrt(v / (L.n - 1)) / m });
  }
  return { sd: df > 0 ? Math.sqrt(ss / df) : NaN, df, cvs };
}

/* ---------- free exponent n (test of n = 1/2) ---------- */
function fitNfree(samples) {
  const fr = samples.filter(s => fin(s.Fr) && s.Fr > 1);
  const speeds = new Set(fr.map(s => s.N));
  if (fr.length < 4 || speeds.size < 2) return null;
  const sse = n => { const x = samples.map(s => s.K * frFactor(s, n)), f = fitExp(x, samples.map(s => s.TS)); return f ? f.sse : Infinity; };
  let best = { n: 0, c: Infinity };
  for (let n = 0; n <= 1.5001; n += 0.02) { const c = sse(n); if (c < best.c) best = { n, c }; }
  if (!isFinite(best.c)) return null;
  const h = 0.1, a = (sse(best.n + h) + sse(best.n - h) - 2 * best.c) / (2 * h * h);
  const df = samples.length - 4, s2 = best.c / Math.max(df, 1);
  const se = a > 0 ? Math.sqrt(s2 / a) : NaN;
  return { n: best.n, se, profile: Array.from({ length: 31 }, (_, i) => { const n = i * 0.05; return [n, sse(n)]; }) };
}

/* ---------- suggested levels to add ---------- */
function suggest(fit, samples, nAssigned) {
  if (!fit) return { x: [], perBlender: [] };
  const g = fit.g, xs = samples.map(s => s.x);
  const ideal = [0, 0.3, 0.7, 1.2, 1.8, 2.6, 3.5, 4.6].map(v => v / g);
  const miss = ideal.filter(t => t === 0 ? !xs.some(x => x <= 0.12 / g) : !xs.some(x => Math.abs(x - t) <= 0.3 * t));
  const per = [];
  const byB = new Map(); for (const s of samples) { if (!byB.has(s.blender)) byB.set(s.blender, []); byB.get(s.blender).push(s); }
  for (const [b, rows] of byB) {
    const withR = rows.filter(s => fin(s.R) && s.R > 0 && s.K > 0);
    if (!withR.length) continue;
    const kpr = mean(withR.map(s => s.K / s.R)), ff = mean(withR.map(s => frFactor(s, nAssigned)));
    const N = mean(rows.filter(s => fin(s.N)).map(s => s.N));
    per.push({ blender: b, kpr: kpr * ff, N, R: miss.map(x => x / (kpr * ff)) });
  }
  return { x: miss, perBlender: per };
}

/* ---------- EVALUATION + CALIBRATION of the blend ---------- */
function analyzeBlend(recs, nAssigned = 0.5, crit = CRIT) {
  const out = { checks: [], excluded: [], nAssigned };
  const add = (id, title, level, msg, kind, action) => out.checks.push({ id, title, level, msg, kind: kind || '', action: action || '' });
  const d = deriveSamples(recs); out.excluded = d.excluded; out.profNotes = d.profNotes;
  const samples = d.samples.filter(s => s.stage === 'blend');
  samples.forEach(s => { s.x = s.K * frFactor(s, nAssigned); });
  out.samples = samples;
  if (samples.length < 4) {
    add('D1', 'Amount of data', 'bad', samples.length + ' usable sample(s): at least 4 are needed to fit 3 parameters.', 'complete', 'Measure at least ' + crit.minLevels + ' K levels.');
    out.verdict = verdictOf(out.checks); return out;
  }
  add('D1', 'Amount of data', 'ok', samples.length + ' usable samples' + (d.excluded.length ? ', ' + d.excluded.length + ' row(s) excluded' : '') + '.');
  if (d.excluded.length) out.checks[out.checks.length - 1].level = 'warn', out.checks[out.checks.length - 1].action = 'Correct the excluded rows (see detail).';
  const levels = makeLevels(samples); out.levels = levels;
  const rep = repeatability(levels); out.rep = rep;
  const x = samples.map(s => s.x), y = samples.map(s => s.TS);
  const fit = fitExp(x, y); out.fit = fit;
  // levels
  const nl = levels.length;
  add('D2', 'Distinct K levels', nl >= crit.minLevels ? 'ok' : nl >= crit.minLevelsBad ? 'warn' : 'bad',
    nl + ' level(s) (target ≥ ' + crit.minLevels + ').', 'complete', nl >= crit.minLevels ? '' : 'Add K levels (see suggestions).');
  // repeatability
  const nRep = levels.filter(L => L.n >= 2).length;
  if (nRep === 0) add('D3', 'Repeatability', 'warn', 'No replicates: measurement noise cannot be estimated directly.', 'complete', 'Replicate at least 3 levels (start of decay, middle, plateau).');
  else {
    const cvAll = rep.sd / mean(samples.map(s => s.TS)) * 100; out.cv = cvAll;
    add('D3', 'Repeatability', cvAll <= crit.cvWarn ? 'ok' : cvAll <= crit.cvBad ? 'warn' : 'bad',
      'repeatability SD ' + rep.sd.toFixed(3) + ' MPa (CV ≈ ' + cvAll.toFixed(1) + '%, ' + nRep + ' replicated level(s)).', 'redo',
      cvAll <= crit.cvWarn ? '' : 'Scatter too high: check weighing, blend homogeneity, compression and hardness measurement.');
  }
  if (!fit) {
    add('D4', 'Model fit', 'bad', 'No valid exponential decay can be fitted (TS not decreasing, or missing plateau giving σmin < 0).', 'complete', 'Complete with K close to 0 and high K (plateau), or redo if TS does not decrease.');
    out.verdict = verdictOf(out.checks); out.suggest = suggest(null, samples, nAssigned); return out;
  }
  const st = fitStats(fit, x); out.stats = st;
  const s = isFinite(rep.sd) && rep.df >= 2 ? rep.sd : st.s; out.noise = s; out.noiseSource = isFinite(rep.sd) && rep.df >= 2 ? 'repeatability' : 'residuals';
  // anchor and plateau
  const xmin = Math.min(...x), xmax = Math.max(...x);
  add('D5', 'Starting point (σmax)', xmin <= 0.15 / fit.g ? 'ok' : 'warn',
    xmin <= 0.15 / fit.g ? 'minimum K = ' + xmin.toFixed(0) + ' ≤ 0.15/γ: σmax is measured.' : 'minimum K = ' + xmin.toFixed(0) + ': σmax is extrapolated.', 'complete', xmin <= 0.15 / fit.g ? '' : 'Add a level at K ≈ 0 (lubricant added, minimal blending).');
  const pl = xmax * fit.g;
  add('D6', 'Plateau (σmin)', pl >= 3 ? 'ok' : pl >= 2 ? 'warn' : 'bad',
    'maximum K × γ = ' + pl.toFixed(1) + ' (≥ 3: TS within 5% of σmin).', 'complete', pl >= 3 ? '' : 'Add levels at K ≥ ' + Math.round(3.5 / fit.g) + ' to reach the plateau.');
  const trans = levels.filter(L => L.x * fit.g >= 0.3 && L.x * fit.g <= 2.5).length;
  add('D7', 'Decay region', trans >= 3 ? 'ok' : trans === 2 ? 'warn' : 'bad', trans + ' level(s) between 0.3/γ and 2.5/γ (target ≥ 3).', 'complete', trans >= 3 ? '' : 'Add levels between K = ' + Math.round(0.3 / fit.g) + ' and ' + Math.round(2.5 / fit.g) + '.');
  // monotonicity
  let viol = 0; const vio = [];
  for (let i = 0; i < levels.length - 1; i++) {
    const a = levels[i], b = levels[i + 1];
    if (b.mean - a.mean > 2.5 * s * Math.sqrt(1 / a.n + 1 / b.n)) { viol++; vio.push(Math.round(a.x) + ' → ' + Math.round(b.x)); }
  }
  add('D8', 'Monotonic decay', viol === 0 ? 'ok' : viol === 1 ? 'warn' : 'bad', viol === 0 ? 'TS does not increase with K.' : 'Abnormal TS increase between levels: ' + vio.join('; ') + '.', 'redo', viol ? 'Check batch order, sample IDs and measurements at these levels.' : '');
  // signal-to-noise ratio
  const snr = (fit.smax - fit.smin) / s; out.snr = snr;
  add('D9', 'Signal / noise', snr >= crit.snrWarn ? 'ok' : snr >= crit.snrBad ? 'warn' : 'bad', 'decay amplitude / noise = ' + snr.toFixed(1) + ' (target ≥ ' + crit.snrWarn + ').', 'redo', snr >= crit.snrWarn ? '' : 'The signal is hard to distinguish from noise: reduce measurement scatter or choose a more sensitive formulation/lubricant.');
  // goodness of fit
  const rmse = Math.sqrt(fit.sse / samples.length); out.rmse = rmse;
  if (isFinite(rep.sd) && rep.df >= 3) {
    const lof = st.s / rep.sd; out.lof = lof;
    add('D10', 'Goodness of fit', lof <= crit.lofWarn ? 'ok' : lof <= crit.lofBad ? 'warn' : 'bad', 'residual SD / repeatability = ' + lof.toFixed(1) + ' (target ≤ ' + crit.lofWarn + ').', 'redo', lof <= crit.lofWarn ? '' : 'The exponential model does not follow the data beyond noise: probable experimental error, or model unsuited to this blend.');
  } else add('D10', 'Goodness of fit', 'info', 'Cannot be assessed without enough replicates: RMSE = ' + rmse.toFixed(3) + ' MPa.');
  // parameter uncertainty
  const rse = 100 * st.se[2] / fit.g; out.rseGamma = rse;
  add('D11', 'Uncertainty on γ', rse <= crit.seGammaWarn ? 'ok' : rse <= crit.seGammaBad ? 'warn' : 'bad', 'relative standard error of γ = ' + (isFinite(rse) ? rse.toFixed(0) : '?') + '%.', 'complete', rse <= crit.seGammaWarn ? '' : 'Add points in the decay region and/or replicate.');
  // outliers
  const outl = [];
  const resAll = samples.map(sm => sm.TS - predKM(fit, sm.x)), med = a => { const b = [...a].sort((p, q) => p - q), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const sRob = samples.length >= 8 ? 1.4826 * med(resAll.map(v => Math.abs(v - med(resAll)))) : s;
  const sOut = Math.max(Math.min(s, sRob), 0.02); out.sOut = sOut;
  samples.forEach((sm, i) => { const z = (sm.TS - predKM(fit, sm.x)) / sOut; sm.res = sm.TS - predKM(fit, sm.x); sm.z = z; if (Math.abs(z) > crit.zOut) outl.push(sm); });
  out.outliers = outl;
  add('D12', 'Outliers', outl.length === 0 ? 'ok' : outl.length / samples.length > 0.1 ? 'bad' : 'warn',
    outl.length === 0 ? 'No residual beyond ± ' + crit.zOut + ' robust SDs.' : outl.length + ' point(s) beyond ' + crit.zOut + ' robust SDs: ' + outl.map(o => (o.id || 'line ' + o.line) + ' (K=' + Math.round(o.K) + ', ' + (o.res >= 0 ? '+' : '') + o.res.toFixed(2) + ' MPa)').join('; ') + '.', 'redo',
    outl.length ? 'Re-measure or redo these samples before using the model.' : '');
  // profiles
  if (d.profNotes.n > 0) {
    const bad = d.profNotes.lowR2.length, ex = d.profNotes.extrap.length, two = d.profNotes.two.length;
    add('D13', 'TS–porosity profiles', (bad || ex) ? 'warn' : 'ok', d.profNotes.n + ' profile(s): ' + (bad ? bad + ' with residual SD of ln(TS) > 0.12; ' : '') + (ex ? ex + ' with ε = 0.15 outside the measured range; ' : '') + (two ? two + ' with only 2 porosities; ' : '') + (bad || ex || two ? '' : 'all consistent.'), 'redo', (bad || ex) ? 'Measure porosities bracketing 0.15 (e.g. 0.10 to 0.20) and check the linearity of ln(TS) versus ε (Ryshkewitsch–Duckworth model).' : '');
  }
  // domain / extension
  const fr = samples.filter(sm => fin(sm.Fr) && sm.Fr > 1);
  if (fr.length) {
    const nf = fitNfree(samples); out.nFit = nf;
    if (nf) add('D14', 'High-intensity blending (Fr > 1)', Math.abs(nf.n - 0.5) <= 2 * nf.se || !isFinite(nf.se) ? 'ok' : 'warn',
      'free n = ' + nf.n.toFixed(2) + ' ± ' + (isFinite(nf.se) ? nf.se.toFixed(2) : '?') + ' (assumed n = ½).', 'redo', Math.abs(nf.n - 0.5) <= 2 * nf.se || !isFinite(nf.se) ? '' : 'The ½ exponent of the extended model is not confirmed: discuss n before use.');
    else add('D14', 'High-intensity blending (Fr > 1)', 'warn', fr.length + ' sample(s) at Fr > 1 but fewer than 2 distinct speeds: n = ½ cannot be checked.', 'complete', 'Measure at least 2 speeds with Fr > 1.');
  } else if (samples.some(sm => !fin(sm.Fr))) add('D14', 'Blending intensity', 'info', 'Radius or speed missing for some samples: Fr not computed (n = 0 applied, plain KM model).');
  out.suggest = suggest(fit, samples, nAssigned);
  out.verdict = verdictOf(out.checks);
  return out;
}
function verdictOf(checks) {
  if (checks.some(c => c.level === 'bad' && c.kind === 'redo')) return { code: 'redo', label: 'To redo' };
  if (checks.some(c => c.level === 'bad' && c.kind === 'complete')) return { code: 'complete', label: 'To complete' };
  if (checks.some(c => c.level === 'warn')) return { code: 'caveat', label: 'Usable with caveats' };
  return { code: 'ok', label: 'Usable' };
}

/* ---------- validation of the blend model ---------- */
function looByLevel(an) {
  const out = [];
  for (const L of an.levels) {
    const keep = an.samples.filter(s => levelKey(s) !== L.key);
    const f = fitExp(keep.map(s => s.x), keep.map(s => s.TS));
    out.push({ x: L.x, meas: L.mean, pred: f ? predKM(f, L.x) : NaN, n: L.n });
  }
  return out;
}
function metrics(pairs) { // [{meas,pred}]
  const e = pairs.filter(p => fin(p.pred)).map(p => p.pred - p.meas);
  if (!e.length) return { n: 0, rmse: NaN, mae: NaN, max: NaN, bias: NaN };
  return { n: e.length, rmse: Math.sqrt(mean(e.map(v => v * v))), mae: mean(e.map(Math.abs)), max: Math.max(...e.map(Math.abs)), bias: mean(e) };
}
function externalBlend(an, validRecs, nAssigned) {
  if (!an.fit) return null;
  const d = deriveSamples(validRecs).samples.filter(s => s.stage === 'blend');
  const rows = d.map(s => { s.x = s.K * frFactor(s, nAssigned); const p = predKM(an.fit, s.x), ci = predCI(an.fit, an.stats, s.x); return { s, x: s.x, K: s.K, meas: s.TS, pred: p, ci, err: p - s.TS }; });
  return rows;
}
function verdictValidation(rows, sd, tol, crit = CRIT) {
  if (!rows || !rows.length) return null;
  const m = metrics(rows), inTol = rows.filter(r => Math.abs(r.err) <= tol).length;
  const ratio = isFinite(sd) ? m.rmse / sd : NaN;
  let code, label;
  if (inTol === rows.length) { code = 'ok'; label = 'Validated'; }
  else if (inTol / rows.length >= 0.8 && (!isFinite(ratio) || ratio <= crit.valRatio * 1.5)) { code = 'caveat'; label = 'Validated with caveats'; }
  else { code = 'redo'; label = 'Not validated'; }
  return { code, label, m, inTol, n: rows.length, ratio, tol };
}

/* ---------- feed frame ---------- */
const kff = r => 2 * Math.PI * r.rp * (r.ffrpm / 60) * r.tF * r.Np;
function ffSigmaB(an, rec, nAssigned) { const fx = frFactor(rec, nAssigned); return predKM(an.fit, rec.K * fx); }
function fitLambda(rows) { // rows: {Kff, sB, sF}, common smin
  return null;
}
function analyzeFF(recs, an, nAssigned = 0.5, crit = CRIT) {
  const out = { checks: [] };
  const add = (id, title, level, msg, kind, action) => out.checks.push({ id, title, level, msg, kind: kind || '', action: action || '' });
  if (!an || !an.fit) { add('F0', 'Blend model required', 'bad', 'The feed frame is calibrated on top of a valid blend model.', 'complete', 'Calibrate the blend first.'); out.verdict = verdictOf(out.checks); return out; }
  const d = deriveSamples(recs).samples.filter(s => s.stage === 'ff');
  const smin = an.fit.smin;
  const rows = d.map(s => ({ s, Kff: kff(s), sB: ffSigmaB(an, s, nAssigned), sF: s.TS, cond: s.K.toPrecision(3) + '|' + s.ffrpm + '|' + s.tF + '|' + s.Np }));
  out.rows = rows;
  if (rows.length < 3) { add('F1', 'Amount of data', 'bad', rows.length + ' feed-frame sample(s).', 'complete', 'At least 2 K levels × 3 paddle speeds (≥ 2 replicates).'); out.verdict = verdictOf(out.checks); return out; }
  const conds = new Map(); rows.forEach(r => { if (!conds.has(r.cond)) conds.set(r.cond, []); conds.get(r.cond).push(r); });
  const nK = new Set(rows.map(r => r.s.K.toPrecision(3))).size, nKff = new Set(rows.map(r => r.Kff.toPrecision(3))).size;
  out.conds = [...conds.values()];
  add('F1', 'Experimental design', conds.size >= 6 && nK >= 2 && nKff >= 3 ? 'ok' : conds.size >= 3 && nKff >= 2 ? 'warn' : 'bad',
    conds.size + ' condition(s), ' + nK + ' blend K value(s), ' + nKff + ' K_FF value(s) (target: ≥ 2 K × 3 speeds).', 'complete', conds.size >= 6 && nK >= 2 && nKff >= 3 ? '' : 'Complete the design: at least 2 K × 3 paddle speeds, with K_FF well spread.');
  const nrep = [...conds.values()].filter(c => c.length >= 2).length;
  let sd = NaN;
  if (nrep) { let ss = 0, df = 0; for (const c of conds.values()) if (c.length >= 2) { const m = mean(c.map(r => r.sF)); ss += sum(c.map(r => (r.sF - m) ** 2)); df += c.length - 1; } sd = Math.sqrt(ss / df); out.sd = sd; out.sdDf = df; }
  add('F2', 'Repeatability', nrep >= Math.ceil(conds.size / 2) ? 'ok' : nrep ? 'warn' : 'warn', nrep ? nrep + ' replicated condition(s), SD ' + sd.toFixed(3) + ' MPa.' : 'No replicated condition.', 'complete', nrep >= Math.ceil(conds.size / 2) ? '' : 'Replicate at least half of the conditions.');
  // ratio diagnostic
  const usable = rows.filter(r => r.sB - smin > 0);
  const ratios = usable.map(r => (r.sF - smin) / (r.sB - smin));
  const nLow = ratios.filter(v => v < 0.03).length, nHigh = ratios.filter(v => v > 1.1).length;
  add('F3', 'Available information', (nLow + nHigh) / Math.max(1, usable.length) > 0.4 ? 'warn' : 'ok',
    nLow + ' point(s) already at the plateau (σF ≈ σmin) and ' + nHigh + ' point(s) above σB: little information on λFF.', 'complete', (nLow + nHigh) / Math.max(1, usable.length) > 0.4 ? 'Use blends with low K, where the gap σB − σmin is large.' : '');
  // 1D fit of lambda
  const cost = ll => { const l = Math.exp(ll); let sse = 0; for (const r of rows) { const e = r.sF - (smin + (r.sB - smin) * Math.exp(-l * r.Kff)); sse += e * e; } return sse; };
  const kmax = Math.max(...rows.map(r => r.Kff));
  let a = Math.log(1e-4 / kmax), b = Math.log(1e3 / kmax), bi = a, bc = Infinity;
  for (let i = 0; i <= 300; i++) { const v = a + (b - a) * i / 300, c = cost(v); if (c < bc) { bc = c; bi = v; } }
  a = bi - (b - a) / 300; b = bi + (b - a) / 300 * 1; const gr = 0.6180339887;
  let c1 = b - gr * (b - a), c2 = a + gr * (b - a), f1 = cost(c1), f2 = cost(c2);
  for (let k = 0; k < 60; k++) { if (f1 < f2) { b = c2; c2 = c1; f2 = f1; c1 = b - gr * (b - a); f1 = cost(c1); } else { a = c1; c1 = c2; f1 = f2; c2 = a + gr * (b - a); f2 = cost(c2); } }
  const lam = Math.exp((a + b) / 2), sse = cost((a + b) / 2), n = rows.length;
  let JJ = 0; rows.forEach(r => { const j = -(r.sB - smin) * r.Kff * Math.exp(-lam * r.Kff); JJ += j * j; });
  const s = Math.sqrt(sse / Math.max(n - 1, 1)), se = s / Math.sqrt(JJ);
  out.lam = lam; out.lamSe = se; out.rmse = Math.sqrt(sse / n); out.s = s; out.smin = smin;
  const rse = 100 * se / lam; out.rse = rse;
  add('F4', 'Uncertainty on λFF', rse <= crit.ffSeWarn ? 'ok' : rse <= crit.ffSeBad ? 'warn' : 'bad', 'λFF = ' + lam.toExponential(2) + ' m⁻¹, relative standard error ' + rse.toFixed(0) + '%.', 'complete', rse <= crit.ffSeWarn ? '' : 'Extend the K_FF range (speeds, residence times) and replicate.');
  // homogeneity of lambda across conditions
  const lc = [];
  for (const c of conds.values()) { const sb = c[0].sB, mf = mean(c.map(r => r.sF)), ratio = (mf - smin) / (sb - smin); if (sb - smin > 0 && ratio > 0.05 && ratio < 0.98) lc.push({ cond: c, lam: -Math.log(ratio) / c[0].Kff, Kff: c[0].Kff, K: c[0].s.K }); }
  out.lamByCond = lc;
  if (lc.length >= 3) {
    const cv = 100 * Math.sqrt(sum(lc.map(v => (v.lam - mean(lc.map(w => w.lam))) ** 2)) / (lc.length - 1)) / mean(lc.map(v => v.lam)); out.lamCv = cv;
    add('F5', 'A single λFF for all conditions', cv <= crit.ffLamCvWarn ? 'ok' : cv <= crit.ffLamCvBad ? 'warn' : 'bad', 'λFF scatter between conditions: CV = ' + cv.toFixed(0) + '% (' + lc.length + ' informative conditions).', 'redo', cv <= crit.ffLamCvWarn ? '' : 'The single-λFF assumption is not supported: redo the extreme conditions or restrict the range of use.');
  } else add('F5', 'A single λFF for all conditions', 'info', 'Fewer than 3 informative conditions: assumption cannot be tested.');
  // leave-one-condition-out cross-validation
  const loco = [];
  for (const [key, c] of conds) {
    const keep = rows.filter(r => r.cond !== key);
    if (keep.length < 2) continue;
    const cst = ll => { const l = Math.exp(ll); return sum(keep.map(r => (r.sF - (smin + (r.sB - smin) * Math.exp(-l * r.Kff))) ** 2)); };
    let lo = Math.log(1e-4 / kmax), hi = Math.log(1e3 / kmax), bb = lo, bcc = Infinity;
    for (let i = 0; i <= 300; i++) { const v = lo + (hi - lo) * i / 300, cc = cst(v); if (cc < bcc) { bcc = cc; bb = v; } }
    const l = Math.exp(bb);
    c.forEach(r => loco.push({ meas: r.sF, pred: smin + (r.sB - smin) * Math.exp(-l * r.Kff), Kff: r.Kff, id: r.s.id }));
  }
  out.loco = loco; out.locoM = metrics(loco);
  out.verdict = verdictOf(out.checks);
  return out;
}
const predFF = (an, ff, K, rpm, rp, tF, Np, nAssigned) => { const Kf = 2 * Math.PI * rp * rpm / 60 * tF * Np; const sB = predKM(an.fit, K); return an.fit.smin + (sB - an.fit.smin) * Math.exp(-ff.lam * Kf); };
function rpmMax(an, ff, K, tsMin, rp, tF, Np) {
  const sB = predKM(an.fit, K), smin = an.fit.smin;
  if (!(tsMin > smin && tsMin < sB)) return tsMin >= sB ? 0 : Infinity;
  const Kf = -Math.log((tsMin - smin) / (sB - smin)) / ff.lam;
  return Kf * 60 / (2 * Math.PI * rp * tF * Np);
}

/* ---------- groups ---------- */
function groupsOf(recs) {
  const m = new Map();
  for (const r of recs) { if (!m.has(r.group)) m.set(r.group, { name: r.group, form: r.form, lub: r.lub, calib: 0, valid: 0 }); m.get(r.group)[r.role]++; }
  return [...m.values()];
}

/* ---------- example datasets (fictitious) ---------- */
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function genExample(kind) {
  const R0 = rng(kind === 'complet' ? 42 : kind === 'completer' ? 7 : 99);
  const gauss = () => Math.sqrt(-2 * Math.log(R0() + 1e-12)) * Math.cos(2 * Math.PI * R0());
  const COLS = ['id', 'formulation', 'lubricant_pct', 'stage', 'blender', 'blender_type', 'role', 'V_cm3', 'H', 'N_rpm', 't_min', 'R_rev', 'radius_m', 'porosity', 'TS_MPa', 'blend_K', 'ff_rpm', 'rp_m', 'tF_s', 'Np'];
  const rows = [];
  const push = o => rows.push(COLS.map(c => (o[c] === undefined ? '' : o[c])).join(','));
  const km = (x, P) => P.smin + (P.smax - P.smin) * Math.exp(-P.g * x);
  const F1 = { smax: 4.6, smin: 1.4, g: 0.0025 }, F2 = { smax: 3.9, smin: 2.2, g: 0.0011 }, F1b = { smax: 4.2, smin: 1.0, g: 0.0042 };
  const prof = (id, base, P, x, sig) => { const b = 8.5, ts = km(x, P); for (const e of [0.10, 0.13, 0.17, 0.20]) push({ ...base, id, porosity: e, TS_MPa: (ts * Math.exp(b * (0.15 - e)) * Math.exp(gauss() * 0.05)).toFixed(3) }); };
  const bin = { formulation: 'F1 MCC-lactose', lubricant_pct: 1, stage: 'blend', blender: 'bin_1L', role: 'calib', V_cm3: 1000, H: 0.5, N_rpm: 20, radius_m: 0.16 };
  if (kind === 'complet') {
    [0, 10, 20, 40, 80, 160, 320, 640].forEach(R => ['a', 'b'].forEach(rp => prof('L' + R + rp, { ...bin, R_rev: R }, F1, 5 * R)));
    const mini = { ...bin, blender: 'mini_blender', V_cm3: 1000, H: 0.2, radius_m: 0.12 };
    const plan = { 100: [0.25, 0.5, 1, 2, 4], 200: [0.1, 0.25, 0.5, 1, 2], 300: [0.05, 0.1, 0.25, 0.5, 1] };
    for (const rpm in plan) plan[rpm].forEach(t => { const R = rpm * t, Fr = Math.pow(2 * Math.PI * rpm / 60, 2) * 0.12 / G; push({ ...mini, id: 'M' + rpm + '-' + t, N_rpm: rpm, t_min: t, TS_MPa: (km(2 * R * Math.sqrt(Fr), F1) + gauss() * 0.075).toFixed(3) }); });
    const prod = { ...bin, blender: 'prod_100L', role: 'valid', V_cm3: 100000, H: 0.5, N_rpm: 15, radius_m: 0.5 };
    [5, 12, 25, 50, 100].forEach(R => push({ ...prod, id: 'P' + R, R_rev: R, TS_MPa: (km(23.2079 * R, F1) + gauss() * 0.075).toFixed(3) }));
    [0, 10, 20, 40, 80, 160, 320, 640].forEach(R => ['a', 'b'].forEach(rp => push({ ...bin, formulation: 'F2 DCP', id: 'D' + R + rp, R_rev: R, TS_MPa: (km(5 * R, F2) + gauss() * 0.075).toFixed(3) })));
    [0, 20, 80, 160, 320, 640].forEach(R => push({ ...bin, role: 'valid', lubricant_pct: 2, id: 'X' + R, R_rev: R, TS_MPa: (km(5 * R, F1b) + gauss() * 0.075).toFixed(3) }));
    const ff = { formulation: 'F1 MCC-lactose', lubricant_pct: 1, stage: 'ff', blender: 'bin_1L', role: 'calib', rp_m: 0.05, tF_s: 20, Np: 10 };
    const kf = r => 2 * Math.PI * 0.05 * r / 60 * 20 * 10, lam = 0.02;
    const ffts = (K, r) => (F1.smin + (km(K, F1) - F1.smin) * Math.exp(-lam * kf(r)) + gauss() * 0.08).toFixed(3);
    [[100, 20], [100, 50], [100, 80], [300, 20], [300, 50], [300, 80], [50, 50], [200, 50], [800, 50]].forEach(([K, r]) => [1, 2].forEach(j => push({ ...ff, id: 'FF' + K + '-' + r + '-' + j, blend_K: K, ff_rpm: r, TS_MPa: ffts(K, r) })));
    [[150, 35], [100, 65]].forEach(([K, r]) => push({ ...ff, role: 'valid', id: 'FFV' + K + '-' + r, blend_K: K, ff_rpm: r, TS_MPa: ffts(K, r) }));
  } else if (kind === 'completer') {
    [0, 10, 20, 40, 80].forEach(R => push({ ...bin, id: 'L' + R, R_rev: R, TS_MPa: (km(5 * R, F1) + gauss() * 0.08).toFixed(3) }));
  } else {
    [0, 10, 20, 40, 80, 160, 320, 640].forEach(R => ['a', 'b'].forEach(rp => {
      let ts = km(5 * R, F1) + gauss() * 0.22;
      if (R === 640 && rp === 'a') ts = 3.1; if (R === 160 && rp === 'b') ts = 4.9; if (R === 80 && rp === 'a') ts += 0.8;
      push({ ...bin, id: 'L' + R + rp, R_rev: R, TS_MPa: Math.max(ts, 0.3).toFixed(3) });
    }));
  }
  return COLS.join(',') + '\n' + rows.join('\n') + '\n';
}
const TEMPLATE = genExample('completer');

if (typeof module !== 'undefined') module.exports = { CRIT, parseTable, autoMap, buildRecords, deriveSamples, analyzeBlend, analyzeFF, looByLevel, metrics, externalBlend, verdictValidation, predKM, predCI, invKM, groupsOf, genExample, fitExp, fitStats, predFF, rpmMax, frFactor, levelKey, kff, FIELDS, tq, mean, sum, fin };
