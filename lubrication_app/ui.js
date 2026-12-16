/* ===== Interface ===== */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f = (v, d = 2) => fin(v) ? v.toFixed(d).replace('.', ',').replace('-', '−') : '–';
const STEPS = [['procedure', 'Procédure'], ['donnees', 'Données'], ['evaluation', 'Évaluation'], ['calibration', 'Calibration'], ['validation', 'Validation'], ['utilisation', 'Utilisation'], ['rapport', 'Rapport']];
const RANK = { ok: 0, caveat: 1, complete: 2, redo: 3 };
const VTXT = { ok: 'Exploitable', caveat: 'Exploitable avec réserves', complete: 'À compléter', redo: 'À refaire' };
const S = { raw: '', name: '', tbl: null, map: null, recs: [], issues: [], groups: [], group: null, vgroup: null, crit: Object.assign({}, CRIT), step: 'procedure', tol: null, kref: null, an: null, ff: null, gAn: {}, u: null, msg: '', loadErr: '' };
let dl = null;

/* ---------- graphiques SVG ---------- */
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
  let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(o.alt || 'graphique')}"><defs><clipPath id="${id}"><rect x="${m.l}" y="${m.t}" width="${iw}" height="${ih}"/></clipPath></defs>`;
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


/* ---------- lecture d'un classeur .xlsx (sans bibliothèque) ---------- */
async function inflateRaw(u8) {
  if (typeof DecompressionStream === 'undefined') throw new Error('Ce navigateur ne sait pas lire les .xlsx : exportez l’onglet « Données » en CSV.');
  const ds = new DecompressionStream('deflate-raw');
  return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(ds)).arrayBuffer());
}
async function unzip(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf); let e = u8.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Fichier .xlsx illisible.');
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
  const pick = sheets.find(s => /donn|data/i.test(s.name)) || sheets.find(s => !/instruction|exemple|plan/i.test(s.name)) || sheets[0];
  const ssx = await rd('xl/sharedStrings.xml'), shared = ssx ? [...xml(ssx).getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
  const sx = await rd(target(pick.rid)); if (!sx) throw new Error('Onglet de données introuvable.');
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
    if (/\.xlsx$/i.test(fl.name)) { const r = await xlsxToText(await fl.arrayBuffer()); load(r.text, fl.name + ' (onglet ' + r.sheet + ')'); }
    else load(await fl.text(), fl.name);
  } catch (e) { S.loadErr = e.message || 'Lecture impossible.'; render(); }
}
function b64bytes(b) { const bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

/* ---------- état et calculs ---------- */
function load(text, name) {
  S.loadErr = '';
  const t = parseTable(text);
  if (!t) { S.loadErr = 'Aucune ligne de données trouvée : remplissez l’onglet « Données » du modèle à partir de la ligne 2, puis réimportez le fichier.'; render(); return; }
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

/* ---------- briques HTML ---------- */
const pill = (lv) => `<span class="pill ${lv}">${{ ok: 'OK', warn: 'Réserve', bad: 'Bloquant', info: 'Info' }[lv]}</span>`;
function banner(code, title, text) { return `<div class="banner ${code}"><div class="bt">${esc(title)}</div><div class="bx">${text}</div></div>`; }
function checksTable(checks) {
  return `<div class="tablewrap"><table class="checks"><thead><tr><th>Contrôle</th><th>État</th><th>Constat</th><th>Action</th></tr></thead><tbody>` +
    checks.map(c => `<tr class="lv-${c.level}"><td>${esc(c.title)}</td><td>${pill(c.level)}</td><td>${esc(c.msg)}</td><td>${esc(c.action || '')}</td></tr>`).join('') + `</tbody></table></div>`;
}
function table(head, rows, cls = '') { return `<div class="tablewrap"><table class="${cls}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
function groupSelect(id, val, opts) { return `<select id="${id}" data-bind="${id}">${opts.map(o => `<option value="${esc(o)}" ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`; }
const noData = '<p class="empty">Chargez d’abord des données dans l’étape 1.</p>';
const noModel = '<p class="empty">Aucun modèle de mélange ajusté pour ce groupe : voir l’étape « Évaluation ».</p>';


/* ---------- étape 0 : procédure ---------- */
function viewProc() {
  return `<section class="card hero"><h2>Procédure : quoi mesurer, dans quel ordre, et comment le saisir</h2>
  <p class="lead">Quatre séries d’essais suffisent pour calibrer, valider et utiliser les modèles de lubrification. Faites les essais, remplissez le modèle Excel, puis importez-le : l’appli évalue vos données et dit s’il faut les compléter ou les refaire.</p>
  <ol class="flow"><li><b>Mélanger</b><span>des lots à plusieurs niveaux de K</span></li><li><b>Comprimer et mesurer</b><span>la TS à plusieurs porosités</span></li><li><b>Remplir</b><span>le modèle Excel</span></li><li><b>Importer</b><span>dans l’appli, étape Données</span></li></ol>
  <div class="row"><button class="btn primary" data-act="xlsxdl">Télécharger le modèle Excel (.xlsx)</button><button class="btn" data-act="tplcopy">Copier le modèle CSV</button><button class="btn ghost" data-act="step" data-k="donnees">Importer mes données →</button></div>
  <div class="flash" role="status">${esc(S.msg)}</div>
  <p class="small">Le classeur contient quatre onglets : <b>Instructions</b> (comment remplir, calculs de TS et de porosité, dictionnaire des colonnes), <b>Données</b> (à remplir), <b>Exemple rempli</b> et <b>Plan d’expériences</b> (calcule les tours et durées à tester à partir de V, H et N).</p></section>
  <section class="card"><h2>1. Expériences à réaliser</h2>${table(['Série', 'Quand', 'Plan minimal', 'Ce qu’on en tire'], [
    ['<b>A. Courbe de lubrification</b> au laboratoire', 'toujours', '6 à 8 niveaux de K (R croissant) : un sans mélange (t = 0), 3 à 4 dans la décroissance, 2 sur le plateau. Doubles sur au moins 3 niveaux. 3 à 4 porosités par échantillon, de 0,10 à 0,20.', 'σmax, σmin, γ, β (modèle KM)'],
    ['<b>B. Haute intensité</b>', 'si mini-blender ou Fr &gt; 1', 'au moins 3 vitesses, 4 à 5 durées par vitesse, plus un point sans mélange. Noter le rayon du mélangeur.', 'contrôle de n = ½, transfert vers un bin'],
    ['<b>C. Feed frame</b>', 'si le feed frame est étudié', 'au moins 2 niveaux de K de mélange × 3 vitesses de palettes, 2 comprimés par condition. Mesurer le temps de séjour.', 'λFF, fenêtre de vitesse des palettes'],
    ['<b>D. Lots de validation</b>', 'toujours', '3 à 5 lots à un autre scale ou dans un autre mélangeur, réglés aux tours prédits ; 2 lots feed frame. Les marquer <code>role = valid</code>.', 'verdict « validé / non validé »']])}
  <p class="small">Pour choisir les valeurs de R de la série A, utilisez l’onglet « Plan d’expériences » du modèle Excel : il donne, pour votre mélangeur, les tours et la durée de chaque niveau à partir d’un γ provisoire.</p></section>
  <section class="card"><h2>2. Quoi relever</h2>${table(['À relever', 'Colonne Excel', 'Comment'], [
    ['Identification', '<code>id</code>, <code>formulation</code>, <code>lubricant_pct</code>, <code>role</code>', 'un id par échantillon ; même id sur plusieurs lignes pour un profil TS–porosité'],
    ['Procédé de mélange', '<code>V_cm3</code>, <code>H</code>, <code>N_rpm</code>, <code>t_min</code> (ou <code>R_rev</code>), <code>radius_m</code>', 'volume, headspace (1 − poudre / volume), vitesse, temps ; rayon si haute intensité'],
    ['Résistance à la traction', '<code>TS_MPa</code>', 'TS = 2F / (π·D·t) : F force de rupture (N), D diamètre et t épaisseur (mm)'],
    ['Porosité du comprimé', '<code>porosity</code>', 'ε = 1 − ρ<sub>comprimé</sub> / ρ<sub>vrai</sub>, avec ρ<sub>comprimé</sub> = masse / (π·D²·t/4)'],
    ['Feed frame', '<code>stage = ff</code>, <code>blend_K</code>, <code>ff_rpm</code>, <code>rp_m</code>, <code>tF_s</code>, <code>Np</code>', 'K du mélange, vitesse et rayon des palettes, temps de séjour, nombre de palettes']])}</section>
  <section class="card"><h2>3. Ce qui rend les données exploitables</h2><ul class="rules">
    <li>Au moins <b>6 niveaux de K</b>, dont un sans mélange et au moins deux sur le plateau (K au moins égal à 3/γ).</li>
    <li>Au moins <b>3 niveaux répétés</b> en double : sans répétitions, le bruit de mesure n’est pas connu.</li>
    <li>Des porosités qui <b>encadrent 0,15</b> (par exemple 0,10 à 0,20), pas une seule porosité différente de 0,15.</li>
    <li>Une dispersion de répétabilité <b>inférieure à 10 %</b> (CV), et une TS qui ne remonte pas quand K augmente.</li>
    <li>Un même groupe (formulation × concentration) par modèle : changer l’un des deux impose de recalibrer.</li></ul></section>
  <section class="card"><h2>4. Après l’import : que dit le verdict ?</h2>${table(['Verdict', 'Signification', 'Action au laboratoire'], [
    ['<span class="vtag ok">Exploitable</span>', 'données suffisantes et de bonne qualité', 'aucune : passer à la calibration'],
    ['<span class="vtag caveat">Exploitable avec réserves</span>', 'modèle calibrable, quelques points faibles', 'lire les réserves ; vérifier par un lot de validation'],
    ['<span class="vtag complete">À compléter</span>', 'il manque des niveaux (plateau, départ, répétitions…)', 'ne pas refaire les lots existants : mesurer les niveaux proposés par l’appli, puis réimporter'],
    ['<span class="vtag redo">À refaire</span>', 'dispersion, signal ou ajustement insuffisants, ou valeurs aberrantes', 'refaire ou re-mesurer les lots et points signalés']])}
  <div class="row"><button class="btn primary" data-act="step" data-k="donnees">Importer mes données →</button><button class="btn ghost" data-act="step" data-k="evaluation">Voir l’exemple d’évaluation</button></div></section>`;
}

/* ---------- étape 1 : données ---------- */
function viewData() {
  const hdr = S.tbl ? S.tbl.header : [];
  let h = `<section class="card"><h2>Importer des données de laboratoire</h2>
  <p class="lead">Le modèle Excel rempli (.xlsx, onglet « Données ») ou un CSV (séparateur virgule, point-virgule ou tabulation), une ligne par comprimé ou par lot. Le modèle est téléchargeable à l’étape « Procédure ». L’appli reconnaît les noms de colonnes usuels et calcule K, Fr et K_FF. Tout reste dans votre navigateur.</p>
  <div class="row">
    <label class="btn primary" for="file">Choisir un fichier Excel ou CSV</label><input id="file" type="file" accept=".xlsx,.csv,.tsv,.txt" hidden>
    <button class="btn" data-act="example" data-k="complet">Exemple complet (fictif)</button>
    <button class="btn" data-act="example" data-k="completer">Exemple à compléter</button>
    <button class="btn" data-act="example" data-k="refaire">Exemple à refaire</button>
  </div>
  <div id="drop" class="drop">ou déposez le fichier ici, ou collez le contenu :</div>
  <textarea id="paste" rows="3" placeholder="id,formulation,lubricant_pct,stage,blender,... (collez ici puis cliquez sur Analyser)" spellcheck="false"></textarea>
  <div class="row"><button class="btn" data-act="paste">Analyser le texte collé</button>
  <button class="btn ghost" data-act="tplcopy">Copier un modèle de fichier</button>${dl ? '<button class="btn ghost" data-act="tpldl">Télécharger le modèle (.csv)</button>' : ''}</div>
  <div id="flash" class="flash" role="status">${esc(S.msg)}</div>
  ${S.loadErr ? `<p class="err">${esc(S.loadErr)}</p>` : ''}
  <details class="fmt"><summary>Format attendu des colonnes</summary>
  ${table(['Colonne', 'Rôle', 'Obligatoire'], [
    ['<code>TS_MPa</code>', 'TS mesurée (MPa). Avec <code>porosity</code> sur plusieurs lignes d’un même <code>id</code> : profil TS–porosité, TS lue à ε = 0,15.', 'oui'],
    ['<code>V_cm3</code>, <code>H</code>, <code>N_rpm</code>, <code>t_min</code> (ou <code>R_rev</code>)', 'Volume, headspace, vitesse et temps (ou nombre de tours) : K = V<sup>1/3</sup>·H·R.', 'oui (étape mélange)'],
    ['<code>radius_m</code>', 'Rayon du mélangeur : calcule Fr (mélange haute intensité si Fr &gt; 1).', 'non'],
    ['<code>formulation</code>, <code>lubricant_pct</code>', 'Définissent le groupe : un modèle est ajusté par groupe.', 'recommandé'],
    ['<code>role</code>', '<code>calib</code> (défaut) ou <code>valid</code> : lots réservés à la validation externe.', 'recommandé'],
    ['<code>stage</code> = <code>ff</code> + <code>blend_K</code>, <code>ff_rpm</code>, <code>rp_m</code>, <code>tF_s</code>, <code>Np</code>', 'Lignes feed frame : TS après passage, K du mélange et réglages du feed frame.', 'pour le feed frame'],
    ['<code>blender</code>, <code>blender_type</code>', 'Nom du mélangeur ; « turbula » applique le facteur 1,5 sur V<sup>1/3</sup>.', 'non'],
    ['<code>id</code>', 'Identifiant d’échantillon (repérage des points à refaire).', 'recommandé']])}</details></section>`;
  if (!S.tbl) return h + '</section>';
  h += `<section class="card"><h2>Lecture du fichier <span class="muted">${esc(S.name)}</span></h2>
  <div class="stats"><div><b>${S.recs.length}</b><span>lignes valides</span></div><div><b>${S.issues.length}</b><span>lignes ignorées</span></div><div><b>${S.groups.length}</b><span>groupe(s)</span></div><div><b>${S.recs.filter(r => r.stage === 'ff').length}</b><span>lignes feed frame</span></div></div>`;
  if (S.issues.length) h += `<details><summary>${S.issues.length} ligne(s) ignorée(s)</summary><ul class="small">${S.issues.slice(0, 40).map(i => `<li>ligne ${i.line} : ${esc(i.msg)}</li>`).join('')}</ul></details>`;
  h += `<h3>Groupe à analyser</h3><p class="small">Un modèle est ajusté par formulation et concentration de lubrifiant. Les lots <code>valid</code> d’un autre groupe servent à tester le transfert (étape 4).</p>
  ${table(['Groupe', 'Lignes calibration', 'Lignes validation', 'Analyse'], S.groups.map(g => [esc(g.name), g.calib, g.valid, g.calib > 0 ? `<label class="radio"><input type="radio" name="grp" data-bind="grp" value="${esc(g.name)}" ${g.name === S.group ? 'checked' : ''}> analyser</label>` : '<span class="muted">validation seulement</span>']))}
  <details><summary>Correspondance des colonnes (modifiable)</summary><div class="mapgrid">${FIELDS.map(([k, lab]) => `<label>${esc(lab)}<select data-bind="map" data-f="${k}"><option value="-1">— non utilisée —</option>${hdr.map((c, i) => `<option value="${i}" ${S.map[k] === i ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`).join('')}</div></details>
  <h3>Aperçu</h3>${table(hdr.map(esc), S.tbl.rows.slice(0, 8).map(r => r.map(esc)), 'small')}</section>`;
  if (S.an && S.an.samples && S.an.samples.length) {
    const bc = blenderColors(S.an.samples);
    h += `<section class="card"><h2>Coup d’œil : TS en fonction de K</h2>` + chart({ xl: 'K effectif (K·Fr^n si Fr > 1)', yl: 'TS à ε = 0,15 (MPa)', xlim: [0, Math.max(...S.an.samples.map(s => s.x)) * 1.05], ylim: [0, Math.max(...S.an.samples.map(s => s.TS)) * 1.1],
      series: Object.keys(bc).map(b => ({ t: 'pts', c: bc[b], x: S.an.samples.filter(s => s.blender === b).map(s => s.x), y: S.an.samples.filter(s => s.blender === b).map(s => s.TS) })), legend: Object.keys(bc).map(b => ({ c: bc[b], label: b })), alt: 'TS selon K' }) + '</section>';
  }
  return h;
}

/* ---------- étape 2 : évaluation ---------- */
const CRITF = [['minLevels', 'Niveaux de K minimum', 1], ['cvWarn', 'CV répétabilité : réserve (%)', 1], ['cvBad', 'CV répétabilité : refaire (%)', 1], ['snrWarn', 'Signal/bruit minimum', 1], ['lofWarn', 'Écart résiduel / répétabilité maximum', 0.1], ['seGammaWarn', 'Erreur relative de γ : réserve (%)', 1], ['zOut', 'Seuil de valeur aberrante (écarts-types)', 0.1]];
function viewEval() {
  const an = S.an; if (!an) return noData;
  const ov = overall();
  const msg = { ok: 'Les données permettent de calibrer le modèle : passez à la calibration.', caveat: 'Le modèle peut être calibré, mais gardez les réserves ci-dessous en tête au moment de l’utiliser.', complete: 'Ne refaites pas les lots existants : ajoutez les mesures manquantes listées ci-dessous, puis réimportez le fichier.', redo: 'La qualité des mesures est insuffisante : refaites (ou re-mesurez) les points et lots signalés avant d’exploiter le modèle.' }[ov.code];
  const deci = { ok: 'Décision : la manip n’a pas à être refaite.', caveat: 'Décision : la manip n’a pas à être refaite, des vérifications sont conseillées.', complete: 'Décision : compléter la manip.', redo: 'Décision : refaire la manip.' }[ov.code];
  let h = banner(ov.code, `${VTXT[ov.code]}`, `<b>${deci}</b> ${msg}`);
  const todo = [...an.checks, ...(S.ff ? S.ff.checks : [])].filter(c => c.level !== 'ok' && c.level !== 'info' && c.action).sort((a, b) => (b.level === 'bad') - (a.level === 'bad'));
  if (todo.length) h += `<section class="card"><h2>À faire</h2><ol class="todo">${todo.map(c => `<li class="lv-${c.level}"><b>${esc(c.title)}.</b> ${esc(c.action)}</li>`).join('')}</ol></section>`;
  h += `<section class="card"><h2>Contrôles sur les mesures de mélange <span class="vtag ${an.verdict.code}">${esc(an.verdict.label)}</span></h2>${checksTable(an.checks)}`;
  if (an.excluded.length) h += `<details><summary>${an.excluded.length} ligne(s) exclue(s) du calcul</summary><ul class="small">${an.excluded.map(e => `<li>ligne ${e.line} : ${esc(e.msg)}</li>`).join('')}</ul></details>`;
  h += '</section>';
  if (an.fit && an.samples) {
    const bc = blenderColors(an.samples), xmax = Math.max(...an.samples.map(s => s.x), 4 / an.fit.g) * 1.04, g = an.fit.g, cx = curveX(xmax);
    const sg = an.suggest ? an.suggest.x.filter(x => x <= xmax) : [];
    h += `<section class="card"><h2>Couverture de la courbe</h2><p class="small">Les trois zones doivent contenir des mesures : le départ (σmax), la décroissance (γ) et le plateau (σmin). Les traits orange proposent les K à ajouter.</p>` +
      chart({ xl: 'K effectif', yl: 'TS à ε = 0,15 (MPa)', xlim: [0, xmax], ylim: [0, Math.max(...an.samples.map(s => s.TS), an.fit.smax) * 1.12], alt: 'Couverture des zones',
        series: [{ t: 'span', x0: 0, x1: 0.15 / g, c: 'c3', label: 'départ', op: .16 }, { t: 'span', x0: 0.3 / g, x1: 2.5 / g, c: 'c1', label: 'décroissance', op: .1 }, { t: 'span', x0: 3 / g, x1: xmax, c: 'c3', label: 'plateau', op: .12 },
          { t: 'line', c: 'c1', x: cx, y: cx.map(v => predKM(an.fit, v)), w: 1.6 }, ...sg.map(x => ({ t: 'v', x, c: 'c2' })),
          ...Object.keys(bc).map(b => ({ t: 'pts', c: bc[b], x: an.samples.filter(s => s.blender === b).map(s => s.x), y: an.samples.filter(s => s.blender === b).map(s => s.TS) })),
          { t: 'pts', c: 'c4', hollow: true, r: 7, x: an.outliers.map(s => s.x), y: an.outliers.map(s => s.TS) }],
        legend: [...Object.keys(bc).map(b => ({ c: bc[b], label: b })), { c: 'c4', label: 'valeur aberrante', shape: 'o' }, { c: 'c2', label: 'K à ajouter', shape: 's' }] }) + '</section>';
    if (an.suggest && an.suggest.x.length && ['complete', 'caveat'].includes(an.verdict.code)) {
      h += `<section class="card"><h2>Niveaux à ajouter</h2><p class="small">Valeurs déduites du γ actuel (estimation provisoire si le plateau manque). Chaque niveau est à mesurer en double.</p>` +
        table(['Mélangeur', 'K par tour', ...an.suggest.x.map(x => 'K ≈ ' + Math.round(x))], an.suggest.perBlender.map(p => [esc(p.blender), f(p.kpr, 2), ...p.R.map(r => 'R ≈ ' + Math.round(r) + (fin(p.N) && p.N > 0 ? ` (${f(r / p.N, 1)} min)` : ''))])) + '</section>';
    }
  }
  if (S.ff) h += `<section class="card"><h2>Contrôles sur le feed frame <span class="vtag ${S.ff.verdict.code}">${esc(S.ff.verdict.label)}</span></h2>${checksTable(S.ff.checks)}</section>`;
  else h += `<section class="card"><h2>Feed frame</h2><p class="small">Aucune ligne <code>stage = ff</code> dans ce groupe : le modèle feed frame n’est pas évalué.</p></section>`;
  h += `<details class="card crit"><summary>Critères d’évaluation (modifiables)</summary><div class="critgrid">${CRITF.map(([k, lab, st]) => `<label>${esc(lab)}<input type="number" step="${st}" value="${S.crit[k]}" data-bind="crit" data-k="${k}"></label>`).join('')}</div><p class="small">Ces seuils sont des propositions de travail à faire valider par votre équipe ; ils pilotent le verdict.</p></details>`;
  return h;
}

/* ---------- étape 3 : calibration ---------- */
function paramRow(name, v, se, df, d = 3, extra = '') { const t = tq(df); return [name, f(v, d), fin(se) ? '± ' + f(se, d) : '–', fin(se) && fin(t) ? `[${f(v - t * se, d)} ; ${f(v + t * se, d)}]` : '–', extra]; }
function viewCalib() {
  const an = S.an; if (!an) return noData; if (!okFit()) return noModel;
  const p = an.fit, st = an.stats, df = st.df, beta = (p.smax - p.smin) / p.smax;
  const vb = Math.pow(p.smin / (p.smax * p.smax), 2) * st.cov[0][0] + Math.pow(1 / p.smax, 2) * st.cov[1][1] - 2 * (p.smin / (p.smax ** 3)) * st.cov[0][1], seB = Math.sqrt(Math.max(vb, 0));
  let h = `<section class="card"><h2>Modèle de mélange (Kushner–Moore) <span class="vtag ${an.verdict.code}">${esc(an.verdict.label)}</span></h2>
  <p class="eq">σ(K) = σmin + (σmax − σmin)·exp(−γ·K<sub>eff</sub>), avec K<sub>eff</sub> = V<sup>1/3</sup>·H·R · Fr<sup>n</sup> (n = ½ si Fr &gt; 1, sinon 0)</p>
  ${table(['Paramètre', 'Valeur', 'Erreur standard', 'IC 95 %', 'Commentaire'], [
    paramRow('σmax (MPa)', p.smax, st.se[0], df, 3, 'TS sans mélange'), paramRow('σmin (MPa)', p.smin, st.se[1], df, 3, 'plateau'), paramRow('γ', p.g, st.se[2], df, 5, 'vitesse de perte de TS'),
    ['β = (σmax − σmin)/σmax', f(beta, 3), '± ' + f(seB, 3), '–', 'sensibilité à la lubrification'], ['K pour 95 % de la perte', f(3 / p.g, 0), '', '', '= 3/γ']])}
  <div class="stats"><div><b>${f(an.rmse, 3)}</b><span>RMSE (MPa)</span></div><div><b>${f(an.rep.sd, 3)}</b><span>répétabilité (MPa)</span></div><div><b>${f(an.snr, 0)}</b><span>signal / bruit</span></div><div><b>${an.samples.length}</b><span>échantillons</span></div></div>`;
  const bc = blenderColors(an.samples), xmax = Math.max(...an.samples.map(s => s.x)) * 1.05, cx = curveX(xmax), ci = cx.map(v => predCI(p, st, v));
  h += chart({ xl: 'K effectif', yl: 'TS à ε = 0,15 (MPa)', xlim: [0, xmax], ylim: [0, Math.max(...an.samples.map(s => s.TS), p.smax) * 1.12], alt: 'Ajustement du modèle',
    series: [{ t: 'band', c: 'c1', x: cx, lo: cx.map((v, i) => predKM(p, v) - ci[i]), hi: cx.map((v, i) => predKM(p, v) + ci[i]) }, { t: 'line', c: 'c1', x: cx, y: cx.map(v => predKM(p, v)) }, { t: 'h', y: p.smax, c: 'c3', label: 'σmax' }, { t: 'h', y: p.smin, c: 'c3', label: 'σmin' },
      ...Object.keys(bc).map(b => ({ t: 'pts', c: bc[b], x: an.samples.filter(s => s.blender === b).map(s => s.x), y: an.samples.filter(s => s.blender === b).map(s => s.TS) }))],
    legend: [{ c: 'c1', label: 'modèle ajusté et IC 95 %', shape: 's' }, ...Object.keys(bc).map(b => ({ c: bc[b], label: b }))] });
  h += '</section>';
  if (an.nFit) {
    const nf = an.nFit, km = an.samples.filter(s => !(fin(s.Fr) && s.Fr > 1));
    let kmRow = '';
    if (km.length >= 6) { const f0 = fitExp(km.map(s => s.K), km.map(s => s.TS)); if (f0) kmRow = `<tr><td>KM simple (Fr ≤ 1 seulement, ${km.length} points)</td><td>${f(f0.smax)}</td><td>${f(f0.smin)}</td><td>${f(f0.g, 5)}</td></tr>`; }
    h += `<section class="card"><h2>Extension haute intensité (Fr &gt; 1)</h2><p class="small">Test de l’exposant : n libre = <b>${f(nf.n, 2)} ± ${f(nf.se, 2)}</b>. ${Math.abs(nf.n - .5) <= 2 * nf.se || !fin(nf.se) ? 'L’exposant ½ du modèle étendu est compatible avec les données.' : 'L’exposant ½ s’écarte des données : à discuter avant usage.'}</p>
    <div class="tablewrap"><table><thead><tr><th>Ajustement</th><th>σmax</th><th>σmin</th><th>γ</th></tr></thead><tbody>${kmRow}<tr><td>Modèle étendu, toutes données</td><td>${f(p.smax)}</td><td>${f(p.smin)}</td><td>${f(p.g, 5)}</td></tr></tbody></table></div>` +
      chart({ w: 520, h: 230, xl: 'exposant n imposé', yl: 'somme des carrés des résidus', xlim: [0, 1.5], ylim: [0, Math.min(Math.max(...nf.profile.map(q => q[1])), nf.profile.reduce((a, q) => Math.min(a, q[1]), Infinity) * 25 + 0.01)], alt: 'Profil de l’exposant n',
        series: [{ t: 'line', c: 'c5', x: nf.profile.map(q => q[0]), y: nf.profile.map(q => q[1]) }, { t: 'v', x: 0.5, c: 'c2', label: 'n = ½' }, { t: 'pts', c: 'c4', x: [nf.n], y: [nf.profile.reduce((a, q) => Math.min(a, q[1]), Infinity)] }] }) + '</section>';
  }
  if (S.ff && S.ff.lam) {
    const ff = S.ff, rows = ff.rows, rp = rows[0].s.rp, tF = rows[0].s.tF, Np = rows[0].s.Np, xm = Math.max(...rows.map(r => r.s.K), 100) * 1.1, cx2 = curveX(xm), kf50 = 2 * Math.PI * rp * 50 / 60 * tF * Np;
    h += `<section class="card"><h2>Feed frame <span class="vtag ${ff.verdict.code}">${esc(ff.verdict.label)}</span></h2>
    <p class="eq">σ<sub>F</sub> = σmin + (σ<sub>B</sub>(K) − σmin)·exp(−λ<sub>FF</sub>·K<sub>FF</sub>), K<sub>FF</sub> = 2π·r<sub>p</sub>·(rpm/60)·t<sub>F</sub>·N<sub>p</sub></p>
    ${table(['Paramètre', 'Valeur', 'Erreur standard', 'Commentaire'], [['λFF (m⁻¹)', f(ff.lam, 4), '± ' + f(ff.lamSe, 4), 'ajusté sur toutes les conditions'], ['RMSE (MPa)', f(ff.rmse, 3), '', ''], ['répétabilité (MPa)', f(ff.sd, 3), '', ff.sdDf + ' ddl']])}` +
      chart({ w: 560, h: 280, xl: 'K du mélange', yl: 'TS à ε = 0,15 (MPa)', xlim: [0, xm], ylim: [0, p.smax * 1.12], alt: 'Effet du feed frame',
        series: [{ t: 'line', c: 'c4', x: cx2, y: cx2.map(v => predKM(p, v)) }, { t: 'line', c: 'c1', x: cx2, y: cx2.map(v => p.smin + (predKM(p, v) - p.smin) * Math.exp(-ff.lam * kf50)) },
          { t: 'pts', c: 'c1', x: rows.filter(r => r.s.ffrpm === 50).map(r => r.s.K), y: rows.filter(r => r.s.ffrpm === 50).map(r => r.sF) }],
        legend: [{ c: 'c4', label: 'mélangeur seul', shape: 's' }, { c: 'c1', label: 'après feed frame à 50 rpm (modèle) et mesures à 50 rpm', shape: 's' }] });
    if (ff.lamByCond && ff.lamByCond.length >= 2) h += `<p class="small">λ par condition (ln du rapport (σF − σmin)/(σB − σmin) divisé par K<sub>FF</sub>) : doit rester constant.</p>` +
      chart({ w: 520, h: 230, xl: 'K_FF (m)', yl: 'λ de la condition (m⁻¹)', xlim: [0, Math.max(...ff.lamByCond.map(v => v.Kff)) * 1.1], ylim: [0, Math.max(...ff.lamByCond.map(v => v.lam), ff.lam) * 1.5], alt: 'λ par condition',
        series: [{ t: 'h', y: ff.lam, c: 'c2', label: 'λ global' }, { t: 'pts', c: 'c1', x: ff.lamByCond.map(v => v.Kff), y: ff.lamByCond.map(v => v.lam) }] });
    h += '</section>';
  }
  const gs = Object.keys(S.gAn).filter(k => S.gAn[k].fit);
  if (gs.length >= 2) {
    const kr = S.kref || Math.round(1 / p.g / 10) * 10 || 100;
    h += `<section class="card"><h2>Comparer les formulations</h2><div class="row"><label class="inl">K de référence <input type="number" id="kref" value="${kr}" data-bind="kref" step="10" min="0"></label></div>` +
      table(['Groupe', 'Verdict', 'σmax', 'σmin', 'β', 'γ', 'K (95 % de la perte)', 'TS à K = ' + kr], gs.map(k => { const a = S.gAn[k], q = a.fit; return [esc(k), `<span class="vtag ${a.verdict.code}">${esc(a.verdict.label)}</span>`, f(q.smax), f(q.smin), f((q.smax - q.smin) / q.smax), f(q.g, 5), f(3 / q.g, 0), f(predKM(q, kr))]; })) +
      chart({ w: 560, h: 260, xl: 'K', yl: 'TS à ε = 0,15 (MPa)', xlim: [0, Math.max(...gs.map(k => 4 / S.gAn[k].fit.g))], ylim: [0, Math.max(...gs.map(k => S.gAn[k].fit.smax)) * 1.12], alt: 'Comparaison de formulations',
        series: gs.map((k, i) => { const xm2 = Math.max(...gs.map(k2 => 4 / S.gAn[k2].fit.g)), c2 = curveX(xm2); return { t: 'line', c: BCOL[i % 6], x: c2, y: c2.map(v => predKM(S.gAn[k].fit, v)) }; }), legend: gs.map((k, i) => ({ c: BCOL[i % 6], label: k, shape: 's' })) }) +
      '<p class="small">β et γ plus faibles indiquent une formulation moins sensible à la sur-lubrification.</p></section>';
  }
  return h;
}

/* ---------- étape 4 : validation ---------- */
function viewValid() {
  const an = S.an; if (!an) return noData; if (!okFit()) return noModel;
  const tol = tolerance(), p = an.fit, st = an.stats, parts = [];
  let h = '';
  const loo = looByLevel(an), lm = metrics(loo.map(l => ({ meas: l.meas, pred: l.pred }))), n = noise();
  h += `<section class="card"><h2>Critère d’acceptation</h2><div class="row"><label class="inl">Écart toléré entre prédit et mesuré (MPa) <input type="number" step="0.01" min="0.01" id="tol" value="${tol}" data-bind="tol"></label></div><p class="small">Proposition par défaut : 2 écarts-types de répétabilité (${f(2 * n, 2)} MPa). À remplacer par la tolérance de votre spécification. Un modèle est « validé » si tous les lots externes sont dans la tolérance, « validé avec réserves » si au moins 80 % le sont et si la RMSE reste ≤ ${f(S.crit.valRatio * 1.5, 2)} fois la répétabilité.</p></section>`;
  h += `<section class="card"><h2>Validation interne</h2><div class="stats"><div><b>${f(an.rmse, 3)}</b><span>RMSE d’ajustement (MPa)</span></div><div><b>${f(lm.rmse, 3)}</b><span>RMSE « un niveau exclu » (MPa)</span></div><div><b>${f(lm.rmse / n, 1)}</b><span>rapport à la répétabilité</span></div></div>`;
  const bc = blenderColors(an.samples), xmax = Math.max(...an.samples.map(s => s.x)) * 1.05;
  h += `<div class="two">` + chart({ w: 440, h: 260, xl: 'K effectif', yl: 'résidu (MPa)', xlim: [0, xmax], ylim: [-Math.max(tol * 2, ...an.samples.map(s => Math.abs(s.res)) ) * 1.2, Math.max(tol * 2, ...an.samples.map(s => Math.abs(s.res))) * 1.2], alt: 'Résidus',
    series: [{ t: 'span', x0: 0, x1: xmax, c: 'c6', op: 0 }, { t: 'h', y: tol, c: 'c2' }, { t: 'h', y: -tol, c: 'c2' }, { t: 'h', y: 0, c: 'c3' }, ...Object.keys(bc).map(b => ({ t: 'pts', c: bc[b], x: an.samples.filter(s => s.blender === b).map(s => s.x), y: an.samples.filter(s => s.blender === b).map(s => s.res) }))] }) +
    chart({ w: 440, h: 260, xl: 'TS mesurée, niveau exclu de l’ajustement (MPa)', yl: 'TS prédite (MPa)', xlim: [0, p.smax * 1.1], ylim: [0, p.smax * 1.1], alt: 'Validation croisée',
      series: [{ t: 'line', c: 'c3', x: [0, 10], y: [0, 10], dash: true }, { t: 'pts', c: 'c1', e: tol, x: loo.map(l => l.meas), y: loo.map(l => l.pred) }] }) + '</div></section>';
  // externe
  const vgs = S.groups.filter(g => g.valid > 0 && S.recs.some(r => r.group === g.name && r.role === 'valid' && r.stage === 'blend')).map(g => g.name);
  let ext = null, vg = null;
  if (vgs.length) {
    vg = S.vgroup && vgs.includes(S.vgroup) ? S.vgroup : (vgs.includes(S.group) ? S.group : vgs[0]);
    const vr = S.recs.filter(r => r.group === vg && r.role === 'valid' && r.stage === 'blend');
    const rows = externalBlend(an, vr, 0.5); ext = verdictValidation(rows, n, tol, S.crit); ext.rows = rows;
    h += `<section class="card"><h2>Validation externe du mélange <span class="vtag ${ext.code}">${esc(ext.label)}</span></h2>
    <div class="row"><label class="inl">Lots de validation du groupe ${groupSelect('vgrp', vg, vgs)}</label></div>`;
    if (vg !== S.group) h += `<p class="warnline">Ce groupe diffère du groupe calibré : le test mesure le transfert du modèle à une autre formulation ou concentration.</p>`;
    h += `<div class="stats"><div><b>${ext.inTol} / ${ext.n}</b><span>lots dans la tolérance</span></div><div><b>${f(ext.m.rmse, 3)}</b><span>RMSE (MPa)</span></div><div><b>${f(ext.m.max, 3)}</b><span>écart maximal (MPa)</span></div><div><b>${f(ext.ratio, 1)}</b><span>RMSE / répétabilité</span></div></div>`;
    h += `<div class="two">` + table(['Lot', 'Mélangeur', 'K eff.', 'Mesurée', 'Prédite ± IC', 'Écart', ''], rows.map(r => [esc(r.s.id || 'ligne ' + r.s.line), esc(r.s.blender), f(r.x, 0), f(r.meas), f(r.pred) + ' ± ' + f(r.ci, 2), f(r.err), Math.abs(r.err) <= tol ? '<span class="pill ok">OK</span>' : '<span class="pill bad">Hors tolérance</span>'])) +
      chart({ w: 400, h: 280, xl: 'TS mesurée (MPa)', yl: 'TS prédite (MPa)', xlim: [0, p.smax * 1.1], ylim: [0, p.smax * 1.1], alt: 'Validation externe', series: [{ t: 'line', c: 'c3', x: [0, 10], y: [0, 10], dash: true }, { t: 'pts', c: 'c4', shape: 'd', e: tol, x: rows.map(r => r.meas), y: rows.map(r => r.pred) }] }) + '</div></section>';
  } else h += `<section class="card"><h2>Validation externe du mélange</h2><p class="warnline">Aucun lot <code>role = valid</code> dans le fichier : seule la validation interne est possible. Prévoyez au moins un lot à un autre scale ou dans un autre mélangeur.</p></section>`;
  // feed frame
  let ffv = null;
  if (S.ff && S.ff.lam) {
    const ff = S.ff, lm2 = ff.locoM, tolF = tol;
    const vr = S.recs.filter(r => r.group === S.group && r.role === 'valid' && r.stage === 'ff');
    h += `<section class="card"><h2>Validation du feed frame</h2><div class="stats"><div><b>${f(lm2.rmse, 3)}</b><span>RMSE « une condition exclue » (MPa)</span></div><div><b>${f(lm2.rmse / ff.sd, 1)}</b><span>rapport à la répétabilité</span></div><div><b>${f(lm2.max, 3)}</b><span>écart maximal (MPa)</span></div></div>` +
      chart({ w: 460, h: 260, xl: 'TS mesurée (MPa)', yl: 'TS prédite, condition exclue (MPa)', xlim: [0, p.smax * 1.1], ylim: [0, p.smax * 1.1], alt: 'Validation croisée feed frame', series: [{ t: 'line', c: 'c3', x: [0, 10], y: [0, 10], dash: true }, { t: 'pts', c: 'c1', e: tolF, x: ff.loco.map(l => l.meas), y: ff.loco.map(l => l.pred) }] });
    if (vr.length) {
      const d = deriveSamples(vr).samples.filter(s => s.stage === 'ff').map(s => { const Kf = kff(s), pred = p.smin + (predKM(p, s.K * frFactor(s, 0.5)) - p.smin) * Math.exp(-ff.lam * Kf); return { s, pred, meas: s.TS, err: pred - s.TS }; });
      ffv = verdictValidation(d, ff.sd, tolF, S.crit);
      h += `<h3>Lots feed frame de validation <span class="vtag ${ffv.code}">${esc(ffv.label)}</span></h3>` + table(['Lot', 'K mélange', 'rpm', 'Mesurée', 'Prédite', 'Écart', ''], d.map(r => [esc(r.s.id || 'ligne ' + r.s.line), f(r.s.K, 0), f(r.s.ffrpm, 0), f(r.meas), f(r.pred), f(r.err), Math.abs(r.err) <= tolF ? '<span class="pill ok">OK</span>' : '<span class="pill bad">Hors tolérance</span>']));
    } else h += '<p class="warnline">Aucun lot feed frame <code>role = valid</code> : validation limitée à la validation croisée.</p>';
    h += '</section>';
  }
  S._val = { ext, ffv, lm, vg };
  const codes = [ext && ext.code, ffv && ffv.code].filter(Boolean);
  const worst = codes.length ? codes.reduce((a, b) => RANK[b] > RANK[a] ? b : a) : null;
  const top = worst ? banner(worst, worst === 'ok' ? 'Modèle validé' : worst === 'caveat' ? 'Modèle validé avec réserves' : 'Modèle non validé', worst === 'redo' ? 'Au moins un lot externe sort de la tolérance. Vérifiez le domaine d’usage (formulation, concentration, mélangeur) ou recalibrez avec des données incluant ce domaine.' : 'Les lots externes sont prédits dans la tolérance choisie.')
    : banner('caveat', 'Validation externe impossible', 'Seule la validation interne a été faite. Ajoutez des lots <code>valid</code> pour conclure.');
  return top + h;
}

/* ---------- étape 5 : utilisation ---------- */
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
  let h = `<p class="lead">Les calculs ci-dessous utilisent le modèle calibré du groupe <b>${esc(S.group)}</b> (verdict d’évaluation : ${esc(S.an.verdict.label.toLowerCase())}). Modifiez les entrées : les résultats se mettent à jour.</p>`;
  h += `<section class="card"><h2>1. Quelle TS pour ce procédé de mélange ?</h2><div class="inputs">${numIn('a-V', u.u1.V, 'V (cm³)')}${numIn('a-H', u.u1.H, 'H', 0.01)}${numIn('a-N', u.u1.N, 'N (rpm)')}${numIn('a-t', u.u1.t, 't (min)')}${numIn('a-r', u.u1.r, 'rayon (m)', 0.01)}<label class="inl chk"><input type="checkbox" class="u-in" id="a-turb" ${u.u1.turb ? 'checked' : ''}> Turbula (×1,5)</label></div><div id="o-1"></div></section>`;
  h += `<section class="card"><h2>2. Comment atteindre une TS cible, et transposer d’un mélangeur à l’autre ?</h2><div class="inputs">${numIn('b-target', u.target, 'TS cible (MPa)', 0.05)}</div>
  <div class="tablewrap"><table class="edit"><thead><tr><th>Mélangeur</th><th>V (cm³)</th><th>H</th><th>N (rpm)</th><th>rayon (m)</th><th>Turbula</th></tr></thead><tbody>${u.rows.map((r, i) => `<tr><td><input class="u-in name" data-i="${i}" data-k="name" value="${esc(r.name)}"></td><td><input type="number" class="u-in" data-i="${i}" data-k="V" value="${r.V}"></td><td><input type="number" step="0.01" class="u-in" data-i="${i}" data-k="H" value="${r.H}"></td><td><input type="number" class="u-in" data-i="${i}" data-k="N" value="${r.N}"></td><td><input type="number" step="0.01" class="u-in" data-i="${i}" data-k="r" value="${r.r}"></td><td><input type="checkbox" class="u-in" data-i="${i}" data-k="turb" ${r.turb ? 'checked' : ''}></td></tr>`).join('')}</tbody></table></div><div id="o-2"></div></section>`;
  h += `<section class="card"><h2>3. Quels réglages de feed frame ?</h2>`;
  if (S.ff && S.ff.lam) h += `<div class="inputs">${numIn('c-K', u.ff.K, 'K efficace du mélange', 'any')}${numIn('c-ts', u.ff.tsMin, 'TS minimale (MPa)', 0.05)}${numIn('c-rm', u.ff.rpmMin, 'rpm minimal (remplissage)')}${numIn('c-rp', u.ff.rp, 'r_p (m)', 0.005)}${numIn('c-tf', u.ff.tF, 't_F (s)')}${numIn('c-np', u.ff.Np, 'N_p')}</div><div id="o-3"></div>`;
  else h += '<p class="empty">Aucun modèle feed frame calibré pour ce groupe (lignes <code>stage = ff</code> requises).</p>';
  h += `</section><section class="card"><h2>4. Ce scénario est-il dans le domaine du modèle ?</h2><p class="small">Si la formulation, la concentration de lubrifiant ou la porosité changent, le modèle n’est plus valable : recalibrez.</p><div class="inputs"><label class="inl">Formulation <input class="u-in" id="d-form" value="${esc(u.dom.form)}"></label><label class="inl">Lubrifiant (%) <input class="u-in" id="d-lub" value="${esc(u.dom.lub)}" size="5"></label>${numIn('d-eps', u.dom.eps, 'Porosité ε', 0.01)}${numIn('d-x', u.dom.x, 'K efficace')}</div><div id="o-4"></div></section>`;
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
  if (x > Math.max(...xs) * 1.05) warn.push('K efficace au-delà de la plage mesurée (' + f(Math.max(...xs), 0) + ') : extrapolation.');
  if (x < Math.min(...xs) * 0.95 && x > 0) warn.push('K efficace en deçà de la plage mesurée.');
  if (Fr > 1 && !S.an.samples.some(s => fin(s.Fr) && s.Fr > 1)) warn.push('Fr > 1 mais aucune mesure à haute intensité : n = ½ non vérifié.');
  $('#o-1').innerHTML = fin(ts) ? `<div class="stats"><div><b>${f(K, 0)}</b><span>K = V^(1/3)·H·R</span></div><div><b>${f(Fr, 2)}</b><span>Fr (n = ${Fr > 1 ? '½' : '0'})</span></div><div><b>${f(x, 0)}</b><span>K efficace</span></div><div class="big"><b>${f(ts, 2)} ± ${f(ci, 2)}</b><span>TS prédite (MPa, IC 95 % du modèle)</span></div></div>${warn.map(w => `<p class="warnline">${esc(w)}</p>`).join('')}` : '<p class="empty">Entrées incomplètes.</p>';
  // 2
  u.target = nv('b-target'); document.querySelectorAll('#view .edit .u-in').forEach(inp => { const r = u.rows[+inp.dataset.i]; if (!r) return; const k = inp.dataset.k; r[k] = k === 'name' ? inp.value : k === 'turb' ? inp.checked : Number(inp.value); });
  const xt = invKM(p, u.target);
  if (!fin(xt)) $('#o-2').innerHTML = `<p class="warnline">La cible doit être comprise entre σmin (${f(p.smin)} MPa) et σmax (${f(p.smax)} MPa).</p>`;
  else {
    const inside = xt >= Math.min(...xs) * 0.95 && xt <= Math.max(...xs) * 1.05;
    $('#o-2').innerHTML = `<p class="small">K efficace cible : <b>${f(xt, 0)}</b> ${inside ? '(dans la plage mesurée)' : '<span class="warnline">(hors de la plage mesurée)</span>'}.</p>` + table(['Mélangeur', 'Fr', 'n', 'K requis', 'Tours R', 'Durée (min)'], u.rows.map(r => {
      const Fr2 = frOf(r.N, r.r), fc = Fr2 > 1 ? Math.sqrt(Fr2) : 1, Kr = xt / fc, R = Kr / ((r.turb ? 1.5 : 1) * Math.cbrt(r.V) * r.H); return [esc(r.name), f(Fr2, 2), Fr2 > 1 ? '½' : '0', f(Kr, 0), f(R, 1), f(R / r.N, 2)];
    }));
  }
  // 3
  if (S.ff && S.ff.lam && document.getElementById('c-K')) {
    const ff = S.ff, c = u.ff; c.K = nv('c-K'); c.tsMin = nv('c-ts'); c.rpmMin = nv('c-rm'); c.rp = nv('c-rp'); c.tF = nv('c-tf'); c.Np = nv('c-np');
    const sB = predKM(p, c.K), rmax = rpmMax(S.an, ff, c.K, c.tsMin, c.rp, c.tF, c.Np), per = 2 * Math.PI * c.rp / 60 * c.tF * c.Np, rtop = Math.max(100, (isFinite(rmax) ? rmax : 0) * 1.4);
    const rr = Array.from({ length: 101 }, (_, i) => rtop * i / 100), kffs = ff.rows.map(r => r.Kff), warn = [];
    const kfMax = rmax * per; if (fin(kfMax) && kfMax > Math.max(...kffs) * 1.05) warn.push('K_FF requis au-delà de la plage mesurée (' + f(Math.max(...kffs), 0) + ' m) : extrapolation.');
    const win = rmax > c.rpmMin;
    $('#o-3').innerHTML = `<div class="stats"><div><b>${f(sB, 2)}</b><span>TS du mélange seul (MPa)</span></div><div><b>${!isFinite(rmax) ? '∞' : rmax <= 0 ? 'impossible' : f(rmax, 1)}</b><span>rpm maximal pour TS ≥ ${f(c.tsMin, 2)}</span></div><div class="big"><b>${win ? f(c.rpmMin, 0) + ' à ' + (isFinite(rmax) ? f(rmax, 1) : '∞') + ' rpm' : 'aucune fenêtre'}</b><span>plage de vitesse des palettes</span></div></div>
    ${win ? '' : '<p class="warnline">Pas de fenêtre : réduisez K au mélange, le temps de séjour ou le nombre de palettes, ou acceptez une TS minimale plus faible.</p>'}${warn.map(w => `<p class="warnline">${esc(w)}</p>`).join('')}` +
      chart({ w: 560, h: 270, xl: 'vitesse des palettes (rpm)', yl: 'TS après feed frame (MPa)', xlim: [0, rtop], ylim: [0, p.smax * 1.1], alt: 'Fenêtre de fonctionnement',
        series: [...(win ? [{ t: 'span', x0: c.rpmMin, x1: rmax, c: 'c3', op: .16, label: 'fenêtre' }] : []), { t: 'line', c: 'c1', x: rr, y: rr.map(r => p.smin + (sB - p.smin) * Math.exp(-ff.lam * per * r)) }, { t: 'h', y: c.tsMin, c: 'c4', label: 'TS min' }, { t: 'v', x: c.rpmMin, c: 'c2', label: 'rpm min' }] }) +
      table(['K du mélange', 'TS du mélange', 'rpm maximal', 'Fenêtre'], [0.5, 1, 1.5, 2].map(m => { const k2 = c.K * m, rm = rpmMax(S.an, ff, k2, c.tsMin, c.rp, c.tF, c.Np); return [f(k2, 0), f(predKM(p, k2)), !isFinite(rm) ? '∞' : rm <= 0 ? 'impossible (TS du mélange sous la TS minimale)' : f(rm, 1), rm > c.rpmMin ? 'oui' : 'non']; }));
  }
  // 4
  const d = u.dom; d.form = g('d-form'); d.lub = g('d-lub'); d.eps = nv('d-eps'); d.x = nv('d-x');
  const grp = S.groups.find(q => q.name === S.group), chk = [];
  chk.push(['Formulation', d.form.trim().toLowerCase() === grp.form.trim().toLowerCase() ? 'ok' : 'bad', d.form.trim().toLowerCase() === grp.form.trim().toLowerCase() ? 'identique à la calibration' : 'différente de « ' + grp.form + ' » : recalibrer']);
  chk.push(['Lubrifiant', String(d.lub).trim() === String(grp.lub).trim() ? 'ok' : 'bad', String(d.lub).trim() === String(grp.lub).trim() ? 'même concentration' : 'concentration différente de ' + grp.lub + ' % : recalibrer (non prise en compte par le modèle)']);
  chk.push(['Porosité de référence', Math.abs(d.eps - 0.15) <= 0.01 ? 'ok' : 'warn', Math.abs(d.eps - 0.15) <= 0.01 ? 'ε = 0,15' : 'le modèle décrit la TS à ε = 0,15 seulement']);
  const xmin = Math.min(...xs), xmax2 = Math.max(...xs);
  chk.push(['Plage de K efficace', d.x >= xmin * 0.95 && d.x <= xmax2 * 1.05 ? 'ok' : 'warn', d.x >= xmin * 0.95 && d.x <= xmax2 * 1.05 ? 'dans la plage mesurée (' + f(xmin, 0) + ' à ' + f(xmax2, 0) + ')' : 'hors de la plage mesurée (' + f(xmin, 0) + ' à ' + f(xmax2, 0) + ') : extrapolation']);
  const lv = chk.some(c => c[1] === 'bad') ? 'redo' : chk.some(c => c[1] === 'warn') ? 'caveat' : 'ok';
  $('#o-4').innerHTML = banner(lv, lv === 'redo' ? 'Hors domaine : recalibrer' : lv === 'caveat' ? 'Extrapolation : vérifier par un lot' : 'Dans le domaine du modèle', '') + table(['Critère', 'État', 'Constat'], chk.map(c => [c[0], pill(c[1]), esc(c[2])]));
}

/* ---------- étape 6 : rapport ---------- */
function buildReport() {
  const an = S.an; if (!an) return 'Aucune donnée analysée.';
  const L = [], ov = overall(), d = new Date().toLocaleDateString('fr-FR');
  L.push('# Rapport de calibration de la lubrification', '', 'Date : ' + d + ' · Fichier : ' + S.name + ' · Groupe : ' + S.group, '');
  L.push('## 1. Évaluation des données', '', '**Verdict : ' + (ov ? ov.label : '–') + '**', '');
  for (const c of [...an.checks, ...(S.ff ? S.ff.checks : [])]) L.push('- [' + { ok: 'OK', warn: 'Réserve', bad: 'Bloquant', info: 'Info' }[c.level] + '] ' + c.title + ' : ' + c.msg + (c.action ? ' → ' + c.action : ''));
  if (okFit()) {
    const p = an.fit, st = an.stats, t = tq(st.df);
    L.push('', '## 2. Calibration', '', '| Paramètre | Valeur | IC 95 % |', '|---|---|---|');
    L.push('| σmax (MPa) | ' + f(p.smax, 3) + ' | [' + f(p.smax - t * st.se[0], 3) + ' ; ' + f(p.smax + t * st.se[0], 3) + '] |', '| σmin (MPa) | ' + f(p.smin, 3) + ' | [' + f(p.smin - t * st.se[1], 3) + ' ; ' + f(p.smin + t * st.se[1], 3) + '] |', '| γ | ' + f(p.g, 5) + ' | [' + f(p.g - t * st.se[2], 5) + ' ; ' + f(p.g + t * st.se[2], 5) + '] |', '| β | ' + f((p.smax - p.smin) / p.smax, 3) + ' | |');
    L.push('', 'RMSE = ' + f(an.rmse, 3) + ' MPa ; répétabilité = ' + f(an.rep.sd, 3) + ' MPa ; ' + an.samples.length + ' échantillons.');
    if (an.nFit) L.push('', 'Exposant n libre : ' + f(an.nFit.n, 2) + ' ± ' + f(an.nFit.se, 2) + ' (n = ½ attendu).');
    if (S.ff && S.ff.lam) L.push('', 'Feed frame : λFF = ' + f(S.ff.lam, 4) + ' ± ' + f(S.ff.lamSe, 4) + ' m⁻¹ (RMSE ' + f(S.ff.rmse, 3) + ' MPa).');
    if (!S._val) { try { viewValid(); } catch (e) { /* ignore */ } }
    const v = S._val || {};
    L.push('', '## 3. Validation', '', 'Tolérance retenue : ' + f(tolerance(), 2) + ' MPa.', 'Validation interne (un niveau exclu) : RMSE = ' + f(v.lm ? v.lm.rmse : NaN, 3) + ' MPa.');
    L.push(v.ext ? 'Validation externe du mélange (' + v.vg + ') : ' + v.ext.label + ' — ' + v.ext.inTol + '/' + v.ext.n + ' lots dans la tolérance, RMSE ' + f(v.ext.m.rmse, 3) + ' MPa.' : 'Validation externe du mélange : non réalisée (aucun lot role = valid).');
    if (S.ff && S.ff.locoM) L.push('Feed frame (une condition exclue) : RMSE = ' + f(S.ff.locoM.rmse, 3) + ' MPa' + (v.ffv ? ' ; lots externes : ' + v.ffv.label : '') + '.');
    L.push('', '## 4. Usage', '', 'K = V^(1/3)·H·R (× 1,5 sur V^(1/3) pour un Turbula) ; K effectif = K·Fr^n (n = ½ si Fr > 1) ; σ = σmin + (σmax − σmin)·exp(−γ·K effectif).', 'K cible = −(1/γ)·ln[(σ cible − σmin)/(σmax − σmin)] ; R = K / (V^(1/3)·H) ; durée = R / N.');
    L.push('Domaine de validité : groupe « ' + S.group + ' », K effectif entre ' + f(Math.min(...an.samples.map(s => s.x)), 0) + ' et ' + f(Math.max(...an.samples.map(s => s.x)), 0) + ', porosité de référence 0,15.');
  }
  L.push('', '_Rapport généré par le Calibrateur de lubrification ; seuils d’évaluation et tolérances à faire valider par l’équipe._');
  return L.join('\n');
}
function viewReport() {
  if (!S.an) return noData;
  const txt = buildReport();
  return `<section class="card"><h2>Rapport de synthèse</h2><div class="row"><button class="btn primary" data-act="repcopy">Copier le rapport</button>${dl ? '<button class="btn" data-act="repdl">Télécharger (.md)</button>' : ''}</div><div id="flash2" class="flash" role="status">${esc(S.msg)}</div><pre class="report" id="reptxt">${esc(txt)}</pre></section>`;
}

/* ---------- rendu, événements ---------- */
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
async function copyText(t, ok) { try { await navigator.clipboard.writeText(t); flash(ok); } catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); let done = false; try { done = document.execCommand('copy'); } catch (e2) { /* ignore */ } ta.remove(); flash(done ? ok : 'Copie refusée : sélectionnez le texte et copiez-le à la main.'); } }
async function saveXlsx() {
  const blob = new Blob([b64bytes(TEMPLATE_XLSX_B64)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  if (dl) { await saveFile('modele_donnees_lubrification.xlsx', blob); return; }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'modele_donnees_lubrification.xlsx'; document.body.appendChild(a); a.click(); a.remove(); flash('Téléchargement lancé. Si rien ne se passe, ouvrez l’appli depuis claude.ai ou depuis le fichier local.'); } catch (e) { flash('Téléchargement indisponible dans cette vue.'); }
}
async function saveFile(name, data) { try { await dl.save({ filename: name, data }); flash('Fichier proposé au téléchargement.'); } catch (e) { flash(e && e.code === 'declined' ? 'Téléchargement refusé.' : 'Téléchargement indisponible : utilisez Copier.'); } }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  if (a === 'step') { S.step = b.dataset.k; render(); window.scrollTo(0, 0); }
  else if (a === 'example') { load(genExample(b.dataset.k), { complet: 'exemple-complet-fictif.csv', completer: 'exemple-a-completer-fictif.csv', refaire: 'exemple-a-refaire-fictif.csv' }[b.dataset.k]); S.step = 'evaluation'; render(); }
  else if (a === 'paste') { const t = $('#paste').value; if (t.trim()) load(t, 'texte collé'); else flash('Zone de texte vide.'); }
  else if (a === 'tplcopy') copyText(TEMPLATE, 'Modèle copié : collez-le dans un tableur ou un fichier .csv.');
  else if (a === 'xlsxdl') saveXlsx();
  else if (a === 'tpldl') saveFile('modele_donnees_lubrification.csv', TEMPLATE);
  else if (a === 'repcopy') copyText(buildReport(), 'Rapport copié.');
  else if (a === 'repdl') saveFile('rapport_calibration_lubrification.md', buildReport());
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
load(genExample('complet'), 'exemple-complet-fictif.csv'); S.step = 'procedure'; render();
