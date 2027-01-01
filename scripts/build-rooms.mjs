// Build 16 theme rooms with precomputed, publication-grade SVG gallery cards from the observatory snapshots.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATES = fs.readdirSync(path.join(ROOT, 'data', 'snapshots')).filter((d) => fs.existsSync(path.join(ROOT, 'data', 'snapshots', d, 'indicators.json'))).sort();
const inds = new Map();
for (const d of DATES) {
  const f = path.join(ROOT, 'data', 'snapshots', d, 'indicators.json');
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

// ---------- 17 招聘体温计 ----------
{
  const latestOf = (s) => { const pts = (s?.points || []).filter((p) => Number.isFinite(Number(p[1]))); return pts.length ? { v: Number(pts.at(-1)[1]), d: String(pts.at(-1)[0]) } : null; };
  const barChart = (id, rows, zhTitle, enTitle, maxRows = 19) => {
    const data = rows.map((s) => ({ s, l: latestOf(s) })).filter((x) => x.l).sort((a, b) => b.l.v - a.l.v).slice(0, maxRows);
    const W = 580, H = 56 + data.length * 25 + 18, L = 138, R = 96, pw = W - L - R;
    const vals = data.map((x) => x.l.v); const vmin = Math.min(0, ...vals), vmax = Math.max(0, ...vals); const span = vmax - vmin || 1;
    const x = (v) => L + ((v - vmin) / span) * pw; const zero = x(0);
    let body = text(14, 20, zhTitle, 13, 'currentColor', 'start', 700) + text(14, 36, enTitle, 10, 'currentColor', 'start', 400, 0.55);
    data.forEach((xrow, i) => {
      const y = 50 + i * 25; const col = PALETTE[i % PALETTE.length]; const val = xrow.l.v;
      body += text(L - 8, y + 12, short(xrow.s.nameZh || xrow.s.nameEn || xrow.s.key, 15), 10.5, 'currentColor', 'end', 500, 0.8);
      body += line(L, y + 8, L + pw, y + 8, 'currentColor', 1, 0.08);
      const x1 = Math.min(zero, x(val)), x2 = Math.max(zero, x(val));
      body += rect(x1, y, Math.max(2, x2 - x1), 15, col, 0.82, 3);
      body += text(W - 12, y + 12, `${val >= 0 ? '+' : ''}${val.toFixed(2)}%`, 10.5, col, 'end', 700);
    });
    body += line(zero, 44, zero, H - 20, 'currentColor', 1, 0.3);
    body += text(14, H - 8, `最新观察日期见各序列；数据来自 ${get(id).sourceZh?.slice(0, 52) || ''}`, 9.5, 'currentColor', 'start', 400, 0.5);
    return { svg: svg(W, H, body, zhTitle), top: data[0], bottom: data.at(-1) };
  };
  const countryBars = barChart('indeed-wage-growth-country', seriesOf('indeed-wage-growth-country'), 'Indeed 招聘广告工资同比：10 国最新', 'Indeed posted wage growth: latest by country', 10);
  const sectorBars = barChart('indeed-wage-growth-sector', seriesOf('indeed-wage-growth-sector'), 'Indeed 招聘广告工资同比：美国 19 行业', 'Indeed posted wage growth: US sectors', 19);
  const variants = [
    { key: 'countries', labelZh: '10 国招聘工资', labelEn: 'Countries', svg: countryBars.svg, indicatorIds: ['indeed-wage-growth-country'], captionZh: `最高 ${countryBars.top?.s.nameZh} ${countryBars.top?.l.v.toFixed(2)}%（${countryBars.top?.l.d}），最低 ${countryBars.bottom?.s.nameZh} ${countryBars.bottom?.l.v.toFixed(2)}%`, captionEn: `Highest ${countryBars.top?.s.nameEn} ${countryBars.top?.l.v.toFixed(2)}%, lowest ${countryBars.bottom?.s.nameEn} ${countryBars.bottom?.l.v.toFixed(2)}%` },
    { key: 'sectors', labelZh: '美国 19 行业招聘工资', labelEn: 'US sectors', svg: sectorBars.svg, indicatorIds: ['indeed-wage-growth-sector'], captionZh: `最高 ${sectorBars.top?.s.nameZh} ${sectorBars.top?.l.v.toFixed(2)}%，最低 ${sectorBars.bottom?.s.nameZh} ${sectorBars.bottom?.l.v.toFixed(2)}%`, captionEn: `Highest ${sectorBars.top?.s.nameEn} ${sectorBars.top?.l.v.toFixed(2)}%, lowest ${sectorBars.bottom?.s.nameEn} ${sectorBars.bottom?.l.v.toFixed(2)}%` }
  ];
  addRoom({
    slug: 'hiring-thermometer', titleZh: '招聘体温计', titleEn: 'Hiring Thermometer', subtitleZh: '哪些国家、哪些行业的招聘广告工资涨得最猛？', subtitleEn: 'Which countries and US sectors show the hottest posted-wage growth?',
    howZh: '横条是 Indeed Hiring Lab 招聘广告工资同比增速最新观察值（%），按增速从高到低排序；颜色区分国家/行业。', howEn: 'Bars show latest Indeed Hiring Lab posted-wage growth YoY (%); sorted high to low; colours distinguish countries/sectors.',
    methodZh: 'Indeed Wage Tracker 月度序列取最新有效点；原始 yoy 小数×100 转百分比；不插值。', methodEn: 'Latest valid monthly point from Indeed Wage Tracker; raw yoy decimal ×100; no interpolation.',
    limitsZh: ['招聘广告工资不等于实际工资或全体就业；各国/行业样本量和职位组合不同，跨行业比较需谨慎。'], limitsEn: ['Posted wages are not actual pay or total employment; sample sizes and job mix differ across countries/sectors.'],
    tags: ['hiring', 'wages', 'bars'], indicatorIds: ['indeed-wage-growth-country', 'indeed-wage-growth-sector'], variants
  });
}

// ---------- 18 高频脉搏 ----------
{
  const monthAvg = (s) => { const m = new Map(); for (const [d, v] of s?.points || []) { const k = String(d).slice(0, 7); const n = Number(v); if (!/^\d{4}-\d{2}$/.test(k) || !Number.isFinite(n)) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(n); } const out = new Map(); for (const [k, a] of m) out.set(k, a.reduce((x, y) => x + y, 0) / a.length); return out; };
  const baseOf = (m, year) => { const a = [...m.entries()].filter(([k]) => k.startsWith(year)).map(([, v]) => v); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; };
  const variants = [];
  // variant 1: Oppins trio deviation from 2023 mean
  {
    const defs = [['oppins-employment-us', 'all', '就业（Paychex）', 'Employment'], ['oppins-job-postings-us', 'all', '新职位发布（Lightcast）', 'Job postings'], ['oppins-consumer-spending-us', 'all', '刷卡消费（Affinity）', 'Card spending']];
    const data = defs.map(([id, key, zh, en], i) => { const m = monthAvg(pickSeries(id, key)); const base = baseOf(m, '2023'); return { id, zh, en, m, base, col: PALETTE[i] }; }).filter((d) => d.m.size > 6);
    const common = [...new Set(data.flatMap((d) => [...d.m.keys()]))].filter((k) => data.every((d) => d.m.has(k)) && k >= '2021-01').sort();
    const W = 600, H = 350, L = 52, R = 18, T = 42, B = 40, pw = W - L - R, ph = H - T - B;
    const allVals = []; for (const d of data) for (const k of common) allVals.push(d.m.get(k) - d.base);
    const mn = Math.min(...allVals), mx = Math.max(...allVals), pad = (mx - mn) * 0.12 || 1;
    const x = (i) => L + (i / Math.max(1, common.length - 1)) * pw; const y = (v) => T + ph - ((v - (mn - pad)) / ((mx + pad) - (mn - pad))) * ph;
    let body = text(14, 20, 'Oppins 高频三件套：相对 2023 年均值的偏离（百分点）', 13, 'currentColor', 'start', 700);
    for (const tv of nice(mn - pad, mx + pad, 4)) { const yy = y(tv); body += line(L, yy, L + pw, yy, 'currentColor', 1, 0.1) + text(L - 7, yy + 4, `${tv >= 0 ? '+' : ''}${f1(tv)}`, 9.5, 'currentColor', 'end', 400, 0.6); }
    body += line(L, y(0), L + pw, y(0), 'currentColor', 1.3, 0.45, '4 3');
    data.forEach((d) => { const pts = common.map((k, i) => [x(i), y(d.m.get(k) - d.base), k, d.m.get(k) - d.base]); body += `<polyline fill="none" stroke="${d.col}" stroke-width="2.1" points="${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}"/>`; const last = pts.at(-1); body += `<circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.5" fill="${d.col}"/><text x="${(last[0] - 6).toFixed(1)}" y="${(last[1] - 8).toFixed(1)}" font-size="10" fill="${d.col}" text-anchor="end" font-weight="700">${esc(d.zh)}</text>`; });
    body += text(L, H - 22, common[0], 9.5, 'currentColor', 'start', 400, 0.55) + text(L + pw, H - 22, common.at(-1), 9.5, 'currentColor', 'end', 400, 0.55) + text(L + pw / 2, H - 8, '共同月份（2021-01 起）；三条均为相对 2023 均值变化', 9.5, 'currentColor', 'middle', 400, 0.5);
    variants.push({ key: 'trio', labelZh: '就业 / 职位 / 消费 三件套', labelEn: 'Employment, postings, spending', svg: svg(W, H, body, 'Oppins 高频三件套'), indicatorIds: defs.map((d) => d[0]), captionZh: `共同月份 ${common[0]}–${common.at(-1)}；三序列相对 2023 年均值偏离`, captionEn: `Common months ${common[0]}–${common.at(-1)}; deviations from 2023 mean` });
  }
  // variant 2: Indeed US wage vs Oppins job postings
  {
    const wMap = monthAvg(pickSeries('indeed-wage-growth-country', 'usa')); const pMap = monthAvg(pickSeries('oppins-job-postings-us', 'all'));
    const common = [...new Set([...wMap.keys()])].filter((k) => pMap.has(k) && k >= '2021-01').sort();
    const wb = baseOf(wMap, '2023'), pb = baseOf(pMap, '2023');
    const W = 600, H = 330, L = 52, R = 18, T = 44, B = 38, pw = W - L - R, ph = H - T - B;
    const vals = [...common.map((k) => wMap.get(k) - wb), ...common.map((k) => pMap.get(k) - pb)]; const mn = Math.min(...vals), mx = Math.max(...vals), pad = (mx - mn) * 0.12 || 1;
    const x = (i) => L + (i / Math.max(1, common.length - 1)) * pw, y = (v) => T + ph - ((v - (mn - pad)) / ((mx + pad) - (mn - pad))) * ph;
    let body = text(14, 20, '招聘工资 vs 新职位发布：相对 2023 均值的偏离（百分点）', 13, 'currentColor', 'start', 700);
    for (const tv of nice(mn - pad, mx + pad, 4)) { const yy = y(tv); body += line(L, yy, L + pw, yy, 'currentColor', 1, 0.1) + text(L - 7, yy + 4, `${tv >= 0 ? '+' : ''}${f1(tv)}`, 9.5, 'currentColor', 'end', 400, 0.6); }
    body += line(L, y(0), L + pw, y(0), 'currentColor', 1.3, 0.45, '4 3');
    const addLine = (map, base, col, name) => { const pts = common.map((k, i) => [x(i), y(map.get(k) - base)]); body += `<polyline fill="none" stroke="${col}" stroke-width="2.2" points="${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}"/>` + text(W - 12, T - 8 + (name.includes('职位') ? 14 : 0), name, 10.5, col, 'end', 700); };
    addLine(wMap, wb, PALETTE[0], 'Indeed 美国招聘工资同比'); addLine(pMap, pb, PALETTE[3], 'Oppins 新职位发布');
    body += text(L, H - 18, common[0], 9.5, 'currentColor', 'start', 400, 0.55) + text(L + pw, H - 18, common.at(-1), 9.5, 'currentColor', 'end', 400, 0.55);
    variants.push({ key: 'wage-vs-postings', labelZh: '招聘工资 vs 职位发布', labelEn: 'Wages vs postings', svg: svg(W, H, body, '招聘工资 vs 新职位发布'), indicatorIds: ['indeed-wage-growth-country', 'oppins-job-postings-us'], captionZh: `共同月份 ${common[0]}–${common.at(-1)}；两条序列各自相对 2023 均值`, captionEn: `Common months ${common[0]}–${common.at(-1)}; each series vs its 2023 mean` });
  }
  // variant 3: TSA daily 2026
  {
    const s = pickSeries('tsa-checkpoint-travelers', 'tsa'); const pts = (s?.points || []).filter((p) => Number.isFinite(Number(p[1]))); const recent = pts.slice(-90);
    const W = 600, H = 300, L = 52, R = 18, T = 40, B = 36, pw = W - L - R, ph = H - T - B;
    const vals = recent.map((p) => Number(p[1])); const mn = Math.min(...vals) * 0.96, mx = Math.max(...vals) * 1.02;
    const x = (i) => L + (i / Math.max(1, recent.length - 1)) * pw, y = (v) => T + ph - ((v - mn) / (mx - mn || 1)) * ph;
    let body = text(14, 20, 'TSA 每日机场安检旅客人次（最近 90 天）', 13, 'currentColor', 'start', 700);
    for (const tv of nice(mn, mx, 4)) { const yy = y(tv); body += line(L, yy, L + pw, yy, 'currentColor', 1, 0.1) + text(L - 7, yy + 4, `${(tv / 1e6).toFixed(1)}M`, 9.5, 'currentColor', 'end', 400, 0.6); }
    const d = recent.map((p, i) => `${i ? 'L' : 'M'} ${x(i).toFixed(1)} ${y(Number(p[1])).toFixed(1)}`).join(' '); body += `<path d="${d}" fill="none" stroke="${PALETTE[1]}" stroke-width="2.1"/><path d="${d} L${x(recent.length - 1).toFixed(1)},${T + ph} L${L},${T + ph} Z" fill="${PALETTE[1]}" opacity="0.14"/>`;
    const last = recent.at(-1); body += `<circle cx="${x(recent.length - 1).toFixed(1)}" cy="${y(Number(last[1])).toFixed(1)}" r="4" fill="${PALETTE[1]}"/>` + text(L, H - 18, String(recent[0][0]), 9.5, 'currentColor', 'start', 400, 0.55) + text(L + pw, H - 18, String(last[0]), 9.5, 'currentColor', 'end', 400, 0.55) + text(L + pw, 30, `最新 ${(Number(last[1]) / 1e6).toFixed(2)}M · ${last[0]}`, 10.5, PALETTE[1], 'end', 700);
    variants.push({ key: 'tsa-recent', labelZh: 'TSA 每日出行（近 90 天）', labelEn: 'TSA daily travel (last 90 days)', svg: svg(W, H, body, 'TSA 每日出行'), indicatorIds: ['tsa-checkpoint-travelers'], captionZh: `最近 90 天：${recent[0][0]} 至 ${last[0]}；最新 ${Number(last[1]).toLocaleString('en-US')} 人次`, captionEn: `Last 90 days: ${recent[0][0]}–${last[0]}; latest ${Number(last[1]).toLocaleString('en-US')} passengers` });
  }
  addRoom({
    slug: 'high-frequency-pulse', titleZh: '高频脉搏', titleEn: 'High-Frequency Pulse', subtitleZh: '就业、职位、刷卡消费与机场出行——同一周里，谁先动、谁后动？', subtitleEn: 'Employment, job postings, card spending and airport travel—what moves first?',
    howZh: '每张图是一组高频序列的月度均值/最近 90 天；相对 2023 年均值的偏离统一以百分点表示；不同基线已明确标注。', howEn: 'Monthly averages / last 90 days; deviations from 2023 mean in percentage points; baselines stated.',
    methodZh: '周度序列按日历月求算术平均；月度序列直接使用；2023 年均值作为各自基准；未做季节调整的二次处理。', methodEn: 'Weekly series averaged by calendar month; monthly series used directly; 2023 mean as each series baseline; no extra seasonal adjustment.',
    limitsZh: ['各来源样本、季调与覆盖不同；偏离 2023 均值只是描述性对齐，不是同一指数；不能据此预测。'], limitsEn: ['Sources differ in sampling, seasonal adjustment and coverage; deviation from 2023 mean is descriptive alignment, not a common index or forecast.'],
    tags: ['high-frequency', 'labor', 'daily'], indicatorIds: ['oppins-employment-us', 'oppins-job-postings-us', 'oppins-consumer-spending-us', 'indeed-wage-growth-country', 'tsa-checkpoint-travelers'], variants
  });
}

// ---------- 19 高温与雨城 ----------
{
  const cities = [['shanghai', '上海', 'Shanghai'], ['new-york', '纽约', 'New York'], ['london', '伦敦', 'London'], ['tokyo', '东京', 'Tokyo']];
  const variants = [];
  // heat map hot days
  {
    const years = Array.from({ length: 45 }, (_, i) => String(1981 + i));
    const maps = cities.map(([k]) => { const s = pickSeries('openmeteo-city-hot-days', k); const m = new Map((s?.points || []).map((p) => [String(p[0]), Number(p[1])])); return { k, m }; });
    const vals = maps.flatMap((x) => [...x.m.values()].filter(Number.isFinite)); const mx = Math.max(...vals), mn = 0; const W = 620, H = 60 + cities.length * 60 + 26, L = 86, T = 42, cw = (W - L - 18) / years.length, ch = 46;
    const lerp = (a, b, t) => Math.round(a + (b - a) * t); const hex = (c1, c2, t) => `rgb(${lerp(c1[0], c2[0], t)},${lerp(c1[1], c2[1], t)},${lerp(c1[2], c2[2], t)})`;
    const cA = [255, 237, 160], cB = [230, 57, 70];
    let body = text(14, 20, '城市高温日数（日最高温≥30°C，1981–2025）', 13, 'currentColor', 'start', 700);
    cities.forEach(([k, zh], ri) => {
      const oy = T + ri * 60; const { m } = maps.find((x) => x.k === k); body += text(L - 8, oy + ch / 2 + 4, zh, 11, 'currentColor', 'end', 600, 0.82);
      years.forEach((yr, ci) => { const v = m.get(yr); const vv = Number.isFinite(v) ? v : null; const t = vv == null ? 0 : Math.max(0, Math.min(1, (vv - mn) / (mx - mn || 1))); body += `<rect x="${(L + ci * cw).toFixed(1)}" y="${oy}" width="${Math.max(1, cw - 1).toFixed(1)}" height="${ch}" rx="2" fill="${vv == null ? 'currentColor' : hex(cA, cB, t)}" opacity="${vv == null ? 0.08 : 0.92}"><title>${zh} ${yr}: ${vv == null ? '缺数据' : vv + ' 天'}</title></rect>`; });
    });
    for (let yr = 1981; yr <= 2025; yr += 5) { const ci = yr - 1981; body += text(L + ci * cw + cw / 2, H - 14, String(yr), 9, 'currentColor', 'middle', 400, 0.55); }
    body += text(W - 16, 34, `色阶 0 → ${mx} 天`, 9.5, 'currentColor', 'end', 400, 0.6);
    variants.push({ key: 'hot-days', labelZh: '高温日数热力图', labelEn: 'Hot days heatmap', svg: svg(W, H, body, '城市高温日数热力图'), indicatorIds: ['openmeteo-city-hot-days'], captionZh: `4 城市 1981–2025 高温日数；最深色为年高温日数最多`, captionEn: `Hot days >=30°C for 4 cities, 1981–2025; darkest = most hot days` });
  }
  // precipitation lines
  {
    const W = 580, H = 320, L = 50, R = 18, T = 42, B = 36, pw = W - L - R, ph = H - T - B;
    let body = text(14, 20, '城市年降水量（毫米，1981–2025）', 13, 'currentColor', 'start', 700);
    const allVals = []; const lines = cities.map(([k, zh, en], i) => { const s = pickSeries('openmeteo-city-precipitation', k); const m = new Map((s?.points || []).map((p) => [String(p[0]), Number(p[1])])); const yrs = [...m.keys()].sort(); for (const y of yrs) if (Number.isFinite(m.get(y))) allVals.push(m.get(y)); return { k, zh, en, m, yrs, col: PALETTE[i] }; });
    const mn = Math.min(...allVals) * 0.95, mx = Math.max(...allVals) * 1.03;
    for (const tv of nice(mn, mx, 4)) { const yy = T + ph - ((tv - mn) / (mx - mn || 1)) * ph; body += line(L, yy, L + pw, yy, 'currentColor', 1, 0.1) + text(L - 7, yy + 4, Math.round(tv), 9.5, 'currentColor', 'end', 400, 0.6); }
    lines.forEach((d) => { const pts = d.yrs.map((y, i) => [L + (i / Math.max(1, d.yrs.length - 1)) * pw, T + ph - ((d.m.get(y) - mn) / (mx - mn || 1)) * ph]); const last = pts.at(-1); body += `<polyline fill="none" stroke="${d.col}" stroke-width="2" points="${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}"/>` + `<circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.2" fill="${d.col}"/>` + text(W - 12, T + 4 + lines.indexOf(d) * 14, `${d.zh} ${Math.round(d.m.get(d.yrs.at(-1)))}mm`, 10, d.col, 'end', 650); });
    body += text(L, H - 14, '1981', 9.5, 'currentColor', 'start', 400, 0.55) + text(L + pw, H - 14, '2025', 9.5, 'currentColor', 'end', 400, 0.55);
    variants.push({ key: 'precipitation', labelZh: '年降水量走势', labelEn: 'Annual precipitation', svg: svg(W, H, body, '城市年降水量走势'), indicatorIds: ['openmeteo-city-precipitation'], captionZh: '上海、纽约、伦敦、东京 1981–2025 年降水量（ERA5 网格点）', captionEn: 'Annual precipitation for Shanghai, New York, London, Tokyo (ERA5 grid)' });
  }
  addRoom({
    slug: 'hot-wet-cities', titleZh: '高温与雨城', titleEn: 'Hot & Wet Cities', subtitleZh: '同一颗地球上，四座城市的炎热与降雨如何分道扬镳？', subtitleEn: 'How heat and rainfall diverged across four global cities.',
    howZh: '热力图：每一格=城市×年份，颜色越深高温日数（≥30°C）越多；折线图：每年总降水量（mm）。', howEn: 'Heatmap: cell = city × year, darker = more days >=30°C; line chart: annual precipitation (mm).',
    methodZh: 'Open-Meteo Archive API（ERA5）日度数据按日历年汇总；仅保留有效天数≥350 的年份；城市坐标取市中心近似点。', methodEn: 'Open-Meteo Archive API (ERA5) daily data aggregated by calendar year; years with >=350 valid days; city-centre points.',
    limitsZh: ['再分析网格点而非城市气象站；30°C 阈值人为设定；降水量与高温日数受极端事件和网格误差影响，不代表气候预测。'], limitsEn: ['Reanalysis grid cells, not city stations; 30°C threshold is arbitrary; extremes and grid error matter; not climate forecasts.'],
    tags: ['climate', 'cities', 'heatmap'], indicatorIds: ['openmeteo-city-hot-days', 'openmeteo-city-precipitation'], variants
  });
}

// ---------- 20 债务山 ----------
{
  const s = pickSeries('us-federal-debt-outstanding', 'total'); const pub = pickSeries('us-federal-debt-outstanding', 'public'); const intra = pickSeries('us-federal-debt-outstanding', 'intragov');
  const toYearly = (sr) => { const m = new Map(); for (const [d, v] of sr?.points || []) { const y = String(d).slice(0, 4); const n = Number(v); if (/^\d{4}$/.test(y) && Number.isFinite(n)) m.set(y, n); } return m; };
  const mt = toYearly(s), mp = toYearly(pub), mi = toYearly(intra);
  const years = [...mt.keys()].filter((y) => mp.has(y) && mi.has(y) && y >= 1993).sort();
  const W = 600, H = 350, L = 54, R = 18, T = 42, B = 38, pw = W - L - R, ph = H - T - B;
  const maxT = Math.max(...years.map((y) => mt.get(y) / 1000));
  const x = (i) => L + (i / Math.max(1, years.length - 1)) * pw, y = (v) => T + ph - (v / (maxT * 1.05)) * ph;
  let body = text(14, 20, '美国联邦债务山：公众持有 + 政府内部持有（万亿美元）', 13, 'currentColor', 'start', 700);
  for (const tv of nice(0, maxT * 1.05, 4)) body += line(L, y(tv), L + pw, y(tv), 'currentColor', 1, 0.1) + text(L - 7, y(tv) + 4, f1(tv), 9.5, 'currentColor', 'end', 400, 0.6);
  const stacked = years.map((yr, i) => ({ x: x(i), pub: mp.get(yr) / 1000, intra: mi.get(yr) / 1000, total: mt.get(yr) / 1000 }));
  const topPts = stacked.map((d) => `${d.x.toFixed(1)},${y(d.total).toFixed(1)}`).join(' ');
  const midPts = stacked.map((d) => `${d.x.toFixed(1)},${y(d.pub).toFixed(1)}`).join(' ');
  body += `<polygon fill="${PALETTE[3]}" opacity="0.72" points="${L},${T + ph} ${topPts} ${L + pw},${T + ph}"/>`;
  body += `<polygon fill="${PALETTE[2]}" opacity="0.85" points="${L},${T + ph} ${midPts} ${L + pw},${T + ph}"/>`;
  body += `<polyline fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.8" points="${topPts}"/>`;
  body += rect(16, H - 26, 12, 10, PALETTE[2]) + text(34, H - 17, '公众持有', 10, 'currentColor', 'start', 500, 0.8) + rect(112, H - 26, 12, 10, PALETTE[3]) + text(130, H - 17, '政府内部持有', 10, 'currentColor', 'start', 500, 0.8);
  body += text(L + pw, T - 10 + 0, `最新 ${years.at(-1)}：${(mt.get(years.at(-1)) / 1000).toFixed(2)} 万亿美元`, 10.5, PALETTE[3], 'end', 700);
  body += text(L, H - 16, years[0], 9.5, 'currentColor', 'start', 400, 0.55) + text(L + pw, H - 16, years.at(-1), 9.5, 'currentColor', 'end', 400, 0.55);
  const pubShare = years.map((yr) => ({ yr, share: mp.get(yr) / mt.get(yr) * 100 })); const lastShare = pubShare.at(-1);
  let shareBody = text(14, 20, '公众持有占联邦债务比例（%）', 13, 'currentColor', 'start', 700);
  const smin = Math.min(...pubShare.map((d) => d.share)) - 2, smax = Math.max(...pubShare.map((d) => d.share)) + 2;
  const sy = (v) => T + ph - ((v - smin) / (smax - smin || 1)) * ph;
  for (const tv of nice(smin, smax, 4)) shareBody += line(L, sy(tv), L + pw, sy(tv), 'currentColor', 1, 0.1) + text(L - 7, sy(tv) + 4, `${Math.round(tv)}%`, 9.5, 'currentColor', 'end', 400, 0.6);
  const sPts = pubShare.map((d, i) => [x(i), sy(d.share), d.yr, d.share]); shareBody += `<polyline fill="none" stroke="${PALETTE[0]}" stroke-width="2.2" points="${sPts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}"/>` + `<circle cx="${sPts.at(-1)[0].toFixed(1)}" cy="${sPts.at(-1)[1].toFixed(1)}" r="4" fill="${PALETTE[0]}"/>` + text(L + pw, 30, `最新 ${lastShare.yr}：${lastShare.share.toFixed(1)}%`, 10.5, PALETTE[0], 'end', 700);
  shareBody += text(L, H - 16, years[0], 9.5, 'currentColor', 'start', 400, 0.55) + text(L + pw, H - 16, years.at(-1), 9.5, 'currentColor', 'end', 400, 0.55);
  const variants = [
    { key: 'debt-mountain', labelZh: '债务山（堆叠面积）', labelEn: 'Debt mountain', svg: svg(W, H, body, '美国联邦债务山'), indicatorIds: ['us-federal-debt-outstanding'], captionZh: `联邦未偿债务总额：${years[0]}–${years.at(-1)}；最新 ${(mt.get(years.at(-1)) / 1000).toFixed(2)} 万亿美元`, captionEn: `Total federal debt ${years[0]}–${years.at(-1)}; latest $${(mt.get(years.at(-1)) / 1000).toFixed(2)}T` },
    { key: 'public-share', labelZh: '公众持有占比', labelEn: 'Public share', svg: svg(W, H, shareBody, '公众持有占比'), indicatorIds: ['us-federal-debt-outstanding'], captionZh: `公众持有占债务总额比例：${years[0]}–${years.at(-1)}；最新 ${lastShare.share.toFixed(1)}%`, captionEn: `Public share of total debt ${years[0]}–${years.at(-1)}; latest ${lastShare.share.toFixed(1)}%` }
  ];
  addRoom({
    slug: 'debt-mountain', titleZh: '债务山', titleEn: 'Debt Mountain', subtitleZh: '联邦债务如何一层层堆起来？公众持有的比例在缩小还是扩大？', subtitleEn: 'How has federal debt stacked up—and is the public share shrinking?',
    howZh: '堆叠面积：下层=公众持有，上层=政府内部持有，顶部=未偿债务总额；以每年最后一个交易日为年度点，单位万亿美元。', howEn: 'Stacked area: bottom = public debt, top = intragovernmental holdings, top edge = total; yearly last observation in USD trillions.',
    methodZh: 'U.S. Treasury Fiscal Data Debt to the Penny 日度数据按年取最后一个观察值；原始十亿美元÷1000 转万亿美元；公众持有占比=公众持有/总额。', methodEn: 'U.S. Treasury Fiscal Data Debt to the Penny daily series, last value per year, USD bn / 1000 to trillions; public share = public/total.',
    limitsZh: ['债务存量受财政收支、债务上限与统计口径影响；不是债务/GDP，也不含未来利息成本预测。'], limitsEn: ['Debt stock depends on fiscal flows, debt limit and accounting; not debt/GDP and no interest-cost forecast.'],
    tags: ['debt', 'fiscal', 'area'], indicatorIds: ['us-federal-debt-outstanding'], variants
  });
}

// ---------- 21 工时与储蓄的世纪 ----------
{
  const pwt = seriesOf('pwt-annual-hours-worked');
  const rows = pwt.map((s) => {
    const pts = (s.points || []).filter((p) => Number.isFinite(Number(p[1])));
    const first = pts[0], last = pts.at(-1);
    return { s, first: { y: String(first[0]), v: Number(first[1]) }, last: { y: String(last[0]), v: Number(last[1]) }, drop: Number(first[1]) - Number(last[1]) };
  }).sort((a, b) => b.last.v - a.last.v);
  const W = 600, H = 54 + rows.length * 21 + 26, L = 118, R = 108, pw = W - L - R;
  const vals = rows.flatMap((r) => [r.first.v, r.last.v]); const mn = Math.min(...vals) - 80, mx = Math.max(...vals) + 80;
  const x = (v) => L + ((v - mn) / (mx - mn || 1)) * pw;
  let dumbbell = text(14, 20, '年均工作时长：最早年份 → 2019（每名就业者，小时/年）', 13, 'currentColor', 'start', 700);
  rows.forEach((r, i) => {
    const y = 46 + i * 21; const col = PALETTE[i % PALETTE.length];
    dumbbell += text(L - 8, y + 10, r.s.nameZh, 10.5, 'currentColor', 'end', 550, 0.82);
    dumbbell += line(x(r.first.v), y + 5, x(r.last.v), y + 5, col, 2, 0.55);
    dumbbell += `<circle cx="${x(r.first.v).toFixed(1)}" cy="${y + 5}" r="3.4" fill="currentColor" opacity="0.35"><title>${esc(r.s.nameZh)} ${r.first.y}: ${r.first.v} 小时</title></circle>`;
    dumbbell += `<circle cx="${x(r.last.v).toFixed(1)}" cy="${y + 5}" r="4" fill="${col}"><title>${esc(r.s.nameZh)} ${r.last.y}: ${r.last.v} 小时</title></circle>`;
    dumbbell += text(W - 10, y + 10, `${r.last.v}（${r.drop >= 0 ? '−' : '+'}${Math.abs(r.drop).toFixed(0)}）`, 9.5, col, 'end', 650);
  });
  dumbbell += text(14, H - 10, '灰点=最早可得年份（1950 或之后）；彩点=2019；括号内为工时变化', 9.5, 'currentColor', 'start', 400, 0.5);
  const maxRow = rows[0], biggestDrop = [...rows].sort((a, b) => b.drop - a.drop)[0];
  const W2 = 580, H2 = 54 + rows.length * 22 + 20;
  let bars = text(14, 20, '2019 年年均工作时长排行（小时/年）', 13, 'currentColor', 'start', 700);
  const bmin = 1200, bmax = 2300; const bx = (v) => 132 + ((v - bmin) / (bmax - bmin)) * (W2 - 132 - 74);
  rows.forEach((r, i) => {
    const y = 42 + i * 22; const col = PALETTE[i % PALETTE.length];
    bars += text(124, y + 12, r.s.nameZh, 10.5, 'currentColor', 'end', 550, 0.82) + rect(132, y + 2, Math.max(2, bx(r.last.v) - 132), 12, col, 0.82, 3) + text(W2 - 12, y + 12, `${r.last.v}`, 10, col, 'end', 650);
  });
  bars += text(14, H2 - 8, 'Penn World Table 10.0（至 2019 年）；样本为 20 个主要经济体', 9.5, 'currentColor', 'start', 400, 0.5);
  const variants = [
    { key: 'long-run', labelZh: '最早年份 → 2019 变化', labelEn: 'Earliest year → 2019', svg: svg(W, H, dumbbell, '年均工作时长长期变化'), indicatorIds: ['pwt-annual-hours-worked'], captionZh: `20 国工时变化：降幅最大 ${biggestDrop.s.nameZh}（−${biggestDrop.drop.toFixed(0)} 小时）；2019 最长 ${maxRow.s.nameZh} ${maxRow.last.v} 小时`, captionEn: `Hours change across 20 economies: largest drop ${biggestDrop.s.nameEn} (−${biggestDrop.drop.toFixed(0)} h); highest in 2019 ${maxRow.s.nameEn} ${maxRow.last.v} h` },
    { key: 'ranking-2019', labelZh: '2019 年工时排行', labelEn: '2019 ranking', svg: svg(W2, H2, bars, '2019 年均工作时长排行'), indicatorIds: ['pwt-annual-hours-worked'], captionZh: `2019 最高 ${rows[0].s.nameZh} ${rows[0].last.v} 小时/年，最低 ${rows.at(-1).s.nameZh} ${rows.at(-1).last.v} 小时/年`, captionEn: `2019 highest ${rows[0].s.nameEn} ${rows[0].last.v} h/yr; lowest ${rows.at(-1).s.nameEn} ${rows.at(-1).last.v} h/yr` }
  ];
  addRoom({
    slug: 'working-century', titleZh: '工时与储蓄的世纪', titleEn: 'A Century of Work', subtitleZh: '从 1950 年代到 2019 年，哪些国家真的“少上了班”？', subtitleEn: 'Who actually worked fewer hours from the 1950s to 2019?',
    howZh: '哑铃图：每行一个国家，灰点=最早可得年份工时，彩点=2019 年工时，连线长度=变化幅度；右侧数字为 2019 工时与变化值。', howEn: 'Dumbbell: each row a country; grey dot earliest available year, coloured dot 2019; line length = change; right labels show 2019 hours and change.',
    methodZh: 'Penn World Table 10.0 变量 avh 原始年度值；每国取最早与 2019 年有效观察值；不插值。', methodEn: 'Penn World Table 10.0 avh raw annual values; earliest and 2019 valid observations per country; no interpolation.',
    limitsZh: ['PWT 10.0 止于 2019 年；工时估计包含调查/模型拼接；部分国家最早年份晚于 1950；就业定义差异会影响水平比较。'], limitsEn: ['PWT 10.0 ends in 2019; hours estimates combine surveys/models; earliest years vary; employment definitions affect levels.'],
    tags: ['work', 'hours', 'history'], indicatorIds: ['pwt-annual-hours-worked'], variants
  });
}

// ---------- 22 储蓄过山车 ----------
{
  const saving = seriesOf('ameco-household-saving-rate');
  const pickKeys = ['ea20', 'deu', 'fra', 'ita', 'esp', 'grc', 'jpn', 'usa'];
  const defs = pickKeys.map((k) => saving.find((s) => s.key === k)).filter(Boolean);
  const W = 620, H = 370, L = 52, R = 20, T = 44, B = 36, pw = W - L - R, ph = H - T - B;
  const allPts = defs.flatMap((s) => (s.points || []).map((p) => Number(p[1])).filter(Number.isFinite));
  const mn = Math.min(...allPts, -5), mx = Math.max(...allPts, 25); const pad = 1;
  const years = [...new Set(defs.flatMap((s) => (s.points || []).map((p) => String(p[0]))))].filter((y) => /^\d{4}$/.test(y)).sort();
  const x = (yr) => L + ((Number(yr) - Number(years[0])) / Math.max(1, Number(years.at(-1)) - Number(years[0]))) * pw;
  const y = (v) => T + ph - ((v - (mn - pad)) / ((mx + pad) - (mn - pad))) * ph;
  let lines = text(14, 20, '家庭毛储蓄率：谁在存钱、谁在借钱消费（% 可支配收入）', 13, 'currentColor', 'start', 700);
  for (const tv of nice(mn - pad, mx + pad, 4)) lines += line(L, y(tv), L + pw, y(tv), 'currentColor', 1, 0.1) + text(L - 7, y(tv) + 4, `${tv.toFixed(0)}`, 9.5, 'currentColor', 'end', 400, 0.6);
  lines += line(L, y(0), L + pw, y(0), 'currentColor', 1.3, 0.45, '4 3');
  defs.forEach((s, i) => {
    const pts = (s.points || []).map((p) => [String(p[0]), Number(p[1])]).filter(([, v]) => Number.isFinite(v));
    if (pts.length < 2) return; const col = PALETTE[i % PALETTE.length];
    lines += `<polyline fill="none" stroke="${col}" stroke-width="2" opacity="0.9" points="${pts.map(([yr, v]) => `${x(yr).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/>`;
    const last = pts.at(-1); lines += `<circle cx="${x(last[0]).toFixed(1)}" cy="${y(last[1]).toFixed(1)}" r="3.2" fill="${col}"/>` + text(W - 16, T + 2 + i * 13, `${s.nameZh} ${last[1].toFixed(1)}%`, 9.5, col, 'end', 650);
  });
  lines += text(L, H - 14, years[0], 9.5, 'currentColor', 'start', 400, 0.55) + text(L + pw, H - 14, years.at(-1), 9.5, 'currentColor', 'end', 400, 0.55) + text(L + pw, H - 26, '横轴年份；虚线=0%', 9, 'currentColor', 'end', 400, 0.5);
  // ranking bars
  const latestAll = saving.map((s) => { const pts = (s.points || []).filter((p) => Number.isFinite(Number(p[1]))); return { s, l: pts.at(-1) }; }).filter((x) => x.l).map((x) => ({ ...x, v: Number(x.l[1]), yr: String(x.l[0]) })).sort((a, b) => b.v - a.v);
  const W2 = 580, H2 = 54 + latestAll.length * 23 + 20, L2 = 128, R2 = 76, pw2 = W2 - L2 - R2;
  const vmin = Math.min(-8, ...latestAll.map((d) => d.v)), vmax = Math.max(...latestAll.map((d) => d.v)); const bx = (v) => L2 + ((v - vmin) / (vmax - vmin || 1)) * pw2; const zero = bx(0);
  let bars = text(14, 20, '家庭储蓄率最新值排行（%，截至 2025）', 13, 'currentColor', 'start', 700);
  latestAll.forEach((d, i) => { const yy = 44 + i * 23; const col = d.v < 0 ? '#e63946' : PALETTE[i % PALETTE.length]; const x1 = Math.min(zero, bx(d.v)), x2 = Math.max(zero, bx(d.v)); bars += text(L2 - 8, yy + 12, d.s.nameZh, 10.5, 'currentColor', 'end', 550, 0.82) + line(L2, yy + 8, L2 + pw2, yy + 8, 'currentColor', 1, 0.08) + rect(x1, yy, Math.max(2, x2 - x1), 15, col, 0.82, 3) + text(W2 - 10, yy + 12, `${d.v.toFixed(1)}%`, 10, col, 'end', 650); });
  bars += line(zero, 40, zero, H2 - 20, 'currentColor', 1, 0.35) + text(14, H2 - 8, 'AMECO ASGH；2025 及以前；负值=净借入/动用储蓄', 9.5, 'currentColor', 'start', 400, 0.5);
  const top = latestAll[0], bottom = latestAll.at(-1), negs = latestAll.filter((d) => d.v < 0).map((d) => d.s.nameZh);
  const variants = [
    { key: 'lines', labelZh: '8 个经济体储蓄率轨迹', labelEn: 'Saving-rate paths', svg: svg(W, H, lines, '家庭储蓄率长期轨迹'), indicatorIds: ['ameco-household-saving-rate'], captionZh: `8 个经济体 1960–2025 家庭储蓄率轨迹；希腊曾为负值，美国/日本长期低于欧元区`, captionEn: `Household saving rates 1960–2025 for 8 economies; Greece turned negative; US/Japan below euro area` },
    { key: 'ranking', labelZh: '最新家庭储蓄率排行', labelEn: 'Latest ranking', svg: svg(W2, H2, bars, '家庭储蓄率排行'), indicatorIds: ['ameco-household-saving-rate'], captionZh: `最高 ${top.s.nameZh} ${top.v.toFixed(1)}%（${top.yr}），最低 ${bottom.s.nameZh} ${bottom.v.toFixed(1)}%；负值：${negs.join('、') || '无'}`, captionEn: `Highest ${top.s.nameEn} ${top.v.toFixed(1)}% (${top.yr}); lowest ${bottom.s.nameEn} ${bottom.v.toFixed(1)}%; negative: ${negs.join(', ') || 'none'}` }
  ];
  addRoom({
    slug: 'thrift-rollercoaster', titleZh: '储蓄过山车', titleEn: 'Thrift Rollercoaster', subtitleZh: '家庭储蓄率几十年里如何大起大落？谁在高储蓄、谁在负储蓄？', subtitleEn: 'How household saving rates swung over decades—and who saves or borrows?',
    howZh: '折线图每条线=一个经济体家庭毛储蓄占可支配收入比例（%）；横轴年份，虚线=0%；排行图按 2025 年最新值从高到低排列，红色=负值。', howEn: 'Line = gross household saving as % of disposable income; dashed = 0%; ranking sorted by latest 2025 value, red = negative.',
    methodZh: 'AMECO ASGH 年度原始值，仅取 2025 及以前（不含 AMECO 2026–2028 预测），不插值；最新年份因国家不同可能为 2024。', methodEn: 'AMECO ASGH annual raw values through 2025 (excluding 2026–2028 projections); no interpolation; latest year may be 2024 for some.',
    limitsZh: ['各国国民账户口径（自住租金、折旧、养老金权益）不同；2025 年为估计/修订值；储蓄率高低不等于福利高低。'], limitsEn: ['National accounts treatments (imputed rent, depreciation, pension entitlements) differ; 2025 values may be estimates/revisions; high saving is not welfare.'],
    tags: ['saving', 'household', 'europe'], indicatorIds: ['ameco-household-saving-rate'], variants
  });
}

// ---------- 23 2100 人潮 ----------
{
  const pop = seriesOf('unwpp-population-total'), age = seriesOf('unwpp-median-age');
  const drawWpp = (series, title, unit, colorIdx = 0) => {
    const W = 620, H = 380, L = 58, R = 96, T = 44, B = 38, pw = W - L - R, ph = H - T - B;
    const allVals = series.flatMap((s) => (s.points || []).map((p) => Number(p[1])).filter(Number.isFinite));
    const mn = Math.min(...allVals), mx = Math.max(...allVals); const y = (v) => T + ph - ((v - mn * 0.96) / (mx * 1.03 - mn * 0.96 || 1)) * ph;
    const x = (yr) => L + ((Number(yr) - 1950) / 150) * pw;
    let body = text(14, 20, title, 13, 'currentColor', 'start', 700);
    for (const tv of nice(mn * 0.96, mx * 1.03, 4)) body += line(L, y(tv), L + pw, y(tv), 'currentColor', 1, 0.1) + text(L - 7, y(tv) + 4, f1(tv), 9.5, 'currentColor', 'end', 400, 0.6);
    body += line(x(2023), T, x(2023), T + ph, 'currentColor', 1.2, 0.45, '4 3') + text(x(2023) + 4, T + 10, '2023 估计→预测', 9, 'currentColor', 'start', 600, 0.55);
    series.forEach((s, i) => {
      const pts = (s.points || []).map((p) => [String(p[0]), Number(p[1])]).filter(([, v]) => Number.isFinite(v));
      const col = s.key === 'world' ? '#e63946' : PALETTE[(i + colorIdx) % PALETTE.length];
      const hist = pts.filter(([yr]) => Number(yr) <= 2023), proj = pts.filter(([yr]) => Number(yr) >= 2023);
      if (hist.length > 1) body += `<polyline fill="none" stroke="${col}" stroke-width="${s.key === 'world' ? 2.8 : 1.8}" opacity="${s.key === 'world' ? 1 : 0.82}" points="${hist.map(([yr, v]) => `${x(yr).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/>`;
      if (proj.length > 1) body += `<polyline fill="none" stroke="${col}" stroke-width="${s.key === 'world' ? 2.2 : 1.5}" stroke-dasharray="4 3" opacity="${s.key === 'world' ? 0.95 : 0.75}" points="${proj.map(([yr, v]) => `${x(yr).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/>`;
      const last = pts.at(-1); body += `<circle cx="${x(last[0]).toFixed(1)}" cy="${y(last[1]).toFixed(1)}" r="3" fill="${col}"/><text x="${W - 10}" y="${T + 2 + series.indexOf(s) * 13}" font-size="9.5" fill="${col}" text-anchor="end" font-weight="650">${esc(s.nameZh)} ${f1(last[1])}${unit}</text>`;
    });
    body += text(L, H - 12, '1950', 9.5, 'currentColor', 'start', 400, 0.55) + text(x(2023), H - 12, '2023', 9.5, 'currentColor', 'middle', 400, 0.55) + text(L + pw, H - 12, '2100', 9.5, 'currentColor', 'end', 400, 0.55);
    return { svg: svg(W, H, body, title), W, H };
  };
  const popChart = drawWpp(pop, '人口总量：1950–2100（百万人，实线=估计 虚线=中位预测）', 'M', 0);
  const ageChart = drawWpp(age, '年龄中位数：1950–2100（岁，实线=估计 虚线=中位预测）', '岁', 3);
  const wPop = pop.find((s) => s.key === 'world'), cPop = pop.find((s) => s.key === 'chn'), iPop = pop.find((s) => s.key === 'ind'), nPop = pop.find((s) => s.key === 'nga');
  const cAge = age.find((s) => s.key === 'chn'), jAge = age.find((s) => s.key === 'jpn'), nAge = age.find((s) => s.key === 'nga');
  const lastOf = (s) => s?.points?.at(-1) || [null, null];
  const variants = [
    { key: 'population', labelZh: '人口总量：从 1950 到 2100', labelEn: 'Population 1950–2100', svg: popChart.svg, indicatorIds: ['unwpp-population-total'], captionZh: `世界人口 ${lastOf(wPop)[0]} 年预测 ${f1(lastOf(wPop)[1])} 百万；中国 ${f1(lastOf(cPop)[1])}、印度 ${f1(lastOf(iPop)[1])}、尼日利亚 ${f1(lastOf(nPop)[1])} 百万（2100）`, captionEn: `World ${f1(lastOf(wPop)[1])}M by 2100; China ${f1(lastOf(cPop)[1])}M, India ${f1(lastOf(iPop)[1])}M, Nigeria ${f1(lastOf(nPop)[1])}M` },
    { key: 'median-age', labelZh: '年龄中位数：变老的地球', labelEn: 'Median age 1950–2100', svg: ageChart.svg, indicatorIds: ['unwpp-median-age'], captionZh: `2100 年年龄中位数：中国 ${f1(lastOf(cAge)[1])} 岁、日本 ${f1(lastOf(jAge)[1])} 岁、尼日利亚 ${f1(lastOf(nAge)[1])} 岁`, captionEn: `2100 median age: China ${f1(lastOf(cAge)[1])}, Japan ${f1(lastOf(jAge)[1])}, Nigeria ${f1(lastOf(nAge)[1])} years` }
  ];
  addRoom({
    slug: 'people-2100', titleZh: '2100 人潮', titleEn: 'People 2100', subtitleZh: '把人口曲线拉到 2100 年：世界、中国、印度、尼日利亚与日本会怎样分岔？', subtitleEn: 'Pull population curves to 2100: how do China, India, Nigeria, Japan and the world diverge?',
    howZh: '每条线=一个地点；实线=1950–2023 联合国估计，虚线=2024–2100 中位情景预测；竖向虚线标出估计与预测的分界。人口单位百万人，年龄中位数单位岁。', howEn: 'Each line a place; solid = 1950–2023 UN estimates, dashed = 2024–2100 medium-variant projections; vertical dashed line marks the boundary. Population in millions; median age in years.',
    methodZh: 'UN WPP 2024 Demographic Indicators Medium CSV：TPopulation1July（千人÷1000）与 MedianAgePop 原始年度值；10 个地点；无插值。', methodEn: 'UN WPP 2024 Demographic Indicators Medium CSV: TPopulation1July (thousands/1000) and MedianAgePop raw annual values; 10 locations; no interpolation.',
    limitsZh: ['2024 年后为中位情景预测而非事实；生育、死亡与迁移假设变化会显著改变 2100 结果；国家边界与人口定义以 UN 为准。'], limitsEn: ['Post-2024 values are medium-variant projections, not facts; fertility, mortality and migration assumptions matter; UN definitions apply.'],
    tags: ['population', 'projection', '2100'], indicatorIds: ['unwpp-population-total', 'unwpp-median-age'], variants
  });
}

// ---------- 24 正规与非正规 ----------
{
  const inf = seriesOf('ilo-informal-employment-rate'), une = seriesOf('ilo-unemployment-rate');
  const latestOf = (s) => { const pts = (s.points || []).filter((p) => Number.isFinite(Number(p[1]))); return pts.length ? [Number(pts.at(-1)[1]), String(pts.at(-1)[0])] : null; };
  const infRows = inf.map((s) => ({ s, l: latestOf(s) })).filter((x) => x.l).sort((a, b) => b.l[0] - a.l[0]);
  const W = 580, H = 54 + infRows.length * 24 + 20, L = 118, R = 64, pw = W - L - R;
  const x = (v) => L + (v / 100) * pw;
  let bars = text(14, 20, '非正规就业比例：占总就业（%，最新年份）', 13, 'currentColor', 'start', 700);
  infRows.forEach((d, i) => { const yy = 44 + i * 24; const col = d.l[0] >= 60 ? '#e63946' : d.l[0] >= 30 ? '#f4a261' : '#2a9d8f'; bars += text(L - 8, yy + 12, d.s.nameZh, 10.5, 'currentColor', 'end', 550, 0.82) + rect(L, yy, Math.max(2, x(d.l[0]) - L), 15, col, 0.82, 3) + text(W - 10, yy + 12, `${d.l[0].toFixed(1)}%（${d.l[1]}）`, 9.5, col, 'end', 650); });
  bars += text(14, H - 8, 'ILOSTAT（via DBnomics，年度官方调查；各国最新年份见括号）', 9.5, 'currentColor', 'start', 400, 0.5);
  // scatter: informal vs unemployment
  const points = [];
  for (const s of inf) { const u = une.find((x) => x.key === s.key); const li = latestOf(s), lu = u ? latestOf(u) : null; if (li && lu) points.push({ key: s.key, zh: s.nameZh, en: s.nameEn, inf: li[0], infY: li[1], une: lu[0], uneY: lu[1] }); }
  const W2 = 600, H2 = 410, L2 = 54, R2 = 24, T2 = 44, B2 = 42, pw2 = W2 - L2 - R2, ph2 = H2 - T2 - B2;
  const xmin = 0, xmax = Math.ceil(Math.max(...points.map((p) => p.une)) / 5) * 5 + 2, ymax = 100;
  const sx = (v) => L2 + ((v - xmin) / (xmax - xmin || 1)) * pw2, sy = (v) => T2 + ph2 - (v / ymax) * ph2;
  let scatter = text(14, 20, '非正规就业 vs 失业率：两张劳动市场温度计（%）', 13, 'currentColor', 'start', 700);
  for (let t = 0; t <= xmax; t += 5) scatter += line(sx(t), T2, sx(t), T2 + ph2, 'currentColor', 1, 0.08) + text(sx(t), T2 + ph2 + 16, `${t}%`, 9, 'currentColor', 'middle', 400, 0.55);
  for (let t = 0; t <= 80; t += 20) scatter += line(L2, sy(t), L2 + pw2, sy(t), 'currentColor', 1, 0.08) + text(L2 - 7, sy(t) + 4, `${t}%`, 9, 'currentColor', 'end', 400, 0.55);
  scatter += text(L2 + pw2 / 2, H2 - 10, '失业率（%，ILO 15+）', 10, 'currentColor', 'middle', 600, 0.7) + `<text x="12" y="${T2 + ph2 / 2}" font-size="10" fill="currentColor" opacity="0.7" text-anchor="middle" font-weight="600" transform="rotate(-90 12 ${T2 + ph2 / 2})">非正规就业比例（%）</text>`;
  points.forEach((p, i) => { const col = PALETTE[i % PALETTE.length]; scatter += `<circle cx="${sx(p.une).toFixed(1)}" cy="${sy(p.inf).toFixed(1)}" r="5.5" fill="${col}" stroke="#fff" stroke-width="1"><title>${esc(p.zh)} 失业率 ${p.une}%（${p.uneY}），非正规 ${p.inf}%（${p.infY}）</title></circle>` + text(sx(p.une) + 7, sy(p.inf) - 5, p.zh, 9.5, col, 'start', 650); });
  scatter += text(14, T2 + 12, '失业率高 ≠ 非正规比例高：南非、印度、巴西在不同角落', 10, 'currentColor', 'start', 500, 0.6);
  const top = infRows[0], bottom = infRows.at(-1);
  const variants = [
    { key: 'informal-ranking', labelZh: '非正规就业排行', labelEn: 'Informal employment ranking', svg: svg(W, H, bars, '非正规就业比例排行'), indicatorIds: ['ilo-informal-employment-rate'], captionZh: `最高 ${top.s.nameZh} ${top.l[0].toFixed(1)}%（${top.l[1]}），最低 ${bottom.s.nameZh} ${bottom.l[0].toFixed(1)}%（${bottom.l[1]}）`, captionEn: `Highest ${top.s.nameEn} ${top.l[0].toFixed(1)}% (${top.l[1]}); lowest ${bottom.s.nameEn} ${bottom.l[0].toFixed(1)}% (${bottom.l[1]})` },
    { key: 'informal-vs-unemployment', labelZh: '非正规就业 vs 失业率', labelEn: 'Informality vs unemployment', svg: svg(W2, H2, scatter, '非正规就业 vs 失业率'), indicatorIds: ['ilo-informal-employment-rate', 'ilo-unemployment-rate'], captionZh: `${points.length} 个经济体：横轴失业率、纵轴非正规就业比例；各国最新年份不同`, captionEn: `${points.length} economies: x unemployment, y informal share; latest years differ` }
  ];
  addRoom({
    slug: 'formal-or-not', titleZh: '正规与非正规', titleEn: 'Formal or Not', subtitleZh: '同样在工作，多少人没有合同、社保与正规保障？失业率高就代表非正规就业低吗？', subtitleEn: 'Who works without contracts or social protection—and does high unemployment mean less informality?',
    howZh: '横条=各国最新年度非正规就业占总就业比例（%，红色≥60%、橙色30–60%、绿色<30%）；散点图横轴=失业率，纵轴=非正规就业比例，每点一个国家。', howEn: 'Bars = latest informal share of total employment (red >=60%, orange 30–60%, green <30%); scatter: x unemployment, y informal share.',
    methodZh: 'ILOSTAT 年度官方调查原始值（via DBnomics，数据索引 2023-12）；每国取覆盖最长且≥5 年系列的最新观察值；散点各国横纵坐标年份可能不同。', methodEn: 'ILOSTAT annual national survey raw values via DBnomics (indexed 2023-12); latest observation of longest >=5-year series per country; scatter years may differ.',
    limitsZh: ['非正规就业与失业的统计年份、调查口径不同；散点仅为描述性对照，不能解读为因果；缺少多国 2024 后数据。'], limitsEn: ['Survey years and definitions differ; scatter is descriptive, not causal; post-2023 coverage is limited.'],
    tags: ['labor', 'informality', 'scatter'], indicatorIds: ['ilo-informal-employment-rate', 'ilo-unemployment-rate'], variants
  });
}

// ---------- 25 两百年的收入赛跑 ----------
{
  const series = seriesOf('maddison-gdp-per-capita');
  const hiKeys = ['usa', 'gbr', 'chn', 'ind', 'jpn', 'nga'];
  const hiColors = { usa: '#3a86ff', gbr: '#8338ec', chn: '#e63946', ind: '#fb8500', jpn: '#ff006e', nga: '#2a9d8f' };
  const W = 620, H = 400, L = 58, R = 102, T = 44, B = 40, pw = W - L - R, ph = H - T - B;
  const allPts = series.flatMap((s) => (s.points || []).map((p) => Number(p[1])).filter(Number.isFinite));
  const y = (v) => logScale(v, 500, 70000, T + ph, T);
  const x = (yr) => L + ((Number(yr) - 1820) / 202) * pw;
  let lines = text(14, 20, '人均 GDP 两百年：1820–2022（2011 年国际元，对数纵轴）', 13, 'currentColor', 'start', 700);
  for (const tv of [500, 1000, 2000, 5000, 10000, 20000, 50000]) lines += line(L, y(tv), L + pw, y(tv), 'currentColor', 1, 0.1) + text(L - 7, y(tv) + 4, tv >= 1000 ? `${tv / 1000}k` : tv, 9.5, 'currentColor', 'end', 400, 0.6);
  for (const yr of [1820, 1850, 1900, 1950, 2000, 2022]) lines += line(x(yr), T, x(yr), T + ph, 'currentColor', 1, 0.06) + text(x(yr), T + ph + 18, yr, 9.5, 'currentColor', 'middle', 400, 0.55);
  const drawS = (s) => { const pts = (s.points || []).map((p) => [String(p[0]), Number(p[1])]).filter(([, v]) => Number.isFinite(v)); if (pts.length < 2) return ''; const hi = hiKeys.includes(s.key); const col = hi ? hiColors[s.key] : 'currentColor'; return `<polyline fill="none" stroke="${col}" stroke-width="${hi ? 2.3 : 1}" opacity="${hi ? 0.95 : 0.16}" points="${pts.map(([yr, v]) => `${x(yr).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/>`; };
  for (const s of series) if (!hiKeys.includes(s.key)) lines += drawS(s);
  for (const k of hiKeys) { const s = series.find((z) => z.key === k); if (s) lines += drawS(s); }
  const hiWithLast = hiKeys.map((k) => { const s = series.find((z) => z.key === k); const l = s?.points?.at(-1); return { k, s, l }; }).filter((z) => z.l).sort((a, b) => Number(b.l[1]) - Number(a.l[1]));
  hiWithLast.forEach((z, i) => { const yy = T + 4 + i * 13; lines += line(W - 78, yy - 6, W - 68, yy - 6, hiColors[z.k], 2.5, 1) + text(W - 12, yy, `${z.s.nameZh} ${f1(z.l[1])}`, 9.5, hiColors[z.k], 'end', 650); });
  lines += text(L, H - 8, '18 个经济体；高亮 6 国，其余淡色；早年数据为历史基准年估计', 9.5, 'currentColor', 'start', 400, 0.5);
  const mult = series.map((s) => { const pts = (s.points || []).filter((p) => Number.isFinite(Number(p[1]))); if (pts.length < 2) return null; const a = Number(pts[0][1]), b = Number(pts.at(-1)[1]); return { s, first: pts[0], last: pts.at(-1), mult: b / a }; }).filter(Boolean).sort((a, b) => b.mult - a.mult);
  const W2 = 600, H2 = 54 + mult.length * 23 + 20, L2 = 108, R2 = 86, pw2 = W2 - L2 - R2; const maxM = Math.ceil(mult[0].mult);
  let bars = text(14, 20, '1820 → 2022 人均 GDP 增长倍数（2011 年国际元）', 13, 'currentColor', 'start', 700);
  mult.forEach((d, i) => { const yy = 42 + i * 23; const col = PALETTE[i % PALETTE.length]; bars += text(L2 - 8, yy + 12, d.s.nameZh, 10.5, 'currentColor', 'end', 550, 0.82) + rect(L2, yy, Math.max(2, (d.mult / maxM) * pw2), 15, col, 0.82, 3) + text(W2 - 10, yy + 12, `${d.mult.toFixed(1)}×`, 10, col, 'end', 650); });
  bars += text(14, H2 - 8, '倍数=2022 年值÷最早值（部分国家始于 1860/1885 或 1821）；不剔除通胀，因为已是固定 2011 国际元', 9.5, 'currentColor', 'start', 400, 0.5);
  const topMult = mult[0], lowMult = mult.at(-1);
  const variants = [
    { key: 'two-century-lines', labelZh: '两百年长期路径（对数轴）', labelEn: 'Two-century paths (log scale)', svg: svg(W, H, lines, '人均 GDP 两百年'), indicatorIds: ['maddison-gdp-per-capita'], captionZh: `高亮 6 国：美国 2674→58487、中国 882→19238、印度 937→7766、日本 1317→38269（2011 国际元）`, captionEn: `Six highlighted economies: US 2674→58487, China 882→19238, India 937→7766, Japan 1317→38269 (2011 int’l $)` },
    { key: 'growth-multiples', labelZh: '两百年增长倍数排行', labelEn: 'Growth multiples ranking', svg: svg(W2, H2, bars, '两百年增长倍数'), indicatorIds: ['maddison-gdp-per-capita'], captionZh: `倍数最高 ${topMult.s.nameZh} ${topMult.mult.toFixed(1)}×，最低 ${lowMult.s.nameZh} ${lowMult.mult.toFixed(1)}×`, captionEn: `Largest multiple ${topMult.s.nameEn} ${topMult.mult.toFixed(1)}×; smallest ${lowMult.s.nameEn} ${lowMult.mult.toFixed(1)}×` }
  ];
  addRoom({
    slug: 'two-century-income', titleZh: '两百年的收入赛跑', titleEn: 'Two-Century Income Race', subtitleZh: '1820 年谁最富？2022 年谁追了上来、谁掉队了？', subtitleEn: 'Who was rich in 1820—and who caught up or fell behind by 2022?',
    howZh: '折线图：每线一个经济体，纵轴对数刻度（等距=等比例），高亮 6 国；排行图：2022 年人均 GDP ÷ 最早年份值，显示两百年增长倍数。', howEn: 'Lines: each an economy, log y-axis (equal spacing = equal ratios), 6 highlighted; bars: 2022 value ÷ earliest value.',
    methodZh: 'Maddison Project Database 2023 工作簿 GDPpc 表原始值（2011 年国际元）；18 国，1820–2022；不对缺失年份插值；增长倍数按最早/最晚有效点计算。', methodEn: 'Maddison Project Database 2023 GDPpc sheet raw values (2011 int’l $); 18 economies, 1820–2022; no interpolation; multiple uses earliest/latest valid points.',
    limitsZh: ['历史 GDP 为估算，早年误差大；国家边界、价格与基准年口径不同；部分国家早期年份不连续，连线只是视觉连接；增长倍数对起点年份敏感（印度 1821、俄罗斯 1860、尼日利亚 1885）。'], limitsEn: ['Historical GDP is estimated with large early errors; borders, prices and benchmark years differ; early years are sparse and lines connect visually; multiples are sensitive to start year (India 1821, Russia 1860, Nigeria 1885).'],
    tags: ['history', 'income', 'maddison'], indicatorIds: ['maddison-gdp-per-capita'], variants
  });
}

// ---------- 26 幸福与收入 ----------
{
  const hap = seriesOf('owid-happiness');
  const latestOf = (s) => { const pts = (s?.points || []).filter((p) => Number.isFinite(Number(p[1]))); return pts.length ? [Number(pts.at(-1)[1]), String(pts.at(-1)[0])] : null; };
  // scatter latest happiness vs Maddison 2022 GDP pc
  const madd = seriesOf('maddison-gdp-per-capita');
  const pts = [];
  for (const s of hap) { if (s.key === 'world') continue; const l = latestOf(s); const ms = madd.find((m) => m.key === s.key); const ml = ms?.points?.at(-1); if (!l || !ml) continue; pts.push({ key: s.key, zh: s.nameZh, en: s.nameEn, hap: l[0], hapY: l[1], gdp: Number(ml[1]), gdpY: String(ml[0]) }); }
  const W = 600, H = 390, L = 54, R = 24, T = 44, B = 42, pw = W - L - R, ph = H - T - B;
  const gmin = 3000, gmax = 70000; const x = (v) => L + ((Math.log10(v) - Math.log10(gmin)) / (Math.log10(gmax) - Math.log10(gmin))) * pw;
  const ymin = 3.2, ymax = 7.4; const y = (v) => T + ph - ((v - ymin) / (ymax - ymin)) * ph;
  let scatter = text(14, 20, '生活满意度 vs 人均 GDP：钱能买到多少幸福？（最新值）', 13, 'currentColor', 'start', 700);
  for (const g of [3000, 5000, 10000, 20000, 40000, 70000]) scatter += line(x(g), T, x(g), T + ph, 'currentColor', 1, 0.08) + text(x(g), T + ph + 16, g >= 1000 ? `${g / 1000}k` : g, 9, 'currentColor', 'middle', 400, 0.55);
  for (const hv of [4, 5, 6, 7]) scatter += line(L, y(hv), L + pw, y(hv), 'currentColor', 1, 0.08) + text(L - 7, y(hv) + 4, hv.toFixed(1), 9, 'currentColor', 'end', 400, 0.55);
  scatter += text(L + pw / 2, H - 10, '人均 GDP（2011 年国际元，对数轴；2022）', 10, 'currentColor', 'middle', 600, 0.7) + `<text x="12" y="${T + ph / 2}" font-size="10" fill="currentColor" opacity="0.7" text-anchor="middle" font-weight="600" transform="rotate(-90 12 ${T + ph / 2})">生活满意度（0–10）</text>`;
  pts.forEach((p, i) => { const col = PALETTE[i % PALETTE.length]; scatter += `<circle cx="${x(p.gdp).toFixed(1)}" cy="${y(p.hap).toFixed(1)}" r="5.8" fill="${col}" stroke="#fff" stroke-width="1"><title>${esc(p.zh)}：满意度 ${p.hap}（${p.hapY}），人均 GDP ${f1(p.gdp)}（${p.gdpY}）</title></circle>` + text(x(p.gdp) + 8, y(p.hap) - 6, `${p.zh} ${p.hap}`, 9.5, col, 'start', 650); });
  scatter += text(14, T + 12, '横轴越右越富，纵轴越高越满意；年份不完全一致', 9.5, 'currentColor', 'start', 450, 0.55);
  // dumbbell happiness first vs latest
  const rows = hap.map((s) => { const p0 = s.points?.[0], p1 = s.points?.at(-1); return { s, a: Number(p0[1]), ay: String(p0[0]), b: Number(p1[1]), by: String(p1[0]), diff: Number(p1[1]) - Number(p0[1]) }; }).filter((r) => Number.isFinite(r.a) && Number.isFinite(r.b)).sort((a, b) => b.b - a.b);
  const W2 = 580, H2 = 54 + rows.length * 27 + 24, L2 = 110, R2 = 100, pw2 = W2 - L2 - R2;
  const hmin = Math.min(3, ...rows.map((r) => Math.min(r.a, r.b))) - 0.3, hmax = Math.max(...rows.map((r) => Math.max(r.a, r.b)), 8) + 0.3;
  const hx = (v) => L2 + ((v - hmin) / (hmax - hmin)) * pw2;
  let dumb = text(14, 20, '生活满意度：最早可得年份 → 最新年份（0–10）', 13, 'currentColor', 'start', 700);
  rows.forEach((r, i) => { const yy = 44 + i * 27; const col = PALETTE[i % PALETTE.length]; dumb += text(L2 - 8, yy + 10, r.s.nameZh, 10.5, 'currentColor', 'end', 550, 0.82) + line(hx(r.a), yy + 5, hx(r.b), yy + 5, col, 2, 0.55) + `<circle cx="${hx(r.a).toFixed(1)}" cy="${yy + 5}" r="3.4" fill="currentColor" opacity="0.35"><title>${esc(r.s.nameZh)} ${r.ay}: ${r.a}</title></circle><circle cx="${hx(r.b).toFixed(1)}" cy="${yy + 5}" r="4.2" fill="${col}"><title>${esc(r.s.nameZh)} ${r.by}: ${r.b}</title></circle>` + text(W2 - 10, yy + 10, `${r.b.toFixed(2)}（${r.diff >= 0 ? '+' : ''}${r.diff.toFixed(2)}）`, 9.5, col, 'end', 650); });
  dumb += text(14, H2 - 10, '灰点=各国最早年份（多为 2011–2013）；彩点=最新（多为 2024–2025）；括号内为变化', 9.5, 'currentColor', 'start', 400, 0.5);
  const best = rows[0], worst = [...rows].sort((a, b) => a.diff - b.diff)[0], up = [...rows].sort((a, b) => b.diff - a.diff)[0];
  const variants = [
    { key: 'happiness-vs-income', labelZh: '生活满意度 vs 人均 GDP', labelEn: 'Life satisfaction vs GDP', svg: svg(W, H, scatter, '生活满意度与人均 GDP'), indicatorIds: ['owid-happiness', 'maddison-gdp-per-capita'], captionZh: `${pts.length} 个经济体：横轴 2022 人均 GDP（对数），纵轴最新生活满意度（${pts[0]?.hapY || '2025'} 等）`, captionEn: `${pts.length} economies: x 2022 GDP per capita (log), y latest life satisfaction (2024–2025)` },
    { key: 'happiness-change', labelZh: '生活满意度变化（最早→最新）', labelEn: 'Happiness change', svg: svg(W2, H2, dumb, '生活满意度变化'), indicatorIds: ['owid-happiness'], captionZh: `最新最高 ${best.s.nameZh} ${best.b.toFixed(2)}；升幅最大 ${up.s.nameZh} +${up.diff.toFixed(2)}，降幅最大 ${worst.s.nameZh} ${worst.diff.toFixed(2)}`, captionEn: `Latest highest ${best.s.nameEn} ${best.b.toFixed(2)}; largest rise ${up.s.nameEn} +${up.diff.toFixed(2)}, largest fall ${worst.s.nameEn} ${worst.diff.toFixed(2)}` }
  ];
  addRoom({
    slug: 'happiness-gap', titleZh: '幸福与收入', titleEn: 'Happiness Gap', subtitleZh: '收入翻了几倍，生活满意度涨了多少？谁更幸福、谁反而下滑？', subtitleEn: 'Income grew many times—did life satisfaction follow?',
    howZh: '散点图：横轴 2022 年人均 GDP（对数），纵轴最新生活满意度（0–10）；哑铃图：每个地点最早与最新生活满意度，括号内为变化。', howEn: 'Scatter: x 2022 GDP per capita (log), y latest life satisfaction (0–10); dumbbell: earliest vs latest satisfaction with change.',
    methodZh: 'OWID Cantril 阶梯（0–10）取 9 个地点各自最早/最新有效年份；人均 GDP 取 Maddison 2022 年值；不插值；散点年份不完全对齐。', methodEn: 'OWID Cantril ladder (0–10): earliest/latest valid year per location; GDP per capita from Maddison 2022; no interpolation; scatter years differ.',
    limitsZh: ['生活满意度是主观调查且年份不连续，不等于福利；收入与幸福的跨国相关不能当作因果；不同国家和年份样本差异大。'], limitsEn: ['Subjective survey with gaps; not a full welfare measure; cross-country correlation is not causal; samples/years differ.'],
    tags: ['happiness', 'wellbeing', 'income'], indicatorIds: ['owid-happiness', 'maddison-gdp-per-capita'], variants
  });
}

// ---------- 27 体重与议会 ----------
{
  const dumbbellRoom = (id, keys, title, firstPref = '1990', zhTitle, enTitle, unit, dec, note) => {
    const all = seriesOf(id); const rows = keys.map((k) => { const s = all.find((z) => z.key === k); if (!s) return null; const pts = (s.points || []).filter((p) => Number.isFinite(Number(p[1]))); if (!pts.length) return null; const first = pts[0]; const target = pts.find((p) => String(p[0]) === firstPref) || pts[Math.max(0, Math.min(pts.length - 1, Math.floor(pts.length * 0.45)))]; const last = pts.at(-1); return { s, a: Number(target[1]), ay: String(target[0]), b: Number(last[1]), by: String(last[0]), diff: Number(last[1]) - Number(target[1]) }; }).filter(Boolean).sort((a, b) => b.b - a.b);
    const W = 580, H = 54 + rows.length * 27 + 24, L = 112, R = 104, pw = W - L - R;
    const vals = rows.flatMap((r) => [r.a, r.b]); const mn = Math.max(0, Math.min(...vals) - 4), mx = Math.max(...vals) + 4;
    const x = (v) => L + ((v - mn) / (mx - mn || 1)) * pw;
    let body = text(14, 20, zhTitle, 13, 'currentColor', 'start', 700);
    rows.forEach((r, i) => { const yy = 44 + i * 27; const col = PALETTE[i % PALETTE.length]; body += text(L - 8, yy + 10, r.s.nameZh, 10.5, 'currentColor', 'end', 550, 0.82) + line(x(r.a), yy + 5, x(r.b), yy + 5, col, 2, 0.55) + `<circle cx="${x(r.a).toFixed(1)}" cy="${yy + 5}" r="3.4" fill="currentColor" opacity="0.35"><title>${esc(r.s.nameZh)} ${r.ay}: ${r.a}${unit}</title></circle><circle cx="${x(r.b).toFixed(1)}" cy="${yy + 5}" r="4.2" fill="${col}"><title>${esc(r.s.nameZh)} ${r.by}: ${r.b}${unit}</title></circle>` + text(W - 10, yy + 10, `${r.b.toFixed(dec)}${unit}（${r.diff >= 0 ? '+' : ''}${r.diff.toFixed(dec)}）`, 9.5, col, 'end', 650); });
    body += text(14, H - 10, note, 9.5, 'currentColor', 'start', 400, 0.5);
    const top = rows[0], rise = [...rows].sort((a, b) => b.diff - a.diff)[0];
    return { svg: svg(W, H, body, zhTitle), captionZh: `${zhTitle}：最新最高 ${top.s.nameZh} ${top.b.toFixed(dec)}${unit}；升幅最大 ${rise.s.nameZh} +${rise.diff.toFixed(dec)} 个百分点`, captionEn: `${enTitle}: latest highest ${top.s.nameEn} ${top.b.toFixed(dec)}${unit}; largest rise ${rise.s.nameEn} +${rise.diff.toFixed(dec)} pp` };
  };
  const keys = ['world', 'chn', 'ind', 'usa', 'bra', 'jpn', 'deu', 'nga', 'gbr'];
  const ow = dumbbellRoom('owid-overweight-adults', keys, '成年人超重比例：1990 → 最新（%，年龄标准化）', '1990', '成年人超重比例：1990 → 最新（%）', 'Adult overweight share: 1990 → latest', '%', 1, '灰点=1990（或最接近年份）；彩点=最新（多为 2024）；括号内为百分点变化');
  const wp = dumbbellRoom('owid-women-in-parliament', keys, '女性议员比例：1990 → 最新（%，议会席位）', '1990', '女性议员比例：1990 → 最新（%）', 'Women in parliament: 1990 → latest', '%', 1, '灰点=1990（或最接近年份）；彩点=最新（多为 2025）；括号内为百分点变化');
  const variants = [
    { key: 'overweight', labelZh: '超重比例：1990 → 2024', labelEn: 'Overweight: 1990 → 2024', svg: ow.svg, indicatorIds: ['owid-overweight-adults'], captionZh: ow.captionZh, captionEn: ow.captionEn },
    { key: 'women-in-parliament', labelZh: '女性议员比例：1990 → 2025', labelEn: 'Women in parliament: 1990 → 2025', svg: wp.svg, indicatorIds: ['owid-women-in-parliament'], captionZh: wp.captionZh, captionEn: wp.captionEn }
  ];
  addRoom({
    slug: 'body-politics', titleZh: '体重与议会', titleEn: 'Body & Politics', subtitleZh: '三十多年里，全球腰围和议会里的女性比例各走了多远？', subtitleEn: 'Over three decades, how did waistlines and women’s parliamentary seats move?',
    howZh: '两张哑铃图：灰点=1990（或最接近年份），彩点=最新年份；横轴为百分比；括号内为相对 1990 的百分点变化。', howEn: 'Two dumbbells: grey = 1990 (or nearest), coloured = latest; x is percent; parentheses show percentage-point change since 1990.',
    methodZh: 'OWID 成年人超重比例（BMI≥25，年龄标准化，两性合并）与 V-Dem 女性议员比例（最佳估计）；9 个地点；不插值。', methodEn: 'OWID age-standardised adult overweight (BMI≥25, both sexes) and V-Dem best estimate of women’s parliamentary seat share; 9 locations; no interpolation.',
    limitsZh: ['超重比例依赖 BMI 且为模型/调查拼接；女性议员比例是席位占比而非实际权力；1990 年部分国家缺失，以最近年份替代并在点提示标出；两者仅并置对照，不做因果解读。'], limitsEn: ['Overweight relies on BMI and mixed models/surveys; seat share is not real power; 1990 missing for some places replaced by nearest year (tooltip shows year); juxtaposition only, not causal.'],
    tags: ['body', 'politics', 'dumbbell'], indicatorIds: ['owid-overweight-adults', 'owid-women-in-parliament'], variants
  });
}

// ---------- 28 世界咽喉要道 ----------
{
  const vessels = seriesOf('portwatch-chokepoint-vessels');
  const trade = seriesOf('portwatch-chokepoint-trade-volume');
  const roll = (pts, n = 30) => pts.map((p, i) => { const a = pts.slice(Math.max(0, i - n + 1), i + 1); return [p[0], a.reduce((s, x) => s + x[1], 0) / a.length]; });
  // small multiples: 8 chokepoints, 30-day average
  const W = 640, H = 436, cols = 4, rows = 2, cw = (W - 28) / cols, ch = (H - 44) / rows;
  let body = text(14, 20, '全球 8 大咽喉要道：每日通航船舶（30 日均线，2019–2026）', 13, 'currentColor', 'start', 700);
  const latestRows = [];
  vessels.forEach((s, i) => {
    const pts = s.points || []; if (pts.length < 10) return;
    const avg = roll(pts, 30).filter((_, j) => j % 7 === 0 || j === pts.length - 1);
    const vals = avg.map((p) => p[1]); const mn = Math.min(...vals), mx = Math.max(...vals);
    const ox = 14 + (i % cols) * cw, oy = 40 + Math.floor(i / cols) * ch, px = ox + 8, pw = cw - 18, py = oy + 46, ph = ch - 68;
    const x = (j) => px + (j / Math.max(1, avg.length - 1)) * pw, y = (v) => py + ph - ((v - mn) / (mx - mn || 1)) * ph;
    const col = PALETTE[i % PALETTE.length]; const rawLast = pts.at(-1);
    body += `<rect x="${ox}" y="${oy}" width="${cw - 6}" height="${ch - 6}" rx="8" fill="currentColor" opacity="0.045"/>`;
    body += text(px, oy + 16, s.nameZh, 10.5, 'currentColor', 'start', 650, 0.85) + text(ox + cw - 14, oy + 16, `${rawLast[1]} 艘`, 12, col, 'end', 750);
    body += text(px, oy + 30, `最新 ${rawLast[0]} · 30日均值 ${(avg.at(-1)[1]).toFixed(1)}`, 8.5, 'currentColor', 'start', 400, 0.55);
    body += `<polyline fill="none" stroke="${col}" stroke-width="1.8" points="${avg.map((p, j) => `${x(j).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' ')}"/>`;
    body += line(px, py + ph, px + pw, py + ph, 'currentColor', 1, 0.18) + text(px, py + ph + 12, '2019', 8, 'currentColor', 'start', 400, 0.5) + text(px + pw, py + ph + 12, '2026', 8, 'currentColor', 'end', 400, 0.5);
    latestRows.push({ s, last: rawLast, avg90: pts.slice(-90).reduce((a, b) => a + b[1], 0) / Math.min(90, pts.length) });
  });
  body += text(14, H - 8, '小图=该海峡/运河每 30 日均值（每 7 天抽样绘制）；大数字=最新交易日原始值；数据：IMF PortWatch', 9, 'currentColor', 'start', 400, 0.5);
  // trade lines top 4
  const pickKeys = ['suez-canal', 'panama-canal', 'strait-of-hormuz', 'malacca-strait'];
  const td = pickKeys.map((k) => trade.find((s) => s.key === k)).filter(Boolean);
  const W2 = 620, H2 = 360, L2 = 56, R2 = 128, T2 = 44, B2 = 38, pw2 = W2 - L2 - R2, ph2 = H2 - T2 - B2;
  const rolled = td.map((s) => ({ s, avg: roll(s.points || [], 30).filter((_, j) => j % 7 === 0 || j === (s.points || []).length - 1) }));
  const allVals = rolled.flatMap((d) => d.avg.map((p) => p[1])); const tmn = Math.min(...allVals) * 0.92, tmx = Math.max(...allVals) * 1.05;
  const tx = (j, n) => L2 + (j / Math.max(1, n - 1)) * pw2, ty = (v) => T2 + ph2 - ((v - tmn) / (tmx - tmn || 1)) * ph2;
  let tbody = text(14, 20, '四大咽喉要道：每日估计贸易量（百万吨/日，30 日均线）', 13, 'currentColor', 'start', 700);
  for (const tv of nice(tmn, tmx, 4)) tbody += line(L2, ty(tv), L2 + pw2, ty(tv), 'currentColor', 1, 0.1) + text(L2 - 7, ty(tv) + 4, f1(tv), 9.5, 'currentColor', 'end', 400, 0.6);
  rolled.forEach((d, i) => { const col = PALETTE[i % PALETTE.length]; const n = d.avg.length; tbody += `<polyline fill="none" stroke="${col}" stroke-width="2.1" points="${d.avg.map((p, j) => `${tx(j, n).toFixed(1)},${ty(p[1]).toFixed(1)}`).join(' ')}"/>`; const rawLast = d.s.points.at(-1); tbody += text(W2 - 12, T2 + 4 + i * 16, `${d.s.nameZh} ${rawLast[1].toFixed(2)}`, 10, col, 'end', 650); });
  tbody += text(L2, H2 - 14, '2019', 9.5, 'currentColor', 'start', 400, 0.55) + text(L2 + pw2, H2 - 14, '2026', 9.5, 'currentColor', 'end', 400, 0.55) + text(14, H2 - 6, '估计贸易量=船舶载重吨×模型估计载荷率（公吨÷1e6）；非海关统计', 8.5, 'currentColor', 'start', 400, 0.5);
  const topV = [...latestRows].sort((a, b) => b.last[1] - a.last[1])[0], lowV = [...latestRows].sort((a, b) => a.last[1] - b.last[1])[0];
  const variants = [
    { key: 'vessels', labelZh: '8 大咽喉要道：通航船舶', labelEn: '8 chokepoints: vessel transits', svg: svg(W, H, body, '世界咽喉要道通航船舶'), indicatorIds: ['portwatch-chokepoint-vessels'], captionZh: `最新交易日 ${lowV.last[0]}：最高 ${topV.s.nameZh} ${topV.last[1]} 艘，最低 ${lowV.s.nameZh} ${lowV.last[1]} 艘（8 个咽喉要道，2019–2026）`, captionEn: `Latest ${lowV.last[0]}: highest ${topV.s.nameEn} ${topV.last[1]} vessels, lowest ${lowV.s.nameEn} ${lowV.last[1]} (8 chokepoints, 2019–2026)` },
    { key: 'trade', labelZh: '四大咽喉要道：估计贸易量', labelEn: 'Four chokepoints: estimated trade', svg: svg(W2, H2, tbody, '咽喉要道估计贸易量'), indicatorIds: ['portwatch-chokepoint-trade-volume'], captionZh: '苏伊士、巴拿马、霍尔木兹、马六甲 2019–2026 日度估计贸易量（30 日均线）', captionEn: 'Suez, Panama, Hormuz, Malacca daily estimated trade volume 2019–2026 (30-day average)' }
  ];
  addRoom({
    slug: 'chokepoint-pulse', titleZh: '世界咽喉要道', titleEn: 'Chokepoint Pulse', subtitleZh: '苏伊士、巴拿马、霍尔木兹、马六甲……每天有多少船、多少货穿过世界最窄的门？', subtitleEn: 'How many ships and how much trade pass through the world’s narrowest gates each day?',
    howZh: '8 张小多图=8 个海峡/运河的 30 日均通航船舶（每 7 天抽样画点）；大数字=最新交易日原始通航量；折线图=四大咽喉要道 30 日均估计贸易量（百万吨/日）。', howEn: 'Eight small multiples show 30-day average vessel transits (weekly sampling); big numbers = latest raw day; lines show 30-day average estimated trade (million tonnes/day) for four chokepoints.',
    methodZh: 'IMF PortWatch Daily_Chokepoints_Data 原始值（2019-01-01–2026-12-27，各 2,918 天）；n_total 为每日通航呼叫，capacity 实为估计贸易量（公吨÷1e6 转百万吨/日）；30 日均线仅用于图形。', methodEn: 'IMF PortWatch Daily_Chokepoints_Data raw values (2019-01-01–2026-12-27, 2,918 days each); n_total = daily transit calls; capacity is estimated trade volume (tonnes/1e6); 30-day average for display only.',
    limitsZh: ['基于 AIS 与模型估计，非海关统计；同一船跨日只计一次并设 48 小时阈值；地缘冲突、天气、数据修订会改变序列；部分咽喉要道（如霍尔木兹）近期水平显著低于历史常态，需结合原始数据页与数据修订核对，不能凭图推断原因。'], limitsEn: ['AIS/model estimates, not customs; multi-day transits count once with 48h threshold; geopolitical events, weather and revisions matter; some chokepoints (e.g. Hormuz) are far below historical norms recently—check raw data/revisions and do not infer causes from the chart alone.'],
    tags: ['shipping', 'trade', 'chokepoint'], indicatorIds: ['portwatch-chokepoint-vessels', 'portwatch-chokepoint-trade-volume'], variants
  });
}

// ---------- 29 注意力温度计 ----------
{
  const makeAttention = (id) => {
    const series = seriesOf(id);
    const W = 620, H = 360, L = 54, R = 104, T = 44, B = 40, pw = W - L - R, ph = H - T - B;
    const idxed = series.map((s) => { const base = (s.points || []).slice(0, 12).map((p) => p[1]); const b = base.reduce((a, c) => a + c, 0) / Math.max(1, base.length); return { s, pts: (s.points || []).map((p, i) => [p[0], b > 0 ? +(p[1] / b * 100).toFixed(1) : null, i]).filter((p) => p[1] != null) }; }).filter((d) => d.pts.length > 10);
    const allVals = idxed.flatMap((d) => d.pts.map((p) => p[1])); const mn = 0, mx = Math.max(...allVals) * 1.06;
    const maxN = Math.max(...idxed.map((d) => d.pts.length)); const x = (i) => L + (i / Math.max(1, maxN - 1)) * pw, y = (v) => T + ph - ((v - mn) / (mx - mn || 1)) * ph;
    let body = text(14, 20, `${id.endsWith('-zh') ? '中文维基' : '英文维基'}经济词条注意力：以 2015-07 至 2016-06 月均=100`, 13, 'currentColor', 'start', 700);
    for (const tv of nice(0, mx, 4)) body += line(L, y(tv), L + pw, y(tv), 'currentColor', 1, 0.1) + text(L - 7, y(tv) + 4, `${tv.toFixed(0)}`, 9.5, 'currentColor', 'end', 400, 0.6);
    idxed.forEach((d, i) => { const col = PALETTE[i % PALETTE.length]; body += `<polyline fill="none" stroke="${col}" stroke-width="1.9" opacity="0.9" points="${d.pts.map((p) => `${x(p[2]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' ')}"/>`; const last = d.pts.at(-1); body += text(W - 10, T + 2 + i * 14, `${d.s.nameZh.replace(/（.*$/, '')} ${last[1].toFixed(0)}`, 9.5, col, 'end', 650); });
    const first = idxed[0].pts[0][0], lastM = idxed[0].pts.at(-1)[0];
    body += text(L, T + ph + 18, first, 9.5, 'currentColor', 'start', 400, 0.55) + text(L + pw, T + ph + 18, lastM, 9.5, 'currentColor', 'end', 400, 0.55) + text(L, H - 8, '以最早 12 个月均值=100 的指数（非绝对浏览量）；原始月浏览量见指标页', 9, 'currentColor', 'start', 400, 0.5);
    const peak = idxed.flatMap((d) => d.pts.map((p) => ({ name: d.s.nameZh.replace(/（.*$/, ''), m: p[0], v: p[1] }))).sort((a, b) => b.v - a.v)[0];
    return { svg: svg(W, H, body, '维基百科经济词条注意力指数'), peak, latest: idxed.map((d) => ({ name: d.s.nameZh.replace(/（.*$/, ''), v: d.pts.at(-1)[1] })), count: idxed[0]?.pts.length || 0 };
  };
  const en = makeAttention('wikimedia-econ-attention-en'), zh = makeAttention('wikimedia-econ-attention-zh');
  const blurb = (r) => `最高峰：${r.peak.name} ${r.peak.m} 达 ${r.peak.v.toFixed(0)}（=基准的 ${(r.peak.v / 100).toFixed(1)} 倍）；最新：${r.latest.map((x) => `${x.name} ${x.v.toFixed(0)}`).join('、')}`;
  const variants = [
    { key: 'english', labelZh: '英文维基 6 词条注意力', labelEn: 'English Wikipedia attention', svg: en.svg, indicatorIds: ['wikimedia-econ-attention-en'], captionZh: blurb(en), captionEn: `Peak ${en.peak.name} ${en.peak.m} at ${en.peak.v.toFixed(0)}; latest ${en.latest.map((x) => `${x.name} ${x.v.toFixed(0)}`).join(', ')}` },
    { key: 'chinese', labelZh: '中文维基 6 词条注意力', labelEn: 'Chinese Wikipedia attention', svg: zh.svg, indicatorIds: ['wikimedia-econ-attention-zh'], captionZh: blurb(zh), captionEn: `Peak ${zh.peak.name} ${zh.peak.m} at ${zh.peak.v.toFixed(0)}; latest ${zh.latest.map((x) => `${x.name} ${x.v.toFixed(0)}`).join(', ')}` }
  ];
  addRoom({
    slug: 'attention-barometer', titleZh: '注意力温度计', titleEn: 'Attention Barometer', subtitleZh: '通胀、衰退、失业、关税、比特币、黄金……公众什么时候突然开始搜这些词？', subtitleEn: 'When does the public suddenly start looking up inflation, recession, tariffs or Bitcoin?',
    howZh: '每条线=一个经济金融维基词条的月浏览量指数：以该词最早 12 个月（2015-07–2016-06）月均=100；100=与基准期持平，200=翻倍；不是绝对浏览量。', howEn: 'Each line is a monthly pageview index for an economic topic (first 12 months 2015-07–2016-06 = 100); 100 = baseline, 200 = double; not absolute views.',
    methodZh: 'Wikimedia Pageviews REST API per-article 月度量（all-access, user, project=en.wikipedia / zh.wikipedia），2015-07 至 2026-11；每词条用最早 12 个完整月均值归一化为 100；不插值。', methodEn: 'Wikimedia Pageviews REST API per-article monthly views (all-access, user, en/zh Wikipedia), 2015-07 to 2026-11; each topic normalised to its first 12-month average = 100; no interpolation.',
    limitsZh: ['浏览量是注意力而非民意或实际行为；只计人类用户（agent=user）；页面更名、重定向、机器人过滤与统计口径变化都会造成断点；中文与英文维基受众不可比。'], limitsEn: ['Pageviews measure attention, not opinion or behaviour; human users only (agent=user); renames, redirects, bot filtering and methodology changes create breaks; English and Chinese audiences are not comparable.'],
    tags: ['attention', 'wikipedia', 'culture'], indicatorIds: ['wikimedia-econ-attention-en', 'wikimedia-econ-attention-zh'], variants
  });
}

// ---------- 30 英国房价脉搏 ----------
{
  const idx = seriesOf('ukhpi-house-price-index');
  const avg = seriesOf('ukhpi-average-price');
  const W = 640, H = 390, L = 54, R = 116, T = 44, B = 40, pw = W - L - R, ph = H - T - B;
  const allVals = idx.flatMap((s) => (s.points || []).map((p) => Number(p[1]))).filter(Number.isFinite);
  const mn = Math.min(...allVals) * 0.95, mx = Math.max(...allVals) * 1.03;
  const maxN = Math.max(...idx.map((s) => s.points.length)); const x = (i) => L + (i / Math.max(1, maxN - 1)) * pw, y = (v) => T + ph - ((v - mn) / (mx - mn || 1)) * ph;
  let body = text(14, 20, '英国房价指数：5 个地区，1995-01 → 2026-10（2015-01=100）', 13, 'currentColor', 'start', 700);
  for (const tv of nice(mn, mx, 5)) body += line(L, y(tv), L + pw, y(tv), 'currentColor', 1, 0.1) + text(L - 7, y(tv) + 4, tv.toFixed(0), 9.5, 'currentColor', 'end', 400, 0.6);
  for (const yr of [1995, 2000, 2005, 2010, 2015, 2020, 2026]) { const i = idx[0].points.findIndex((p) => String(p[0]).startsWith(String(yr))); if (i >= 0) body += line(x(i), T, x(i), T + ph, 'currentColor', 1, 0.06) + text(x(i), T + ph + 18, yr, 9.5, 'currentColor', 'middle', 400, 0.55); }
  idx.forEach((s, i) => { const col = PALETTE[i % PALETTE.length]; body += `<polyline fill="none" stroke="${col}" stroke-width="${i === 0 ? 2.6 : 1.9}" opacity="0.92" points="${s.points.map((p, j) => `${x(j).toFixed(1)},${y(Number(p[1])).toFixed(1)}`).join(' ')}"/>`; const last = s.points.at(-1); body += text(W - 10, T + 4 + i * 16, `${s.nameZh} ${Number(last[1]).toFixed(1)}`, 10, col, 'end', 650); });
  body += text(L, H - 8, 'UKHPI 非官方统计；登记滞后 1–2 个月，北爱尔兰按季更新；来源：HM Land Registry（OGL v3.0）', 9, 'currentColor', 'start', 400, 0.5);
  const rows = avg.map((s) => ({ s, last: s.points.at(-1) })).sort((a, b) => b.last[1] - a.last[1]);
  const W2 = 580, H2 = 54 + rows.length * 30 + 24, L2 = 104, R2 = 104, pw2 = W2 - L2 - R2; const maxP = Math.max(...rows.map((r) => r.last[1]));
  let bars = text(14, 20, '平均住宅成交价（最新 2026-10，英镑）', 13, 'currentColor', 'start', 700);
  rows.forEach((r, i) => { const yy = 44 + i * 30; const col = PALETTE[i % PALETTE.length]; bars += text(L2 - 8, yy + 13, r.s.nameZh, 11, 'currentColor', 'end', 550, 0.82) + rect(L2, yy, Math.max(2, (r.last[1] / maxP) * pw2), 18, col, 0.82, 4) + text(W2 - 10, yy + 13, `£${Math.round(r.last[1]).toLocaleString('en-US')}`, 10, col, 'end', 650); });
  bars += text(14, H2 - 10, '价格水平受房屋结构、地区与成交构成影响；不构成投资建议', 9, 'currentColor', 'start', 400, 0.5);
  const uk = idx.find((s) => s.key === 'united_kingdom');
  const peak = uk.points.reduce((a, b) => Number(b[1]) > Number(a[1]) ? b : a, uk.points[0]);
  const variants = [
    { key: 'index-lines', labelZh: '五地区房价指数（1995–2026）', labelEn: 'Five-region house price index', svg: svg(W, H, body, '英国房价指数'), indicatorIds: ['ukhpi-house-price-index'], captionZh: `英国最新指数 ${Number(uk.points.at(-1)[1]).toFixed(1)}（${uk.points.at(-1)[0]}），峰值 ${Number(peak[1]).toFixed(1)}（${peak[0]}）；苏格兰最新 ${Number(idx.find((s) => s.key === 'scotland').points.at(-1)[1]).toFixed(1)}，北爱尔兰 ${Number(idx.find((s) => s.key === 'northern_ireland').points.at(-1)[1]).toFixed(1)}`, captionEn: `UK latest index ${Number(uk.points.at(-1)[1]).toFixed(1)} (${uk.points.at(-1)[0]}), peak ${Number(peak[1]).toFixed(1)} (${peak[0]}); Scotland latest ${Number(idx.find((s) => s.key === 'scotland').points.at(-1)[1]).toFixed(1)}, Northern Ireland ${Number(idx.find((s) => s.key === 'northern_ireland').points.at(-1)[1]).toFixed(1)}` },
    { key: 'average-price', labelZh: '五地区平均成交价排行（2026-10）', labelEn: 'Average price ranking (Oct 2026)', svg: svg(W2, H2, bars, '英国平均住宅成交价'), indicatorIds: ['ukhpi-average-price'], captionZh: `2026-10 平均价最高 ${rows[0].s.nameZh} £${Math.round(rows[0].last[1]).toLocaleString('en-US')}，最低 ${rows.at(-1).s.nameZh} £${Math.round(rows.at(-1).last[1]).toLocaleString('en-US')}`, captionEn: `Oct 2026 average highest ${rows[0].s.nameEn} £${Math.round(rows[0].last[1]).toLocaleString('en-US')}, lowest ${rows.at(-1).s.nameEn} £${Math.round(rows.at(-1).last[1]).toLocaleString('en-US')}` }
  ];
  addRoom({
    slug: 'uk-house-price', titleZh: '英国房价脉搏', titleEn: 'UK House Price Pulse', subtitleZh: '从 1995 到 2026，英国与四地区的房价指数怎么走？哪里最贵、哪里涨得最猛？', subtitleEn: 'How did UK and regional house prices move from 1995 to 2026—and where is the most expensive market?',
    howZh: '折线图：英国与英格兰、威尔士、苏格兰、北爱尔兰的 UKHPI 月度指数（2015=100）；条形图：2026-10 平均住宅成交价排行。', howEn: 'Lines: monthly UKHPI (2015=100) for UK, England, Wales, Scotland and Northern Ireland; bars: average residential price ranking for Oct 2026.',
    methodZh: 'HM Land Registry UKHPI SPARQL 端点（MonthlyIndicesByRegion）：housePriceIndex 与 averagePrice 月度原始值，1995-01 至 2026-10，5 个地区；不插值。', methodEn: 'HM Land Registry UKHPI SPARQL endpoint (MonthlyIndicesByRegion): monthly housePriceIndex and averagePrice, 1995-01 to 2026-10, five regions; no interpolation.',
    limitsZh: ['UKHPI 基于实际成交登记，存在 1–2 个月登记滞后与后续修订；北爱尔兰按季度更新；平均价受成交房屋类型与地区构成影响，指数为 2015=100 的相对价格，不等于每平米单价；非官方统计，不构成投资建议。'], limitsEn: ['UKHPI is based on registrations with a 1–2 month lag and later revisions; Northern Ireland updates quarterly; average price mixes property types/regions; index is relative (2015=100), not price per square metre; not an official statistic or investment advice.'],
    tags: ['housing', 'uk', 'ukhpi'], indicatorIds: ['ukhpi-house-price-index', 'ukhpi-average-price'], variants
  });
}

// ---------- 31 气候与粮仓 ----------
{
  const temp = seriesOf('prism-monthly-tmean');
  const W = 640, H = 390, L = 50, R = 108, T = 44, B = 40, pw = W - L - R, ph = H - T - B;
  const allVals = temp.flatMap((s) => (s.points || []).map((p) => Number(p[1]))).filter(Number.isFinite);
  const mn = Math.floor(Math.min(...allVals) - 2), mx = Math.ceil(Math.max(...allVals) + 2);
  const maxN = Math.max(...temp.map((s) => s.points.length)); const x = (i) => L + (i / Math.max(1, maxN - 1)) * pw, y = (v) => T + ph - ((v - mn) / (mx - mn || 1)) * ph;
  let body = text(14, 20, '美国六城月平均气温：2015-01 → 2026-10（°C）', 13, 'currentColor', 'start', 700);
  for (const tv of nice(mn, mx, 5)) body += line(L, y(tv), L + pw, y(tv), 'currentColor', 1, 0.1) + text(L - 7, y(tv) + 4, tv.toFixed(0), 9.5, 'currentColor', 'end', 400, 0.6);
  for (const yr of [2015, 2017, 2019, 2021, 2023, 2025]) { const i = temp[0].points.findIndex((p) => String(p[0]).startsWith(String(yr))); if (i >= 0) body += line(x(i), T, x(i), T + ph, 'currentColor', 1, 0.06) + text(x(i), T + ph + 18, yr, 9.5, 'currentColor', 'middle', 400, 0.55); }
  temp.forEach((s, i) => { const col = PALETTE[i % PALETTE.length]; body += `<polyline fill="none" stroke="${col}" stroke-width="1.7" opacity="0.88" points="${s.points.map((p, j) => `${x(j).toFixed(1)},${y(Number(p[1])).toFixed(1)}`).join(' ')}"/>`; const last = s.points.at(-1); body += text(W - 10, T + 4 + i * 16, `${s.nameZh} ${Number(last[1]).toFixed(1)}°C`, 10, col, 'end', 650); });
  body += text(L, H - 8, 'PRISM 4km 网格（4kmD2，provisional）城市中心坐标值；来源：PRISM Climate Group, Oregon State University', 8.5, 'currentColor', 'start', 400, 0.5);
  const maize = seriesOf('faostat-maize-production');
  const rows = maize.map((s) => ({ s, last: s.points.at(-1) })).sort((a, b) => b.last[1] - a.last[1]);
  const W2 = 580, H2 = 54 + rows.length * 27 + 24, L2 = 92, R2 = 84, pw2 = W2 - L2 - R2; const maxM = Math.max(...rows.map((r) => r.last[1]));
  let bars = text(14, 20, '玉米产量排行：2024 年，12 个主产国（百万吨）', 13, 'currentColor', 'start', 700);
  rows.forEach((r, i) => { const yy = 42 + i * 27; const col = PALETTE[i % PALETTE.length]; bars += text(L2 - 8, yy + 12, r.s.nameZh, 10.5, 'currentColor', 'end', 550, 0.82) + rect(L2, yy, Math.max(2, (r.last[1] / maxM) * pw2), 16, col, 0.82, 4) + text(W2 - 10, yy + 12, `${(r.last[1] / 1e6).toFixed(1)}`, 10, col, 'end', 650); });
  bars += text(14, H2 - 10, 'FAOSTAT 2024 年原始产量（吨÷1e6）；产量≠库存或出口；来源：FAO, FAOSTAT（CC BY 4.0）', 9, 'currentColor', 'start', 400, 0.5);
  const hot = temp.find((s) => s.key === 'miami'), cool = temp.find((s) => s.key === 'seattle');
  const variants = [
    { key: 'city-temperatures', labelZh: '六城月平均气温', labelEn: 'Six-city monthly mean temperature', svg: svg(W, H, body, '美国六城月平均气温'), indicatorIds: ['prism-monthly-tmean'], captionZh: `2026-10 最暖 ${hot.nameZh} ${Number(hot.points.at(-1)[1]).toFixed(1)}°C，最凉 ${cool.nameZh} ${Number(cool.points.at(-1)[1]).toFixed(1)}°C；六城均呈显著季节波动`, captionEn: `Oct 2026 warmest ${hot.nameEn} ${Number(hot.points.at(-1)[1]).toFixed(1)}°C, coolest ${cool.nameEn} ${Number(cool.points.at(-1)[1]).toFixed(1)}°C; strong seasonality in all six cities` },
    { key: 'maize-rank', labelZh: '2024 玉米产量排行', labelEn: '2024 maize production ranking', svg: svg(W2, H2, bars, '2024 玉米产量排行'), indicatorIds: ['faostat-maize-production'], captionZh: `2024 年玉米产量最高 ${rows[0].s.nameZh} ${(rows[0].last[1] / 1e6).toFixed(1)} 百万吨，其次 ${rows[1].s.nameZh} ${(rows[1].last[1] / 1e6).toFixed(1)} 百万吨`, captionEn: `2024 maize production highest in ${rows[0].s.nameEn} ${(rows[0].last[1] / 1e6).toFixed(1)} Mt, followed by ${rows[1].s.nameEn} ${(rows[1].last[1] / 1e6).toFixed(1)} Mt` }
  ];
  addRoom({
    slug: 'climate-harvest', titleZh: '气候与粮仓', titleEn: 'Climate & Harvest', subtitleZh: '六座美国城市的月气温节律，对比全球 12 个主产国的玉米产量版图。', subtitleEn: 'Monthly temperature rhythms in six US cities, set against the global maize production map of 12 major producers.',
    howZh: '折线图：六座城市 2015-01 至 2026-10 的 PRISM 月平均气温（°C）；条形图：FAOSTAT 2024 年玉米产量（百万吨，12 国）。', howEn: 'Lines: PRISM monthly mean temperature (°C) for six US cities, 2015-01 to 2026-10; bars: FAOSTAT 2024 maize production (million tonnes, 12 countries).',
    methodZh: 'PRISM Data Explorer monthly time series（4km、4kmD2、SI、provisional）取城市中心网格月平均气温；FAOSTAT QCL Item=Maize (corn)（56），Element=Production，单位 t，2024 年原始值÷1e6 转百万吨；不插值、不聚合。', methodEn: 'PRISM Data Explorer monthly time series (4km, 4kmD2, SI, provisional) at city-centre grid cells; FAOSTAT QCL Item=Maize (corn) (56), Element=Production, unit t, 2024 raw value ÷1e6 for million tonnes; no interpolation or aggregation.',
    limitsZh: ['城市网格气温代表网格点而非整个都市区；PRISM 为 provisional 数据；玉米产量为国家报告/估算的年度实物量，受气候、价格、政策与统计修订影响；两图仅并置呈现，不构成因果推断。'], limitsEn: ['City grid temperature represents a grid cell, not the whole metro; PRISM is provisional; maize production is nationally reported/estimated annual physical output affected by weather, prices, policy and revisions; the two panels are juxtaposed, not causal.'],
    tags: ['climate', 'agriculture', 'food'], indicatorIds: ['prism-monthly-tmean', 'faostat-maize-production'], variants
  });
}

// ---------- 32-36 IMF WEO theme rooms (R82 / Wave D3) ----------
{
  const C16 = [
    ['usa', '美国', 'United States'], ['chn', '中国', 'China'], ['jpn', '日本', 'Japan'], ['deu', '德国', 'Germany'],
    ['ind', '印度', 'India'], ['gbr', '英国', 'United Kingdom'], ['fra', '法国', 'France'], ['ita', '意大利', 'Italy'],
    ['bra', '巴西', 'Brazil'], ['can', '加拿大', 'Canada'], ['kor', '韩国', 'Korea'], ['aus', '澳大利亚', 'Australia'],
    ['esp', '西班牙', 'Spain'], ['mex', '墨西哥', 'Mexico'], ['idn', '印度尼西亚', 'Indonesia'], ['nld', '荷兰', 'Netherlands']
  ];
  const mean = (a) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
  const avgByCountry = (id, fromYear, toYear) => {
    const out = new Map();
    for (const [k] of C16) {
      const m = annualMap(pickSeries(id, k));
      const vals = [...m.entries()].filter(([y]) => Number(y) >= fromYear && Number(y) <= toYear).map(([, v]) => v);
      if (vals.length >= 5) out.set(k, { avg: mean(vals), n: vals.length });
    }
    return out;
  };
  const lineVariant = (id, keys, titleZh, titleEn, { fromYear = 1980, toYear = 2025 } = {}) => {
    const series = keys.map((k) => { const s = pickSeries(id, k); if (!s) return null; const m = annualMap(s); return { k, nameZh: s.nameZh || k, nameEn: s.nameEn || k, pts: [...m.entries()].filter(([y]) => Number(y) >= fromYear && Number(y) <= toYear).sort((a, b) => a[0].localeCompare(b[0])) }; }).filter((x) => x && x.pts.length >= 3);
    if (!series.length) return null;
    const allVals = series.flatMap((s) => s.pts.map((p) => p[1])); const min = Math.min(...allVals), max = Math.max(...allVals); const ticks = nice(min, max, 5);
    const W = 560, H = 310, L = 54, R = 106, T = 38, B = 34, pw = W - L - R, ph = H - T - B;
    const x = (yr) => L + ((Number(yr) - fromYear) / Math.max(1, toYear - fromYear)) * pw; const y = (v) => T + ph - ((v - ticks[0]) / Math.max(1e-9, ticks.at(-1) - ticks[0])) * ph;
    let body = text(14, 20, titleZh, 13, 'currentColor', 'start', 700);
    for (const tv of ticks) body += line(L, y(tv), L + pw, y(tv), 'currentColor', 1, 0.1) + text(L - 7, y(tv) + 4, f1(tv), 9.5, 'currentColor', 'end', 400, 0.6);
    if (ticks[0] < 0 && ticks.at(-1) > 0) body += line(L, y(0), L + pw, y(0), 'currentColor', 1.2, 0.35, '4 3');
    for (const yr of [fromYear, Math.round((fromYear + toYear) / 2), toYear]) body += line(x(yr), T, x(yr), T + ph, 'currentColor', 1, 0.06) + text(x(yr), T + ph + 18, String(yr), 9.5, 'currentColor', 'middle', 400, 0.55);
    series.forEach((s, i) => { const col = ENTITY_COLORS[s.k] || PALETTE[i % PALETTE.length]; body += `<polyline fill="none" stroke="${col}" stroke-width="2.1" opacity="0.9" points="${s.pts.map(([yr, v]) => `${x(yr).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/>`; const last = s.pts.at(-1); body += text(L + pw + 7, T + 6 + i * 17, `${s.nameZh} ${f1(last[1])}`, 9.5, col, 'start', 650); });
    body += text(14, H - 10, 'IMF WEO 历史值（1980–2025），不做预测或插值；单位与口径见指标页', 8.8, 'currentColor', 'start', 400, 0.5);
    return { svg: svg(W, H, body, titleZh), latest: series.map((s) => `${s.nameZh} ${f1(s.pts.at(-1)[1])}`).join('，'), latestEn: series.map((s) => `${s.nameEn} ${f1(s.pts.at(-1)[1])}`).join(', ') };
  };
  const scatterVariant = (xId, yId, xZh, xEn, yZh, yEn, titleZh, titleEn, fromYear, toYear, { logX = false, yearsAvgLabel = '' } = {}) => {
    const xa = avgByCountry(xId, fromYear, toYear), ya = avgByCountry(yId, fromYear, toYear);
    const pts = C16.filter(([k]) => xa.has(k) && ya.has(k)).map(([k, zh, en], i) => ({ k, zh, en, x: xa.get(k).avg, y: ya.get(k).avg, n: Math.min(xa.get(k).n, ya.get(k).n), col: ENTITY_COLORS[k] || PALETTE[i % PALETTE.length] }));
    if (pts.length < 5) return null;
    const r = corr(pts.map((p) => p.x), pts.map((p) => p.y));
    const tx = logX ? pts.map((p) => Math.log10(Math.max(p.x, 1))) : pts.map((p) => p.x); const ty = pts.map((p) => p.y);
    const xMin = Math.min(...tx), xMax = Math.max(...tx), yMin = Math.min(...ty), yMax = Math.max(...ty);
    const xt = nice(xMin, xMax, 5), yt = nice(yMin, yMax, 5);
    const W = 560, H = 390, L = 60, R = 26, T = 42, B = 50, pw = W - L - R, ph = H - T - B;
    const xOf = (v) => L + ((logX ? Math.log10(Math.max(v, 1)) : v) - xt[0]) / Math.max(1e-9, xt.at(-1) - xt[0]) * pw;
    const yOf = (v) => T + ph - (v - yt[0]) / Math.max(1e-9, yt.at(-1) - yt[0]) * ph;
    let body = text(14, 20, titleZh, 13, 'currentColor', 'start', 700) + text(14, 35, `${yearsAvgLabel} 横轴：${xZh} · 纵轴：${yZh} · r = ${r == null ? '—' : r}（描述性）`, 9.5, 'currentColor', 'start', 400, 0.62);
    for (const tv of yt) body += line(L, yOf(tv), L + pw, yOf(tv), 'currentColor', 1, 0.1) + text(L - 7, yOf(tv) + 4, logX ? f1(tv) : f1(tv), 9.5, 'currentColor', 'end', 400, 0.6);
    for (const tv of xt) body += line(xOf(logX ? Math.pow(10, tv) : tv), T, xOf(logX ? Math.pow(10, tv) : tv), T + ph, 'currentColor', 1, 0.08) + text(xOf(logX ? Math.pow(10, tv) : tv), T + ph + 18, logX ? f1(Math.pow(10, tv)) : f1(tv), 9.5, 'currentColor', 'middle', 400, 0.6);
    if (yt[0] < 0 && yt.at(-1) > 0) body += line(L, yOf(0), L + pw, yOf(0), 'currentColor', 1.1, 0.35, '4 3');
    if (!logX && xt[0] < 0 && xt.at(-1) > 0) body += line(xOf(0), T, xOf(0), T + ph, 'currentColor', 1.1, 0.35, '4 3');
    pts.forEach((p) => { const cx = xOf(p.x), cy = yOf(p.y); body += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6.4" fill="${p.col}" opacity="0.92" stroke="#fff" stroke-width="1.2"><title>${esc(p.zh)}（${p.k.toUpperCase()}）: ${xZh} ${f1(p.x)} / ${yZh} ${f1(p.y)} · ${p.n} 年</title></circle>` + text(cx + 8, cy + 3.5, p.k.toUpperCase(), 9, 'currentColor', 'start', 650, 0.85); });
    body += text(14, H - 12, 'IMF WEO 历史值均值；r 为探索性同期相关，不代表因果；样本为 16 个经济体', 8.8, 'currentColor', 'start', 400, 0.5);
    const top = [...pts].sort((a, b) => b.y - a.y).slice(0, 2).map((p) => `${p.zh} ${f1(p.y)}`).join('、');
    const low = [...pts].sort((a, b) => a.y - b.y).slice(0, 2).map((p) => `${p.zh} ${f1(p.y)}`).join('、');
    return { svg: svg(W, H, body, titleZh), r, captionZh: `16 个经济体 ${yearsAvgLabel}均值：r=${r == null ? '—' : r}（描述性，非因果）；${yZh}最高 ${top}，最低 ${low}`, captionEn: `16 economies, ${yearsAvgLabel} averages: r=${r == null ? '—' : r} (descriptive, non-causal); highest ${yZh}: ${pts.slice().sort((a, b) => b.y - a.y).slice(0, 2).map((p) => `${p.en} ${f1(p.y)}`).join(', ')}` };
  };
  const addWeoRoom = (room) => addRoom({ schema: 'room/v1', ...room });

  // 32 debt & growth mirror
  {
    const variants = [];
    const sc = scatterVariant('imf-weo-government-debt', 'imf-weo-real-gdp-growth', '政府债务 %GDP', 'government debt %GDP', '实际 GDP 增速 %', 'real GDP growth %', '债务与增长双面镜：高债务伴随高增长还是低增长？', 'Debt and growth: do high-debt economies grow faster or slower?', 2001, 2025, { yearsAvgLabel: '2001–2025 均值' });
    if (sc) variants.push({ key: 'debt-growth-scatter', labelZh: '债务 × 增长（16 经济体均值）', labelEn: 'Debt × growth (16-economy averages)', svg: sc.svg, indicatorIds: ['imf-weo-government-debt', 'imf-weo-real-gdp-growth'], captionZh: sc.captionZh, captionEn: sc.captionEn });
    const debtLines = lineVariant('imf-weo-government-debt', ['jpn', 'usa', 'deu', 'chn'], '政府债务 %GDP：日本、美国、德国、中国（2001–2025）', 'Government debt %GDP: Japan, US, Germany, China (2001–2025)', { fromYear: 2001, toYear: 2025 });
    if (debtLines) variants.push({ key: 'debt-lines', labelZh: '四国债务走势', labelEn: 'Debt paths for four economies', svg: debtLines.svg, indicatorIds: ['imf-weo-government-debt'], captionZh: '2025 年政府债务 %GDP：' + debtLines.latest, captionEn: '2025 government debt %GDP: ' + debtLines.latestEn });
    const growthLines = lineVariant('imf-weo-real-gdp-growth', ['jpn', 'usa', 'deu', 'chn'], '实际 GDP 增速 %：日本、美国、德国、中国（2001–2025）', 'Real GDP growth %: Japan, US, Germany, China (2001–2025)', { fromYear: 2001, toYear: 2025 });
    if (growthLines) variants.push({ key: 'growth-lines', labelZh: '四国增长走势', labelEn: 'Growth paths for four economies', svg: growthLines.svg, indicatorIds: ['imf-weo-real-gdp-growth'], captionZh: '2025 年实际 GDP 增速：' + growthLines.latest, captionEn: '2025 real GDP growth: ' + growthLines.latestEn });
    addWeoRoom({ slug: 'debt-growth-mirror', titleZh: '债务与增长双面镜', titleEn: 'Debt–Growth Mirror', subtitleZh: '政府债务占 GDP 越高，增长就一定越低吗？16 个经济体 2001–2025 年的并排画像。', subtitleEn: 'Does higher government debt always mean slower growth? Sixteen economies, 2001–2025.', howZh: '散点图横轴为 2001–2025 年平均政府债务（%GDP），纵轴为同期平均实际 GDP 增速；折线图为日本、美国、德国、中国的年度走势。', howEn: 'Scatter: 2001–2025 average government debt (%GDP) on x, average real GDP growth on y; lines: annual paths for Japan, US, Germany, China.', methodZh: '取 IMF WEO 原始历史值（1980–2025，不含预测），2001–2025 共同年份按国家取算术平均；散点相关系数为 Pearson r（描述性）；不插值。', methodEn: 'Raw IMF WEO historical values (1980–2025, no forecasts); arithmetic mean over 2001–2025 common years by country; Pearson r on the scatter is descriptive; no interpolation.', limitsZh: ['债务与增长互为因果且受利率、汇率、人口与危机冲击影响；16 个经济体不是全球样本；均值散点掩盖国别时间路径，相关不等于因果。'], limitsEn: ['Debt and growth are jointly determined by rates, FX, demography and crises; 16 economies are not a global sample; average scatters hide country time paths; correlation is not causation.'], tags: ['imf', 'debt', 'growth', 'scatter'], indicatorIds: ['imf-weo-government-debt', 'imf-weo-real-gdp-growth'], variants });
  }

  // 33 inflation & unemployment
  {
    const variants = [];
    const sc = scatterVariant('imf-weo-inflation', 'imf-weo-unemployment-rate', '通胀率 %', 'inflation %', '失业率 %', 'unemployment %', '通胀与失业的慢舞：菲利普斯曲线还灵吗？', 'Inflation and unemployment: is the Phillips curve still alive?', 1980, 2025, { yearsAvgLabel: '1980–2025 均值' });
    if (sc) variants.push({ key: 'inflation-unemployment-scatter', labelZh: '通胀 × 失业（16 经济体均值）', labelEn: 'Inflation × unemployment (16-economy averages)', svg: sc.svg, indicatorIds: ['imf-weo-inflation', 'imf-weo-unemployment-rate'], captionZh: sc.captionZh, captionEn: sc.captionEn });
    const infLines = lineVariant('imf-weo-inflation', ['usa', 'deu', 'jpn', 'chn'], '通货膨胀率 %：美国、德国、日本、中国（1980–2025）', 'Inflation %: US, Germany, Japan, China (1980–2025)', { fromYear: 1980, toYear: 2025 });
    if (infLines) variants.push({ key: 'inflation-lines', labelZh: '四国通胀走势', labelEn: 'Inflation paths for four economies', svg: infLines.svg, indicatorIds: ['imf-weo-inflation'], captionZh: '2025 年通胀率：' + infLines.latest, captionEn: '2025 inflation: ' + infLines.latestEn });
    const unLines = lineVariant('imf-weo-unemployment-rate', ['usa', 'deu', 'jpn', 'chn'], '失业率 %：美国、德国、日本、中国（1980–2025）', 'Unemployment %: US, Germany, Japan, China (1980–2025)', { fromYear: 1980, toYear: 2025 });
    if (unLines) variants.push({ key: 'unemployment-lines', labelZh: '四国失业率走势', labelEn: 'Unemployment paths for four economies', svg: unLines.svg, indicatorIds: ['imf-weo-unemployment-rate'], captionZh: '2025 年失业率：' + unLines.latest, captionEn: '2025 unemployment: ' + unLines.latestEn });
    addWeoRoom({ slug: 'inflation-unemployment-dance', titleZh: '通胀与失业的慢舞', titleEn: 'Inflation–Unemployment Dance', subtitleZh: '高通胀是否总伴随低失业？16 个经济体 45 年均值里找找看——但别急着下因果结论。', subtitleEn: 'Does high inflation always come with low unemployment? Sixteen economies over 45 years — without jumping to causal claims.', howZh: '散点图横轴 1980–2025 平均通胀，纵轴同期平均失业率；折线图为美国、德国、日本、中国的年度通胀与失业率。', howEn: 'Scatter: 1980–2025 average inflation vs average unemployment; lines: annual inflation and unemployment for US, Germany, Japan, China.', methodZh: 'IMF WEO 历史 CPI 年均通胀与失业率；按 1980–2025 共同年份取算术平均；Pearson r 仅作描述；缺失年份剔除。', methodEn: 'IMF WEO historical annual CPI inflation and unemployment; arithmetic mean over 1980–2025 common years; Pearson r descriptive only; missing years dropped.', limitsZh: ['各国通胀目标、劳动力统计口径与汇率制度差异很大；长期均值会抹平 1970s、2008、2020 等阶段性关系；散点与 r 不构成政策建议。'], limitsEn: ['Inflation targets, labour definitions and exchange-rate regimes differ widely; long-run averages erase period-specific relations (1970s, 2008, 2020); scatter and r are not policy advice.'], tags: ['imf', 'inflation', 'unemployment', 'phillips'], indicatorIds: ['imf-weo-inflation', 'imf-weo-unemployment-rate'], variants });
  }

  // 34 current account balance
  {
    const variants = [];
    const sc1 = scatterVariant('imf-weo-current-account', 'imf-weo-real-gdp-growth', '经常账户 %GDP', 'current account %GDP', '实际 GDP 增速 %', 'real GDP growth %', '经常账户的天平：顺差国增长更快吗？', 'Current account scales: do surplus economies grow faster?', 1980, 2025, { yearsAvgLabel: '1980–2025 均值' });
    if (sc1) variants.push({ key: 'current-account-growth-scatter', labelZh: '经常账户 × 增长', labelEn: 'Current account × growth', svg: sc1.svg, indicatorIds: ['imf-weo-current-account', 'imf-weo-real-gdp-growth'], captionZh: sc1.captionZh, captionEn: sc1.captionEn });
    const sc2 = scatterVariant('imf-weo-gdp-per-capita-usd', 'imf-weo-current-account', '人均 GDP（美元，对数）', 'GDP per capita (USD, log)', '经常账户 %GDP', 'current account %GDP', '经常账户的天平：富国更倾向顺差还是逆差？', 'Current account scales: are richer economies in surplus or deficit?', 1980, 2025, { logX: true, yearsAvgLabel: '1980–2025 均值' });
    if (sc2) variants.push({ key: 'current-account-income-scatter', labelZh: '人均 GDP × 经常账户', labelEn: 'GDP per capita × current account', svg: sc2.svg, indicatorIds: ['imf-weo-gdp-per-capita-usd', 'imf-weo-current-account'], captionZh: sc2.captionZh, captionEn: sc2.captionEn });
    const lines = lineVariant('imf-weo-current-account', ['usa', 'chn', 'jpn', 'deu'], '经常账户余额 %GDP：美国、中国、日本、德国（1980–2025）', 'Current account %GDP: US, China, Japan, Germany (1980–2025)', { fromYear: 1980, toYear: 2025 });
    if (lines) variants.push({ key: 'current-account-lines', labelZh: '四国经常账户走势', labelEn: 'Current account paths for four economies', svg: lines.svg, indicatorIds: ['imf-weo-current-account'], captionZh: '2025 年经常账户 %GDP：' + lines.latest, captionEn: '2025 current account %GDP: ' + lines.latestEn });
    addWeoRoom({ slug: 'current-account-scales', titleZh: '经常账户的天平', titleEn: 'Current Account Scales', subtitleZh: '顺差与逆差如何分布在不同收入和增长的经济体之间？', subtitleEn: 'How are surpluses and deficits distributed across income and growth levels?', howZh: '两张散点图：经常账户 %GDP 对实际 GDP 增速、人均 GDP（对数）对经常账户 %GDP；折线图看美国、中国、日本、德国的年度经常账户。', howEn: 'Two scatters: current account %GDP vs real GDP growth, and log GDP per capita vs current account; lines for US, China, Japan, Germany.', methodZh: 'IMF WEO 历史值（1980–2025）；按共同年份取算术平均，人均 GDP 散点横轴取 log10 刻度；不插值、不外推。', methodEn: 'IMF WEO historical values (1980–2025); arithmetic means by common years; log10 scale for GDP per capita; no interpolation or extrapolation.', limitsZh: ['经常账户受油价、汇率、人口老龄化与全球储蓄过剩影响；人均 GDP 以现价美元计、受汇率影响；均值散点不显示危机年份的剧烈波动。'], limitsEn: ['Current accounts reflect oil, FX, ageing and global savings gluts; GDP per capita is current USD and FX-sensitive; mean scatters hide crisis-year swings.'], tags: ['imf', 'current-account', 'trade', 'scatter'], indicatorIds: ['imf-weo-current-account', 'imf-weo-real-gdp-growth', 'imf-weo-gdp-per-capita-usd'], variants });
  }

  // 35 deficit & debt snowball
  {
    const variants = [];
    const sc = scatterVariant('imf-weo-government-balance', 'imf-weo-government-debt', '财政余额 %GDP', 'fiscal balance %GDP', '政府债务 %GDP', 'government debt %GDP', '赤字与债务的滚雪球：赤字越大，债务越高？', 'Deficits and debt: do larger deficits build higher debt?', 2001, 2025, { yearsAvgLabel: '2001–2025 均值' });
    if (sc) variants.push({ key: 'balance-debt-scatter', labelZh: '财政余额 × 债务（16 经济体）', labelEn: 'Fiscal balance × debt (16 economies)', svg: sc.svg, indicatorIds: ['imf-weo-government-balance', 'imf-weo-government-debt'], captionZh: sc.captionZh, captionEn: sc.captionEn });
    const balLines = lineVariant('imf-weo-government-balance', ['jpn', 'usa', 'deu', 'gbr'], '财政余额 %GDP：日本、美国、德国、英国（2001–2025）', 'Fiscal balance %GDP: Japan, US, Germany, UK (2001–2025)', { fromYear: 2001, toYear: 2025 });
    if (balLines) variants.push({ key: 'balance-lines', labelZh: '四国财政余额走势', labelEn: 'Fiscal balance paths for four economies', svg: balLines.svg, indicatorIds: ['imf-weo-government-balance'], captionZh: '2025 年财政余额 %GDP：' + balLines.latest, captionEn: '2025 fiscal balance %GDP: ' + balLines.latestEn });
    const debtLines = lineVariant('imf-weo-government-debt', ['jpn', 'usa', 'deu', 'gbr'], '政府债务 %GDP：日本、美国、德国、英国（2001–2025）', 'Government debt %GDP: Japan, US, Germany, UK (2001–2025)', { fromYear: 2001, toYear: 2025 });
    if (debtLines) variants.push({ key: 'debt-lines', labelZh: '四国债务走势', labelEn: 'Debt paths for four economies', svg: debtLines.svg, indicatorIds: ['imf-weo-government-debt'], captionZh: '2025 年政府债务 %GDP：' + debtLines.latest, captionEn: '2025 government debt %GDP: ' + debtLines.latestEn });
    addWeoRoom({ slug: 'deficit-debt-snowball', titleZh: '赤字与债务的滚雪球', titleEn: 'Deficit–Debt Snowball', subtitleZh: '持续赤字会把债务推高到哪里？增长率与利率谁跑得更快？', subtitleEn: 'Where do persistent deficits push debt — and is growth or the interest rate winning?', howZh: '散点图横轴为 2001–2025 年平均财政余额（%GDP，负值为赤字），纵轴平均政府债务（%GDP）；折线图看四国财政余额与债务的年度走势。', howEn: 'Scatter: 2001–2025 average fiscal balance (%GDP, negative = deficit) vs average debt; lines: annual balance and debt for four economies.', methodZh: 'IMF WEO 历史值 2001–2025 共同年份；财政余额为一般政府净借贷/净余额（%GDP）；均值相关系数仅作描述；不做利率—增长 r−g 推算。', methodEn: 'IMF WEO historical values 2001–2025 common years; fiscal balance is general government net lending/borrowing (%GDP); mean correlation descriptive only; no r−g projection.', limitsZh: ['债务动态取决于利率、增长、通胀与汇率，不能仅凭财政余额判断可持续性；日本、美国等债务水平与本国储蓄结构相关；样本仅 16 个经济体。'], limitsEn: ['Debt dynamics depend on interest rates, growth, inflation and FX, not on fiscal balance alone; Japan and the US debt levels reflect domestic savings structures; only 16 economies.'], tags: ['imf', 'fiscal', 'debt', 'scatter'], indicatorIds: ['imf-weo-government-balance', 'imf-weo-government-debt'], variants });
  }

  // 36 world growth ranking
  {
    const variants = [];
    const rows = C16.map(([k, zh, en]) => { const l = latest('imf-weo-real-gdp-growth', k); return l ? { k, zh, en, v: l.value, year: l.year } : null; }).filter(Boolean).sort((a, b) => b.v - a.v);
    if (rows.length >= 10) {
      const W = 560, H = 42 + rows.length * 27 + 26, L = 66, R = 70, pw = W - L - R; const mx = Math.max(...rows.map((r) => Math.abs(r.v))), mn = Math.min(0, ...rows.map((r) => r.v));
      let body = text(14, 20, `2025 年实际 GDP 增速排行（%，16 个经济体）`, 13, 'currentColor', 'start', 700);
      const x0 = L + (0 - mn) / Math.max(1e-9, mx - mn) * pw;
      rows.forEach((r, i) => { const yy = 42 + i * 27; const w = Math.abs(r.v) / Math.max(1e-9, mx - mn) * pw; const col = r.v >= 0 ? PALETTE[i % PALETTE.length] : '#e63946'; const bx = r.v >= 0 ? x0 : x0 - w; body += text(L - 8, yy + 13, r.zh, 10.5, 'currentColor', 'end', 550, 0.85) + rect(bx, yy, Math.max(2, w), 17, col, 0.85, 4) + text(W - 10, yy + 13, `${r.v >= 0 ? '+' : ''}${f1(r.v)}`, 10, col, 'end', 650); });
      body += line(x0, 32, x0, H - 24, 'currentColor', 1, 0.35) + text(14, H - 9, 'IMF WEO 2025 历史值；不含预测；来源：IMF World Economic Outlook', 8.8, 'currentColor', 'start', 400, 0.5);
      variants.push({ key: 'growth-2025-bar', labelZh: '2025 增速排行', labelEn: '2025 growth ranking', svg: svg(W, H, body, '2025 实际 GDP 增速排行'), indicatorIds: ['imf-weo-real-gdp-growth'], captionZh: `2025 年实际 GDP 增速最高 ${rows[0].zh} ${f1(rows[0].v)}%，最低 ${rows.at(-1).zh} ${f1(rows.at(-1).v)}%（16 个经济体）`, captionEn: `2025 real GDP growth highest in ${rows[0].en} ${f1(rows[0].v)}%, lowest in ${rows.at(-1).en} ${f1(rows.at(-1).v)}% (16 economies)` });
    }
    const lines = lineVariant('imf-weo-real-gdp-growth', ['world', 'chn', 'ind', 'usa'], '世界、中国、印度、美国实际 GDP 增速（1980–2025）', 'Real GDP growth: World, China, India, US (1980–2025)', { fromYear: 1980, toYear: 2025 });
    if (lines) variants.push({ key: 'growth-world-lines', labelZh: '世界与三国长期增速', labelEn: 'World and three economies long-run growth', svg: lines.svg, indicatorIds: ['imf-weo-real-gdp-growth'], captionZh: '2025 年实际 GDP 增速：' + lines.latest, captionEn: '2025 real GDP growth: ' + lines.latestEn });
    addWeoRoom({ slug: 'world-growth-ranking', titleZh: '世界增长排行', titleEn: 'World Growth Ranking', subtitleZh: '2025 年谁增长最快、谁几乎停滞？把 16 个经济体的增速排成一张条形图，再回看 45 年长周期。', subtitleEn: 'Who grew fastest and who stalled in 2025? Rank sixteen economies, then zoom out to 45 years.', howZh: '横向条形图为 2025 年实际 GDP 增速从高到低排序（负增长向零线左侧延伸）；折线图为世界、中国、印度、美国 1980–2025 年增速。', howEn: 'Horizontal bars rank 2025 real GDP growth (negative values extend left of zero); lines show World, China, India, US growth 1980–2025.', methodZh: 'IMF WEO 原始年度实际 GDP 增长率（%，1980–2025 历史值）；最新年份取 2025；不插值、不外推。', methodEn: 'Raw IMF WEO annual real GDP growth (%, 1980–2025 historical); latest year 2025; no interpolation or extrapolation.', limitsZh: ['增速是年度流量变化，受基数效应与汇率/价格口径影响；2025 为最新历史估计并可能随 WEO 更新修订；排行不含全部国家。'], limitsEn: ['Growth is an annual flow rate affected by base effects and price/FX definitions; 2025 is the latest historical estimate subject to WEO revisions; ranking covers 16 economies only.'], tags: ['imf', 'growth', 'ranking', 'bar'], indicatorIds: ['imf-weo-real-gdp-growth'], variants });
  }
}

// ---------- 37–46: market / rates / macro rooms (R94, real snapshot data only) ----------
{
  const samplePoints = (pts, max = 130) => {
    if (pts.length <= max) return pts;
    const step = (pts.length - 1) / (max - 1);
    const out = [];
    for (let i = 0; i < max; i++) out.push(pts[Math.round(i * step)]);
    return out;
  };
  const sparkVariant = (id, titleZh, titleEn, opts = {}) => {
    const ind = get(id);
    if (!ind) return null;
    const maxSeries = opts.maxSeries || 1;
    const raw = (ind.series || []).slice(0, maxSeries).map((s, si) => {
      let pts = (s.points || []).filter((p) => p && p[0] && Number.isFinite(Number(p[1]))).map((p) => [String(p[0]), Number(p[1])]);
      if (opts.minDate) pts = pts.filter((p) => p[0].slice(0, 10) >= opts.minDate);
      return { labelZh: s.nameZh || s.labelZh || s.key, labelEn: s.nameEn || s.labelEn || s.key, color: PALETTE[si % PALETTE.length], pts };
    }).filter((s) => s.pts.length >= 3);
    if (!raw.length) return null;
    const allDates = [...new Set(raw.flatMap((s) => s.pts.map((p) => p[0].slice(0, 10))))].sort();
    const dates = samplePoints(allDates, 120);
    const lookup = raw.map((s) => new Map(s.pts.map((p) => [p[0].slice(0, 10), p[1]])));
    const values = [];
    raw.forEach((s, si) => dates.forEach((d) => { if (lookup[si].has(d)) values.push(lookup[si].get(d)); }));
    if (!values.length) return null;
    const mn = Math.min(...values), mx = Math.max(...values);
    const ticks = nice(mn, mx, 4);
    const W = 560, H = 296, L = 56, R = 22, T = 34, B = 34;
    const pw = W - L - R, ph = H - T - B;
    const x = (i) => L + (i / Math.max(1, dates.length - 1)) * pw;
    const y = (v) => T + ph - ((v - ticks[0]) / Math.max(1e-9, ticks.at(-1) - ticks[0])) * ph;
    let body = text(14, 20, titleZh, 13, 'currentColor', 'start', 700);
    for (const tv of ticks) body += line(L, y(tv), L + pw, y(tv), 'currentColor', 1, 0.1) + text(L - 7, y(tv) + 4, f1(tv), 9.5, 'currentColor', 'end', 400, 0.6);
    const xi = [0, Math.round((dates.length - 1) / 3), Math.round((dates.length - 1) * 2 / 3), dates.length - 1];
    for (const i of [...new Set(xi)]) body += text(x(i), H - B + 17, dates[i].slice(0, 4), 9.5, 'currentColor', i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle', 400, 0.6);
    raw.forEach((s, si) => {
      const pts = [];
      dates.forEach((d, i) => { if (lookup[si].has(d)) pts.push([x(i), y(lookup[si].get(d)), lookup[si].get(d), d]); });
      if (pts.length < 2) return;
      const dPath = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
      if (raw.length === 1) {
        body += `<path d="${dPath}L${pts.at(-1)[0].toFixed(1)} ${(T + ph).toFixed(1)}L${pts[0][0].toFixed(1)} ${(T + ph).toFixed(1)}Z" fill="${s.color}" opacity="0.12"/>`;
      }
      body += `<path d="${dPath}" fill="none" stroke="${s.color}" stroke-width="${raw.length === 1 ? 2.4 : 1.9}" stroke-linejoin="round" stroke-linecap="round"/>`;
      const last = pts.at(-1);
      body += `<circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3" fill="${s.color}" stroke="var(--surface, #fff)" stroke-width="1.3"/>`;
      if (raw.length > 1) body += text(W - 10, last[1] + 3, s.labelZh.length > 8 ? s.labelZh.slice(0, 7) + '…' : s.labelZh, 9.5, s.color, 'end', 650);
    });
    const first = raw[0], last = raw[0].pts.at(-1);
    const src = (ind.sourceZh || '').replace(/[<>&]/g, '').slice(0, 64);
    body += text(14, H - 8, `数据截至 ${last[0].slice(0, 10)} · 来源：${src}`, 8.8, 'currentColor', 'start', 400, 0.52);
    return {
      svg: svg(W, H, body, `${titleZh} ${titleEn}`),
      labelZh: titleZh, labelEn: titleEn,
      captionZh: `最新读数：${f1(last[1])}（${last[0].slice(0, 10)}）`,
      captionEn: `Latest reading: ${f1(last[1])} (${last[0].slice(0, 10)})`,
      indicatorIds: [id]
    };
  };
  const addSparkRoom = (meta, specsArg) => {
    const specs = specsArg || meta.specs || [];
    const { specs: _specs, ...roomMeta } = meta;
    const variants = [];
    specs.forEach(([id, zh, en, opts], idx) => {
      const v = sparkVariant(id, zh, en, opts || {});
      if (v) variants.push({ key: `${id}-${idx}`, ...v });
    });
    if (!variants.length) return;
    addRoom({ ...roomMeta, indicatorIds: [...new Set(variants.flatMap((v) => v.indicatorIds))], variants });
  };

  addSparkRoom({
    slug: 'treasury-yield-wall', titleZh: '美债利率全景', titleEn: 'US Treasury Yield Wall',
    subtitleZh: '2 年、10 年、30 年期收益率与 10 年–2 年利差并排看，利率曲线在告诉你什么？',
    subtitleEn: '2Y, 10Y and 30Y yields beside the 10Y–2Y spread — what is the Treasury curve saying?',
    howZh: '四张真实快照折线：美国 10 年期、30 年期国债收益率、10 年–2 年利差与 FRED 2 年期收益率；每张图按最近若干年展示，最新点加圆点。',
    howEn: 'Four real-snapshot lines: US 10Y and 30Y Treasury yields, the 10Y–2Y spread and FRED 2Y yield; recent years only, latest point marked.',
    methodZh: '直接读取数据观象台 FRED/US Treasury 快照；日度序列，缺失不插值；不推算未来利率路径。',
    methodEn: 'Reads FRED/US Treasury snapshots directly; daily series, missing values not interpolated; no forward rate projection.',
    limitsZh: ['收益率受通胀预期、期限溢价与避险需求共同影响；单张曲线不能单独证明衰退即将到来。'],
    limitsEn: ['Yields reflect inflation expectations, term premium and safe-haven demand; one curve alone cannot prove an imminent recession.'],
    tags: ['market', 'rates', 'treasury', 'lines'], specs: [
      ['us-10y', '美国 10 年期国债收益率', 'US 10-year Treasury yield', { minDate: '2000-01-01' }],
      ['us-30y', '美国 30 年期国债收益率', 'US 30-year Treasury yield', { minDate: '2000-01-01' }],
      ['t10y2y', '美债 10 年–2 年利差（百分点）', 'US 10Y–2Y Treasury spread (pp)', { minDate: '2000-01-01' }],
      ['fredx-dgs2', 'FRED 补充：美国 2 年期国债收益率', 'FRED: US 2-year Treasury yield', { minDate: '2000-01-01' }]
    ]
  });
  addSparkRoom({
    slug: 'equity-volatility-room', titleZh: '美股与波动率', titleEn: 'US Equities and Volatility',
    subtitleZh: '标普 500、纳斯达克与 VIX 放在同一房间：上涨时恐慌指数在什么位置？',
    subtitleEn: 'S&P 500, Nasdaq and VIX in one room: where is the fear gauge during rallies?',
    howZh: '四张折线：标普 500、纳斯达克综合指数、VIX 恐慌指数与 FRED VIX 波动率指数；按最近可用区间展示。',
    howEn: 'Four lines: S&P 500, Nasdaq Composite, the VIX fear gauge and FRED VIX volatility index over their latest available windows.',
    methodZh: '直接读取数据观象台 FRED 与 CBOE 快照；不同指标起始日期不同，不作合并指数化。',
    methodEn: 'Reads FRED and CBOE snapshots directly; indicators have different start dates and are not re-indexed together.',
    limitsZh: ['指数点位与波动率不是买卖信号；指数成分、分红处理与时间窗口差异需在原始页面核对。'],
    limitsEn: ['Index levels and volatility are not trading signals; check constituents, dividend treatment and date windows on the source pages.'],
    tags: ['market', 'equity', 'volatility', 'lines'], specs: [
      ['fredx-sp500', 'FRED 补充：标普 500 指数', 'FRED: S&P 500 index'],
      ['fredx-nasdaqcom', 'FRED 补充：纳斯达克综合指数', 'FRED: Nasdaq Composite'],
      ['vix', 'VIX 恐慌指数（CBOE）', 'CBOE Volatility Index (VIX)'],
      ['fredx-vixcls', 'FRED 补充：VIX 波动率指数', 'FRED: VIX volatility index']
    ]
  });
  addSparkRoom({
    slug: 'credit-conditions-room', titleZh: '信用利差与金融条件', titleEn: 'Credit Spreads and Financial Conditions',
    subtitleZh: '高收益债利差、投资级利差、金融压力指数与 10 年–3 个月利差：风险补偿在扩张还是收缩？',
    subtitleEn: 'High-yield spreads, investment-grade spreads, a financial stress index and the 10Y–3M gap: is risk compensation widening or compressing?',
    howZh: '四张折线：美国高收益债利差、ICE BofA 投资级企业债利差、圣路易斯联储金融压力指数与 10 年–3 个月美债利差。',
    howEn: 'Four lines: US high-yield spread, ICE BofA investment-grade spread, St. Louis Fed financial stress index and the 10Y–3M Treasury gap.',
    methodZh: '直接读取数据观象台 FRED 快照；不同利差口径与历史长度不同，不做跨指标标准化。',
    methodEn: 'Reads FRED snapshots directly; different spread definitions and histories are not standardised across indicators.',
    limitsZh: ['信用利差受无风险利率、违约预期与流动性溢价影响；压力指数上升不等于危机必然发生。'],
    limitsEn: ['Credit spreads mix risk-free rates, default expectations and liquidity premia; a higher stress index does not guarantee a crisis.'],
    tags: ['market', 'credit', 'spreads', 'lines'], specs: [
      ['hy-spread', '美国高收益债利差', 'US high-yield bond spread'],
      ['fredx-bamlc0a0cm', 'FRED 补充：ICE BofA 投资级企业债利差', 'FRED: ICE BofA US investment-grade spread'],
      ['stlouisfed-financial-stress', '圣路易斯联储金融压力指数', 'St. Louis Fed Financial Stress Index'],
      ['fredx-t10y3m', 'FRED 补充：10 年–3 个月美债利差', 'FRED: 10Y–3M Treasury spread']
    ]
  });
  addSparkRoom({
    slug: 'dollar-fx-room', titleZh: '美元与主要汇率', titleEn: 'Dollar and Major FX',
    subtitleZh: '美元兑人民币、美元兑欧元、美元兑日元与广义美元贸易加权指数：美元强弱的四种视角。',
    subtitleEn: 'USD/CNY, USD/EUR, USD/JPY and the broad trade-weighted dollar: four views of dollar strength.',
    howZh: '四张折线：美元兑人民币、欧元兑美元、美元兑日元与 FRED 美元广义贸易加权指数；各自按可用历史展示。',
    howEn: 'Four lines: USD/CNY, EUR/USD, USD/JPY and the FRED broad trade-weighted dollar index, each over its available history.',
    methodZh: '直接读取数据观象台 FRED/ECB 快照；各货币对报价方向不同，需先看标题中的货币顺序。',
    methodEn: 'Reads FRED/ECB snapshots directly; currency pairs differ in quotation direction — check the pair order in each title.',
    limitsZh: ['汇率受利差、贸易、资本流动与政策干预影响；单看美元指数不能推断某个货币对的未来方向。'],
    limitsEn: ['FX reflects rate differentials, trade, capital flows and intervention; the dollar index alone cannot forecast a specific pair.'],
    tags: ['market', 'fx', 'dollar', 'lines'], specs: [
      ['usdcny', '美元兑人民币（USD/CNY）', 'US dollar to Chinese yuan (USD/CNY)'],
      ['ecb-eurusd', '欧元兑美元汇率（ECB 参考）', 'EUR/USD ECB reference rate'],
      ['fredx-dexjpus', 'FRED 补充：美元兑日元汇率', 'FRED: USD/JPY exchange rate'],
      ['fredx-dtwexbgs', 'FRED 补充：美元广义贸易加权指数', 'FRED: Broad trade-weighted US dollar index']
    ]
  });
  addSparkRoom({
    slug: 'oil-energy-prices-room', titleZh: '原油与能源价格', titleEn: 'Crude Oil and Energy Prices',
    subtitleZh: 'WTI、布伦特、天然气与汽油零售价：从国际原油到终端燃料的价格链。',
    subtitleEn: 'WTI, Brent, natural gas and retail gasoline: the price chain from crude to the pump.',
    howZh: '四张折线：WTI 与布伦特原油现货价（双线）、WTI 原油现货价、Henry Hub 天然气现货价、美国普通汽油零售价。',
    howEn: 'Four lines: WTI and Brent spot (two series), WTI spot, Henry Hub natural gas spot and US regular gasoline retail price.',
    methodZh: '直接读取数据观象台 FRED 与市场快照；各序列频率与单位不同，不合并换算。',
    methodEn: 'Reads FRED and market snapshots directly; frequencies and units differ and are not converted into one series.',
    limitsZh: ['能源价格受库存、地缘政治、炼厂开工与季节性需求影响；零售价与原油价传导存在时滞。'],
    limitsEn: ['Energy prices reflect inventories, geopolitics, refinery runs and seasonal demand; retail prices pass through with a lag.'],
    tags: ['market', 'energy', 'oil', 'lines'], specs: [
      ['crude-oil', 'WTI 与布伦特原油现货价', 'WTI and Brent crude spot prices', { maxSeries: 2 }],
      ['fredx-dcoilwtico', 'FRED 补充：WTI 原油现货价', 'FRED: WTI crude spot price'],
      ['fredx-dhhngsp', 'FRED 补充：亨利港天然气现货价', 'FRED: Henry Hub natural gas spot'],
      ['fredx-gasregw', 'FRED 补充：美国普通汽油零售价', 'FRED: US regular gasoline retail price']
    ]
  });
  addSparkRoom({
    slug: 'metals-ratios-room', titleZh: '贵金属与商品比价', titleEn: 'Precious Metals and Commodity Ratios',
    subtitleZh: '金银比与铜油比：两个跨资产比价指标如何反映避险与工业周期？',
    subtitleEn: 'Gold/silver and copper/oil ratios: what do two cross-asset ratios say about safety demand and the industrial cycle?',
    howZh: '三张折线：金银比（ratio）、铜油比（ratio）与黄金、白银现货价；比价与价格分开看，避免混读。',
    howEn: 'Three lines: gold/silver ratio, copper/oil ratio and gold/silver spot prices, shown separately to avoid unit confusion.',
    methodZh: '直接读取数据观象台金银比与铜油比快照；比值为原始序列，不做额外变换。',
    methodEn: 'Reads gold/silver and copper/oil ratio snapshots directly; ratios are original series with no extra transformation.',
    limitsZh: ['比价变化可能来自分子也可能来自分母；不能单凭比值判断经济周期或买卖商品。'],
    limitsEn: ['A ratio can move because of its numerator or denominator; it cannot alone diagnose the cycle or justify a trade.'],
    tags: ['market', 'commodities', 'metals', 'ratios'], specs: [
      ['gold-silver', '金银比', 'Gold/silver ratio'],
      ['copper-oil', '铜油比', 'Copper/oil ratio'],
      ['gold-silver', '黄金与白银现货价（双线）', 'Gold and silver spot prices (two lines)', { maxSeries: 3 }],
      ['crude-oil', 'WTI 与布伦特原油现货价（双线）', 'WTI and Brent crude spot prices (two lines)', { maxSeries: 2 }]
    ]
  });
  addSparkRoom({
    slug: 'housing-mortgage-room', titleZh: '房贷利率与房价', titleEn: 'Mortgages and House Prices',
    subtitleZh: '30 年与 15 年按揭利率、Case-Shiller 房价指数与新屋开工：利率如何传到住房市场？',
    subtitleEn: '30-year and 15-year mortgage rates, Case-Shiller home prices and housing starts: how do rates reach housing?',
    howZh: '四张折线：美国 30 年按揭利率、15 年期固定房贷利率、Case-Shiller 房价指数与美国新屋开工（年化）。',
    howEn: 'Four lines: US 30-year mortgage rate, 15-year fixed mortgage rate, Case-Shiller home price index and US housing starts (annualised).',
    methodZh: '直接读取数据观象台 FRED 与 S&P Dow Jones 快照；指标频率不同，不合并指数化。',
    methodEn: 'Reads FRED and S&P Dow Jones snapshots directly; frequencies differ and are not combined into one index.',
    limitsZh: ['房价指数有发布滞后与修订；按揭利率与房价的关系还受供给、收入、人口与信贷条件影响。'],
    limitsEn: ['House-price indices lag and revise; the rate–price link also depends on supply, income, demographics and credit conditions.'],
    tags: ['market', 'housing', 'mortgage', 'lines'], specs: [
      ['mortgage30', '美国 30 年按揭利率', 'US 30-year mortgage rate'],
      ['fredx-mortgage15us', 'FRED 补充：15 年期固定房贷利率', 'FRED: 15-year fixed mortgage rate'],
      ['spdj-case-shiller', '美国 Case-Shiller 房价指数', 'US Case-Shiller home price index'],
      ['census-housing-starts', '美国新屋开工（年化）', 'US housing starts (annualised)']
    ]
  });
  addSparkRoom({
    slug: 'labor-wages-room', titleZh: '就业与工资脉搏', titleEn: 'Jobs and Wages Pulse',
    subtitleZh: '美国失业率、非农就业、平均时薪与 OECD 失业率：劳动力市场是紧还是松？',
    subtitleEn: 'US unemployment, non-farm payrolls, average hourly earnings and OECD unemployment: how tight is the labour market?',
    howZh: '四张折线：美国失业率、非农就业人数、美国平均时薪与 OECD 调和失业率；不同指标各自展示最新区间。',
    howEn: 'Four lines: US unemployment rate, non-farm payrolls, US average hourly earnings and OECD harmonised unemployment, each over its latest window.',
    methodZh: '直接读取数据观象台 FRED、BLS 与 OECD 快照；就业人数与工资为水平值，不换算为同比。',
    methodEn: 'Reads FRED, BLS and OECD snapshots directly; payroll levels and wages are shown as levels, not converted to growth rates.',
    limitsZh: ['失业率口径、季调与参与率变化会改变解读；就业数据会修订，初值与终值可能不同。'],
    limitsEn: ['Unemployment definitions, seasonal adjustment and participation matter; payroll data revise, so advance and final values can differ.'],
    tags: ['market', 'labour', 'wages', 'lines'], specs: [
      ['us-unemployment', '美国失业率（季调）', 'US unemployment rate (SA)'],
      ['fredx-payems', 'FRED 补充：非农就业人数', 'FRED: Non-farm payrolls'],
      ['wage-ahe', '美国平均时薪（总私人部门）', 'US average hourly earnings, total private'],
      ['oecd-unemployment-rate', 'OECD 调和失业率', 'OECD harmonised unemployment rate']
    ]
  });
  addSparkRoom({
    slug: 'fiscal-debt-room', titleZh: '财政与债务山', titleEn: 'Fiscal and Debt Mountain',
    subtitleZh: '美国联邦未偿债务构成、政府债务占 GDP、税收占 GDP 与 30 年期收益率：债务如何滚动？',
    subtitleEn: 'US federal debt composition, government debt to GDP, tax revenue to GDP and the 30-year yield: how does debt roll?',
    howZh: '四张折线：美国联邦政府未偿债务总额（总债务、公众持有、政府内部持有，三线）、政府债务占 GDP、税收收入占 GDP 与 30 年期国债收益率。',
    howEn: 'Four lines: US federal debt outstanding (total, public, intragovernmental, three series), government debt to GDP, tax revenue to GDP and the 30-year Treasury yield.',
    methodZh: '直接读取数据观象台 US Treasury Fiscal Data、World Bank 与 FRED 快照；不同频率不合并。',
    methodEn: 'Reads US Treasury Fiscal Data, World Bank and FRED snapshots directly; frequencies are not merged.',
    limitsZh: ['债务水平需结合利率、增长率、币种与债权人结构判断；债务占 GDP 高不等于马上违约。'],
    limitsEn: ['Debt levels must be read with rates, growth, currency and creditor structure; high debt/GDP does not imply imminent default.'],
    tags: ['market', 'fiscal', 'debt', 'lines'], specs: [
      ['us-federal-debt-outstanding', '美国联邦政府未偿债务（总/公众/政府内部）', 'US federal debt outstanding (total/public/intragov)', { maxSeries: 3, minDate: '2000-01-01' }],
      ['government-debt-gdp', '中央政府债务占 GDP 比例', 'Central government debt (% of GDP)'],
      ['tax-revenue-gdp', '税收收入占 GDP 比例', 'Tax revenue (% of GDP)'],
      ['us-30y', '美国 30 年期国债收益率', 'US 30-year Treasury yield', { minDate: '2000-01-01' }]
    ]
  });
  addSparkRoom({
    slug: 'sentiment-consumer-room', titleZh: '情绪与消费信心', titleEn: 'Sentiment and Consumer Confidence',
    subtitleZh: '密歇根消费者信心、加密恐惧与贪婪指数与 VIX：情绪指标在极端区间时发生了什么？',
    subtitleEn: 'Michigan consumer sentiment, crypto fear and greed and VIX: what happens when sentiment sits at extremes?',
    howZh: '四张折线：密歇根大学消费者信心指数、FRED 密歇根消费者信心指数、VIX 恐慌指数与加密恐惧与贪婪指数（最近一年）。',
    howEn: 'Four lines: University of Michigan consumer sentiment, FRED consumer sentiment, VIX and the crypto Fear & Greed index (latest year).',
    methodZh: '直接读取数据观象台密歇根、CBOE 与 Alternative.me 快照；不同情绪指标口径不同，不合并。',
    methodEn: 'Reads Michigan, CBOE and Alternative.me snapshots directly; different sentiment measures are not combined.',
    limitsZh: ['情绪调查是主观回答，可能滞后于实际支出；恐惧与贪婪指数仅反映加密市场情绪。'],
    limitsEn: ['Sentiment surveys are subjective and may lag spending; the Fear & Greed index reflects crypto-market sentiment only.'],
    tags: ['market', 'sentiment', 'consumer', 'lines'], specs: [
      ['us-sentiment', '密歇根大学消费者信心指数', 'University of Michigan Consumer Sentiment'],
      ['fredx-umcsent', 'FRED 补充：密歇根消费者信心指数', 'FRED: University of Michigan sentiment'],
      ['vix', 'VIX 恐慌指数（CBOE）', 'CBOE Volatility Index (VIX)'],
      ['fear-greed', '加密恐惧与贪婪指数（最近一年）', 'Crypto Fear & Greed Index (latest year)']
    ]
  });
}

// ---------- 38–42: R108 rooms built from R105–R107 sources (real snapshot data only) ----------
{
  const parseT = (d) => { const s = String(d); if (/^\d{4}$/.test(s)) return Date.UTC(Number(s), 0, 1); const m = s.match(/^(\d{4})-(\d{2})/); return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, 1) : NaN; };
  const fmtYM = (t) => { const dt = new Date(t); return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`; };
  const samplePts = (pts, max = 150) => { if (pts.length <= max) return pts; const step = (pts.length - 1) / (max - 1); const out = []; for (let i = 0; i < max; i++) out.push(pts[Math.round(i * step)]); return [...new Map(out.map((p) => [p[0], p])).values()]; };

  const multiLine = (titleZh, titleEn, specs, opts = {}) => {
    const raw = specs.map((sp, i) => {
      const ind = get(sp.id); if (!ind) return null;
      const s = (sp.key && (ind.series || []).find((x) => x.key === sp.key)) || (ind.series || [])[0]; if (!s) return null;
      let pts = (s.points || []).map((p) => [parseT(p[0]), String(p[0]), Number(p[1])]).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[2]));
      if (opts.from) pts = pts.filter((p) => p[0] >= parseT(opts.from));
      if (opts.to) pts = pts.filter((p) => p[0] <= parseT(opts.to));
      if (opts.dropZero && opts.dropZero.includes(sp.key)) pts = pts.filter((p) => p[2] > 0);
      pts.sort((a, b) => a[0] - b[0]);
      const labelZh = sp.labelZh || s.nameZh || s.key, labelEn = sp.labelEn || s.nameEn || s.key;
      return { ...sp, ind, pts, labelZh, labelEn, color: sp.color || PALETTE[i % PALETTE.length] };
    }).filter((x) => x && x.pts.length >= 3);
    if (!raw.length) return null;
    const allT = raw.flatMap((s) => s.pts.map((p) => p[0]));
    const tmin = Math.min(...allT), tmax = Math.max(...allT);
    const allV = raw.flatMap((s) => s.pts.map((p) => p[2]));
    const mn = Math.min(...allV), mx = Math.max(...allV);
    const ticks = nice(mn, mx, 4);
    const W = 560, H = 312, L = 58, R = 128, T = 40, B = 36, pw = W - L - R, ph = H - T - B;
    const x = (t) => L + ((t - tmin) / Math.max(1, tmax - tmin)) * pw;
    const y = (v) => T + ph - ((v - ticks[0]) / Math.max(1e-9, ticks.at(-1) - ticks[0])) * ph;
    let body = text(14, 20, titleZh, 13, 'currentColor', 'start', 700);
    for (const tv of ticks) body += line(L, y(tv), L + pw, y(tv), 'currentColor', 1, 0.1) + text(L - 7, y(tv) + 4, f1(tv), 9.5, 'currentColor', 'end', 400, 0.6);
    const spanYears = (tmax - tmin) / (365.25 * 86400000);
    const showMonth = spanYears <= 3.2;
    for (let k = 0; k < 4; k++) { const t = tmin + ((tmax - tmin) * k) / 3; body += line(x(t), T, x(t), T + ph, 'currentColor', 1, 0.06) + text(x(t), T + ph + 18, showMonth ? fmtYM(t) : String(new Date(t).getUTCFullYear()), 9.5, 'currentColor', k === 0 ? 'start' : k === 3 ? 'end' : 'middle', 400, 0.55); }
    const endLabels = [];
    raw.forEach((s) => {
      const sp = samplePts(s.pts, 150);
      const pts = sp.map((p) => [x(p[0]), y(p[2])]);
      if (pts.length < 2) return;
      const dPath = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
      if (opts.area && raw.length === 1) body += `<path d="${dPath}L${pts.at(-1)[0].toFixed(1)} ${(T + ph).toFixed(1)}L${pts[0][0].toFixed(1)} ${(T + ph).toFixed(1)}Z" fill="${s.color}" opacity="0.12"/>`;
      body += `<path d="${dPath}" fill="none" stroke="${s.color}" stroke-width="${raw.length === 1 ? 2.5 : 1.9}" stroke-linejoin="round" stroke-linecap="round"/>`;
      if (raw.length === 1) { const last = s.pts.at(-1); body += `<circle cx="${x(last[0]).toFixed(1)}" cy="${y(last[2]).toFixed(1)}" r="3.4" fill="${s.color}" stroke="var(--surface, #fff)" stroke-width="1.4"/>`; }
      endLabels.push({ y: y(s.pts.at(-1)[2]), text: `${short(s.labelZh, 8)} ${f1(s.pts.at(-1)[2])}`, color: s.color });
    });
    endLabels.sort((a, b) => a.y - b.y);
    for (let i = 1; i < endLabels.length; i++) endLabels[i].y = Math.max(endLabels[i].y, endLabels[i - 1].y + 12);
    if (endLabels.length) { const over = endLabels.at(-1).y - (T + ph); if (over > 0) for (const l of endLabels) l.y -= over; for (let i = endLabels.length - 2; i >= 0; i--) endLabels[i].y = Math.min(endLabels[i].y, endLabels[i + 1].y - 12); }
    for (const l of endLabels) body += text(L + pw + 7, Math.max(T + 8, l.y + 3), l.text, 9.2, l.color, 'start', 650);
    const sources = [...new Set(raw.map((s) => (s.ind.sourceZh || '').split(' — ')[0].split(' (')[0].trim()))].join(' / ').slice(0, 86);
    body += text(14, H - 9, `数据：${sources} · 见指标页口径；不插值、不外推`, 8.6, 'currentColor', 'start', 400, 0.5);
    const partsZh = raw.map((s) => { const p = s.pts.at(-1); return `${s.labelZh} ${f1(p[2])}（${p[1].length === 4 ? p[1] : p[1].slice(0, 7)}）`; });
    const partsEn = raw.map((s) => { const p = s.pts.at(-1); return `${s.labelEn} ${f1(p[2])} (${p[1].length === 4 ? p[1] : p[1].slice(0, 7)})`; });
    return { svg: svg(W, H, body, titleZh), labelZh: titleZh, labelEn: titleEn, captionZh: `最新读数：${partsZh.join('；')}${opts.unit ? `（${opts.unit}）` : ''}`, captionEn: `Latest: ${partsEn.join('; ')}${opts.unit ? ` (${opts.unit})` : ''}`, indicatorIds: [...new Set(raw.map((s) => s.id))] };
  };

  const barVariant = (titleZh, titleEn, rowsIn, opts = {}) => {
    const rows = rowsIn.filter((r) => Number.isFinite(Number(r.value))).slice().sort((a, b) => b.value - a.value);
    if (rows.length < 2) return null;
    const W = 560, L = 116, R = 92, T = 44, rowH = 26, H = T + rows.length * rowH + 28;
    const pw = W - L - R, mx = Math.max(...rows.map((r) => Math.abs(r.value))) || 1;
    let body = text(14, 20, titleZh, 13, 'currentColor', 'start', 700);
    rows.forEach((r, i) => { const yy = T + i * rowH, w = Math.max(2, (Math.abs(r.value) / mx) * pw), col = r.color || PALETTE[i % PALETTE.length]; body += text(L - 8, yy + 14, short(r.labelZh, 8), 10.5, 'currentColor', 'end', 550, 0.86) + rect(L, yy + 2, w, 17, col, 0.86, 4) + text(W - 12, yy + 15, f1(r.value), 10, col, 'end', 650); });
    body += text(14, H - 9, opts.footer || '数据：见指标页；按最新可得年份直接排序，不插值', 8.6, 'currentColor', 'start', 400, 0.5);
    return { svg: svg(W, H, body, titleZh), labelZh: titleZh, labelEn: titleEn, captionZh: `${opts.period || ''}最高：${rows[0].labelZh} ${f1(rows[0].value)}，最低：${rows.at(-1).labelZh} ${f1(rows.at(-1).value)}${opts.unit ? `（${opts.unit}）` : ''}`, captionEn: `${opts.period || ''}highest: ${rows[0].labelEn || rows[0].labelZh} ${f1(rows[0].value)}, lowest: ${rows.at(-1).labelEn || rows.at(-1).labelZh} ${f1(rows.at(-1).value)}${opts.unit ? ` (${opts.unit})` : ''}`, indicatorIds: opts.indicatorIds || [] };
  };

  const latestOf = (id, key) => { const ind = get(id); const s = (key && (ind?.series || []).find((x) => x.key === key)) || (ind?.series || [])[0]; const p = s?.points?.filter((q) => Number.isFinite(Number(q[1]))).at(-1); return p ? { v: Number(p[1]), d: String(p[0]), nameZh: s.nameZh || s.key, nameEn: s.nameEn || s.key } : null; };

  // 38 global food prices (FAO FPI)
  {
    const variants = [];
    const vTotal = multiLine('FAO 食品价格指数：总指数（1990-01–2026-11，2014–2016=100）', 'FAO Food Price Index: headline (Jan 1990–Nov 2026, 2014–2016=100)', [{ id: 'fao-food-price-index', key: 'food-price-index', labelZh: '总指数', labelEn: 'Headline', color: PALETTE[0] }], { area: true, unit: '指数' });
    if (vTotal) variants.push({ key: 'fpi-total', ...vTotal });
    const comps = [['meat', '肉类', 'Meat', PALETTE[0]], ['dairy', '乳制品', 'Dairy', PALETTE[1]], ['cereals', '谷物', 'Cereals', PALETTE[2]], ['oils', '植物油', 'Oils', PALETTE[3]], ['sugar', '糖', 'Sugar', PALETTE[4]]];
    const vComp = multiLine('FAO 食品价格指数五大分项（1990-01–2026-11，2014–2016=100）', 'FAO Food Price Index components (Jan 1990–Nov 2026, 2014–2016=100)', comps.map(([key, labelZh, labelEn, color]) => ({ id: 'fao-food-price-index', key, labelZh, labelEn, color })), { unit: '指数' });
    if (vComp) variants.push({ key: 'fpi-components', ...vComp });
    const rows = comps.map(([key, labelZh, labelEn]) => { const l = latestOf('fao-food-price-index', key); return l ? { labelZh, labelEn, value: l.v } : null; }).filter(Boolean);
    const vBar = barVariant('2026 年 11 月 FAO 食品价格指数：五大分项', 'FAO Food Price Index components in Nov 2026', rows, { period: '2026-11 ', unit: '指数', indicatorIds: ['fao-food-price-index'], footer: '数据：FAO Food Price Index（2014–2016=100，名义指数）；2026-11 为最新完整月' });
    if (vBar) variants.push({ key: 'fpi-latest-bars', ...vBar });
    addRoom({
      slug: 'global-food-prices', titleZh: '全球餐桌价格', titleEn: 'Global Food Prices',
      subtitleZh: '联合国粮农组织食品价格指数：从 1990 年到 2026 年，谷物、植物油、肉类与糖的月度价格脉搏。',
      subtitleEn: 'The FAO Food Price Index from 1990 to 2026: monthly price pulses for cereals, oils, meat, dairy and sugar.',
      howZh: '折线图：食品价格指数总指数与五大分项（肉、乳、谷物、植物油、糖）月度走势，基期 2014–2016 年均值=100；条形图：2026 年 11 月各分项读数从高到低排序。',
      howEn: 'Lines: headline Food Price Index and five components (meat, dairy, cereals, oils, sugar), base 2014–2016 average = 100; bars rank component readings in Nov 2026.',
      methodZh: 'FAO 月度名义价格指数原始值（1990-01 至 2026-11，443 个月）；折线超过 150 点时等距抽样显示，完整点列见指标页；条形图取各分项最新月份值；不插值。',
      methodEn: 'Raw FAO monthly nominal index (Jan 1990–Nov 2026, 443 months); lines are evenly sampled above 150 points and the full series is on the indicator page; bars use the latest month per component; no interpolation.',
      limitsZh: ['该指数衡量国际贸易中的名义价格、按出口份额加权，不等于任何国家的超市零售价；不剔除通胀；分项权重不同，单月波动不应外推为长期趋势。'],
      limitsEn: ['The index tracks nominal international trade prices weighted by export shares, not national retail prices; it is not inflation-adjusted; component weights differ and one-month moves should not be extrapolated.'],
      tags: ['food', 'agriculture', 'prices', 'lines'], indicatorIds: ['fao-food-price-index'], variants
    });
  }

  // 39 policy rates & unemployment (SNB + Eurostat + FRED)
  {
    const variants = [];
    const vBanks = multiLine('四大央行政策利率（2000-01–2026-11，月末，%）', 'Major central bank policy rates (Jan 2000–Nov 2026, month-end, %)', [
      { id: 'snb-key-interest-rates', key: 'fed_target_upper', labelZh: '美联储上限', labelEn: 'Fed upper', color: PALETTE[0] },
      { id: 'snb-key-interest-rates', key: 'ecb_deposit_facility', labelZh: '欧央行存款', labelEn: 'ECB deposit', color: PALETTE[3] },
      { id: 'snb-key-interest-rates', key: 'boe_bank_rate', labelZh: '英国央行', labelEn: 'Bank of England', color: PALETTE[1] },
      { id: 'snb-key-interest-rates', key: 'boj_call_rate', labelZh: '日本央行', labelEn: 'Bank of Japan', color: PALETTE[4] }
    ], { unit: '%' });
    if (vBanks) variants.push({ key: 'four-central-banks', ...vBanks });
    const vUs = multiLine('美国：联邦基金目标上限 vs 失业率（2016-12–2026-11，%）', 'US: Fed funds target upper bound vs unemployment rate (Dec 2016–Nov 2026, %)', [
      { id: 'snb-key-interest-rates', key: 'fed_target_upper', labelZh: '政策利率上限', labelEn: 'Policy rate upper', color: PALETTE[0] },
      { id: 'us-unemployment', key: 'unrate', labelZh: '失业率', labelEn: 'Unemployment', color: PALETTE[3] }
    ], { unit: '%' });
    if (vUs) variants.push({ key: 'us-rate-unemployment', ...vUs });
    const vEu = multiLine('欧元区：欧洲央行存款便利利率 vs 失业率（2000-01–2026-10，%）', 'Euro area: ECB deposit facility rate vs unemployment (Jan 2000–Oct 2026, %)', [
      { id: 'snb-key-interest-rates', key: 'ecb_deposit_facility', labelZh: '欧央行存款便利', labelEn: 'ECB deposit facility', color: PALETTE[3] },
      { id: 'eurostat-unemployment-rate-monthly', key: 'eu27', labelZh: '欧盟 27 国失业率', labelEn: 'EU27 unemployment', color: PALETTE[0] }
    ], { unit: '%' });
    if (vEu) variants.push({ key: 'ecb-eu-unemployment', ...vEu });
    addRoom({
      slug: 'policy-rates-and-jobs', titleZh: '利率与就业', titleEn: 'Policy Rates and Jobs',
      subtitleZh: '美联储、欧洲央行、英格兰银行与日本央行的政策利率，和欧美失业率并排看：加息之后，就业市场怎么走？',
      subtitleEn: 'Policy rates of the Fed, ECB, Bank of England and Bank of Japan beside US and euro-area unemployment.',
      howZh: '图 1：四大央行政策利率月度走势（2000-01–2026-11）；图 2：美联储目标区间上限与美国季调失业率（2016-12–2026-11，按共同月份）；图 3：欧洲央行存款便利利率与欧盟 27 国季调失业率（2000-01–2026-10）。',
      howEn: 'Chart 1: monthly policy rates for four central banks (Jan 2000–Nov 2026); chart 2: Fed target upper bound vs US SA unemployment (Dec 2016–Nov 2026, common months); chart 3: ECB deposit facility rate vs EU27 SA unemployment (Jan 2000–Oct 2026).',
      methodZh: '政策利率取瑞士央行（SNB）Data portal 月度月末值（%）：美联储目标区间上限、欧央行存款便利利率、英格兰银行银行利率、日本央行无担保隔夜拆借利率；失业率取 Eurostat 季调月度值（15–74 岁，%劳动力）与 FRED UNRATE 季调值；两线按共同月份对齐，不插值、不外推。',
      methodEn: 'Policy rates are SNB Data portal month-end values (%): Fed target upper bound, ECB deposit facility, BoE Bank Rate, BoJ uncollateralised overnight call rate; unemployment is Eurostat SA monthly (15–74, % of labour force) and FRED UNRATE SA; series are aligned on common months with no interpolation or extrapolation.',
      limitsZh: ['政策利率不是家庭或企业的实际借贷利率，按揭、企业贷款与存款利率还取决于期限溢价与信用风险；失业率受劳动参与率、人口结构与统计修订影响；两条线并排不表示利率变动是失业变动的唯一原因，也不构成投资建议。'],
      limitsEn: ['Policy rates are not the rates households or firms actually pay; mortgages, loans and deposits also reflect term premia and credit risk. Unemployment reflects participation, demography and revisions. Side-by-side lines do not imply that policy rates are the sole cause of unemployment moves, nor are they investment advice.'],
      tags: ['rates', 'central-bank', 'employment', 'lines'], indicatorIds: ['snb-key-interest-rates', 'us-unemployment', 'eurostat-unemployment-rate-monthly'], variants
    });
  }

  // 40 displacement world (UNHCR)
  {
    const variants = [];
    const vRef = multiLine('全球难民与寻求庇护者（1951–2025，人）', 'Global refugees and asylum-seekers (1951–2025, persons)', [
      { id: 'unhcr-forced-displacement-world', key: 'refugees', labelZh: '难民', labelEn: 'Refugees', color: PALETTE[0] },
      { id: 'unhcr-forced-displacement-world', key: 'asylum-seekers', labelZh: '寻求庇护者', labelEn: 'Asylum-seekers', color: PALETTE[3] }
    ], { unit: '人' });
    if (vRef) variants.push({ key: 'refugees-asylum', ...vRef });
    const vIdp = multiLine('全球境内流离失所者与无国籍者（1951–2025，人）', 'Global IDPs and stateless people (1951–2025, persons)', [
      { id: 'unhcr-forced-displacement-world', key: 'idps', labelZh: '境内流离失所', labelEn: 'IDPs', color: PALETTE[4] },
      { id: 'unhcr-forced-displacement-world', key: 'stateless', labelZh: '无国籍者', labelEn: 'Stateless', color: PALETTE[1] }
    ], { unit: '人' });
    if (vIdp) variants.push({ key: 'idps-stateless', ...vIdp });
    const hosted = (get('unhcr-refugees-hosted')?.series || []).map((s) => { const p = s.points?.filter((q) => String(q[0]) === '2025').at(-1) || s.points?.at(-1); return p ? { labelZh: s.nameZh || s.key, labelEn: s.nameEn || s.key, value: Number(p[1]) } : null; }).filter(Boolean);
    const vHost = barVariant('2025 年接收难民最多的十个国家（UNHCR 覆盖样本，人）', 'Refugees hosted in 2025: ten countries in the UNHCR sample', hosted, { period: '2025 ', unit: '人', indicatorIds: ['unhcr-refugees-hosted'], footer: '数据：UNHCR Refugee Population Statistics Database；样本为所覆盖的 10 个主要接收国' });
    if (vHost) variants.push({ key: 'hosts-2025', ...vHost });
    const origin = (get('unhcr-refugees-origin')?.series || []).map((s) => { const p = s.points?.filter((q) => String(q[0]) === '2025').at(-1) || s.points?.at(-1); return p ? { labelZh: s.nameZh || s.key, labelEn: s.nameEn || s.key, value: Number(p[1]) } : null; }).filter(Boolean);
    const vOrigin = barVariant('2025 年难民来源最多的八个国家（UNHCR 覆盖样本，人）', 'Refugees by origin in 2025: eight countries in the UNHCR sample', origin, { period: '2025 ', unit: '人', indicatorIds: ['unhcr-refugees-origin'], footer: '数据：UNHCR Refugee Population Statistics Database；样本为所覆盖的 8 个主要来源国' });
    if (vOrigin) variants.push({ key: 'origins-2025', ...vOrigin });
    addRoom({
      slug: 'displacement-world', titleZh: '流离失所的世界', titleEn: 'A World Displaced',
      subtitleZh: '从 1951 到 2025：全球难民、寻求庇护者、境内流离失所者与无国籍者如何变化？谁在接收，谁在离开？',
      subtitleEn: 'From 1951 to 2025: how have refugees, asylum-seekers, IDPs and stateless people changed — and which countries host or send them?',
      howZh: '图 1：全球难民与寻求庇护者年度人数；图 2：全球境内流离失所者与无国籍者；图 3：2025 年 UNHCR 所覆盖十个主要接收国的难民人数排行；图 4：2025 年所覆盖八个主要来源国的难民人数排行。',
      howEn: 'Charts 1–2: annual global refugees, asylum-seekers, IDPs and stateless people; charts 3–4: 2025 rankings for the ten host and eight origin countries covered by the dataset.',
      methodZh: 'UNHCR Refugee Population Statistics Database（population API v1）年度时点人数；序列直接绘制，不插值；排行取 2025 年值；名单为快照中覆盖的 10 个接收国与 8 个来源国，并非全球完整排名。',
      methodEn: 'UNHCR Refugee Population Statistics Database (population API v1) annual end-year figures; raw series plotted without interpolation; rankings use 2025 values; the lists cover the 10 host and 8 origin countries in the snapshot, not a complete global ranking.',
      limitsZh: ['境内流离失所者多依赖国内统计与估算，跨国可比性弱于难民数据；难民、寻求庇护者与无国籍者是不同法律身份，不能简单相加为“被迫流离失所总人数”；部分来源国序列起始年份较晚；2025 年数据可能随 UNHCR 修订。'],
      limitsEn: ['IDP estimates rely more on national counts and are less comparable across countries than refugee data; refugees, asylum-seekers and stateless people are distinct legal categories and should not be summed into one total; some origin series start later; 2025 figures may be revised by UNHCR.'],
      tags: ['people', 'migration', 'unhcr', 'lines'], indicatorIds: ['unhcr-forced-displacement-world', 'unhcr-refugees-hosted', 'unhcr-refugees-origin'], variants
    });
  }

  // 41 crisis attention (Wikimedia pageviews II + I)
  {
    const topicsEn = [['interest-rate', '利率', 'Interest rate'], ['gdp', 'GDP', 'GDP'], ['stock-market', '股票市场', 'Stock market'], ['central-bank', '中央银行', 'Central bank'], ['economic-growth', '经济增长', 'Economic growth'], ['financial-crisis', '金融危机', 'Financial crisis']];
    const topicsZh = [['interest-rate', '利率', 'Interest rate'], ['gdp', 'GDP', 'GDP'], ['stock-market', '股市', 'Stock market'], ['central-bank', '中央银行', 'Central bank'], ['economic-growth', '经济增长', 'Economic growth'], ['financial-crisis', '金融危机', 'Financial crisis']];
    const variants = [];
    const vEn = multiLine('英文维基六大经济词条月浏览量（2015-07–2026-12，次）', 'English Wikipedia: six economic articles, monthly pageviews (Jul 2015–Dec 2026)', topicsEn.map(([key, labelZh, labelEn], i) => ({ id: 'wikimedia-econ-attention-en-2', key, labelZh, labelEn, color: PALETTE[i % PALETTE.length] })), { unit: '次/月' });
    if (vEn) variants.push({ key: 'en-six-topics', ...vEn });
    const vZh = multiLine('中文维基六大经济词条月浏览量（2015-07–2026-12，次）', 'Chinese Wikipedia: six economic articles, monthly pageviews (Jul 2015–Dec 2026)', topicsZh.map(([key, labelZh, labelEn], i) => ({ id: 'wikimedia-econ-attention-zh-2', key, labelZh, labelEn, color: PALETTE[i % PALETTE.length] })), { unit: '次/月' });
    if (vZh) variants.push({ key: 'zh-six-topics', ...vZh });
    const vCrisis = multiLine('“金融危机”词条月浏览量：英文维基 vs 中文维基（2015-07–2026-12，次）', '"Financial crisis" monthly pageviews: English vs Chinese Wikipedia (Jul 2015–Dec 2026)', [
      { id: 'wikimedia-econ-attention-en-2', key: 'financial-crisis', labelZh: '英文维基', labelEn: 'English Wikipedia', color: PALETTE[0] },
      { id: 'wikimedia-econ-attention-zh-2', key: 'financial-crisis', labelZh: '中文维基', labelEn: 'Chinese Wikipedia', color: PALETTE[3] }
    ], { unit: '次/月' });
    if (vCrisis) variants.push({ key: 'crisis-en-vs-zh', ...vCrisis });
    const vEnPair = multiLine('英文维基：金融危机 vs 中央银行月浏览量（2015-07–2026-12，次）', 'English Wikipedia: financial crisis vs central bank pageviews (Jul 2015–Dec 2026)', [
      { id: 'wikimedia-econ-attention-en-2', key: 'central-bank', labelZh: '中央银行', labelEn: 'Central bank', color: PALETTE[1] },
      { id: 'wikimedia-econ-attention-en-2', key: 'financial-crisis', labelZh: '金融危机', labelEn: 'Financial crisis', color: PALETTE[0] }
    ], { unit: '次/月' });
    if (vEnPair) variants.push({ key: 'en-crisis-vs-central-bank', ...vEnPair });
    const vZhPair = multiLine('中文维基：金融危机 vs 中央银行月浏览量（2015-07–2026-12，次）', 'Chinese Wikipedia: financial crisis vs central bank pageviews (Jul 2015–Dec 2026)', [
      { id: 'wikimedia-econ-attention-zh-2', key: 'central-bank', labelZh: '中央银行', labelEn: 'Central bank', color: PALETTE[1] },
      { id: 'wikimedia-econ-attention-zh-2', key: 'financial-crisis', labelZh: '金融危机', labelEn: 'Financial crisis', color: PALETTE[0] }
    ], { unit: '次/月' });
    if (vZhPair) variants.push({ key: 'zh-crisis-vs-central-bank', ...vZhPair });
    addRoom({
      slug: 'crisis-attention', titleZh: '危机的注意力', titleEn: 'Attention to Crisis',
      subtitleZh: '2015 年以来，英文与中文维基百科上的经济词条浏览量：什么时刻人们突然开始搜索“金融危机”与“中央银行”？',
      subtitleEn: 'Economic article pageviews on English and Chinese Wikipedia since 2015: when do people suddenly look up “financial crisis” or “central bank”?',
      howZh: '图 1–2：英文与中文维基各六个经济词条的月浏览量（2015-07–2026-12）；图 3：英文 vs 中文“金融危机”词条；图 4–5：英文与中文维基“金融危机”与“中央银行”并排比较。',
      howEn: 'Charts 1–2: monthly pageviews for six economic articles on English and Chinese Wikipedia (Jul 2015–Dec 2026); chart 3: “financial crisis” in English vs Chinese; charts 4–5: “financial crisis” vs “central bank” for each language.',
      methodZh: 'Wikimedia REST API per-article monthly pageviews 原始值（en.wikipedia / zh.wikipedia，all-access，user）；2015-07 至 2026-12 共 138 个完整月；2026-11 与 2026-12 于 R108 按完整月份重抓；保留整数，不插值、不滚动平均；超过 150 点时等距抽样显示，完整点列见指标页。',
      methodEn: 'Raw per-article monthly pageviews from the Wikimedia REST API (en.wikipedia / zh.wikipedia, all-access, user); 138 complete months Jul 2015–Dec 2026; Nov and Dec 2026 re-fetched as complete months in R108; integers preserved, no interpolation or smoothing; lines sampled evenly above 150 points and full points are on the indicator pages.',
      limitsZh: ['页面浏览量只是公众关注度的代理变量，不等于经济预期或交易行为；词条标题固定，重定向、拆分或改名会造成口径断点；关注度受新闻事件、搜索排名、机器人/批量访问与语言用户规模影响，英中两条线的绝对量级不可直接当作关注强度之比；不构成因果证据。'],
      limitsEn: ['Pageviews proxy public attention, not expectations or trading. Fixed article titles mean redirects, splits or renames can create breaks. Attention is driven by news, search ranking, automated/bulk traffic and language audience size; English and Chinese absolute levels are not a like-for-like intensity ratio, and none of this is causal evidence.'],
      tags: ['attention', 'wikipedia', 'crisis', 'lines'], indicatorIds: ['wikimedia-econ-attention-en-2', 'wikimedia-econ-attention-zh-2'], variants
    });
  }

  // 42 human development (UNDP HDR)
  {
    const countries = [['chn', '中国', 'China', PALETTE[0]], ['ind', '印度', 'India', PALETTE[2]], ['usa', '美国', 'United States', PALETTE[3]], ['jpn', '日本', 'Japan', PALETTE[5]], ['deu', '德国', 'Germany', PALETTE[4]], ['nga', '尼日利亚', 'Nigeria', PALETTE[1]]];
    const variants = [];
    const vHdi = multiLine('人类发展指数 HDI：六国（1990–2025）', 'Human Development Index: six countries (1990–2025)', countries.map(([key, labelZh, labelEn, color]) => ({ id: 'undp-hdi', key, labelZh, labelEn, color })), { unit: 'HDI 0–1' });
    if (vHdi) variants.push({ key: 'hdi-six', ...vHdi });
    const vLife = multiLine('出生时预期寿命：六国（1990–2025，岁）', 'Life expectancy at birth: six countries (1990–2025, years)', countries.map(([key, labelZh, labelEn, color]) => ({ id: 'undp-life-expectancy', key, labelZh, labelEn, color })), { unit: '岁' });
    if (vLife) variants.push({ key: 'life-six', ...vLife });
    const vGni = multiLine('人均国民总收入（2017 PPP 美元）：六国（1990–2025）', 'GNI per capita (2017 PPP USD): six countries (1990–2025)', countries.map(([key, labelZh, labelEn, color]) => ({ id: 'undp-gni-per-capita', key, labelZh, labelEn, color })), { unit: '2017 PPP 美元' });
    if (vGni) variants.push({ key: 'gni-six', ...vGni });
    const rows = (get('undp-hdi')?.series || []).map((s) => { const p = s.points?.filter((q) => String(q[0]) === '2025').at(-1) || s.points?.at(-1); return p ? { labelZh: s.nameZh || s.key, labelEn: s.nameEn || s.key, value: Number(p[1]) } : null; }).filter(Boolean);
    const vRank = barVariant('2025 年人类发展指数 HDI：13 国', 'Human Development Index 2025: 13 countries', rows, { period: '2025 ', unit: 'HDI 0–1', indicatorIds: ['undp-hdi'], footer: '数据：UNDP Human Development Report 2026 复合指数完整时间序列；HDI 取值 0–1' });
    if (vRank) variants.push({ key: 'hdi-2025-bars', ...vRank });
    addRoom({
      slug: 'human-development', titleZh: '发展的刻度', titleEn: 'The Measure of Development',
      subtitleZh: '人类发展指数把健康、教育与收入放进同一把尺子：1990–2025，六国走了多远？',
      subtitleEn: 'HDI puts health, education and income on one scale: how far did six countries travel from 1990 to 2025?',
      howZh: '图 1：人类发展指数 HDI（0–1）；图 2：出生时预期寿命（岁）；图 3：人均国民总收入（2017 PPP 美元）；图 4：2025 年 13 个覆盖国家 HDI 从高到低排行。',
      howEn: 'Charts 1–3: HDI (0–1), life expectancy (years) and GNI per capita (2017 PPP USD) for six countries; chart 4 ranks the 13 covered countries by HDI in 2025.',
      methodZh: 'UNDP Human Development Report 2026 Composite indices complete time series：HDI、出生时预期寿命、人均 GNI（2017 PPP 美元）；年度值直接绘制，不插值；排行取 2025 年值，样本为数据覆盖的 13 国，并非全球排名。',
      methodEn: 'UNDP Human Development Report 2026 composite indices complete time series: HDI, life expectancy at birth and GNI per capita (2017 PPP USD); annual values plotted directly without interpolation; ranking uses 2025 values for the 13 covered countries, not a global ranking.',
      limitsZh: ['HDI 是三项指标的几何平均，不能反映收入分配、生态成本或自由等维度；GNI 为 2017 PPP 美元、跨国比较受价格与汇率估算影响；2025 年 HDI 含部分模型估计与修订；13 国样本不是全球代表样本。'],
      limitsEn: ['HDI is a geometric mean of three dimensions and omits distribution, ecological costs and freedoms; GNI is in 2017 PPP USD and cross-country comparisons depend on price and FX estimates; 2025 HDI includes modelled estimates and revisions; the 13-country sample is not globally representative.'],
      tags: ['development', 'health', 'income', 'lines'], indicatorIds: ['undp-hdi', 'undp-life-expectancy', 'undp-gni-per-capita'], variants
    });
  }
}

// ---------- 52–57: R109 rooms from newly added sources (real snapshot data only) ----------
{
  const parseT = (d) => { const s = String(d); if (/^\d{4}$/.test(s)) return Date.UTC(Number(s), 0, 1); const m = s.match(/^(\d{4})-(\d{2})/); return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, 1) : NaN; };
  const fmtYM = (t) => { const dt = new Date(t); return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`; };
  const samplePts = (pts, max = 150) => { if (pts.length <= max) return pts; const step = (pts.length - 1) / (max - 1); const out = []; for (let i = 0; i < max; i++) out.push(pts[Math.round(i * step)]); return [...new Map(out.map((p) => [p[0], p])).values()]; };
  const multiLine = (titleZh, titleEn, specs, opts = {}) => {
    const raw = specs.map((sp, i) => {
      const ind = get(sp.id); if (!ind) return null;
      const s = (sp.key && (ind.series || []).find((x) => x.key === sp.key)) || (ind.series || [])[0]; if (!s) return null;
      let pts = (s.points || []).map((p) => [parseT(p[0]), String(p[0]), Number(p[1])]).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[2]));
      if (opts.from) pts = pts.filter((p) => p[0] >= parseT(opts.from));
      if (opts.to) pts = pts.filter((p) => p[0] <= parseT(opts.to));
      pts.sort((a, b) => a[0] - b[0]);
      return { ...sp, ind, pts, labelZh: sp.labelZh || s.nameZh || s.key, labelEn: sp.labelEn || s.nameEn || s.key, color: sp.color || PALETTE[i % PALETTE.length] };
    }).filter((x) => x && x.pts.length >= 2);
    if (!raw.length) return null;
    const allT = raw.flatMap((s) => s.pts.map((p) => p[0])); const tmin = Math.min(...allT), tmax = Math.max(...allT);
    const allV = raw.flatMap((s) => s.pts.map((p) => p[2])); const ticks = nice(Math.min(...allV), Math.max(...allV), 4);
    const W = 560, H = 312, L = 58, R = 128, T = 40, B = 36, pw = W - L - R, ph = H - T - B;
    const x = (t) => L + ((t - tmin) / Math.max(1, tmax - tmin)) * pw;
    const y = (v) => T + ph - ((v - ticks[0]) / Math.max(1e-9, ticks.at(-1) - ticks[0])) * ph;
    let body = text(14, 20, titleZh, 13, 'currentColor', 'start', 700);
    for (const tv of ticks) body += line(L, y(tv), L + pw, y(tv), 'currentColor', 1, 0.1) + text(L - 7, y(tv) + 4, f1(tv), 9.5, 'currentColor', 'end', 400, 0.6);
    const showMonth = (tmax - tmin) / (365.25 * 86400000) <= 3.2;
    for (let k = 0; k < 4; k++) { const t = tmin + ((tmax - tmin) * k) / 3; body += line(x(t), T, x(t), T + ph, 'currentColor', 1, 0.06) + text(x(t), T + ph + 18, showMonth ? fmtYM(t) : String(new Date(t).getUTCFullYear()), 9.5, 'currentColor', k === 0 ? 'start' : k === 3 ? 'end' : 'middle', 400, 0.55); }
    const endLabels = [];
    raw.forEach((s) => {
      const pts = samplePts(s.pts, 150).map((p) => [x(p[0]), y(p[2])]); if (pts.length < 2) return;
      const dPath = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
      if (opts.area && raw.length === 1) body += `<path d="${dPath}L${pts.at(-1)[0].toFixed(1)} ${(T + ph).toFixed(1)}L${pts[0][0].toFixed(1)} ${(T + ph).toFixed(1)}Z" fill="${s.color}" opacity="0.12"/>`;
      body += `<path d="${dPath}" fill="none" stroke="${s.color}" stroke-width="${raw.length === 1 ? 2.5 : 1.9}" stroke-linejoin="round" stroke-linecap="round"/>`;
      if (raw.length === 1) { const last = s.pts.at(-1); body += `<circle cx="${x(last[0]).toFixed(1)}" cy="${y(last[2]).toFixed(1)}" r="3.4" fill="${s.color}" stroke="var(--surface, #fff)" stroke-width="1.4"/>`; }
      endLabels.push({ y: y(s.pts.at(-1)[2]), text: `${short(s.labelZh, 8)} ${f1(s.pts.at(-1)[2])}`, color: s.color });
    });
    endLabels.sort((a, b) => a.y - b.y); for (let i = 1; i < endLabels.length; i++) endLabels[i].y = Math.max(endLabels[i].y, endLabels[i - 1].y + 12);
    if (endLabels.length) { const over = endLabels.at(-1).y - (T + ph); if (over > 0) for (const l of endLabels) l.y -= over; for (let i = endLabels.length - 2; i >= 0; i--) endLabels[i].y = Math.min(endLabels[i].y, endLabels[i + 1].y - 12); }
    for (const l of endLabels) body += text(L + pw + 7, Math.max(T + 8, l.y + 3), l.text, 9.2, l.color, 'start', 650);
    const sources = [...new Set(raw.map((s) => (s.ind.sourceZh || '').split(' — ')[0].split('（')[0].split(' (')[0].trim()))].join(' / ').slice(0, 86);
    body += text(14, H - 9, `数据：${sources} · 见指标页口径；不插值、不外推`, 8.6, 'currentColor', 'start', 400, 0.5);
    const partsZh = raw.map((s) => { const p = s.pts.at(-1); return `${s.labelZh} ${f1(p[2])}（${p[1].length === 4 ? p[1] : p[1].slice(0, 7)}）`; });
    const partsEn = raw.map((s) => { const p = s.pts.at(-1); return `${s.labelEn} ${f1(p[2])} (${p[1].length === 4 ? p[1] : p[1].slice(0, 7)})`; });
    return { svg: svg(W, H, body, titleZh), labelZh: titleZh, labelEn: titleEn, captionZh: `最新读数：${partsZh.join('；')}${opts.unit ? `（${opts.unit}）` : ''}`, captionEn: `Latest: ${partsEn.join('; ')}${opts.unit ? ` (${opts.unit})` : ''}`, indicatorIds: [...new Set(raw.map((s) => s.id))] };
  };
  const barVariant = (titleZh, titleEn, rowsIn, opts = {}) => {
    const rows = rowsIn.filter((r) => Number.isFinite(Number(r.value))).slice().sort((a, b) => b.value - a.value); if (rows.length < 2) return null;
    const W = 560, L = 116, R = 92, T = 44, rowH = 26, H = T + rows.length * rowH + 28, pw = W - L - R, mx = Math.max(...rows.map((r) => Math.abs(r.value))) || 1;
    let body = text(14, 20, titleZh, 13, 'currentColor', 'start', 700);
    rows.forEach((r, i) => { const yy = T + i * rowH, w = Math.max(2, (Math.abs(r.value) / mx) * pw), col = r.color || PALETTE[i % PALETTE.length]; body += text(L - 8, yy + 14, short(r.labelZh, 8), 10.5, 'currentColor', 'end', 550, 0.86) + rect(L, yy + 2, w, 17, col, 0.86, 4) + text(W - 12, yy + 15, f1(r.value), 10, col, 'end', 650); });
    body += text(14, H - 9, opts.footer || '数据：见指标页；按最新可得年份直接排序，不插值', 8.6, 'currentColor', 'start', 400, 0.5);
    return { svg: svg(W, H, body, titleZh), labelZh: titleZh, labelEn: titleEn, captionZh: `${opts.period || ''}最高：${rows[0].labelZh} ${f1(rows[0].value)}，最低：${rows.at(-1).labelZh} ${f1(rows.at(-1).value)}${opts.unit ? `（${opts.unit}）` : ''}`, captionEn: `${opts.period || ''}highest: ${rows[0].labelEn || rows[0].labelZh} ${f1(rows[0].value)}, lowest: ${rows.at(-1).labelEn || rows.at(-1).labelZh} ${f1(rows.at(-1).value)}${opts.unit ? ` (${opts.unit})` : ''}`, indicatorIds: opts.indicatorIds || [] };
  };
  const latestOf = (id, key) => { const ind = get(id); const s = (key && (ind?.series || []).find((x) => x.key === key)) || (ind?.series || [])[0]; const p = s?.points?.filter((q) => Number.isFinite(Number(q[1]))).at(-1); return p ? { v: Number(p[1]), d: String(p[0]), nameZh: s.nameZh || s.key, nameEn: s.nameEn || s.key } : null; };
  const barRows = (id, year) => (get(id)?.series || []).map((s) => { const p = (year ? s.points?.find((q) => String(q[0]) === String(year)) : null) || s.points?.filter((q) => Number.isFinite(Number(q[1]))).at(-1); return p ? { labelZh: s.nameZh || s.key, labelEn: s.nameEn || s.key, value: Number(p[1]) } : null; }).filter(Boolean);

  // 52 Economic complexity atlas
  {
    const variants = [];
    const vEci = multiLine('经济复杂度指数 ECI：六国（1980–2024）', 'Economic Complexity Index: six economies (1980–2024)', [
      { id: 'atlas-economic-complexity', key: 'chn', labelZh: '中国', labelEn: 'China', color: PALETTE[0] },
      { id: 'atlas-economic-complexity', key: 'usa', labelZh: '美国', labelEn: 'US', color: PALETTE[3] },
      { id: 'atlas-economic-complexity', key: 'deu', labelZh: '德国', labelEn: 'Germany', color: PALETTE[4] },
      { id: 'atlas-economic-complexity', key: 'jpn', labelZh: '日本', labelEn: 'Japan', color: PALETTE[5] },
      { id: 'atlas-economic-complexity', key: 'kor', labelZh: '韩国', labelEn: 'Korea', color: PALETTE[1] },
      { id: 'atlas-economic-complexity', key: 'ind', labelZh: '印度', labelEn: 'India', color: PALETTE[2] }
    ], { unit: 'ECI' });
    if (vEci) variants.push({ key: 'eci-six', ...vEci });
    const vExp = multiLine('商品出口额：六国（1980–2024，当期美元）', 'Merchandise exports: six economies (1980–2024, current USD)', [
      { id: 'atlas-exports', key: 'chn', labelZh: '中国', labelEn: 'China', color: PALETTE[0] },
      { id: 'atlas-exports', key: 'usa', labelZh: '美国', labelEn: 'US', color: PALETTE[3] },
      { id: 'atlas-exports', key: 'deu', labelZh: '德国', labelEn: 'Germany', color: PALETTE[4] },
      { id: 'atlas-exports', key: 'jpn', labelZh: '日本', labelEn: 'Japan', color: PALETTE[5] },
      { id: 'atlas-exports', key: 'kor', labelZh: '韩国', labelEn: 'Korea', color: PALETTE[1] },
      { id: 'atlas-exports', key: 'ind', labelZh: '印度', labelEn: 'India', color: PALETTE[2] }
    ], { unit: '美元' });
    if (vExp) variants.push({ key: 'exports-six', ...vExp });
    const vBar = barVariant('2024 年经济复杂度指数 ECI：16 国', 'Economic Complexity Index 2024: 16 economies', barRows('atlas-economic-complexity', 2024), { period: '2024 ', unit: 'ECI', indicatorIds: ['atlas-economic-complexity'], footer: '数据：Harvard Growth Lab Atlas of Economic Complexity（GraphQL API）；2024 为最新年份' });
    if (vBar) variants.push({ key: 'eci-2024-bars', ...vBar });
    addRoom({
      slug: 'economic-complexity-atlas', titleZh: '经济复杂度图谱', titleEn: 'Economic Complexity Atlas',
      subtitleZh: '出口多不等于产品复杂：用 Harvard Growth Lab 的 ECI 看 16 个经济体 1980–2024 年的生产结构升级。',
      subtitleEn: 'Large exports are not the same as complex products: Harvard Growth Lab ECI for 16 economies, 1980–2024.',
      howZh: '图 1：中、美、德、日、韩、印六国经济复杂度指数 ECI（1980–2024）；图 2：六国商品出口额（当期美元）；图 3：2024 年 16 国 ECI 排行。',
      howEn: 'Chart 1: ECI for China, US, Germany, Japan, Korea and India (1980–2024); chart 2: merchandise exports in current USD; chart 3: 2024 ECI ranking for 16 economies.',
      methodZh: 'Harvard Growth Lab Atlas GraphQL countryYear 字段 eci / exportValue 原始值；年度直接绘制，不插值、不平减；2024 为快照最新年；原始响应归档并记 sha256。',
      methodEn: 'Raw eci / exportValue values from the Harvard Growth Lab Atlas GraphQL countryYear endpoint; annual values plotted directly without interpolation; 2024 is the latest year in the snapshot; raw response archived with sha256.',
      limitsZh: ['ECI 基于 UN Comtrade 贸易数据与复杂度算法，每年修订，历史值会随版本变化；出口额按当期美元、未平减通胀，受汇率与价格影响；复杂度不等于增长率或投资回报。', 'Atlas 官方 FAQ 鼓励复用与改编但须引用 Atlas 及底层数据来源；未发现明确 CC 许可标识，再分发/商用前需核对官方指南。'],
      limitsEn: ['ECI relies on UN Comtrade data and complexity algorithms, revised annually so history changes across releases; exports are in current USD, not inflation-adjusted, and sensitive to FX and prices; complexity is not growth or investment return.', 'The official Atlas FAQ encourages reuse with citation but no explicit CC licence was found; verify official guidelines before redistribution or commercial use.'],
      tags: ['trade', 'complexity', 'exports', 'lines'], indicatorIds: ['atlas-economic-complexity', 'atlas-exports'], variants
    });
  }

  // 53 Carbon budget ledger
  {
    const variants = [];
    const vGlobal = multiLine('全球碳预算：排放源与碳汇（1959–2024，GtC/年）', 'Global Carbon Budget: sources and sinks (1959–2024, GtC/yr)', [
      { id: 'gcp-global-carbon-budget', key: 'fossil', labelZh: '化石排放', labelEn: 'Fossil', color: PALETTE[0] },
      { id: 'gcp-global-carbon-budget', key: 'land-use', labelZh: '土地利用', labelEn: 'Land-use', color: PALETTE[6] },
      { id: 'gcp-global-carbon-budget', key: 'atmospheric-growth', labelZh: '大气增长', labelEn: 'Atmosphere', color: PALETTE[4] },
      { id: 'gcp-global-carbon-budget', key: 'ocean-sink', labelZh: '海洋汇', labelEn: 'Ocean sink', color: PALETTE[3] },
      { id: 'gcp-global-carbon-budget', key: 'land-sink', labelZh: '陆地汇', labelEn: 'Land sink', color: PALETTE[1] },
      { id: 'gcp-global-carbon-budget', key: 'cement-carbonation', labelZh: '水泥碳化', labelEn: 'Cement carbonation', color: PALETTE[2] }
    ], { unit: 'GtC/年' });
    if (vGlobal) variants.push({ key: 'global-budget', ...vGlobal });
    const vNat = multiLine('领土口径化石 CO₂ 排放：六国（1850–2024，MtC/年）', 'Territorial fossil CO₂ emissions: six economies (1850–2024, MtC/yr)', [
      { id: 'gcp-national-fossil-co2', key: 'chn', labelZh: '中国', labelEn: 'China', color: PALETTE[0] },
      { id: 'gcp-national-fossil-co2', key: 'usa', labelZh: '美国', labelEn: 'US', color: PALETTE[3] },
      { id: 'gcp-national-fossil-co2', key: 'ind', labelZh: '印度', labelEn: 'India', color: PALETTE[2] },
      { id: 'gcp-national-fossil-co2', key: 'deu', labelZh: '德国', labelEn: 'Germany', color: PALETTE[4] },
      { id: 'gcp-national-fossil-co2', key: 'gbr', labelZh: '英国', labelEn: 'UK', color: PALETTE[5] },
      { id: 'gcp-national-fossil-co2', key: 'bra', labelZh: '巴西', labelEn: 'Brazil', color: PALETTE[1] }
    ], { unit: 'MtC/年' });
    if (vNat) variants.push({ key: 'national-six', ...vNat });
    const vBar = barVariant('2024 年领土口径化石 CO₂ 排放：16 国（MtC/年）', 'Territorial fossil CO₂ emissions 2024: 16 economies (MtC/yr)', barRows('gcp-national-fossil-co2', 2024), { period: '2024 ', unit: 'MtC/年', indicatorIds: ['gcp-national-fossil-co2'], footer: '数据：Global Carbon Budget 2025（领土口径）；×3.664 可得 MtCO₂/年' });
    if (vBar) variants.push({ key: 'national-2024-bars', ...vBar });
    addRoom({
      slug: 'carbon-budget-ledger', titleZh: '碳预算的账本', titleEn: 'The Carbon Budget Ledger',
      subtitleZh: '全球每年排入大气的碳去了哪里？1959–2024 的源与汇，以及 1850 年以来六国的领土排放。',
      subtitleEn: 'Where does the carbon go? Global sources and sinks since 1959, and territorial emissions for six economies since 1850.',
      howZh: '图 1：全球碳预算六项（化石排放、土地利用变化、大气增长、海洋汇、陆地汇、水泥碳化，1959–2024）；图 2：中、美、印、德、英、巴六国领土口径化石 CO₂ 排放（1850–2024）；图 3：2024 年 16 国排放排行。',
      howEn: 'Chart 1: six global budget components (fossil, land-use, atmospheric growth, ocean sink, land sink, cement carbonation; 1959–2024); chart 2: territorial fossil CO₂ for China, US, India, Germany, UK, Brazil (1850–2024); chart 3: 2024 ranking for 16 economies.',
      methodZh: 'Global Carbon Budget 2025 CSV 原始值，单位 GtC/年（全球）与 MtC/年（国别领土口径）；不插值、不合成；乘以 3.664 可换算为 CO₂ 当量；原始 CSV 归档并记 sha256。',
      methodEn: 'Raw Global Carbon Budget 2025 CSV values in GtC/yr (global) and MtC/yr (national territorial); no interpolation or synthesis; multiply by 3.664 for CO₂; raw CSV archived with sha256.',
      limitsZh: ['全球碳预算为估算值，各分量有 ±1σ 不确定性与模型差异；预算不平衡项未绘出；国别为领土口径，不含进口隐含碳；1850–1950 早期估算不确定性高，早期 0 值可能为缺报。', 'CC-BY 许可（ICOS 数据仓库；仓库未标注版本号），须署名 Global Carbon Project 并引用原始来源。'],
      limitsEn: ['The global budget is an estimate with ±1σ uncertainties and model differences; the budget imbalance is omitted; national figures are territorial and exclude embodied imports; early 1850–1950 estimates are uncertain and early zeros may reflect missing reporting.', 'CC-BY licence (ICOS repository; version not stated); credit Global Carbon Project and cite original sources.'],
      tags: ['carbon', 'climate', 'history', 'lines'], indicatorIds: ['gcp-global-carbon-budget', 'gcp-national-fossil-co2'], variants
    });
  }

  // 54 Five faces of development (UN SDG)
  {
    const variants = [];
    const c6 = [['chn', '中国', 'China'], ['usa', '美国', 'US'], ['ind', '印度', 'India'], ['bra', '巴西', 'Brazil'], ['deu', '德国', 'Germany'], ['mex', '墨西哥', 'Mexico']];
    const vHom = multiLine('故意杀人受害率：六国（2000–2024，每 10 万人）', 'Intentional homicide rate: six economies (2000–2024, per 100,000)', c6.map(([key, zh, en], i) => ({ id: 'sdg-homicide-rate', key, labelZh: zh, labelEn: en, color: PALETTE[i] })), { unit: '每 10 万人' });
    if (vHom) variants.push({ key: 'homicide-six', ...vHom });
    const vMgr = multiLine('女性管理者比例：六国（2014–2025，%）', 'Women in managerial positions: six economies (2014–2025, %)', c6.map(([key, zh, en], i) => ({ id: 'sdg-women-managers', key, labelZh: zh, labelEn: en, color: PALETTE[i] })), { unit: '%' });
    if (vMgr) variants.push({ key: 'women-managers-six', ...vMgr });
    const vWater = multiLine('淡水压力（取水量占可再生淡水资源比例）：六国（2000–2023，%）', 'Water stress (withdrawal as % of renewable freshwater): six economies (2000–2023, %)', c6.map(([key, zh, en], i) => ({ id: 'sdg-water-stress', key, labelZh: zh, labelEn: en, color: PALETTE[i] })), { unit: '%' });
    if (vWater) variants.push({ key: 'water-stress-six', ...vWater });
    const vWaste = barVariant('人均食物浪费量：13 国（2019–2022 年最新值，千克/人/年）', 'Food waste per capita: 13 economies (latest 2019–2022, kg/person/yr)', barRows('sdg-food-waste-per-capita'), { period: '最新 ', unit: '千克/人/年', indicatorIds: ['sdg-food-waste-per-capita'], footer: '数据：UNSD SDG API（12.3.1，家庭+零售+餐饮，Food Waste Sector=ALL）' });
    if (vWaste) variants.push({ key: 'food-waste-bars', ...vWaste });
    const vTour = barVariant('旅游业直接 GDP 占 GDP 比例：13 国（2024 年最新值，%）', 'Tourism direct GDP share: 13 economies (latest 2024, %)', barRows('sdg-tourism-gdp', 2024), { period: '2024 ', unit: '% GDP', indicatorIds: ['sdg-tourism-gdp'], footer: '数据：UNSD SDG API（8.9.1，旅游业直接增加值口径）；无 2024 值的国家取不到则不显示' });
    if (vTour) variants.push({ key: 'tourism-gdp-bars', ...vTour });
    addRoom({
      slug: 'five-faces-of-development', titleZh: '发展的五个侧面', titleEn: 'Five Faces of Development',
      subtitleZh: '治安、职场性别、淡水压力、餐桌浪费与旅游依赖：五个不那么“GDP”的发展切面。',
      subtitleEn: 'Violence, women in management, water stress, food waste and tourism dependence: five development lenses beyond GDP.',
      howZh: '图 1：六国故意杀人受害率（2000–2024）；图 2：六国女性管理者比例（2014–2025）；图 3：六国淡水压力（2000–2023）；图 4：13 国人均食物浪费量最新值；图 5：13 国旅游业直接 GDP 占比 2024。',
      howEn: 'Charts 1–3: homicide rate, women managers and water stress for six economies; chart 4: latest food waste per capita for 13 economies; chart 5: tourism direct GDP share in 2024 for 13 economies.',
      methodZh: 'UNSD SDG API 原始年度值（指标 16.1.1 / 5.5.2 / 6.4.2 / 12.3.1 / 8.9.1）；按性别、年龄、活动与浪费环节维度筛选；同一年份多报告类型优先全球监测（G）；不插值；覆盖 12–16 个有数据经济体，缺值不补。',
      methodEn: 'Raw annual values from the UNSD SDG API (indicators 16.1.1 / 5.5.2 / 6.4.2 / 12.3.1 / 8.9.1); filtered by sex, age, activity and waste sector; global monitoring (G) preferred when multiple reporting types exist; no interpolation; 12–16 economies with data, gaps left blank.',
      limitsZh: ['五个指标定义、年份与覆盖差异大：凶杀率受报案与法医统计影响，淡水压力不含水质与季节，食物浪费不含农业损耗，旅游 GDP 仅直接效应；不能合成一个“发展总分”。', 'UNdata 使用条款允许免费复制与再分发，须注明 UNdata 为参考来源。'],
      limitsEn: ['Definitions and coverage differ widely: homicide statistics depend on reporting and forensics, water stress excludes quality and seasonality, food waste excludes farm losses, tourism GDP covers direct effects only; do not combine into a single “development score”.', 'UNdata Terms allow free copying and redistribution with UNdata cited as the reference.'],
      tags: ['sdg', 'society', 'everyday', 'lines'], indicatorIds: ['sdg-homicide-rate', 'sdg-women-managers', 'sdg-water-stress', 'sdg-food-waste-per-capita', 'sdg-tourism-gdp'], variants
    });
  }

  // 55 Bank failures century (FDIC)
  {
    const variants = [];
    const vCount = multiLine('FDIC 银行倒闭与救助记录数（1934–2026，家/年）', 'FDIC bank failure & assistance records (1934–2026, institutions/yr)', [{ id: 'fdic-bank-failures', key: 'failures-count', labelZh: '记录数', labelEn: 'Records', color: PALETTE[0] }], { area: true, unit: '家/年' });
    if (vCount) variants.push({ key: 'failures-count', ...vCount });
    const vAssets = multiLine('FDIC 倒闭/救助机构涉及资产总额（1934–2026，千美元/年）', 'FDIC failed/assisted institutions assets (1934–2026, thousand USD/yr)', [{ id: 'fdic-bank-failures', key: 'failed-assets-thousands-usd', labelZh: '涉及资产', labelEn: 'Assets', color: PALETTE[3] }], { area: true, unit: '千美元/年' });
    if (vAssets) variants.push({ key: 'failed-assets', ...vAssets });
    addRoom({
      slug: 'bank-failures-century', titleZh: '倒闭的银行', titleEn: 'A Century of Bank Failures',
      subtitleZh: '1934–2026 年美国联邦存款保险公司记录的银行倒闭与救助交易：大萧条、储贷危机、2008 与 2023–2026 的浪潮。',
      subtitleEn: 'FDIC bank failures and assistance records, 1934–2026: the Depression, S&L crisis, 2008 and the 2023–2026 wave.',
      howZh: '图 1：每年银行倒闭与救助记录数（家/年，1934–2026）；图 2：当年涉及机构 QBFASSET 估计资产合计（千美元/年）；2026 年为截至 11 月 27 日的年内数据。',
      howEn: 'Chart 1: annual failure & assistance record count (institutions/yr, 1934–2026); chart 2: sum of QBFASSET estimated assets (thousand USD/yr); 2026 is partial-year through 27 Nov.',
      methodZh: 'FDIC BankFind failures API 全部 4,120 条官方记录按 FAILDATE 日历年分组：记录数直接计数；资产为 QBFASSET（千美元）非空记录求和（不估算缺失、不插值）；2026 为部分年；原始 JSON 响应归档并记 sha256。',
      methodEn: 'All 4,120 official FDIC BankFind failure/assistance records grouped by FAILDATE calendar year: counts are direct tallies; assets sum QBFASSET (thousand USD) over non-null records with no imputation; 2026 is partial; raw JSON archived with sha256.',
      limitsZh: ['数据集同时包含银行倒闭与救助交易，记录数不等于纯粹倒闭家数；QBFASSET 为估计资产且部分记录缺失；1934 年以来报告制度变化大；2026 为不完整年份；年度汇总为本站派生，不代表对整个银行体系稳健性的评估。'],
      limitsEn: ['The dataset includes both failures and assistance transactions, so record counts are not pure failure counts; QBFASSET is estimated and sometimes missing; reporting changed since 1934; 2026 is partial; annual aggregation is derived by this site and is not a full banking-system stability assessment.'],
      tags: ['banking', 'crisis', 'history', 'area'], indicatorIds: ['fdic-bank-failures'], variants
    });
  }

  // 56 Statistical capacity (SPI)
  {
    const variants = [];
    const c6 = [['chn', '中国', 'China'], ['usa', '美国', 'US'], ['deu', '德国', 'Germany'], ['gbr', '英国', 'UK'], ['ind', '印度', 'India'], ['bra', '巴西', 'Brazil']];
    const vSpi = multiLine('统计绩效指数 SPI 总分：六国（2016–2023，0–100）', 'SPI overall score: six economies (2016–2023, 0–100)', c6.map(([key, zh, en], i) => ({ id: 'wb-spi-overall', key, labelZh: zh, labelEn: en, color: PALETTE[i] })), { unit: '分' });
    if (vSpi) variants.push({ key: 'spi-six', ...vSpi });
    const vPil = multiLine('SPI 支柱 4 数据来源得分：六国（2015–2023，0–100）', 'SPI Pillar 4 Data Sources score: six economies (2015–2023, 0–100)', c6.map(([key, zh, en], i) => ({ id: 'wb-spi-data-sources', key, labelZh: zh, labelEn: en, color: PALETTE[i] })), { unit: '分' });
    if (vPil) variants.push({ key: 'spi-pillar4-six', ...vPil });
    const vBar = barVariant('2023 年统计绩效指数 SPI 总分：16 国（0–100）', 'SPI overall score 2023: 16 economies (0–100)', barRows('wb-spi-overall', 2023), { period: '2023 ', unit: '分', indicatorIds: ['wb-spi-overall'], footer: '数据：World Bank Statistical Performance Indicators（SPI.INDEX）；2023 为最新年' });
    if (vBar) variants.push({ key: 'spi-2023-bars', ...vBar });
    addRoom({
      slug: 'statistical-capacity', titleZh: '统计的能力', titleEn: 'Statistical Capacity',
      subtitleZh: '我们用来判断世界的数字本身可靠吗？世界银行 SPI 衡量 16 个国家官方统计系统的能力与数据来源基础。',
      subtitleEn: 'Are the numbers we use to judge the world reliable? The World Bank SPI scores statistical capacity and data sources across 16 economies.',
      howZh: '图 1：六国 SPI 总分（2016–2023，0–100）；图 2：SPI 支柱 4“数据来源”得分（2015–2023）；图 3：2023 年 16 国 SPI 总分排行。',
      howEn: 'Chart 1: overall SPI for six economies (2016–2023, 0–100); chart 2: Pillar 4 Data Sources score (2015–2023); chart 3: 2023 SPI overall ranking for 16 economies.',
      methodZh: 'World Bank Statistical Performance Indicators（source 83）：SPI.INDEX 与 SPI.INDEX.PIL4 原始年度值；年度直接绘制，不插值；2023 为最新年；原始 API 响应归档并记 sha256。',
      methodEn: 'Raw annual values from World Bank Statistical Performance Indicators (source 83): SPI.INDEX and SPI.INDEX.PIL4; plotted directly without interpolation; 2023 latest; raw API responses archived with sha256.',
      limitsZh: ['SPI 为综合评估指数，年度修订较大；高分不保证每个统计数字准确，也不衡量数据开放下载程度（另见开放数据子项）；不能替代对单项指标的来源核查。'],
      limitsEn: ['SPI is a composite index with material annual revisions; a high score does not guarantee every statistic is accurate and does not fully measure open downloadability; not a substitute for series-level source checks.'],
      tags: ['governance', 'statistics', 'capacity', 'lines'], indicatorIds: ['wb-spi-overall', 'wb-spi-data-sources'], variants
    });
  }

  // 57 Learning and work (HED + JOIN)
  {
    const variants = [];
    const c6 = [['chn', '中国', 'China'], ['usa', '美国', 'US'], ['bra', '巴西', 'Brazil'], ['mex', '墨西哥', 'Mexico'], ['idn', '印度尼西亚', 'Indonesia'], ['ind', '印度', 'India']];
    const vLp = multiLine('学习贫困率：六国（2001–2021，%）', 'Learning poverty: six economies (2001–2021, %)', c6.map(([key, zh, en], i) => ({ id: 'wb-hed-learning-poverty', key, labelZh: zh, labelEn: en, color: PALETTE[i] })), { unit: '%' });
    if (vLp) variants.push({ key: 'learning-poverty-six', ...vLp });
    const vLpBar = barVariant('学习贫困率最新值：13 个有数据经济体（%）', 'Latest learning poverty: 13 economies with data (%)', barRows('wb-hed-learning-poverty'), { period: '最新 ', unit: '%', indicatorIds: ['wb-hed-learning-poverty'], footer: '数据：World Bank Education Policy / Learning Poverty（SE.LPV.PRIM）' });
    if (vLpBar) variants.push({ key: 'learning-poverty-bars', ...vLpBar });
    const vEmp = multiLine('就业率 15–64 岁：六国（1970–2021，%）', 'Employment rate 15–64: six economies (1970–2021, %)', [
      { id: 'wb-join-employment-rate', key: 'usa', labelZh: '美国', labelEn: 'US', color: PALETTE[3] },
      { id: 'wb-join-employment-rate', key: 'deu', labelZh: '德国', labelEn: 'Germany', color: PALETTE[4] },
      { id: 'wb-join-employment-rate', key: 'jpn', labelZh: '日本', labelEn: 'Japan', color: PALETTE[5] },
      { id: 'wb-join-employment-rate', key: 'gbr', labelZh: '英国', labelEn: 'UK', color: PALETTE[0] },
      { id: 'wb-join-employment-rate', key: 'bra', labelZh: '巴西', labelEn: 'Brazil', color: PALETTE[1] },
      { id: 'wb-join-employment-rate', key: 'chn', labelZh: '中国', labelEn: 'China', color: PALETTE[2] }
    ], { unit: '%' });
    if (vEmp) variants.push({ key: 'employment-six', ...vEmp });
    const vYouth = multiLine('青年就业率 15–24 岁：六国（1970–2021，%）', 'Youth employment rate 15–24: six economies (1970–2021, %)', [
      { id: 'wb-join-youth-employment-rate', key: 'usa', labelZh: '美国', labelEn: 'US', color: PALETTE[3] },
      { id: 'wb-join-youth-employment-rate', key: 'deu', labelZh: '德国', labelEn: 'Germany', color: PALETTE[4] },
      { id: 'wb-join-youth-employment-rate', key: 'jpn', labelZh: '日本', labelEn: 'Japan', color: PALETTE[5] },
      { id: 'wb-join-youth-employment-rate', key: 'gbr', labelZh: '英国', labelEn: 'UK', color: PALETTE[0] },
      { id: 'wb-join-youth-employment-rate', key: 'bra', labelZh: '巴西', labelEn: 'Brazil', color: PALETTE[1] },
      { id: 'wb-join-youth-employment-rate', key: 'chn', labelZh: '中国', labelEn: 'China', color: PALETTE[2] }
    ], { unit: '%' });
    if (vYouth) variants.push({ key: 'youth-employment-six', ...vYouth });
    addRoom({
      slug: 'learning-and-work', titleZh: '学习与工作', titleEn: 'Learning and Work',
      subtitleZh: '孩子有没有学会阅读，成年人有没有工作：把 World Bank 的学习贫困率与 JOIN 就业率放在同一张桌面。',
      subtitleEn: 'Whether children learn to read and whether adults work: World Bank learning poverty and JOIN employment rates side by side.',
      howZh: '图 1：六国学习贫困率（2001–2021）；图 2：13 个有数据经济体学习贫困率最新值排行；图 3：六国 15–64 岁就业率（1970–2021）；图 4：六国 15–24 岁青年就业率（1970–2021）。',
      howEn: 'Chart 1: learning poverty for six economies (2001–2021); chart 2: latest learning poverty for 13 economies; charts 3–4: employment rate 15–64 and youth employment rate 15–24 for six economies (1970–2021).',
      methodZh: 'World Bank Education Policy 指标 SE.LPV.PRIM 与 JOIN 指标 JI.EMP.1564.ZS / JI.EMP.1524.ZS 原始年度值；空值剔除、不插值；JOIN 年份不连续（15 国）；原始 API 响应归档并记 sha256。',
      methodEn: 'Raw annual values from World Bank Education Policy SE.LPV.PRIM and JOIN JI.EMP.1564.ZS / JI.EMP.1524.ZS; nulls dropped, no interpolation; JOIN years are irregular (15 economies); raw API responses archived with sha256.',
      limitsZh: ['学习贫困率依赖各国学习评估工具与年份，13 个有数据经济体覆盖 2001–2021；JOIN 汇总各国劳动力调查，年份不连续且多数国家最新完整年份早于 2021；就业率与劳动参与率不同，不能与失业率简单互推。'],
      limitsEn: ['Learning poverty depends on national assessment tools and years (13 economies, 2001–2021); JOIN harmonises labour-force surveys with irregular years and most countries’ latest complete year before 2021; employment rate is not participation rate and cannot be mechanically combined with unemployment.'],
      tags: ['education', 'labor', 'work', 'lines'], indicatorIds: ['wb-hed-learning-poverty', 'wb-join-employment-rate', 'wb-join-youth-employment-rate'], variants
    });
  }
}

// ---------- 58–62: R110 rooms — quarterly sovereign debt, NOAA/NASAD temperature, consumption CO2, exporter churn, remittance costs ----------
{
  const parseT = (d) => { const s = String(d); if (/^\d{4}$/.test(s)) return Date.UTC(Number(s), 0, 1); const m = s.match(/^(\d{4})-(\d{2})/); return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, 1) : NaN; };
  const fmtLabel = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? String(d).slice(0, 7) : String(d);
  const samplePts = (pts, max = 150) => { if (pts.length <= max) return pts; const step = (pts.length - 1) / (max - 1); const out = []; for (let i = 0; i < max; i++) out.push(pts[Math.round(i * step)]); return [...new Map(out.map((p) => [p[0], p])).values()]; };
  const renderLines = (titleZh, titleEn, rawIn, indicatorIds, opts = {}) => {
    const raw = rawIn.filter((s) => s.pts.length >= 2).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    if (!raw.length) return null;
    const allT = raw.flatMap((s) => s.pts.map((p) => p[0])); const tmin = Math.min(...allT), tmax = Math.max(...allT);
    const allV = raw.flatMap((s) => s.pts.map((p) => p[2])); const ticks = nice(Math.min(...allV), Math.max(...allV), 4);
    const W = 560, H = 312, L = 58, R = 128, T = 40, B = 36, pw = W - L - R, ph = H - T - B;
    const x = (t) => L + ((t - tmin) / Math.max(1, tmax - tmin)) * pw;
    const y = (v) => T + ph - ((v - ticks[0]) / Math.max(1e-9, ticks.at(-1) - ticks[0])) * ph;
    let body = text(14, 20, titleZh, 13, 'currentColor', 'start', 700);
    for (const tv of ticks) body += line(L, y(tv), L + pw, y(tv), 'currentColor', 1, 0.1) + text(L - 7, y(tv) + 4, f1(tv), 9.5, 'currentColor', 'end', 400, 0.6);
    const showMonth = (tmax - tmin) / (365.25 * 86400000) <= 3.2;
    for (let k = 0; k < 4; k++) { const t = tmin + ((tmax - tmin) * k) / 3; body += line(x(t), T, x(t), T + ph, 'currentColor', 1, 0.06) + text(x(t), T + ph + 18, showMonth ? fmtLabel(new Date(t).toISOString().slice(0, 10)) : String(new Date(t).getUTCFullYear()), 9.5, 'currentColor', k === 0 ? 'start' : k === 3 ? 'end' : 'middle', 400, 0.55); }
    const endLabels = [];
    raw.forEach((s) => {
      const pts = samplePts(s.pts, 160).map((p) => [x(p[0]), y(p[2])]); if (pts.length < 2) return;
      const dPath = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
      if (opts.area && raw.length === 1) body += `<path d="${dPath}L${pts.at(-1)[0].toFixed(1)} ${(T + ph).toFixed(1)}L${pts[0][0].toFixed(1)} ${(T + ph).toFixed(1)}Z" fill="${s.color}" opacity="0.12"/>`;
      body += `<path d="${dPath}" fill="none" stroke="${s.color}" stroke-width="${raw.length === 1 ? 2.5 : 1.9}" stroke-linejoin="round" stroke-linecap="round"/>`;
      if (raw.length === 1) { const last = s.pts.at(-1); body += `<circle cx="${x(last[0]).toFixed(1)}" cy="${y(last[2]).toFixed(1)}" r="3.4" fill="${s.color}" stroke="var(--surface, #fff)" stroke-width="1.4"/>`; }
      endLabels.push({ y: y(s.pts.at(-1)[2]), text: `${short(s.labelZh, 8)} ${f1(s.pts.at(-1)[2])}`, color: s.color });
    });
    endLabels.sort((a, b) => a.y - b.y); for (let i = 1; i < endLabels.length; i++) endLabels[i].y = Math.max(endLabels[i].y, endLabels[i - 1].y + 12);
    if (endLabels.length) { const over = endLabels.at(-1).y - (T + ph); if (over > 0) for (const l of endLabels) l.y -= over; for (let i = endLabels.length - 2; i >= 0; i--) endLabels[i].y = Math.min(endLabels[i].y, endLabels[i + 1].y - 12); }
    for (const l of endLabels) body += text(L + pw + 7, Math.max(T + 8, l.y + 3), l.text, 9.2, l.color, 'start', 650);
    const srcNames = [...new Set(indicatorIds.map((id) => (get(id)?.sourceZh || '').split('（')[0].split(' / ')[0].trim()).filter(Boolean))].join(' / ').slice(0, 86);
    body += text(14, H - 9, `数据：${srcNames || '见指标页'} · ${opts.note || '见指标页口径；不插值、不外推'}`, 8.6, 'currentColor', 'start', 400, 0.5);
    const partsZh = raw.map((s) => { const p = s.pts.at(-1); return `${s.labelZh} ${f1(p[2])}（${fmtLabel(p[1])}）`; });
    const partsEn = raw.map((s) => { const p = s.pts.at(-1); return `${s.labelEn || s.labelZh} ${f1(p[2])} (${fmtLabel(p[1])})`; });
    return { svg: svg(W, H, body, titleZh), labelZh: titleZh, labelEn: titleEn, captionZh: `最新读数：${partsZh.join('；')}${opts.unit ? `（${opts.unit}）` : ''}`, captionEn: `Latest: ${partsEn.join('; ')}${opts.unit ? ` (${opts.unit})` : ''}`, indicatorIds: [...new Set(indicatorIds)] };
  };
  const multiLine = (titleZh, titleEn, specs, opts = {}) => {
    const raw = specs.map((sp, i) => {
      const ind = get(sp.id); if (!ind) return null;
      const s = (sp.key && (ind.series || []).find((x) => x.key === sp.key)) || (ind.series || [])[0]; if (!s) return null;
      let pts = (s.points || []).map((p) => [parseT(p[0]), String(p[0]), Number(p[1])]).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[2]));
      if (opts.from) pts = pts.filter((p) => p[0] >= parseT(opts.from));
      if (opts.to) pts = pts.filter((p) => p[0] <= parseT(opts.to));
      pts.sort((a, b) => a[0] - b[0]);
      return { ...sp, ind, pts, order: i, labelZh: sp.labelZh || s.nameZh || s.key, labelEn: sp.labelEn || s.nameEn || s.key, color: sp.color || PALETTE[i % PALETTE.length] };
    }).filter((x) => x && x.pts.length >= 2);
    if (!raw.length) return null;
    return renderLines(titleZh, titleEn, raw, specs.map((s) => s.id), opts);
  };
  const derivedLines = (titleZh, titleEn, specs, fn, opts = {}) => {
    const raw = specs.map((sp, i) => {
      const a = get(sp.idA)?.series?.find((x) => x.key === sp.keyA); const b = get(sp.idB)?.series?.find((x) => x.key === sp.keyB); if (!a || !b) return null;
      const bm = new Map((b.points || []).map((p) => [String(p[0]), Number(p[1])]));
      let pts = (a.points || []).map((p) => { const d = String(p[0]); const bv = bm.get(d); if (bv == null) return null; const v = fn(Number(p[1]), bv, d); return Number.isFinite(v) ? [parseT(d), d, v] : null; }).filter(Boolean);
      if (opts.from) pts = pts.filter((p) => p[0] >= parseT(opts.from));
      if (opts.to) pts = pts.filter((p) => p[0] <= parseT(opts.to));
      pts.sort((p, q) => p[0] - q[0]); if (pts.length < 2) return null;
      return { ...sp, pts, order: i, labelZh: sp.labelZh || a.nameZh || sp.keyA, labelEn: sp.labelEn || a.nameEn || sp.keyA, color: sp.color || PALETTE[i % PALETTE.length] };
    }).filter(Boolean);
    if (!raw.length) return null;
    return renderLines(titleZh, titleEn, raw, specs.flatMap((s) => [s.idA, s.idB]), opts);
  };
  const barVariant = (titleZh, titleEn, rowsIn, opts = {}) => {
    const rows = rowsIn.filter((r) => Number.isFinite(Number(r.value))).slice().sort((a, b) => b.value - a.value); if (rows.length < 2) return null;
    const W = 560, L = 116, R = 96, T = 44, rowH = 26, H = T + rows.length * rowH + 28, pw = W - L - R, mx = Math.max(...rows.map((r) => Math.abs(r.value))) || 1;
    let body = text(14, 20, titleZh, 13, 'currentColor', 'start', 700);
    rows.forEach((r, i) => { const yy = T + i * rowH, w = Math.max(2, (Math.abs(r.value) / mx) * pw), col = r.color || PALETTE[i % PALETTE.length]; body += text(L - 8, yy + 14, short(r.labelZh, 8), 10.5, 'currentColor', 'end', 550, 0.86) + rect(L, yy + 2, w, 17, col, 0.86, 4) + text(W - 12, yy + 15, f1(r.value), 10, col, 'end', 650); });
    body += text(14, H - 9, opts.footer || '数据：见指标页；按最新可得值直接排序，不插值', 8.6, 'currentColor', 'start', 400, 0.5);
    return { svg: svg(W, H, body, titleZh), labelZh: titleZh, labelEn: titleEn, captionZh: `${opts.period || ''}最高：${rows[0].labelZh} ${f1(rows[0].value)}，最低：${rows.at(-1).labelZh} ${f1(rows.at(-1).value)}${opts.unit ? `（${opts.unit}）` : ''}`, captionEn: `${opts.period || ''}highest: ${rows[0].labelEn || rows[0].labelZh} ${f1(rows[0].value)}, lowest: ${rows.at(-1).labelEn || rows.at(-1).labelZh} ${f1(rows.at(-1).value)}${opts.unit ? ` (${opts.unit})` : ''}`, indicatorIds: opts.indicatorIds || [] };
  };
  const latestRows = (id) => (get(id)?.series || []).map((s) => { const p = s.points?.filter((q) => Number.isFinite(Number(q[1]))).at(-1); return p ? { labelZh: s.nameZh || s.key, labelEn: s.nameEn || s.key, value: Number(p[1]), date: String(p[0]) } : null; }).filter(Boolean);
  const rowsAt = (id, year) => (get(id)?.series || []).map((s) => { const p = s.points?.find((q) => String(q[0]) === String(year)); return p ? { labelZh: s.nameZh || s.key, labelEn: s.nameEn || s.key, value: Number(p[1]) } : null; }).filter(Boolean);
  const C6 = { chn: ['中国', 'China'], usa: ['美国', 'US'], jpn: ['日本', 'Japan'], deu: ['德国', 'Germany'], gbr: ['英国', 'UK'], fra: ['法国', 'France'], ita: ['意大利', 'Italy'], ind: ['印度', 'India'], bra: ['巴西', 'Brazil'], can: ['加拿大', 'Canada'], aus: ['澳大利亚', 'Australia'], esp: ['西班牙', 'Spain'], kor: ['韩国', 'Korea'], mex: ['墨西哥', 'Mexico'], idn: ['印度尼西亚', 'Indonesia'], nld: ['荷兰', 'Netherlands'] };

  // 58 Sovereign debt anatomy
  {
    const variants = [];
    const v1 = multiLine('一般政府总债务：六国（1995Q1–2026Q2，% of GDP）', 'General government gross debt: six economies (1995Q1–2026Q2, % of GDP)', [
      { id: 'wb-qpsd-gg-debt-gdp', key: 'usa', labelZh: '美国', labelEn: 'US', color: PALETTE[3] },
      { id: 'wb-qpsd-gg-debt-gdp', key: 'jpn', labelZh: '日本', labelEn: 'Japan', color: PALETTE[5] },
      { id: 'wb-qpsd-gg-debt-gdp', key: 'deu', labelZh: '德国', labelEn: 'Germany', color: PALETTE[4] },
      { id: 'wb-qpsd-gg-debt-gdp', key: 'gbr', labelZh: '英国', labelEn: 'UK', color: PALETTE[0] },
      { id: 'wb-qpsd-gg-debt-gdp', key: 'ita', labelZh: '意大利', labelEn: 'Italy', color: PALETTE[6] },
      { id: 'wb-qpsd-gg-debt-gdp', key: 'fra', labelZh: '法国', labelEn: 'France', color: PALETTE[2] }
    ], { unit: '% of GDP' });
    if (v1) variants.push({ key: 'gross-debt-six', ...v1 });
    const v2 = derivedLines('外部债权人持有的一般政府债务占比（派生：外债 %GDP ÷ 总债务 %GDP，六国，%）', 'Share of general government debt held by external creditors (derived: external-creditor debt %GDP ÷ gross debt %GDP, six economies, %)', [
      { idA: 'wb-qpsd-gg-external-creditors-gdp', idB: 'wb-qpsd-gg-debt-gdp', keyA: 'usa', keyB: 'usa', labelZh: '美国', labelEn: 'US', color: PALETTE[3] },
      { idA: 'wb-qpsd-gg-external-creditors-gdp', idB: 'wb-qpsd-gg-debt-gdp', keyA: 'jpn', keyB: 'jpn', labelZh: '日本', labelEn: 'Japan', color: PALETTE[5] },
      { idA: 'wb-qpsd-gg-external-creditors-gdp', idB: 'wb-qpsd-gg-debt-gdp', keyA: 'gbr', keyB: 'gbr', labelZh: '英国', labelEn: 'UK', color: PALETTE[0] },
      { idA: 'wb-qpsd-gg-external-creditors-gdp', idB: 'wb-qpsd-gg-debt-gdp', keyA: 'ita', keyB: 'ita', labelZh: '意大利', labelEn: 'Italy', color: PALETTE[6] },
      { idA: 'wb-qpsd-gg-external-creditors-gdp', idB: 'wb-qpsd-gg-debt-gdp', keyA: 'can', keyB: 'can', labelZh: '加拿大', labelEn: 'Canada', color: PALETTE[1] },
      { idA: 'wb-qpsd-gg-external-creditors-gdp', idB: 'wb-qpsd-gg-debt-gdp', keyA: 'aus', keyB: 'aus', labelZh: '澳大利亚', labelEn: 'Australia', color: PALETTE[2] }
    ], (ext, tot) => tot > 0 ? (ext / tot) * 100 : NaN, { unit: '%', note: '派生比率：仅共同季度、无插值' });
    if (v2) variants.push({ key: 'external-share-six', ...v2 });
    const v3 = multiLine('本币计价的一般政府债务：六国（% of GDP，季度）', 'General government debt in domestic currency: six economies (% of GDP, quarterly)', [
      { id: 'wb-qpsd-gg-domestic-currency-gdp', key: 'usa', labelZh: '美国', labelEn: 'US', color: PALETTE[3] },
      { id: 'wb-qpsd-gg-domestic-currency-gdp', key: 'gbr', labelZh: '英国', labelEn: 'UK', color: PALETTE[0] },
      { id: 'wb-qpsd-gg-domestic-currency-gdp', key: 'ita', labelZh: '意大利', labelEn: 'Italy', color: PALETTE[6] },
      { id: 'wb-qpsd-gg-domestic-currency-gdp', key: 'esp', labelZh: '西班牙', labelEn: 'Spain', color: PALETTE[2] },
      { id: 'wb-qpsd-gg-domestic-currency-gdp', key: 'bra', labelZh: '巴西', labelEn: 'Brazil', color: PALETTE[1] },
      { id: 'wb-qpsd-gg-domestic-currency-gdp', key: 'mex', labelZh: '墨西哥', labelEn: 'Mexico', color: PALETTE[5] }
    ], { unit: '% of GDP' });
    if (v3) variants.push({ key: 'domestic-currency-six', ...v3 });
    const v4 = multiLine('对外总债务余额：六国（QEDS，当期美元，季度）', 'Gross external debt position: six economies (QEDS, current USD, quarterly)', [
      { id: 'wb-qeds-external-debt-usd', key: 'usa', labelZh: '美国', labelEn: 'US', color: PALETTE[3] },
      { id: 'wb-qeds-external-debt-usd', key: 'chn', labelZh: '中国', labelEn: 'China', color: PALETTE[0] },
      { id: 'wb-qeds-external-debt-usd', key: 'jpn', labelZh: '日本', labelEn: 'Japan', color: PALETTE[5] },
      { id: 'wb-qeds-external-debt-usd', key: 'deu', labelZh: '德国', labelEn: 'Germany', color: PALETTE[4] },
      { id: 'wb-qeds-external-debt-usd', key: 'gbr', labelZh: '英国', labelEn: 'UK', color: PALETTE[1] },
      { id: 'wb-qeds-external-debt-usd', key: 'ind', labelZh: '印度', labelEn: 'India', color: PALETTE[2] }
    ], { unit: '美元', note: 'QEDS 16 国；中国序列 2014Q4 起' });
    if (v4) variants.push({ key: 'external-debt-six', ...v4 });
    const v5 = multiLine('国际债务证券余额：六国（JEDH/BIS，当期美元，季度，1996Q1–2026Q1）', 'International debt securities outstanding: six economies (JEDH/BIS, current USD, quarterly, 1996Q1–2026Q1)', [
      { id: 'wb-jedh-intl-debt-securities', key: 'usa', labelZh: '美国', labelEn: 'US', color: PALETTE[3] },
      { id: 'wb-jedh-intl-debt-securities', key: 'chn', labelZh: '中国', labelEn: 'China', color: PALETTE[0] },
      { id: 'wb-jedh-intl-debt-securities', key: 'jpn', labelZh: '日本', labelEn: 'Japan', color: PALETTE[5] },
      { id: 'wb-jedh-intl-debt-securities', key: 'deu', labelZh: '德国', labelEn: 'Germany', color: PALETTE[4] },
      { id: 'wb-jedh-intl-debt-securities', key: 'gbr', labelZh: '英国', labelEn: 'UK', color: PALETTE[1] },
      { id: 'wb-jedh-intl-debt-securities', key: 'fra', labelZh: '法国', labelEn: 'France', color: PALETTE[2] }
    ], { unit: '美元', note: 'JEDH 16 国；BIS 国际债务证券统计' });
    if (v5) variants.push({ key: 'intl-securities-six', ...v5 });
    // derived reserves coverage: reserves excl. gold / gross external debt, latest common quarter per country
    const resRows = []; const resDates = [];
    for (const s of get('wb-jedh-reserves-ex-gold')?.series || []) {
      const q = (get('wb-qeds-external-debt-usd')?.series || []).find((x) => x.key === s.key); if (!q) continue;
      const qm = new Map((q.points || []).map((p) => [String(p[0]), Number(p[1])]));
      const common = (s.points || []).filter((p) => qm.has(String(p[0])) && qm.get(String(p[0])) > 0);
      if (!common.length) continue; const p = common.at(-1); const ratio = Number(p[1]) / qm.get(String(p[0])) * 100;
      if (Number.isFinite(ratio)) { resRows.push({ labelZh: s.nameZh || s.key, labelEn: s.nameEn || s.key, value: ratio }); resDates.push(String(p[0])); }
    }
    const rs = [...resDates].sort();
    const v6 = barVariant('国际储备 / 对外总债务：16 国最新共同季度（派生，%）', 'International reserves / gross external debt: 16 economies, latest common quarter (derived, %)', resRows, { period: '最新共同季度 ', unit: '%', indicatorIds: ['wb-jedh-reserves-ex-gold', 'wb-qeds-external-debt-usd'], footer: `派生比率 = 储备（不含黄金）÷ 对外总债务；各国共同季度 ${rs[0] || ''}–${rs.at(-1) || ''}；不插值，见指标页` });
    if (v6) variants.push({ key: 'reserves-cover-16', ...v6 });
    const debtRows = latestRows('wb-qpsd-gg-debt-gdp').filter((r) => r.value >= 1);
    const v7 = barVariant('一般政府总债务最新可得季度：14 国（% of GDP）', 'Latest available general government gross debt: 14 economies (% of GDP)', debtRows, { period: '最新季度 ', unit: '% of GDP', indicatorIds: ['wb-qpsd-gg-debt-gdp'], footer: 'QPSD 13 国（韩国 2024Q4 原始值 0.05 疑为源数据异常，未纳入排行）；各国最新可得季度不同，多数至 2026Q2' });
    if (v7) variants.push({ key: 'gross-debt-latest-bars', ...v7 });
    addRoom({
      slug: 'sovereign-debt-anatomy', titleZh: '主权债务的解剖', titleEn: 'Anatomy of Sovereign Debt',
      subtitleZh: '一般政府欠了谁、用什么货币、对外欠了多少、手里有多少储备：把 QPSD、QEDS 与 JEDH 三套季度报表放在同一张桌面。',
      subtitleEn: 'Who holds government debt, in which currency, how much is owed abroad and how large are reserves: QPSD, QEDS and JEDH quarterly tables side by side.',
      howZh: '图 1：六国一般政府总债务占 GDP（1995Q1–2026Q2）；图 2：外部债权人持有占比（派生比率，六国）；图 3：六国本币计价债务占 GDP；图 4：六国对外总债务余额（QEDS，美元）；图 5：六国国际债务证券余额（JEDH/BIS，美元）；图 6：16 国国际储备/对外总债务最新共同季度（派生，%）；图 7：14 国一般政府总债务最新季度排行。',
      howEn: 'Chart 1: gross general government debt %GDP for six economies (1995Q1–2026Q2); chart 2: external-creditor share (derived, six economies); chart 3: domestic-currency debt %GDP; chart 4: gross external debt (QEDS, USD); chart 5: international debt securities (JEDH/BIS, USD); chart 6: reserves/gross external debt latest common quarter (derived, 16 economies); chart 7: latest gross debt ranking (14 economies).',
      methodZh: '原始值来自 World Bank API：QPSD（source 20，DP.DOD.*）、QEDS SDDS（source 22，DT.DOD.*）、JEDH（source 54，Q.*）；季度标签 YYYYQn 转为季度首日（YYYY-01-01/-04-01/-07-01/-10-01）后直接绘制，不插值、不平滑。派生比率：外部债权人占比 = 外部债权人持有的一般政府债务 %GDP ÷ 一般政府总债务 %GDP；储备覆盖率 = 国际储备（不含黄金，JEDH/IMF IFS）÷ 对外总债务（QEDS），按每国两序列最新共同季度对齐后计算；原始 API 响应归档并记 sha256。',
      methodEn: 'Raw values from World Bank API: QPSD (source 20, DP.DOD.*), QEDS SDDS (source 22, DT.DOD.*), JEDH (source 54, Q.*); quarterly labels YYYYQn mapped to quarter-start dates and plotted directly without interpolation or smoothing. Derived ratios: external-creditor share = external-creditor general government debt %GDP ÷ gross general government debt %GDP; reserve cover = international reserves excl. gold (JEDH/IMF IFS) ÷ gross external debt (QEDS) at each country’s latest common quarter; raw API responses archived with sha256.',
      limitsZh: ['QPSD 由各国财政部/央行报送，14 国中韩国止于 2024Q4、部分国家 2008 年后才有数据；QEDS 为对外债务总额（不扣对外资产）且按当期美元，汇率重估会影响存量；JEDH 为债权人/市场口径（BIS/IMF CPIS），与 QEDS 债务人口径不可直接视为同一口径；“外部债权人”按债权人居住地，“本币计价”按货币，两者不是同一维度；储备覆盖率只说明缓冲，不是偿债能力结论。', '派生比率基于两套原始序列共同季度对齐，若某国某季缺失则不计算、不插值；本图不是投资或主权风险评估建议。'],
      limitsEn: ['QPSD is reported by national treasuries/central banks with uneven coverage (Korea ends 2024Q4; several countries start after 2008); QEDS is gross debt (not net of external assets) in current USD and moves with FX valuation; JEDH is creditor/market-based (BIS/IMF CPIS), not identical to debtor-reported QEDS; “external creditors” is by creditor residence while “domestic currency” is by denomination—different dimensions; reserve cover is a buffer indicator, not a solvency verdict.', 'Derived ratios use only common quarters of both raw series; missing quarters are not interpolated; charts are not investment or sovereign-risk advice.'],
      tags: ['debt', 'quarterly', 'derived', 'lines'], indicatorIds: ['wb-qpsd-gg-debt-gdp', 'wb-qpsd-gg-external-creditors-gdp', 'wb-qpsd-gg-domestic-currency-gdp', 'wb-qeds-external-debt-usd', 'wb-jedh-intl-debt-securities', 'wb-jedh-reserves-ex-gold'], variants
    });
  }

  // 59 Climate thermometers
  {
    const variants = [];
    const v1 = multiLine('NOAA NCEI 全球年度温度距平：陆地、海洋与陆地+海洋（1850–2025，°C）', 'NOAA NCEI global annual temperature anomalies: land, ocean and land+ocean (1850–2025, °C)', [
      { id: 'noaa-ncei-global-temp-anomaly', key: 'land_ocean', labelZh: '陆地+海洋', labelEn: 'Land+ocean', color: PALETTE[0] },
      { id: 'noaa-ncei-global-temp-anomaly', key: 'land', labelZh: '陆地', labelEn: 'Land', color: PALETTE[6] },
      { id: 'noaa-ncei-global-temp-anomaly', key: 'ocean', labelZh: '海洋', labelEn: 'Ocean', color: PALETTE[3] }
    ], { unit: '°C', note: '基准 1901–2000；NOAA NCEI' });
    if (v1) variants.push({ key: 'noaa-three-series', ...v1 });
    // baseline-rebased NOAA vs NASA GISTEMP (1880–2025, common 1901–2000 baseline derived)
    {
      const noaa = (get('noaa-ncei-global-temp-anomaly')?.series || []).find((x) => x.key === 'land_ocean');
      const nasa = (get('nasa-temperature-anomaly')?.series || []).find((x) => x.key === 'world') || get('nasa-temperature-anomaly')?.series?.[0];
      if (noaa && nasa) {
        const nasaMap = new Map(nasa.points.map((p) => [String(p[0]), Number(p[1])]));
        const base = []; for (let y = 1901; y <= 2000; y++) { const v = nasaMap.get(String(y)); if (Number.isFinite(v)) base.push(v); }
        const nasaMean = base.reduce((a, b) => a + b, 0) / Math.max(1, base.length);
        const noaaMap = new Map(noaa.points.map((p) => [String(p[0]), Number(p[1])]));
        const raw = [
          { labelZh: 'NOAA NCEI', labelEn: 'NOAA NCEI', color: PALETTE[0], pts: [] },
          { labelZh: 'NASA GISTEMP（重基准）', labelEn: 'NASA GISTEMP (rebased)', color: PALETTE[3], pts: [] }
        ];
        for (let y = 1880; y <= 2025; y++) {
          const ny = noaaMap.get(String(y)); const gy = nasaMap.get(String(y));
          if (Number.isFinite(ny)) raw[0].pts.push([Date.UTC(y, 0, 1), String(y), ny]);
          if (Number.isFinite(gy)) raw[1].pts.push([Date.UTC(y, 0, 1), String(y), gy - nasaMean]);
        }
        const vv = renderLines('NOAA NCEI vs NASA GISTEMP：统一到 1901–2000 基准的全球温度距平（1880–2025，°C，派生）', 'NOAA NCEI vs NASA GISTEMP: global temperature anomalies on a common 1901–2000 baseline (1880–2025, °C, derived)', raw, ['noaa-ncei-global-temp-anomaly', 'nasa-temperature-anomaly'], { unit: '°C', note: 'NASA 值减去其 1901–2000 均值以对齐 NOAA 基准' });
        if (vv) variants.push({ key: 'noaa-vs-nasa-rebased', ...vv });
      }
    }
    const v3 = barVariant('2025 年温度距平：陆地、全球（陆地+海洋）与海洋（NOAA NCEI，°C）', '2025 temperature anomalies: land, global (land+ocean) and ocean (NOAA NCEI, °C)', (get('noaa-ncei-global-temp-anomaly')?.series || []).map((s) => { const p = s.points.find((q) => String(q[0]) === '2025'); return p ? { labelZh: s.nameZh || s.key, labelEn: s.nameEn || s.key, value: Number(p[1]) } : null; }).filter(Boolean), { period: '2025 ', unit: '°C', indicatorIds: ['noaa-ncei-global-temp-anomaly'], footer: '数据：NOAA NCEI Climate at a Glance；基准 1901–2000；2025 为当前发布版年度值' });
    if (v3) variants.push({ key: 'anomaly-2025-bars', ...v3 });
    {
      const s = (get('noaa-ncei-global-temp-anomaly')?.series || []).find((x) => x.key === 'land_ocean');
      if (s) {
        const pts = s.points.map((p) => [Number(p[0]), Number(p[1])]).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])).sort((a, b) => a[0] - b[0]);
        const raw = { labelZh: '十年滑动平均', labelEn: '10-year trailing mean', color: PALETTE[0], pts: [] };
        for (let i = 9; i < pts.length; i++) { const win = pts.slice(i - 9, i + 1); if (win.every((p) => Number.isFinite(p[1]))) { const avg = win.reduce((a, p) => a + p[1], 0) / 10; raw.pts.push([Date.UTC(win.at(-1)[0], 0, 1), String(win.at(-1)[0]), avg]); } }
        const v4 = renderLines('全球陆地+海洋温度距平：十年滑动平均（NOAA NCEI，1859–2025，°C，派生）', 'Global land+ocean temperature anomaly: 10-year trailing mean (NOAA NCEI, 1859–2025, °C, derived)', [raw], ['noaa-ncei-global-temp-anomaly'], { unit: '°C', note: '派生：每点为截至该年的 10 个年度值算术平均；不插值' });
        if (v4) variants.push({ key: 'ten-year-mean', ...v4 });
      }
    }
    addRoom({
      slug: 'climate-thermometers', titleZh: '地球的三种体温', titleEn: 'Three Thermometers for One Planet',
      subtitleZh: '陆地、海洋与全球的年度温度距平，以及把 NOAA NCEI 与 NASA GISTEMP 对齐到同一 1901–2000 基准后的对照。',
      subtitleEn: 'Annual land, ocean and global temperature anomalies—and NOAA NCEI compared with NASA GISTEMP after rebasing both to the 1901–2000 baseline.',
      howZh: '图 1：NOAA NCEI 全球陆地+海洋、陆地、海洋年度温度距平（1850–2025）；图 2：NOAA NCEI 与 NASA GISTEMP 统一到 1901–2000 基准后的对照（1880–2025，派生）；图 3：2025 年陆地、全球、海洋温度距平；图 4：全球陆地+海洋温度距平的十年滑动平均（派生）。',
      howEn: 'Chart 1: NOAA NCEI annual land+ocean, land and ocean anomalies (1850–2025); chart 2: NOAA NCEI vs NASA GISTEMP on a common 1901–2000 baseline (1880–2025, derived); chart 3: 2025 land, global and ocean anomalies; chart 4: 10-year trailing mean of the global land+ocean anomaly (derived).',
      methodZh: '图 1/3：NOAA NCEI Climate at a Glance 三组年度 CSV 原始距平值（基准 1901–2000，°C），不插值；图 2（派生）：NASA GISTEMP 原序列基准为 1951–1980，本图计算其 1901–2000 年均值并从每个年度值中减去，使两序列同为 1901–2000 基准后按共同年份叠加；图 4（派生）：对 NOAA 陆地+海洋年度距平取截至该年的 10 个年度值简单算术平均（首个完整十年为 1859）。所有原始 CSV 归档并记 sha256。',
      methodEn: 'Charts 1/3: raw annual anomalies from three NOAA NCEI Climate at a Glance CSV endpoints (1901–2000 baseline, °C), no interpolation; chart 2 (derived): NASA GISTEMP is originally on a 1951–1980 baseline, so its 1901–2000 mean is computed and subtracted from each annual value to put both series on the 1901–2000 baseline before overlaying common years; chart 4 (derived): simple arithmetic mean of the latest 10 annual NOAA land+ocean values ending in each year (first complete window ends 1859). Raw CSVs archived with sha256.',
      limitsZh: ['NOAA NCEI 与 NASA GISTEMP 使用不同陆地台站处理、海洋再分析（ERSST）与插值方法，基准对齐只便于同图比较，不消除方法差异；19 世纪海洋观测稀疏、早期不确定性大；2025 为当前发布版年度值，后续会修订；十年滑动平均滞后于拐点；陆地升温快于海洋主要反映热容量差异；不用于局地气候或单年事件归因。'],
      limitsEn: ['NOAA NCEI and NASA GISTEMP use different land-station processing, ocean reanalyses (ERSST) and interpolation methods; baseline rebasing only aids visual comparison and does not remove method differences; 19th-century ocean observations are sparse with larger early uncertainty; 2025 annual values are current-release and subject to revision; the 10-year mean lags turning points; faster land warming mainly reflects heat capacity; not for local climate or single-event attribution.'],
      tags: ['climate', 'temperature', 'derived', 'lines'], indicatorIds: ['noaa-ncei-global-temp-anomaly', 'nasa-temperature-anomaly'], variants
    });
  }

  // 60 Consumption carbon bill
  {
    const variants = [];
    const six = [['chn', '中国', 'China'], ['usa', '美国', 'US'], ['ind', '印度', 'India'], ['deu', '德国', 'Germany'], ['gbr', '英国', 'UK'], ['jpn', '日本', 'Japan']];
    const v1 = multiLine('人均消费端 CO₂ 排放：六国（1990–2024，吨/人/年）', 'Per capita consumption-based CO₂ emissions: six economies (1990–2024, tonnes/person/yr)', six.map(([key, zh, en], i) => ({ id: 'owid-consumption-co2-per-capita', key, labelZh: zh, labelEn: en, color: PALETTE[i] })), { from: '1990', to: '2024', unit: '吨/人/年', note: 'OWID/GCP 消费端；1990–2024 共同年份' });
    if (v1) variants.push({ key: 'consumption-six', ...v1 });
    const v2 = multiLine('人均生产端（领土）CO₂ 排放：六国（1990–2024，吨/人/年）', 'Per capita territorial CO₂ emissions: six economies (1990–2024, tonnes/person/yr)', six.map(([key, zh, en], i) => ({ id: 'owid-territorial-co2-per-capita', key, labelZh: zh, labelEn: en, color: PALETTE[i] })), { from: '1990', to: '2024', unit: '吨/人/年', note: 'OWID/GCP 领土端；与消费端同源同口径' });
    if (v2) variants.push({ key: 'territorial-six', ...v2 });
    const v3 = derivedLines('净进口碳：人均消费端 − 人均领土端 CO₂（六国，1990–2024，吨/人/年，派生）', 'Net imported carbon: consumption-based minus territorial CO₂ per capita (six economies, 1990–2024, tonnes/person/yr, derived)', six.map(([key, zh, en], i) => ({ idA: 'owid-consumption-co2-per-capita', idB: 'owid-territorial-co2-per-capita', keyA: key, keyB: key, labelZh: zh, labelEn: en, color: PALETTE[i] })), (cons, terr) => cons - terr, { from: '1990', to: '2024', unit: '吨/人/年', note: '派生：共同年份；正=净进口碳，负=净出口碳' });
    if (v3) variants.push({ key: 'net-imported-carbon-six', ...v3 });
    const v4 = barVariant('2024 年人均消费端 CO₂ 排放：16 国（吨/人/年）', 'Consumption-based CO₂ emissions per capita in 2024: 16 economies (tonnes/person/yr)', rowsAt('owid-consumption-co2-per-capita', 2024), { period: '2024 ', unit: '吨/人/年', indicatorIds: ['owid-consumption-co2-per-capita'], footer: '数据：OWID / Global Carbon Budget 2026；化石燃料与工业 CO₂，不含土地利用变化' });
    if (v4) variants.push({ key: 'consumption-2024-bars', ...v4 });
    addRoom({
      slug: 'consumption-carbon-bill', titleZh: '消费的碳账单', titleEn: 'The Consumption Carbon Bill',
      subtitleZh: '生产地排的碳 vs 最终消费的碳：16 国消费端与领土端人均 CO₂，以及两者之差所代表的净进口碳。',
      subtitleEn: 'Carbon emitted where goods are made vs where they are consumed: consumption-based and territorial CO₂ per capita for 16 economies, and the net-imported carbon gap.',
      howZh: '图 1：六国人均消费端 CO₂（1990–2024）；图 2：六国人均生产端（领土）CO₂（1990–2024）；图 3：净进口碳 = 人均消费端 − 人均领土端（六国，派生）；图 4：2024 年 16 国人均消费端 CO₂ 排行。',
      howEn: 'Chart 1: consumption-based CO₂ per capita for six economies (1990–2024); chart 2: territorial CO₂ per capita for six economies (1990–2024); chart 3: net imported carbon = consumption-based minus territorial per capita (six economies, derived); chart 4: 2024 consumption-based CO₂ per capita ranking for 16 economies.',
      methodZh: '原始 CSV：OWID grapher consumption-co2-per-capita.csv、co2-emissions-per-capita.csv（Global Carbon Budget 2026；均仅化石燃料与工业 CO₂，不含土地利用变化；国际航空与航运仅计入全球总量）；取 16 国序列 1990–2024 共同年份，不插值。派生：净进口碳 = 消费端人均 − 领土端人均（同年同国直接相减；正值表示净进口碳、负值表示净出口碳）。原始 CSV 归档并记 sha256。',
      methodEn: 'Raw CSVs: OWID grapher consumption-co2-per-capita.csv and co2-emissions-per-capita.csv (Global Carbon Budget 2026; both fossil-fuel and industry CO₂ only, excluding land-use change; international aviation and shipping only in the global total); 16 economies over common 1990–2024 years, no interpolation. Derived net imported carbon = consumption-based minus territorial per capita for the same country-year (positive = net importer, negative = net exporter). Raw CSVs archived with sha256.',
      limitsZh: ['消费端排放通过多区域投入产出模型把贸易隐含排放重新分配到消费地，模型、贸易数据与年度版本修订会改变历史值；领土端为统计核算值；两者之差是“净进口碳”的近似，不等同于碳泄漏因果归因；均不含土地利用变化；2024 为当前最新年，后续可能修订；人均分母为多来源人口估计。'],
      limitsEn: ['Consumption-based emissions reallocate trade-embodied emissions to consumers via multi-regional input-output models; model, trade data and annual revisions change history; territorial values are statistical accounts; the gap approximates net imported carbon, not causal carbon-leakage attribution; both exclude land-use change; 2024 is the latest year and may be revised; per-capita denominators use multi-source population estimates.'],
      tags: ['carbon', 'trade', 'derived', 'lines'], indicatorIds: ['owid-consumption-co2-per-capita', 'owid-territorial-co2-per-capita', 'owid-consumption-co2'], variants
    });
  }

  // 61 Exporter churn
  {
    const variants = [];
    const v1 = multiLine('出口商数量：四个有数据的国家（EDB，家）', 'Number of exporters: four economies with data (EDB, firms)', [
      { id: 'wb-edb-exporters', key: 'bra', labelZh: '巴西', labelEn: 'Brazil', color: PALETTE[1] },
      { id: 'wb-edb-exporters', key: 'mex', labelZh: '墨西哥', labelEn: 'Mexico', color: PALETTE[5] },
      { id: 'wb-edb-exporters', key: 'esp', labelZh: '西班牙', labelEn: 'Spain', color: PALETTE[2] },
      { id: 'wb-edb-exporters', key: 'deu', labelZh: '德国', labelEn: 'Germany', color: PALETTE[4] }
    ], { unit: '家', note: 'EDB 4 国；年份覆盖不一（1997–2014）' });
    if (v1) variants.push({ key: 'exporters-four', ...v1 });
    const v2 = multiLine('巴西出口企业的进入与退出（EDB，1998–2014，家）', 'Brazilian exporter entrants and exiters (EDB, 1998–2014, firms)', [
      { id: 'wb-edb-entrants', key: 'bra', labelZh: '新进入', labelEn: 'Entrants', color: PALETTE[0] },
      { id: 'wb-edb-exiters', key: 'bra', labelZh: '退出', labelEn: 'Exiters', color: PALETTE[6] }
    ], { unit: '家', note: 'EDB；巴西为覆盖最长国家' });
    if (v2) variants.push({ key: 'brazil-entry-exit', ...v2 });
    const v3 = derivedLines('净进入出口商：新进入 − 退出（四国，家，派生）', 'Net exporter entry: entrants minus exiters (four economies, firms, derived)', [
      { idA: 'wb-edb-entrants', idB: 'wb-edb-exiters', keyA: 'bra', keyB: 'bra', labelZh: '巴西', labelEn: 'Brazil', color: PALETTE[1] },
      { idA: 'wb-edb-entrants', idB: 'wb-edb-exiters', keyA: 'mex', keyB: 'mex', labelZh: '墨西哥', labelEn: 'Mexico', color: PALETTE[5] },
      { idA: 'wb-edb-entrants', idB: 'wb-edb-exiters', keyA: 'esp', keyB: 'esp', labelZh: '西班牙', labelEn: 'Spain', color: PALETTE[2] },
      { idA: 'wb-edb-entrants', idB: 'wb-edb-exiters', keyA: 'deu', keyB: 'deu', labelZh: '德国', labelEn: 'Germany', color: PALETTE[4] }
    ], (ent, exit) => ent - exit, { unit: '家', note: '派生：同年份进入 − 退出；不插值' });
    if (v3) variants.push({ key: 'net-entry-four', ...v3 });
    addRoom({
      slug: 'exporter-dynamics', titleZh: '出口商的进退', titleEn: 'Exporter Turnover',
      subtitleZh: '谁在走向世界市场，谁在退出：世界银行 EDB 的海关级出口企业进入、退出与存量（仅 4 个有数据国家，1997–2014）。',
      subtitleEn: 'Who enters world markets and who leaves: World Bank EDB customs-based exporter entry, exit and stocks for the four economies with data (1997–2014).',
      howZh: '图 1：巴西、墨西哥、西班牙、德国出口商数量（EDB，家）；图 2：巴西新进入与退出出口商数量（1998–2014）；图 3：净进入 = 新进入 − 退出（四国，派生）。',
      howEn: 'Chart 1: exporter counts for Brazil, Mexico, Spain and Germany (EDB, firms); chart 2: Brazilian entrant and exiter counts (1998–2014); chart 3: net entry = entrants minus exiters (four economies, derived).',
      methodZh: 'World Bank Exporter Dynamics Database（API source 30）：A1 出口商数量、A2 新进入、A3 退出，原始年度值，按国家序列直接绘制、不插值；派生净进入 = A2 − A3（同年同国）。每个指标原始 API 响应归档并记 sha256。',
      methodEn: 'World Bank Exporter Dynamics Database (API source 30): A1 exporters, A2 entrants, A3 exiters, raw annual values plotted by country without interpolation; derived net entry = A2 − A3 for the same country-year. Raw API responses archived with sha256.',
      limitsZh: ['本快照 16 国中仅 4 国返回数据（巴西 1997–2014、墨西哥 2000–2012、西班牙 2005–2014、德国 2009–2012 仅 4 年）；出口企业识别依赖海关数据库与统计门槛，跨国水平不可直接比较；“退出”不等于企业倒闭，可能只是当年无出口记录；EDB 不再更新至近年。'],
      limitsEn: ['Only 4 of 16 economies return data (Brazil 1997–2014; Mexico 2000–2012; Spain 2005–2014; Germany 2009–2012, 4 years); exporter identification depends on customs databases and thresholds so cross-country levels are not directly comparable; “exit” is not firm closure—it may just mean no exports that year; EDB is not updated to recent years.'],
      tags: ['trade', 'firms', 'derived', 'lines'], indicatorIds: ['wb-edb-exporters', 'wb-edb-entrants', 'wb-edb-exiters'], variants
    });
  }

  // 62 Remittance cost (receiving side)
  {
    const variants = [];
    const six = [['chn', '中国', 'China'], ['ind', '印度', 'India'], ['bra', '巴西', 'Brazil'], ['mex', '墨西哥', 'Mexico'], ['idn', '印度尼西亚', 'Indonesia'], ['kor', '韩国', 'Korea']];
    const v1 = multiLine('向该国汇款的交易成本：六国接收端平均（RPW，2011Q1–2020Q3，%）', 'Average cost of sending remittances to a country: six receiving economies (RPW, 2011Q1–2020Q3, %)', six.map(([key, zh, en], i) => ({ id: 'wb-rpw-recv-cost', key, labelZh: zh, labelEn: en, color: PALETTE[i] })), { unit: '%', note: 'World Bank RPW 接收端；韩国仅 2011–2012' });
    if (v1) variants.push({ key: 'reception-cost-six', ...v1 });
    const v2 = barVariant('向该国汇款的交易成本最新值：六个接收国（RPW，%）', 'Latest remittance cost to country: six receiving economies (RPW, %)', latestRows('wb-rpw-recv-cost'), { period: '最新值 ', unit: '%', indicatorIds: ['wb-rpw-recv-cost'], footer: 'World Bank RPW 接收端；多数国家 2020Q3，韩国为 2012Q3；序列已止于 2020' });
    if (v2) variants.push({ key: 'reception-cost-latest-bars', ...v2 });
    addRoom({
      slug: 'remittance-price-receiving', titleZh: '汇款的价格：接收端', titleEn: 'The Price of Sending Money Home',
      subtitleZh: '把 100 美元汇到一个国家平均要花多少比例？World Bank Remittance Prices Worldwide 接收端口径的六国季度序列。',
      subtitleEn: 'What share of a remittance is eaten by fees on the receiving-country side? World Bank RPW receiving-side quarterly series for six economies.',
      howZh: '图 1：六国接收端平均汇款成本（2011Q1–2020Q3，%）；图 2：六国最新可得成本排行（多数 2020Q3，韩国 2012Q3）。',
      howEn: 'Chart 1: average remittance cost to six receiving economies (2011Q1–2020Q3, %); chart 2: latest available cost ranking (2020Q3 for most; Korea 2012Q3).',
      methodZh: 'World Bank Remittance Prices Worldwide 指标 SI.RMT.COST.IB.ZS（API source 77）原始季度值，季度标签转为季度首日；按国家序列直接绘制，不插值；接收端成本为各汇款走廊与渠道的简单平均（占汇款金额 %），未按汇款量加权。原始 API 响应归档并记 sha256。',
      methodEn: 'Raw quarterly values of World Bank Remittance Prices Worldwide indicator SI.RMT.COST.IB.ZS (API source 77), quarter labels mapped to quarter-start dates; plotted by country without interpolation; receiving-side cost is a simple average across corridors/providers (% of amount sent), not volume-weighted. Raw API response archived with sha256.',
      limitsZh: ['16 国中仅 6 国返回数据，序列止于 2020Q3（韩国仅 4 个季度到 2012Q3），是旧版汇总而非当前汇款成本；简单平均不反映各走廊汇款量权重，也不含非正规渠道；与“发送端”成本（worldbank-rws）方向不同；不能用于当前汇款成本判断。'],
      limitsEn: ['Only 6 of 16 economies have data and the series ends in 2020Q3 (Korea only 4 quarters to 2012Q3); it is the legacy aggregate, not current remittance costs; the simple average ignores corridor volumes and excludes informal channels; differs in direction from the sending-side indicator (worldbank-rws); not for current cost judgments.'],
      tags: ['remittances', 'money', 'quarterly', 'lines'], indicatorIds: ['wb-rpw-recv-cost'], variants
    });
  }
}

// write outputs
const generatedAt = new Date().toISOString();
const payload = { schema: 'rooms/v1', generatedAt, count: rooms.length, rooms };
fs.writeFileSync(path.join(ROOT, 'data', 'rooms.json'), JSON.stringify(payload, null, 2) + '\n', 'utf8');
const coreCharts = path.resolve(ROOT, '..', '..', 'core', 'src', 'modules', 'charts');
fs.mkdirSync(coreCharts, { recursive: true });
fs.writeFileSync(path.join(coreCharts, 'rooms.generated.json'), JSON.stringify(payload, null, 2) + '\n', 'utf8');
console.log('rooms written', rooms.length, rooms.map((r) => `${r.slug}:${r.variants.length}`).join(', '));