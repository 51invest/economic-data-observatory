// Build 16 theme rooms with precomputed, publication-grade SVG gallery cards from the observatory snapshots.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATES = ['2026-12-22', '2026-12-29', '2026-12-30'];
const inds = new Map();
for (const d of DATES) {
  const f = path.join(ROOT, 'data', 'snapshots', d, 'indicators.json');
  if (!fs.existsSync(f)) continue;
  for (const x of JSON.parse(fs.readFileSync(f, 'utf8')).indicators || []) inds.set(x.id, x);
}
const PALETTE = ['#e63946', '#2a9d8f', '#f4a261', '#3a86ff', '#8338ec', '#ff006e', '#fb8500', '#06d6a0', '#118ab2', '#ffbe0b', '#9b5de5', '#00b4d8'];
const ENTITY_COLORS = { world: '#118ab2', china: '#e63946', india: '#fb8500', usa: '#3a86ff', eu: '#2a9d8f', germany: '#9b5de5', france: '#00b4d8', japan: '#ff006e', uk: '#8338ec', canada: '#06d6a0' };
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f1 = (v) => v == null || !Number.isFinite(Number(v)) ? '—' : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : Math.abs(v) >= 100 ? Number(v).toFixed(1) : Number(v).toFixed(2);
const short = (s, n = 8) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const get = (id) => inds.get(id);
const seriesOf = (id) => get(id)?.series || [];
const pickSeries = (id, key = 'world') => { const ss = seriesOf(id); return ss.find((s) => s.key === key) || ss[0] || null; };
const yearOf = (d) => { const m = String(d).match(/^(\d{4})/); return m ? m[1] : null; };
const annualMap = (s) => { const m = new Map(); if (!s) return m; for (const [d, v] of s.points || []) { const y = yearOf(d); const n = Number(v); if (y && Number.isFinite(n)) m.set(y, n); } return m; };
const latest = (id, key = 'world') => { const s = pickSeries(id, key); if (!s) return null; const pts = (s.points || []).filter((p) => Number.isFinite(Number(p[1]))); if (!pts.length) return null; return { value: Number(pts.at(-1)[1]), year: String(pts.at(-1)[0]), s }; };
const corr = (a, b) => { const n = Math.min(a.length, b.length); if (n < 4) return null; let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; } ma /= n; mb /= n; let num = 0, da = 0, db = 0; for (let i = 0; i < n; i++) { const x = a[i] - ma, y = b[i] - mb; num += x * y; da += x * x; db += y * y; } return da > 0 && db > 0 ? +(num / Math.sqrt(da * db)).toFixed(2) : null; };
const aligned = (idA, idB, keyA = 'world', keyB = 'world') => { const ma = annualMap(pickSeries(idA, keyA)), mb = annualMap(pickSeries(idB, keyB)); const years = [...ma.keys()].filter((y) => mb.has(y)).sort(); return { years, a: years.map((y) => ma.get(y)), b: years.map((y) => mb.get(y)) }; };
const nice = (min, max, n = 4) => { if (min === max) { min -= 1; max += 1; } const span = max - min; const step = Math.pow(10, Math.floor(Math.log10(span / n))); const err = span / n / step; const mult = err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1; const st = step * mult; const lo = Math.floor(min / st) * st, hi = Math.ceil(max / st) * st; const out = []; for (let v = lo; v <= hi + st * 0.01; v += st) out.push(+v.toFixed(6)); return out; };
const svg = (w, h, body, label) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" style="width:100%;height:auto;display:block;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif">${body}</svg>`;
const text = (x, y, s, size = 12, fill = 'currentColor', anchor = 'start', weight = 400, opacity = 1) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}" opacity="${opacity}">${esc(s)}</text>`;
const line = (x1, y1, x2, y2, stroke = 'currentColor', sw = 1, op = 0.2, dash = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}" opacity="${op}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const rect = (x, y, w, h, fill, op = 1, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" opacity="${op}"/>`;
const logScale = (v, min, max, a, b) => { const lv = Math.log10(Math.max(v, 1e-9)), lmin = Math.log10(Math.max(min, 1e-9)), lmax = Math.log10(Math.max(max, 1e-9)); return a + ((lv - lmin) / Math.max(lmax - lmin, 1e-9)) * (b - a); };

const rooms = [];
const addRoom = (r) => rooms.push({ schema: 'room/v1', ...r });

// ---------- 1 百人地球 ----------
{
  const topics = [
    ['electricity-access', '能用上电的人', 'People with electricity', '%'],
    ['internet-users', '使用互联网的人', 'Internet users', '%'],
    ['clean-water', '能获得基本饮用水的人', 'Basic drinking water', '%'],
    ['urbanization', '住在城市与城镇的人', 'Urban residents', '%'],
    ['renewable-energy', '使用可再生能源的人', 'Renewable energy share', '%'],
    ['adult-literacy', '具备基本读写能力的人', 'Adults who can read and write', '%']
  ];
  const variants = [];
  for (const [id, zh, en, unit] of topics) {
    const l = latest(id, 'world') || latest(id); if (!l) continue;
    const pct = Math.max(0, Math.min(100, l.value)); const n = Math.round(pct);
    let cells = '';
    for (let i = 0; i < 100; i++) {
      const cx = 38 + (i % 10) * 25, cy = 44 + Math.floor(i / 10) * 23;
      const on = i < n; const color = on ? PALETTE[1] : 'currentColor';
      cells += `<g opacity="${on ? 1 : 0.16}"><circle cx="${cx}" cy="${cy - 5}" r="4.2" fill="${color}"/><rect x="${cx - 5}" y="${cy}" width="10" height="9" rx="3" fill="${color}"/></g>`;
    }
    const body = text(16, 22, `${zh} · 如果世界是 100 人`, 13, 'currentColor', 'start', 700) + cells + text(300, 180, `${pct.toFixed(1)}%`, 42, PALETTE[1], 'end', 800) + text(300, 203, `≈ ${n} / 100 人`, 12, 'currentColor', 'end', 500, 0.72) + text(16, 292, `数据：${get(id).shortZh || get(id).titleZh} · 最新 ${l.year} · 来源 ${get(id).sourceZh?.slice(0, 48) || ''}`, 10, 'currentColor', 'start', 400, 0.55);
    variants.push({ key: id, labelZh: zh, labelEn: en, svg: svg(520, 304, body, `${zh} ${pct.toFixed(1)}%`), indicatorIds: [id], captionZh: `${n}/100 人：${zh}（最新 ${l.year}）`, captionEn: `${n}/100 people: ${en} (latest ${l.year})` });
  }
  addRoom({
    slug: '100-person-earth', titleZh: '百人地球', titleEn: '100-Person Earth', subtitleZh: '如果世界缩成 100 人，多少人有电、上网、识字、住城市？', subtitleEn: 'If the world were 100 people, how many have electricity, internet, literacy or live in cities?',
    howZh: '每一格代表一个“世界人”。亮色格子=具备该条件的人；百分比取世界序列最新年份，四舍五入到 100 格。', howEn: 'Each grid cell is one person in a 100-person world. Bright cells meet the condition; latest world value rounded to 100 cells.',
    methodZh: '原始指标取世界（World）序列最新值；展示为 100 格象形图；不做外推。', methodEn: 'Latest World series value shown as a 100-cell pictogram; no extrapolation.',
    limitsZh: ['不同指标的统计年份、口径和定义不同；格子取整仅为视觉呈现，精确值见百分比与数据页。'], limitsEn: ['Indicators differ in reference year and definitions; rounding to cells is visual only—see exact percentages and data pages.'],
    tags: ['people', 'everyday', 'waffle'], indicatorIds: [...new Set(variants.flatMap((v) => v.indicatorIds))], variants
  });
}

// ---------- 2 国家轨迹星图 ----------
{
  const pairs = [
    ['gdp-per-capita', 'life-expectancy', '收入—寿命轨迹', 'Income–longevity orbits', true],
    ['co2-per-capita', 'life-expectancy', '碳排放—寿命轨迹', 'CO₂–longevity orbits', false]
  ];
  const variants = [];
  for (const [xid, yid, zh, en, useLog] of pairs) {
    const xs = seriesOf(xid), ys = seriesOf(yid); if (!xs.length || !ys.length) continue;
    const keys = ['world', 'china', 'india', 'usa', 'eu'].filter((k) => xs.find((s) => s.key === k) && ys.find((s) => s.key === k));
    const allX = [], allY = [];
    for (const k of keys) { for (const [y, v] of annualMap(xs.find((s) => s.key === k))) if (y >= 1960 && y <= 2025 && v > 0) allX.push(v); for (const [y, v] of annualMap(ys.find((s) => s.key === k))) if (y >= 1960 && y <= 2025) allY.push(v); }
    if (!allX.length || !allY.length) continue;
    const xmin = Math.min(...allX), xmax = Math.max(...allX), ymin = Math.min(...allY), ymax = Math.max(...allY);
    const W = 560, H = 360, L = 52, R = 18, T = 34, B = 44, pw = W - L - R, ph = H - T - B;
    const xPos = (v) => useLog ? logScale(v, xmin, xmax, L, L + pw) : L + ((v - xmin) / (xmax - xmin || 1)) * pw;
    const yPos = (v) => T + ph - ((v - ymin) / (ymax - ymin || 1)) * ph;
    let body = text(14, 20, `${zh}（1960–2025）`, 13, 'currentColor', 'start', 700);
    for (const tv of nice(ymin, ymax, 4)) { const y = yPos(tv); body += line(L, y, L + pw, y, 'currentColor', 1, 0.12) + text(L - 7, y + 4, f1(tv), 10, 'currentColor', 'end', 400, 0.65); }
    const xt = useLog ? nice(Math.log10(xmin), Math.log10(xmax), 4).map((v) => Math.pow(10, v)) : nice(xmin, xmax, 4);
    for (const tv of xt) { const x = xPos(tv); body += line(x, T, x, T + ph, 'currentColor', 1, 0.1) + text(x, T + ph + 18, useLog ? f1(tv) : f1(tv), 10, 'currentColor', 'middle', 400, 0.65); }
    body += text(L + pw / 2, H - 8, `${get(xid).shortZh || get(xid).titleZh}${useLog ? '（对数轴）' : ''}`, 11, 'currentColor', 'middle', 600, 0.8);
    body += `<text x="12" y="${T + ph / 2}" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle" transform="rotate(-90 12 ${T + ph / 2})">${esc(get(yid).shortZh || get(yid).titleZh)}</text>`;
    keys.forEach((k, ki) => {
      const mx = annualMap(xs.find((s) => s.key === k)), my = annualMap(ys.find((s) => s.key === k));
      const years = [...mx.keys()].filter((y) => my.has(y) && y >= 1960 && y <= 2025).sort();
      const pts = years.map((y) => [xPos(mx.get(y)), yPos(my.get(y)), y, mx.get(y), my.get(y)]);
      if (pts.length < 2) return; const col = ENTITY_COLORS[k] || PALETTE[ki % PALETTE.length]; const name = xs.find((s) => s.key === k).nameZh || k;
      body += `<polyline fill="none" stroke="${col}" stroke-width="2.2" opacity="0.9" points="${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}"/>`;
      const last = pts.at(-1); body += `<circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="4.2" fill="${col}" stroke="#fff" stroke-width="1.2"/><text x="${(last[0] + 7).toFixed(1)}" y="${(last[1] + 4).toFixed(1)}" font-size="10.5" font-weight="700" fill="${col}">${esc(name)} ${last[2]}</text>`;
      for (let j = 0; j < pts.length; j += 10) { const p = pts[j]; body += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2" fill="${col}" opacity="0.55"><title>${esc(name)} ${p[2]}: ${f1(p[3])} / ${f1(p[4])}</title></circle>`; }
    });
    variants.push({ key: `${xid}--${yid}`, labelZh: zh, labelEn: en, svg: svg(W, H, body, zh), indicatorIds: [xid, yid], captionZh: `${zh}：${keys.map((k) => xs.find((s) => s.key === k).nameZh).join('、')} 的长期路径`, captionEn: `${en}: long-run paths of ${keys.map((k) => xs.find((s) => s.key === k).nameEn).join(', ')}` });
  }
  addRoom({
    slug: 'country-orbits', titleZh: '国家轨迹星图', titleEn: 'Country Orbits', subtitleZh: '同一组国家，几十年里在收入、寿命与排放之间如何移动？', subtitleEn: 'How countries move through income, longevity and emissions across decades.',
    howZh: '每条线是一个经济体 1960–2025 年的年度轨迹；点=年份，越靠右上通常代表更高收入/寿命或更多排放。悬停圆点看年份与数值。', howEn: 'Each line is an economy’s annual path 1960–2025; dots are years. Hover for values.',
    methodZh: '年度原始值直接映射；人均 GDP 使用对数横轴（仅改变视觉间距，不改数据）。', methodEn: 'Raw annual values; log x-axis for GDP per capita changes spacing only, not values.',
    limitsZh: ['轨迹是描述性展示，不代表发展路径必然或因果；跨国比较注意 PPP 与现价美元口径。'], limitsEn: ['Descriptive paths, not causal or deterministic; PPP vs current USD definitions differ.'],
    tags: ['orbit', 'economy', 'trajectory'], indicatorIds: [...new Set(variants.flatMap((v) => v.indicatorIds))], variants
  });
}

// ---------- 3 数据星图 ----------
{
  const ids = ['gdp-per-capita', 'life-expectancy', 'co2-per-capita', 'urbanization', 'internet-users', 'electricity-access', 'inflation-cpi', 'unemployment-rate', 'renewable-energy', 'forest-area', 'clean-water', 'energy-use-per-capita', 'population-growth', 'gdp-growth'].filter((id) => inds.has(id));
  const W = 580, H = 400, cx = W / 2, cy = H / 2 + 6, R = 140;
  const nodes = ids.map((id, i) => { const a = (Math.PI * 2 * i) / ids.length - Math.PI / 2; return { id, x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, a, name: short(get(id).shortZh || get(id).titleZh, 7) }; });
  const edges = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const { a, b } = aligned(ids[i], ids[j]); const r = corr(a, b); if (r != null && Math.abs(r) >= 0.45) edges.push({ i, j, r }); }
  edges.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  let body = text(14, 20, '指标相关星图（|r| ≥ 0.45，年度世界序列）', 13, 'currentColor', 'start', 700);
  for (const e of edges) { const a = nodes[e.i], b = nodes[e.j]; const col = e.r >= 0 ? '#e63946' : '#3a86ff'; body += `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${col}" stroke-width="${(1 + Math.abs(e.r) * 4).toFixed(1)}" opacity="${(0.16 + Math.abs(e.r) * 0.4).toFixed(2)}"><title>${esc(get(ids[e.i]).shortZh)} ↔ ${esc(get(ids[e.j]).shortZh)} r=${e.r}</title></line>`; }
  nodes.forEach((n, i) => { const col = PALETTE[i % PALETTE.length]; body += `<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="9" fill="${col}" stroke="currentColor" stroke-opacity="0.5" stroke-width="1"/><text x="${n.x.toFixed(1)}" y="${(n.y + 3.5).toFixed(1)}" font-size="8" fill="#fff" text-anchor="middle" font-weight="700">${i + 1}</text>`; const lx = cx + Math.cos(n.a) * (R + 42), ly = cy + Math.sin(n.a) * (R + 36); body += `<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" font-size="10" fill="currentColor" text-anchor="middle" opacity="0.85">${esc(n.name)}</text>`; });
  body += rect(16, H - 28, 16, 2, '#e63946') + text(38, H - 23, '正相关', 10, 'currentColor', 'start', 400, 0.7) + rect(96, H - 28, 16, 2, '#3a86ff') + text(118, H - 23, '负相关', 10, 'currentColor', 'start', 400, 0.7) + text(W - 16, H - 23, `边=${edges.length} 条；点击数据页可看原始序列`, 10, 'currentColor', 'end', 400, 0.6);
  const top = edges.slice(0, 5).map((e) => `${get(ids[e.i]).shortZh || get(ids[e.i]).titleZh} ↔ ${get(ids[e.j]).shortZh || get(ids[e.j]).titleZh}（r=${e.r}）`).join('；');
  addRoom({
    slug: 'data-constellations', titleZh: '数据星图', titleEn: 'Data Constellations', subtitleZh: '哪些指标暗中同频？哪些“八竿子打不着”却高度相关？', subtitleEn: 'Which indicators move together—and which surprise us?',
    howZh: '每个节点是一个指标，连线越粗 |r| 越大；红线=正相关，蓝线=负相关。仅用两指标共同年份的年度世界序列计算 Pearson 相关。', howEn: 'Nodes are indicators; thicker edges mean larger |r|; red positive, blue negative; Pearson on common annual World years.',
    methodZh: 'Pearson 同期相关（年度均值/年度世界序列）；仅展示 |r|≥0.45；探索性、非因果。', methodEn: 'Contemporaneous Pearson correlation on annual World series; |r|≥0.45 shown; exploratory, not causal.',
    limitsZh: ['共同趋势、多重比较、样本期不同都会放大相关；连边不是因果，也不代表投资建议。'], limitsEn: ['Common trends, multiple testing and differing coverage inflate correlation; edges are not causation or investment advice.'],
    tags: ['network', 'correlation', 'wow'], indicatorIds: ids, variants: [{ key: 'default', labelZh: '相关星图', labelEn: 'Correlation network', svg: svg(W, H, body, '指标相关星图'), indicatorIds: ids, captionZh: `边 ${edges.length} 条；最强：${top}`, captionEn: `${edges.length} edges; strongest: ${top}` }]
  });
}

// ---------- 4 经济回声壁 ----------
{
  const ids = ['gdp-growth', 'inflation-cpi', 'unemployment-rate', 'us-10y', 'fed-funds', 'vix', 'co2-per-capita', 'life-expectancy', 'gdp-per-capita', 'population-growth'].filter((id) => inds.has(id) && pickSeries(id, 'world') || inds.has(id));
  const ids2 = ids.filter((id) => seriesOf(id).length).slice(0, 9);
  const lags = [-3, -2, -1, 0, 1, 2, 3]; const cell = 46, L = 130, T = 52, W = L + lags.length * cell + 30, H = T + ids2.length * cell + 28;
  let body = text(14, 20, '领先—滞后回声壁：同期/±3 年 Pearson r', 13, 'currentColor', 'start', 700);
  lags.forEach((lag, j) => { body += text(L + j * cell + cell / 2, T - 12, lag > 0 ? `+${lag}` : String(lag), 10.5, 'currentColor', 'middle', 600, 0.75); });
  body += text(L + 3 * cell + cell / 2, T - 28, '滞后年数（B 相对 A 平移）', 10, 'currentColor', 'middle', 400, 0.55);
  ids2.forEach((id, i) => {
    const name = short(get(id).shortZh || get(id).titleZh, 10); body += text(L - 8, T + i * cell + cell / 2 + 4, name, 10.5, 'currentColor', 'end', 500, 0.85);
    const a = annualMap(pickSeries(id, 'world'));
    lags.forEach((lag, j) => {
      // correlate A(t) with B(t+lag) where B is the column indicator (same matrix: row A vs col B shifted)
      const ma = a; const mb = annualMap(pickSeries(ids2[j], 'world')); const xs = [], ys = [];
      for (const y of ma.keys()) { const yk = String(Number(y) + lag); if (mb.has(yk)) { xs.push(ma.get(y)); ys.push(mb.get(yk)); } }
      const r = corr(xs, ys); const col = r == null ? 'currentColor' : r >= 0 ? `rgba(230,57,70,${(0.12 + Math.abs(r) * 0.8).toFixed(2)})` : `rgba(58,134,255,${(0.12 + Math.abs(r) * 0.8).toFixed(2)})`;
      body += rect(L + j * cell + 2, T + i * cell + 2, cell - 4, cell - 4, col, r == null ? 0.08 : 1, 5) + (r == null ? '' : text(L + j * cell + cell / 2, T + i * cell + cell / 2 + 4, r.toFixed(2), 10, Math.abs(r) > 0.55 ? '#fff' : 'currentColor', 'middle', 600, 0.95));
    });
  });
  addRoom({
    slug: 'echo-wall', titleZh: '经济回声壁', titleEn: 'Echo Wall', subtitleZh: '一个指标领先或滞后另一个多久？同步还是背离？', subtitleEn: 'Does one indicator lead or lag another—and by how long?',
    howZh: '行与列都是指标；第 k 列表示把列指标平移 k 年与行指标对齐后的相关系数。红=正相关，蓝=负相关，颜色越深 |r| 越大。', howEn: 'Rows/columns are indicators; column k shifts the column indicator by k years. Red positive, blue negative; deeper means larger |r|.',
    methodZh: '年度世界序列；lag∈[-3,3]；Pearson 相关；共同年份少于 5 不计算；探索性比较，存在多重检验风险。', methodEn: 'Annual World series; lags -3..3; Pearson; fewer than 5 common years left blank; exploratory multiple testing.',
    limitsZh: ['滞后相关不是领先因果；年度平均会掩盖月度领先关系；数据修订可能改变格子。'], limitsEn: ['Lag correlation is not causation; annual averaging hides monthly leads; revisions can change cells.'],
    tags: ['heatmap', 'leadlag', 'wow'], indicatorIds: [...new Set([...ids2])], variants: [{ key: 'default', labelZh: '领先滞后矩阵', labelEn: 'Lead-lag matrix', svg: svg(W, H, body, '领先滞后矩阵'), indicatorIds: ids2, captionZh: '9 个跨领域指标 × 7 个滞后窗口', captionEn: '9 cross-domain indicators × 7 lag windows' }]
  });
}

// ---------- 5 世界山脊 ----------
{
  const defs = [['gdp-growth', 'GDP 增速的年度分布', 'Distribution of annual GDP growth'], ['inflation-cpi', '通胀率的年度分布', 'Distribution of annual inflation']];
  const variants = [];
  for (const [id, zh, en] of defs) {
    const ss = seriesOf(id); if (!ss.length) continue;
    const keys = ['world', 'china', 'india', 'usa', 'eu'].filter((k) => ss.find((s) => s.key === k)); if (!keys.length) continue;
    const allVals = []; const data = keys.map((k) => { const m = annualMap(ss.find((s) => s.key === k)); const vals = [...m.entries()].filter(([y, v]) => y >= 1980 && y <= 2025).map(([, v]) => v); allVals.push(...vals); return { k, vals, name: ss.find((s) => s.key === k).nameZh }; });
    const lo = Math.min(...allVals), hi = Math.max(...allVals); const min = lo, max = hi; const W = 540, H = 300, L = 66, R = 16, T = 32, B = 28, pw = W - L - R, rowH = (H - T - B) / keys.length;
    let body = text(14, 20, `${zh}（1980–2025 年度值密度）`, 13, 'currentColor', 'start', 700);
    const xt = nice(min, max, 4); xt.forEach((tv) => { const x = L + ((tv - min) / (max - min || 1)) * pw; body += line(x, T, x, H - B, 'currentColor', 1, 0.1) + text(x, H - 10, f1(tv), 10, 'currentColor', 'middle', 400, 0.6); });
    data.forEach((d, idx) => {
      const bins = 24; const counts = new Array(bins).fill(0); for (const v of d.vals) { const b = Math.max(0, Math.min(bins - 1, Math.floor(((v - min) / (max - min || 1)) * bins))); counts[b]++; }
      const mx = Math.max(...counts, 1); const baseY = T + idx * rowH + rowH - 12; const col = ENTITY_COLORS[d.k] || PALETTE[idx % PALETTE.length];
      const pts = []; for (let b = 0; b < bins; b++) { const x = L + (b / (bins - 1)) * pw; const h = (counts[b] / mx) * (rowH * 0.58); pts.push([x, baseY - h]); }
      const dPath = `M ${L} ${baseY} L ${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ')} L ${L + pw} ${baseY} Z`;
      body += `<path d="${dPath}" fill="${col}" opacity="0.30"/><polyline points="${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="2"/>`;
      body += text(L - 8, baseY - 2, d.name, 10.5, 'currentColor', 'end', 600, 0.85);
      const sorted = [...d.vals].sort((a, b) => a - b); const med = sorted[Math.floor(sorted.length / 2)]; const mxPos = L + ((med - min) / (max - min || 1)) * pw; body += line(mxPos, baseY - rowH * 0.55, mxPos, baseY, col, 1.4, 0.85, '3 2') + text(mxPos + 4, baseY - rowH * 0.48, `中位 ${f1(med)}`, 9.5, col, 'start', 600, 0.9);
    });
    variants.push({ key: id, labelZh: zh, labelEn: en, svg: svg(W, H, body, zh), indicatorIds: [id], captionZh: `${keys.map((k) => ss.find((s) => s.key === k).nameZh).join(' / ')} 的年度值分布；虚线=中位数`, captionEn: `Annual distributions for ${keys.join(', ')}; dashed line = median` });
  }
  addRoom({
    slug: 'world-ridgeline', titleZh: '世界山脊', titleEn: 'World Ridgeline', subtitleZh: '同一个指标在不同经济体身上，是“双峰”“长尾”还是“趋同”？', subtitleEn: 'Are economies bimodal, long-tailed or converging on the same metric?',
    howZh: '每一道“山脊”是一个经济体 1980–2025 年度值的分布形状；峰越高表示该区间出现年份越多；虚线是中位数。', howEn: 'Each ridge is the distribution of annual values 1980–2025; higher peaks mean more years in that range; dashed line is the median.',
    methodZh: '年度原始值分箱（24 箱）后线性连接成密度轮廓；不估计概率密度、不外推。', methodEn: 'Annual raw values binned into 24 bins and connected as an outline; no density estimation or extrapolation.',
    limitsZh: ['年度值可能自相关；样本只有约 40 年，形状受极端年份影响；不同国家口径可能不同。'], limitsEn: ['Annual values are autocorrelated; about 40 years only; outliers and definition differences affect shape.'],
    tags: ['ridgeline', 'distribution', 'wow'], indicatorIds: [...new Set(variants.flatMap((v) => v.indicatorIds))], variants
  });
}

// ---------- 6 地球日历 ----------
{
  const variants = [];
  const defs = [['bis-cpi-china', '中国 CPI 同比的月份日历', 'China CPI YoY calendar'], ['bis-cpi-usa', '美国 CPI 同比的月份日历', 'US CPI YoY calendar']].filter(([id]) => inds.has(id));
  for (const [id, zh, en] of defs) {
    const pts = (pickSeries(id).points || []).filter((p) => Number.isFinite(Number(p[1]))); if (pts.length < 12) continue;
    const vals = pts.map((p) => Number(p[1])); const min = Math.min(...vals), max = Math.max(...vals); const byYM = new Map(pts.map(([d, v]) => [d, Number(v)])); const years = [...new Set(pts.map(([d]) => String(d).slice(0, 4)))].sort();
    const W = 560, H = 70 + years.length * 23 + 26, L = 52, T = 42, cw = (W - L - 18) / 12, ch = 17;
    let body = text(14, 20, `${zh}（${years[0]}–${years.at(-1)}）`, 13, 'currentColor', 'start', 700);
    for (let m = 1; m <= 12; m++) body += text(L + (m - 0.5) * cw, T - 9, `${m}月`, 9.5, 'currentColor', 'middle', 400, 0.65);
    years.forEach((y, yi) => {
      body += text(L - 8, T + yi * 23 + 12, y, 10, 'currentColor', 'end', 500, 0.7);
      for (let m = 1; m <= 12; m++) { const key = `${y}-${String(m).padStart(2, '0')}`; const v = byYM.get(key); const x = L + (m - 1) * cw + 2, cy = T + yi * 23; if (v == null) { body += rect(x, cy, cw - 4, ch, 'currentColor', 0.08, 3); continue; } const t = (v - min) / (max - min || 1); const col = t > 0.55 ? `rgba(230,57,70,${(0.28 + t * 0.65).toFixed(2)})` : `rgba(58,134,255,${(0.25 + (1 - t) * 0.6).toFixed(2)})`; body += `<rect x="${x}" y="${cy}" width="${cw - 4}" height="${ch}" rx="3" fill="${col}"><title>${key}: ${v.toFixed(2)}%</title></rect>` + text(x + (cw - 4) / 2, cy + 12, v.toFixed(1), 8.5, Math.abs(v) > 5 ? '#fff' : 'currentColor', 'middle', 600, 0.95); }
    });
    body += text(W - 16, H - 10, `色深 = |同比| 越高；红=高通胀区间，蓝=低/负区间 · ${min.toFixed(1)}%～${max.toFixed(1)}%`, 10, 'currentColor', 'end', 400, 0.6);
    variants.push({ key: id, labelZh: zh, labelEn: en, svg: svg(W, H, body, zh), indicatorIds: [id], captionZh: `${zh}：${years.length} 年 × 12 个月的月度热力日历`, captionEn: `${en}: ${years.length} years × 12 months monthly heat calendar` });
  }
  if (variants.length) addRoom({
    slug: 'earth-calendar', titleZh: '地球日历', titleEn: 'Earth Calendar', subtitleZh: '通胀、灾害、利率变化，在一年 12 个月里有没有“季节”？', subtitleEn: 'Do inflation, disasters or rate changes have a season across the 12 months?',
    howZh: '行=年份，列=月份，每格=该月值；颜色越深表示同比幅度越大。悬停看具体月份与数值。', howEn: 'Rows are years, columns months; each cell is that month’s value; deeper color means larger YoY magnitude.',
    methodZh: 'BIS 长期 CPI 月度同比序列直接映射年月；不插值、不年化。', methodEn: 'BIS long CPI monthly YoY mapped directly to year-month; no interpolation or annualisation.',
    limitsZh: ['BIS 整理序列可能滞后于国家统计局；季节性、基数效应与能源冲击会影响颜色，不等于因果。'], limitsEn: ['BIS compilation may lag national statistics; seasonality, base effects and energy shocks affect colors; not causal.'],
    tags: ['calendar', 'monthly', 'wow'], indicatorIds: [...new Set(variants.flatMap((v) => v.indicatorIds))], variants
  });
}

// ---------- 7 四象限世界观 ----------
{
  const defs = [
    ['inflation-cpi', 'gdp-growth', '通胀—增长：谁在黄金象限？', 'Inflation–growth: who is in the golden quadrant?', '通胀率（CPI 同比）', 'CPI inflation', 'GDP 增速', 'GDP growth'],
    ['gdp-per-capita', 'life-expectancy', '收入—寿命：钱能买多少年？', 'Income–life: how many years does money buy?', '人均 GDP（现价美元，对数）', 'GDP per capita (log)', '预期寿命（岁）', 'Life expectancy (years)'],
    ['government-debt-gdp', 'gdp-growth', '债务—增长：高债务一定低增长？', 'Debt–growth: is high debt always low growth?', '政府债务（% GDP）', 'Government debt (% GDP)', 'GDP 增速', 'GDP growth']
  ];
  const variants = [];
  for (const [xid, yid, zh, en, xzh, xen, yzh, yen] of defs) {
    if (!inds.has(xid) || !inds.has(yid)) continue;
    const keys = ['world', 'china', 'india', 'usa', 'eu'].filter((k) => pickSeries(xid, k) && pickSeries(yid, k));
    const pts = [];
    for (const k of keys) { const mx = annualMap(pickSeries(xid, k)), my = annualMap(pickSeries(yid, k)); const ys = [...mx.keys()].filter((y) => my.has(y) && y >= 1990 && y <= 2025).sort(); if (!ys.length) continue; const y = ys.at(-1); const x = mx.get(y), yv = my.get(y); if (Number.isFinite(x) && Number.isFinite(yv)) pts.push({ k, x, y: yv, year: y, name: pickSeries(xid, k).nameZh }); }
    if (pts.length < 3) continue;
    const useLog = xid === 'gdp-per-capita'; const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y); const xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), ymax = Math.max(...ys);
    const padX = (xmax - xmin) * 0.12 || 1, padY = (ymax - ymin) * 0.14 || 1; const xlo = xmin - padX, xhi = xmax + padX, ylo = ymin - padY, yhi = ymax + padY;
    const W = 560, H = 350, L = 58, R = 20, T = 34, B = 46, pw = W - L - R, ph = H - T - B;
    const xPos = (v) => useLog ? logScale(v, xlo, xhi, L, L + pw) : L + ((v - xlo) / (xhi - xlo || 1)) * pw; const yPos = (v) => T + ph - ((v - ylo) / (yhi - ylo || 1)) * ph;
    const medX = [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)], medY = [...ys].sort((a, b) => a - b)[Math.floor(ys.length / 2)];
    const xm = xPos(medX), ym = yPos(medY);
    let body = text(14, 20, `${zh}（最新共同年份）`, 13, 'currentColor', 'start', 700);
    body += rect(L, T, xm - L, ym - T, '#06d6a0', 0.08) + rect(xm, T, L + pw - xm, ym - T, '#3a86ff', 0.07) + rect(L, ym, xm - L, T + ph - ym, '#fb8500', 0.07) + rect(xm, ym, L + pw - xm, T + ph - ym, '#e63946', 0.07);
    body += line(xm, T, xm, T + ph, 'currentColor', 1.2, 0.35, '4 4') + line(L, ym, L + pw, ym, 'currentColor', 1.2, 0.35, '4 4');
    body += text(L + 8, T + 15, '高 Y · 低 X', 9.5, 'currentColor', 'start', 600, 0.55) + text(L + pw - 8, T + 15, '高 Y · 高 X', 9.5, 'currentColor', 'end', 600, 0.55) + text(L + 8, T + ph - 8, '低 Y · 低 X', 9.5, 'currentColor', 'start', 600, 0.55) + text(L + pw - 8, T + ph - 8, '低 Y · 高 X', 9.5, 'currentColor', 'end', 600, 0.55);
    const xt = nice(Math.log10(xlo), Math.log10(xhi), 4).map((v) => Math.pow(10, v)); (useLog ? xt : nice(xlo, xhi, 4)).forEach((tv) => { const x = xPos(tv); body += line(x, T, x, T + ph, 'currentColor', 1, 0.1) + text(x, T + ph + 18, f1(tv), 10, 'currentColor', 'middle', 400, 0.6); });
    nice(ylo, yhi, 4).forEach((tv) => { const y = yPos(tv); body += line(L, y, L + pw, y, 'currentColor', 1, 0.1) + text(L - 7, y + 4, f1(tv), 10, 'currentColor', 'end', 400, 0.6); });
    body += text(L + pw / 2, H - 8, xzh, 11, 'currentColor', 'middle', 600, 0.8) + `<text x="12" y="${T + ph / 2}" font-size="11" fill="currentColor" opacity="0.8" text-anchor="middle" transform="rotate(-90 12 ${T + ph / 2})">${esc(yzh)}</text>`;
    pts.forEach((p) => { const col = ENTITY_COLORS[p.k] || '#118ab2'; const cx = xPos(p.x), cy = yPos(p.y); body += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="7" fill="${col}" opacity="0.9" stroke="#fff" stroke-width="1.3"><title>${esc(p.name)} ${p.year}: ${f1(p.x)} / ${f1(p.y)}</title></circle>` + text(cx + 10, cy + 4, `${p.name} ${p.year}`, 10, 'currentColor', 'start', 600, 0.85); });
    variants.push({ key: `${xid}--${yid}`, labelZh: zh, labelEn: en, svg: svg(W, H, body, zh), indicatorIds: [xid, yid], captionZh: `${zh}：${pts.map((p) => `${p.name}(${p.year})`).join('、')}`, captionEn: `${en}: ${pts.map((p) => `${p.name} (${p.year})`).join(', ')}` });
  }
  addRoom({
    slug: 'four-world-map', titleZh: '四象限世界观', titleEn: 'Four-World Map', subtitleZh: '高增长 + 低通胀？高收入 + 高排放？各国落在哪个象限？', subtitleEn: 'High growth + low inflation? High income + high emissions? Which quadrant are countries in?',
    howZh: '横轴与纵轴是任意两个指标，虚线是按当前样本中位数划分的象限线；圆点颜色=经济体，标签=最新年份。', howEn: 'Two indicators on x/y; dashed lines mark sample medians; colors are economies; labels show latest year.',
    methodZh: '取 1990–2025 共同年份的最近一年；不剔除异常值；人均 GDP 用对数轴。', methodEn: 'Latest common year 1990–2025; no outlier removal; log x-axis for GDP per capita.',
    limitsZh: ['象限线随样本变化；小样本仅作直观定位，不构成政策或投资结论。'], limitsEn: ['Quadrant lines depend on sample; small sample is illustrative only, not policy or investment advice.'],
    tags: ['quadrant', 'scatter', 'wow'], indicatorIds: [...new Set(variants.flatMap((v) => v.indicatorIds))], variants
  });
}

// ---------- 8 时间螺旋 ----------
{
  const variants = [];
  for (const [key, zh, en] of [['china', '中国', 'China'], ['usa', '美国', 'United States'], ['world', '世界', 'World']]) {
    const id = 'gdp-per-capita'; const s = seriesOf(id).find((x) => x.key === key); if (!s) continue; const m = annualMap(s); const years = [...m.keys()].filter((y) => y >= 1960 && y <= 2025).sort(); if (years.length < 20) continue;
    const vals = years.map((y) => m.get(y)); const min = Math.min(...vals), max = Math.max(...vals); const W = 520, H = 440, cx = W / 2, cy = H / 2 + 8, Rmax = 178, Rmin = 34, turns = 4.2;
    let body = text(14, 20, `${zh}人均 GDP 的时间螺旋（1960–2025）`, 13, 'currentColor', 'start', 700);
    const pts = years.map((y, i) => { const t = i / (years.length - 1); const ang = -Math.PI / 2 + t * Math.PI * 2 * turns; const r = Rmin + (Math.log10(Math.max(m.get(y), 1)) - Math.log10(Math.max(min, 1))) / Math.max(Math.log10(max) - Math.log10(min), 0.001) * (Rmax - Rmin); return { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r, yr: y, v: m.get(y), ang, r }; });
    for (let q = 0; q <= 4; q++) { const r = Rmin + q / 4 * (Rmax - Rmin); body += `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="none" stroke="currentColor" stroke-width="1" opacity="0.09"/>`; }
    body += `<polyline fill="none" stroke="${ENTITY_COLORS[key] || PALETTE[0]}" stroke-width="2.4" opacity="0.9" points="${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}"/>`;
    pts.forEach((p, i) => { if (i % 5 === 0 || i === pts.length - 1) { body += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="${ENTITY_COLORS[key] || PALETTE[0]}"><title>${p.yr}: ${f1(p.v)}</title></circle>`; if (Number(p.yr) % 10 === 0 || i === pts.length - 1) { const lx = cx + Math.cos(p.ang) * (p.r + 16), ly = cy + Math.sin(p.ang) * (p.r + 16); body += text(lx.toFixed(1), (ly + 4).toFixed(1), String(p.yr), 9.5, 'currentColor', 'middle', 500, 0.7); } } });
    body += text(cx, cy + 4, `${f1(vals.at(-1))}`, 20, 'currentColor', 'middle', 800, 0.85) + text(cx, cy + 20, `最新 ${years.at(-1)}`, 10, 'currentColor', 'middle', 400, 0.55);
    body += text(14, H - 12, '半径 = 人均 GDP 对数刻度；绕圈 = 时间从 1960 顺时针推进', 10, 'currentColor', 'start', 400, 0.55);
    variants.push({ key, labelZh: zh, labelEn: en, svg: svg(W, H, body, `${zh}人均 GDP 时间螺旋`), indicatorIds: [id], captionZh: `${zh} 1960–2025：每 5 年一个点，半径表示人均 GDP（对数）`, captionEn: `${en} 1960–2025: dot every 5 years, radius log GDP per capita` });
  }
  addRoom({
    slug: 'time-spiral', titleZh: '时间螺旋', titleEn: 'Time Spiral', subtitleZh: '1960–2025 的长历史，除了折线还能“一眼看完”吗？', subtitleEn: 'Can a 1960–2025 history be read at a glance without a line chart?',
    howZh: '时间从 1960 年起按顺时针螺旋向外推进，每一圈约 15 年；半径=人均 GDP 的对数刻度；圆点每 5 年一个，悬停看年份和值。', howEn: 'Time spirals clockwise outward from 1960, about 15 years per turn; radius is log GDP per capita; dots every 5 years; hover for values.',
    methodZh: '原始年度人均 GDP（现价美元）；半径用 log10 映射，仅影响视觉间距。', methodEn: 'Raw annual GDP per capita (current USD); log10 radius affects spacing only.',
    limitsZh: ['现价美元受汇率和通胀影响；螺旋图适合看长期方向，不适合精确读数。'], limitsEn: ['Current USD is affected by exchange rates and inflation; spiral is for long-run shape, not exact reading.'],
    tags: ['spiral', 'long-history', 'wow'], indicatorIds: ['gdp-per-capita'], variants
  });
}

// ---------- 9 冠军更替赛 ----------
{
  const variants = []; const id = 'population-total';
  for (const year of ['1990', '2005', '2024']) {
    const keys = ['world', 'china', 'india', 'usa', 'eu'].filter((k) => annualMap(pickSeries(id, k)).has(year));
    const rows = keys.map((k) => ({ k, name: pickSeries(id, k).nameZh, v: annualMap(pickSeries(id, k)).get(year) })).sort((a, b) => b.v - a.v);
    const max = Math.max(...rows.map((r) => r.v)); const W = 520, H = 260, L = 70, T = 36, pw = W - L - 70;
    let body = text(14, 20, `${year} 年人口规模排行（单位：千人）`, 13, 'currentColor', 'start', 700);
    rows.forEach((r, i) => { const y = T + i * 34; const w = Math.max(4, (r.v / max) * pw); const col = ENTITY_COLORS[r.k] || PALETTE[i]; body += text(L - 8, y + 15, r.name, 11, 'currentColor', 'end', 600, 0.85) + rect(L, y, w, 20, col, 0.9, 5) + text(L + w + 8, y + 15, f1(r.v), 10.5, 'currentColor', 'start', 600, 0.8); });
    variants.push({ key: `year-${year}`, labelZh: `${year} 年排行`, labelEn: `${year} ranking`, svg: svg(W, H, body, `${year} 人口排行`), indicatorIds: [id], captionZh: `${year} 年：${rows.map((r) => `${r.name} ${f1(r.v)}`).join(' > ')}`, captionEn: `${year}: ${rows.map((r) => `${r.name} ${f1(r.v)}`).join(' > ')}` });
  }
  addRoom({
    slug: 'record-chasers', titleZh: '冠军更替赛', titleEn: 'Record Chasers', subtitleZh: '排行榜上谁长期第一、谁突然崛起？时间让排名发生什么？', subtitleEn: 'Who stays on top and who surges over time?',
    howZh: '每个年份一张横向条形排行卡，按人口规模从大到小排序；条形长度相对当年最大值；并排看 1990 / 2005 / 2024 的变化。', howEn: 'A horizontal ranking card per year sorted by population; bars scaled to that year’s maximum; compare 1990 / 2005 / 2024.',
    methodZh: '取 WDI 人口总量原始年度值；直接按年显示，不插值。', methodEn: 'Raw annual WDI population; shown by year, no interpolation.',
    limitsZh: ['人口口径与估计修订会影响排名；仅展示五个主要经济体，不代表全部国家。'], limitsEn: ['Population definitions and revisions affect ranks; only five major economies shown, not all countries.'],
    tags: ['race', 'bar', 'ranking'], indicatorIds: [id], variants
  });
}

// ---------- 10 国家对决卡 ----------
{
  const dims = ['gdp-per-capita', 'life-expectancy', 'internet-users', 'co2-per-capita', 'energy-use-per-capita', 'patent-applications', 'government-debt-gdp', 'urbanization'];
  const variants = [];
  for (const [a, b, zh, en] of [['china', 'usa', '中国 vs 美国', 'China vs United States'], ['china', 'india', '中国 vs 印度', 'China vs India'], ['usa', 'eu', '美国 vs 欧盟', 'United States vs European Union']]) {
    const axis = []; for (const id of dims) { const sa = pickSeries(id, a), sb = pickSeries(id, b); if (!sa || !sb) continue; const la = latest(id, a), lb = latest(id, b); if (!la || !lb) continue; const all = ['world', 'china', 'india', 'usa', 'eu'].map((k) => latest(id, k)?.value).filter((v) => Number.isFinite(v)); const mn = Math.min(...all), mx = Math.max(...all); const norm = (v) => mx === mn ? 50 : ((v - mn) / (mx - mn)) * 100; axis.push({ id, name: get(id).shortZh || get(id).titleZh, a: la, b: lb, na: norm(la.value), nb: norm(lb.value) }); }
    if (axis.length < 5) continue;
    const W = 560, H = 320, L = 42, R = 26, T = 48, B = 44, pw = W - L - R, ph = H - T - B;
    let body = text(14, 20, `${zh}：8 个维度的平行对照（归一化 0–100）`, 13, 'currentColor', 'start', 700);
    axis.forEach((d, i) => { const x = L + (i / (axis.length - 1)) * pw; body += line(x, T, x, T + ph, 'currentColor', 1, 0.18) + text(x, T + ph + 22, short(d.name, 6), 9.5, 'currentColor', 'middle', 500, 0.7) + text(x, T - 10, short(d.name, 8), 9, 'currentColor', 'middle', 400, 0.55); });
    const path = (field, col) => axis.map((d, i) => { const x = L + (i / (axis.length - 1)) * pw; const y = T + ph - (d[field] / 100) * ph; return `${x.toFixed(1)},${y.toFixed(1)}`; }).join(' ');
    body += `<polyline fill="none" stroke="#e63946" stroke-width="2.6" points="${path('na')}"/>` + `<polyline fill="none" stroke="#3a86ff" stroke-width="2.6" stroke-dasharray="6 3" points="${path('nb')}"/>`;
    axis.forEach((d, i) => { const x = L + (i / (axis.length - 1)) * pw; for (const [f, col] of [['na', '#e63946'], ['nb', '#3a86ff']]) { const y = T + ph - (d[f] / 100) * ph; body += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="${col}"><title>${esc(d.name)} ${f === 'na' ? (pickSeries(d.id, a)?.nameZh || a) : (pickSeries(d.id, b)?.nameZh || b)} ${f1(d[f === 'na' ? 'a' : 'b'].value)} (${d[f === 'na' ? 'a' : 'b'].year})</title></circle>`; } });
    body += rect(16, H - 22, 18, 3, '#e63946') + text(40, H - 18, `${zh.split(' vs ')[0]} ${get(axis[0].id).series.find((s) => s.key === a)?.nameZh || ''}`, 10, 'currentColor', 'start', 500, 0.75) + rect(W - 184, H - 22, 18, 3, '#3a86ff') + text(W - 160, H - 18, `${zh.split(' vs ')[1]}`, 10, 'currentColor', 'start', 500, 0.75);
    variants.push({ key: `${a}--${b}`, labelZh: zh, labelEn: en, svg: svg(W, H, body, zh), indicatorIds: axis.map((d) => d.id), captionZh: `${zh}：${axis.map((d) => `${short(d.name, 5)} ${f1(d.a.value)} / ${f1(d.b.value)}`).join('；')}`, captionEn: `${zh}: ${axis.map((d) => `${short(d.name, 5)} ${f1(d.a.value)} / ${f1(d.b.value)}`).join('; ')}` });
  }
  addRoom({
    slug: 'country-duel', titleZh: '国家对决卡', titleEn: 'Country Duel', subtitleZh: '任意两个国家，在 8 个维度上谁更强？哪里出现反超？', subtitleEn: 'Two countries across eight dimensions—who leads and where?',
    howZh: '每条竖线是一个指标；两个经济体按五个主要经济体中的最小—最大值归一化到 0–100，连成折线；悬停圆点看原始值与年份。', howEn: 'Each vertical axis is an indicator normalised 0–100 across five major economies; hover dots for raw values and years.',
    methodZh: '取每个指标最新可用年份；归一化仅用于图形对比，原始值在悬停和下方说明中保留。', methodEn: 'Latest available year per indicator; normalisation is visual only; raw values remain in tooltips/captions.',
    limitsZh: ['不同指标年份可能不同；0–100 是相对排位而非绝对好坏；不作优劣判断。'], limitsEn: ['Indicator years may differ; 0–100 is relative position, not absolute goodness; no ranking judgement.'],
    tags: ['duel', 'parallel', 'wow'], indicatorIds: [...new Set(variants.flatMap((v) => v.indicatorIds))], variants
  });
}

// ---------- 11 世界调色盘 ----------
{
  const ids = ['agriculture-value-added', 'industry-value-added', 'services-value-added']; const cols = ['#2a9d8f', '#f4a261', '#3a86ff']; const keys = ['world', 'china', 'india', 'usa', 'eu'];
  const data = []; for (const k of keys) { const vals = ids.map((id) => latest(id, k)); if (vals.some((v) => !v)) continue; const vals2 = vals.map((v) => v.value); const year = Math.min(...vals.map((v) => Number(v.year) || 0)); data.push({ k, name: pickSeries('services-value-added', k)?.nameZh || k, vals: vals2, year: vals[2].year }); }
  if (data.length) {
    const W = 560, H = 280, L = 70, R = 18, T = 32, rowH = 40, pw = W - L - R;
    let body = text(14, 20, '产业结构调色盘：农业 / 工业 / 服务业占 GDP 比重', 13, 'currentColor', 'start', 700);
    data.forEach((d, i) => { const sum = d.vals.reduce((a, b) => a + b, 0) || 1; const y = T + i * rowH + 8; body += text(L - 8, y + 18, d.name, 11, 'currentColor', 'end', 600, 0.85); let x = L; d.vals.forEach((v, j) => { const w = (v / sum) * pw; body += `<rect x="${x.toFixed(1)}" y="${y}" width="${Math.max(w, 1).toFixed(1)}" height="24" fill="${cols[j]}"><title>${esc(d.name)} ${get(ids[j]).shortZh}: ${v.toFixed(1)}%</title></rect>`; if (w > 34) body += text(x + w / 2, y + 16, `${v.toFixed(0)}%`, 10, '#fff', 'middle', 700, 0.95); x += w; }); });
    [['农业', '#2a9d8f'], ['工业', '#f4a261'], ['服务业', '#3a86ff']].forEach(([n, c], i) => { body += rect(18 + i * 100, H - 20, 12, 12, c, 1, 2) + text(36 + i * 100, H - 10, n, 10.5, 'currentColor', 'start', 500, 0.75); });
    addRoom({
      slug: 'world-palette', titleZh: '世界调色盘', titleEn: 'World Palette', subtitleZh: '各国的能源、产业与贸易结构，长成什么颜色？', subtitleEn: 'What colours do economies’ industry, energy and trade structures make?',
      howZh: '每一行是一个经济体，色带长度=农业/工业/服务业占 GDP 比重；悬停看具体百分比；年份取各指标最新可用年份。', howEn: 'Each row is an economy; segment lengths are agriculture/industry/services shares of GDP; hover for values.',
      methodZh: 'WDI 增加值占 GDP 原始百分比；各行内部按三项之和归一化显示。', methodEn: 'Raw WDI value-added shares; normalised within each row to three shares shown.',
      limitsZh: ['三项之和可能因口径不完全等于 100；年份可能略有差异；不是产业结构优劣评价。'], limitsEn: ['Shares may not sum exactly to 100 due to definitions; years may differ; not a judgement of quality.'],
      tags: ['palette', 'composition', 'wow'], indicatorIds: ids, variants: [{ key: 'default', labelZh: '产业结构', labelEn: 'Industry structure', svg: svg(W, H, body, '世界调色盘'), indicatorIds: ids, captionZh: '五个主要经济体的产业结构色带', captionEn: 'Industry structure colour bands for five major economies' }]
    });
  }
}

// ---------- 12 反例博物馆 ----------
{
  const cur = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'curiosities.json'), 'utf8')).curiosities || [];
  const chosen = cur.filter((c) => c.correlation != null && Math.abs(c.correlation) <= 0.35 && c.commonYears >= 10).slice(0, 6);
  if (chosen.length) {
    const W = 580, H = 420, cols = 2, rows = 3, cw = W / cols, ch = H / rows;
    let body = text(14, 20, '反例博物馆：相关很弱，但故事经常被讲成“必然”', 13, 'currentColor', 'start', 700);
    chosen.forEach((c, i) => {
      const ox = (i % cols) * cw + 12, oy = Math.floor(i / cols) * ch + 32; const w = cw - 24, h = ch - 38;
      body += `<rect x="${ox}" y="${oy}" width="${w}" height="${h}" rx="10" fill="currentColor" opacity="0.04"/>` + text(ox + 10, oy + 18, short(c.titleZh, 19), 11.5, 'currentColor', 'start', 700, 0.9) + text(ox + 10, oy + 34, `r = ${c.correlation} · 共同年份 ${c.commonYears} · ${c.period}`, 9.5, 'currentColor', 'start', 400, 0.6);
      const { a, b, years } = aligned(c.indicatorA, c.indicatorB); const n = Math.min(a.length, 40); const aa = a.slice(-n), bb = b.slice(-n); if (aa.length < 3) return;
      const draw = (arr, col, yBase) => { const mn = Math.min(...arr), mx = Math.max(...arr); const pts = arr.map((v, j) => `${(ox + 10 + (j / Math.max(arr.length - 1, 1)) * (w - 20)).toFixed(1)},${(yBase - ((v - mn) / (mx - mn || 1)) * (h * 0.24)).toFixed(1)}`).join(' '); return `<polyline fill="none" stroke="${col}" stroke-width="2" points="${pts}"/>`; };
      body += draw(aa, '#e63946', oy + h - 26) + draw(bb, '#3a86ff', oy + h - 8) + text(ox + 10, oy + h - 4, `A ${short(get(c.indicatorA)?.shortZh || c.indicatorA, 12)} / B ${short(get(c.indicatorB)?.shortZh || c.indicatorB, 12)}`, 8.5, 'currentColor', 'start', 400, 0.52);
    });
    addRoom({
      slug: 'counterexample-museum', titleZh: '反例博物馆', titleEn: 'Counterexample Museum', subtitleZh: '哪些“看起来很稳的规律”，其实只是共同趋势或巧合？', subtitleEn: 'Which tidy stories are just common trends or coincidence?',
      howZh: '每张小图把两个指标各自归一化到自身区间后叠放（只比形状，不比绝对值）；r 为同期 Pearson 相关；挑 |r|≤0.35 的反例。', howEn: 'Each mini chart normalises both indicators to their own range to compare shape only; r is contemporaneous Pearson; selected |r|≤0.35.',
      methodZh: '年度均值对齐；每组独立归一化；探索性、非因果。', methodEn: 'Annual averages aligned; independent min-max per series; exploratory, not causal.',
      limitsZh: ['弱相关不代表无关，强相关也不代表因果；共同趋势与滞后关系仍可能存在。'], limitsEn: ['Weak correlation is not independence; strong correlation is not causation; trends and lags may remain.'],
      tags: ['counterexample', 'small-multiples', 'wow'], indicatorIds: chosen.flatMap((c) => [c.indicatorA, c.indicatorB]), variants: [{ key: 'default', labelZh: '六个反例', labelEn: 'Six counterexamples', svg: svg(W, H, body, '反例博物馆'), indicatorIds: chosen.flatMap((c) => [c.indicatorA, c.indicatorB]), captionZh: chosen.map((c) => `${c.titleZh}（r=${c.correlation}）`).join('；'), captionEn: chosen.map((c) => `${c.titleEn} (r=${c.correlation})`).join('; ') }]
    });
  }
}

// ---------- 13 数据织锦 ----------
{
  const ids = ['gdp-per-capita', 'life-expectancy', 'co2-per-capita', 'urbanization', 'internet-users', 'electricity-access', 'inflation-cpi', 'unemployment-rate', 'renewable-energy', 'clean-water'].filter((id) => inds.has(id));
  const keys = ['world', 'china', 'india', 'usa', 'eu'].filter((k) => ids.some((id) => latest(id, k)));
  const W = 600, H = 320, L = 76, T = 50, cw = (W - L - 16) / ids.length, ch = 34;
  let body = text(14, 20, '数据织锦：五个经济体的十维“数据指纹”（列内分位 0–100）', 13, 'currentColor', 'start', 700);
  ids.forEach((id, j) => { const name = short(get(id).shortZh || get(id).titleZh, 6); body += `<text x="${(L + j * cw + cw / 2).toFixed(1)}" y="${T - 10}" font-size="9.5" fill="currentColor" text-anchor="middle" opacity="0.7">${esc(name)}</text>`; });
  const matrix = [];
  for (const id of ids) { const vals = keys.map((k) => latest(id, k)?.value).map((v) => Number(v)); const sorted = [...vals].sort((a, b) => a - b); matrix.push(vals.map((v) => { if (!Number.isFinite(v)) return null; const below = sorted.filter((x) => x < v).length; return sorted.length <= 1 ? 50 : (below / (sorted.length - 1)) * 100; })); }
  keys.forEach((k, i) => { body += text(L - 8, T + i * ch + ch / 2 + 4, pickSeries(ids[0], k)?.nameZh || k, 10.5, 'currentColor', 'end', 600, 0.85); ids.forEach((id, j) => { const p = matrix[j][i]; const x = L + j * cw + 2, y = T + i * ch + 2; const heat = p == null ? 0.08 : 0.18 + p / 100 * 0.72; body += rect(x, y, cw - 4, ch - 4, '#e63946', heat, 4) + (p == null ? '' : text(x + (cw - 4) / 2, y + ch / 2 + 3, `${Math.round(p)}`, 9.5, p > 45 ? '#fff' : 'currentColor', 'middle', 600, 0.95)); }); });
  body += text(14, H - 12, '每列按五个经济体内部排序转成 0–100 分位；颜色越深位次越高；仅用于看形状，不是绝对水平', 10, 'currentColor', 'start', 400, 0.55);
  addRoom({
    slug: 'data-tapestry', titleZh: '数据织锦', titleEn: 'Data Tapestry', subtitleZh: '把国家 × 十个指标的颜色矩阵摊开，每个经济体的“数据指纹”长什么样？', subtitleEn: 'Unfolding a country × indicator matrix—what does each economy’s data fingerprint look like?',
    howZh: '行=经济体，列=指标；每列按五个经济体内部排序转成 0–100 分位；颜色越深位次越高。悬停看分位值；绝对值见各指标页。', howEn: 'Rows economies, columns indicators; within-column percentile 0–100; darker higher; hover for percentile, exact values on data pages.',
    methodZh: '每个指标取最新可用年份；列内排序分位；不做跨指标单位比较。', methodEn: 'Latest available year per indicator; within-column percentile; no cross-unit comparison.',
    limitsZh: ['分位只反映五个经济体之间的相对位置；年份不同会影响颜色；样本很小。'], limitsEn: ['Percentiles reflect relative positions among five economies only; differing years affect colours; small sample.'],
    tags: ['heatmap', 'fingerprint', 'wow'], indicatorIds: ids, variants: [{ key: 'default', labelZh: '数据织锦', labelEn: 'Data tapestry', svg: svg(W, H, body, '数据织锦'), indicatorIds: ids, captionZh: '5 个经济体 × 10 个指标的最新分位热力矩阵', captionEn: '5 economies × 10 indicators latest percentile heat matrix' }]
  });
}

// ---------- 14 断点雷达 ----------
{
  const defs = [['gdp-growth', 'china', '中国 GDP 增速', 'China GDP growth'], ['co2-per-capita', 'world', '世界人均 CO₂', 'World CO₂ per capita']];
  const W = 560, H = 330, cols = 2, cw = W / cols, ph = 220, T = 46;
  let body = text(14, 20, '断点雷达：哪里发生了结构性拐点？（滚动均值差最大的年份）', 13, 'currentColor', 'start', 700);
  const notes = [];
  defs.forEach(([id, key, zh, en], idx) => {
    const s = pickSeries(id, key); if (!s) return; const m = annualMap(s); const years = [...m.keys()].filter((y) => y >= 1980 && y <= 2025).sort(); const vals = years.map((y) => m.get(y)); if (vals.length < 12) return;
    let best = { y: null, diff: 0 }; for (let i = 3; i <= vals.length - 4; i++) { const before = vals.slice(Math.max(0, i - 4), i), after = vals.slice(i, Math.min(vals.length, i + 4)); const diff = Math.abs(after.reduce((a, b) => a + b, 0) / after.length - before.reduce((a, b) => a + b, 0) / before.length); if (diff > best.diff) best = { y: years[i], diff, i }; }
    const ox = idx * cw + 16, oy = T, pw = cw - 32, h = ph; const min = Math.min(...vals), max = Math.max(...vals); const x = (i) => ox + (i / (vals.length - 1)) * pw, y = (v) => oy + h - ((v - min) / (max - min || 1)) * h;
    body += text(ox, 34, `${zh}（${years[0]}–${years.at(-1)}）`, 11.5, 'currentColor', 'start', 700, 0.85);
    let d = ''; vals.forEach((v, i) => { d += `${i ? 'L' : 'M'} ${x(i).toFixed(1)} ${y(v).toFixed(1)} `; }); body += `<path d="${d}" fill="none" stroke="${ENTITY_COLORS[key] || PALETTE[idx]}" stroke-width="2.2"/>`;
    if (best.i != null) { const bx = x(best.i); body += line(bx, oy, bx, oy + h, '#e63946', 1.6, 0.8, '4 3') + text(bx + 4, oy + 12, `断点 ${best.y}`, 10, '#e63946', 'start', 700); notes.push(`${zh}: ${best.y}（前后 4 年均值差 ${best.diff.toFixed(2)}）`); }
    body += line(ox, oy + h, ox + pw, oy + h, 'currentColor', 1, 0.25) + text(ox, oy + h + 18, years[0], 9, 'currentColor', 'start', 400, 0.55) + text(ox + pw, oy + h + 18, years.at(-1), 9, 'currentColor', 'end', 400, 0.55);
  });
  body += text(14, H - 16, '断点为滚动 4 年 vs 4 年均值差最大处；仅提示候选结构变化，不判断原因', 10, 'currentColor', 'start', 400, 0.55);
  addRoom({
    slug: 'breakpoints', titleZh: '断点雷达', titleEn: 'Breakpoints', subtitleZh: '哪些年份发生了结构性拐点？是真变化还是口径修订？', subtitleEn: 'Which years mark structural breaks—real change or definition revision?',
    howZh: '曲线是年度序列；红色虚线是该序列“前 4 年 vs 后 4 年均值差”最大的年份，仅作候选断点提示。', howEn: 'Annual series; red dashed line marks the year with largest difference between prior 4-year and next 4-year means.',
    methodZh: '简单滚动均值差断点检测；不做统计检验；不剔除异常年份。', methodEn: 'Simple rolling-mean-shift break heuristic; no statistical test; outliers retained.',
    limitsZh: ['断点不等于因果或政策效果；口径修订、危机与趋势变化都会触发；需结合历史与原始来源核对。'], limitsEn: ['Breaks are not causal or policy effects; revisions, crises and trends trigger them; check history and original sources.'],
    tags: ['breakpoints', 'time', 'wow'], indicatorIds: defs.map((d) => d[0]), variants: [{ key: 'default', labelZh: '断点雷达', labelEn: 'Breakpoint radar', svg: svg(W, H, body, '断点雷达'), indicatorIds: defs.map((d) => d[0]), captionZh: notes.join('；'), captionEn: notes.join('; ') }]
  });
}

// ---------- 15 三元世界 ----------
{
  const ids = ['agriculture-value-added', 'industry-value-added', 'services-value-added']; const keys = ['world', 'china', 'india', 'usa', 'eu'];
  const W = 560, H = 420, cx = W / 2, cy = 40, side = 300, h = Math.sqrt(3) / 2 * side;
  const top = { x: cx, y: cy }, left = { x: cx - side / 2, y: cy + h }, right = { x: cx + side / 2, y: cy + h };
  const point = (a, b, c) => { const s = a + b + c || 1; const pa = a / s, pb = b / s, pc = c / s; return { x: pa * right.x + pb * top.x + pc * left.x, y: pa * right.y + pb * top.y + pc * left.y }; };
  let body = text(14, 20, '三元世界：农业 / 工业 / 服务业占比（2000–2024 年路径）', 13, 'currentColor', 'start', 700);
  body += `<polygon points="${top.x},${top.y} ${left.x},${left.y} ${right.x},${right.y}" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.35"/>`;
  for (let g = 1; g <= 3; g++) { const t = g / 4; const p1 = { x: top.x + (left.x - top.x) * t, y: top.y + (left.y - top.y) * t }, p2 = { x: top.x + (right.x - top.x) * t, y: top.y + (right.y - top.y) * t }, p3 = { x: left.x + (right.x - left.x) * t, y: left.y + (right.y - left.y) * t }; body += `<polygon points="${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y}" fill="none" stroke="currentColor" stroke-width="1" opacity="0.1"/>`; }
  body += text(top.x, top.y - 8, '工业', 10.5, 'currentColor', 'middle', 600, 0.8) + text(left.x - 8, left.y + 18, '农业', 10.5, 'currentColor', 'middle', 600, 0.8) + text(right.x + 8, right.y + 18, '服务业', 10.5, 'currentColor', 'middle', 600, 0.8);
  const seriesPaths = [];
  keys.forEach((k) => { const ms = ids.map((id) => annualMap(pickSeries(id, k))); const years = [...ms[0].keys()].filter((y) => ms[1].has(y) && ms[2].has(y) && y >= 2000 && y <= 2024).sort(); if (years.length < 3) return; const pts = years.map((y) => { const p = point(ms[0].get(y), ms[1].get(y), ms[2].get(y)); return { ...p, yr: y }; }); const col = ENTITY_COLORS[k] || PALETTE[0]; body += `<polyline fill="none" stroke="${col}" stroke-width="1.8" opacity="0.75" points="${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}"/>` + pts.map((p, i) => i % 5 === 0 ? `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="${col}"><title>${pickSeries(ids[0], k).nameZh} ${p.yr}</title></circle>` : '').join(''); seriesPaths.push(`${pickSeries(ids[0], k).nameZh}(${years[0]}–${years.at(-1)})`); });
  body += text(14, H - 16, `路径：${seriesPaths.join('、')}；点每 5 年一个；越靠下=农业份额越高`, 10, 'currentColor', 'start', 400, 0.55);
  addRoom({
    slug: 'three-way-world', titleZh: '三元世界', titleEn: 'Three-Way World', subtitleZh: '农业、工业、服务业三者比例，如何随发展路径改变？', subtitleEn: 'How do agriculture, industry and services shares evolve along development paths?',
    howZh: '三角形三个顶点=三个产业占 GDP 的 100%；点在三角形中的位置由三项比例决定；每 5 年一个点，同色连线是同一经济体。', howEn: 'Triangle corners are 100% of three sectors; position determined by shares; dot every 5 years; line connects one economy.',
    methodZh: '三项 WDI 增加值占 GDP 原始比例按总和归一化后做三元坐标；仅展示 2000–2024 有共同年份的经济体。', methodEn: 'Three WDI value-added shares normalised to sum 1 and plotted in ternary coordinates; economies with common years 2000–2024.',
    limitsZh: ['三角形不能解释为分子分母严格加总 100%；小样本与口径差异会影响位置。'], limitsEn: ['Shares may not sum exactly to 100; small sample and definition differences affect positions.'],
    tags: ['ternary', 'structure', 'wow'], indicatorIds: ids, variants: [{ key: 'default', labelZh: '三元世界', labelEn: 'Three-way world', svg: svg(W, H, body, '三元世界'), indicatorIds: ids, captionZh: '五个经济体 2000–2024 产业结构轨迹', captionEn: 'Five economies’ 2000–2024 structural paths' }]
  });
}

// ---------- 16 时间胶囊 ----------
{
  const ids = ['gdp-per-capita', 'life-expectancy', 'co2-per-capita', 'urbanization', 'internet-users', 'electricity-access', 'inflation-cpi', 'unemployment-rate', 'renewable-energy', 'forest-area', 'clean-water', 'population-total'].filter((id) => inds.has(id));
  const W = 620, H = 420, cols = 4, rows = 3, cw = (W - 24) / cols, ch = (H - 46) / rows;
  let body = text(14, 20, '时间胶囊：最新一年的 12 个世界数据切片', 13, 'currentColor', 'start', 700);
  ids.forEach((id, i) => {
    const ox = 12 + (i % cols) * cw, oy = 32 + Math.floor(i / cols) * ch; const l = latest(id, 'world') || latest(id); const s = l?.s; const pts = (s?.points || []).map((p) => Number(p[1])).filter((v) => Number.isFinite(v)).slice(-12); const w = cw - 12, h = ch - 10;
    body += `<rect x="${ox}" y="${oy}" width="${w}" height="${h}" rx="9" fill="currentColor" opacity="0.045"/>` + text(ox + 9, oy + 17, short(get(id).shortZh || get(id).titleZh, 8), 10.5, 'currentColor', 'start', 650, 0.85);
    if (l) { body += text(ox + 9, oy + 42, f1(l.value), 20, PALETTE[i % PALETTE.length], 'start', 800) + text(ox + 9, oy + 56, `${l.year} · ${short(get(id).unitZh || '', 8)}`, 8.5, 'currentColor', 'start', 400, 0.58); }
    if (pts.length >= 3) { const mn = Math.min(...pts), mx = Math.max(...pts); const p = pts.map((v, j) => `${(ox + 9 + (j / (pts.length - 1)) * (w - 18)).toFixed(1)},${(oy + h - 12 - ((v - mn) / (mx - mn || 1)) * 26).toFixed(1)}`).join(' '); body += `<polyline fill="none" stroke="${PALETTE[i % PALETTE.length]}" stroke-width="1.8" points="${p}"/>`; }
    body += `<title>${esc(get(id).titleZh)}</title>`;
  });
  addRoom({
    slug: 'year-capsule', titleZh: '时间胶囊', titleEn: 'Year Capsule', subtitleZh: '任选最新一年，把 12 个世界关键数据装进一张“全家福”。', subtitleEn: 'Twelve world indicators in one latest-year capsule poster.',
    howZh: '每格一个指标：大数字=世界序列最新值，右侧/下方迷你折线=最近 12 个观察值走向；颜色区分指标。', howEn: 'Each tile is one indicator: large number = latest World value; mini sparkline = last 12 observations; colour distinguishes indicators.',
    methodZh: '世界序列最新值；迷你折线取最近 12 个有效观察值；指标单位与年份见格子内。', methodEn: 'Latest World series value; sparkline last 12 valid observations; units and year shown in tile.',
    limitsZh: ['各指标最新年份可能不同；迷你折线仅示走向，不表示预测；详细定义见指标页。'], limitsEn: ['Latest years may differ across indicators; sparklines show direction only, not forecasts; see data pages for definitions.'],
    tags: ['poster', 'capsule', 'wow'], indicatorIds: ids, variants: [{ key: 'default', labelZh: '最新世界切片', labelEn: 'Latest world capsule', svg: svg(W, H, body, '时间胶囊'), indicatorIds: ids, captionZh: '12 指标最新值 + 迷你趋势', captionEn: '12 latest values with mini sparklines' }]
  });
}

// write outputs
const generatedAt = new Date().toISOString();
const payload = { schema: 'rooms/v1', generatedAt, count: rooms.length, rooms };
fs.writeFileSync(path.join(ROOT, 'data', 'rooms.json'), JSON.stringify(payload, null, 2) + '\n', 'utf8');
const coreCharts = path.resolve(ROOT, '..', '..', 'core', 'src', 'modules', 'charts');
fs.mkdirSync(coreCharts, { recursive: true });
fs.writeFileSync(path.join(coreCharts, 'rooms.generated.json'), JSON.stringify(payload, null, 2) + '\n', 'utf8');
console.log('rooms written', rooms.length, rooms.map((r) => `${r.slug}:${r.variants.length}`).join(', '));