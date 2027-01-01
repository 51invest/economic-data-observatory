// R81 / Wave C4 (2026-12-30): derive static “same source / same topic / comparison” relations from the registry.
// No derived indicators are created; relations only link existing raw indicators for indicator pages and theme rooms.
// Outputs:
//   data-sources/relations-2026-12-30.json
//   core/src/modules/charts/indicatorRelations.generated.json
//   core/docs/111-data-relations-2026-12-30.md
// Run: node scripts/build-relations.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CORE = path.resolve(ROOT, '..', '..', 'core');
const DATE = fs.readdirSync(path.join(ROOT, 'data', 'snapshots')).filter((d) => fs.existsSync(path.join(ROOT, 'data', 'snapshots', d, 'indicators.json'))).sort().at(-1) || '2026-12-30';
const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-sources', 'registry.json'), 'utf8'));

const TOPICS = [
  ['inflation', '通胀与物价', 'Inflation & prices', /通胀|物价|消费者价格|CPI|price|inflation/i],
  ['rates', '利率与收益率', 'Rates & yields', /利率|收益率|国债|yield|interest rate|cash rate|policy rate/i],
  ['growth', '增长与产出', 'Growth & output', /GDP|增长|产出|经济规模|gross domestic|growth/i],
  ['labor', '就业与劳动力', 'Labour & jobs', /失业|就业|劳动|工资|unemployment|employment|labour|labor|wage|job/i],
  ['trade', '贸易、航运与商品', 'Trade, shipping & commodities', /贸易|出口|进口|航运|港口|集装箱|商品价格|trade|export|import|shipping|port|container|commodity/i],
  ['debt', '财政与债务', 'Fiscal & debt', /债务|赤字|财政|预算|debt|deficit|fiscal|budget/i],
  ['money', '货币、信贷与汇率', 'Money, credit & FX', /货币|信贷|汇率|M2|credit|money|exchange rate|FX|reserve/i],
  ['housing', '住房与地产', 'Housing & property', /房价|住房|租金|地产|housing|house price|rent|property|mortgage/i],
  ['energy', '能源、电力与排放', 'Energy, power & emissions', /电力|能源|发电|排放|石油|天然气|煤炭|electricity|energy|emission|oil|gas|coal|renewable/i],
  ['population', '人口与健康', 'Population & health', /人口|寿命|预期寿命|医疗|健康|死亡|population|life expectancy|health|mortality/i],
  ['climate', '气候与灾害', 'Climate & disasters', /气候|降水|气温|灾害|洪水|干旱|climate|precip|temperature|disaster|flood|drought/i],
  ['agri', '农业与粮食', 'Agriculture & food', /农业|粮食|产量|食品|耕地|agric|food|crop|harvest|cereal/i],
  ['tech', '科技与研发', 'Technology & R&D', /人工智能|科技|专利|研发|互联网|数字|AI|patent|R&D|research|digital|internet|innovation/i],
  ['governance', '政府与治理', 'Government & governance', /政府|治理|选举|议会|治理|governance|election|parliament|government/i],
  ['poverty', '贫困与不平等', 'Poverty & inequality', /贫困|不平等|基尼|poverty|inequality|gini/i],
  ['attention', '注意力与搜索', 'Attention & search', /维基|搜索|关注|浏览量|wikipedia|attention|pageview|search/i],
  ['travel', '旅游与出行', 'Travel & mobility', /旅游|游客|出行|航空|tourism|travel|passenger|flight/i],
];
const topicOf = (ind) => {
  const text = [ind.id, ind.titleZh, ind.titleEn, ind.shortZh, ind.shortEn, ind.sourceZh, ind.sourceEn].filter(Boolean).join(' ');
  const out = [];
  for (const [slug, , , re] of TOPICS) if (re.test(text)) out.push(slug);
  return out.length ? out.slice(0, 4) : ['other'];
};
const TOPIC_NAME = Object.fromEntries(TOPICS.map(([s, zh, en]) => [s, { zh, en }]));
TOPIC_NAME.other = { zh: '其他', en: 'Other' };

const items = reg.indicators.map((ind) => ({ id: ind.id, sourceId: ind.sourceId, frequency: ind.frequency, group: ind.group, titleZh: ind.titleZh, titleEn: ind.titleEn, topics: topicOf(ind) }));
const byId = new Map(items.map((x) => [x.id, x]));
const byTopic = new Map();
for (const it of items) for (const t of it.topics) { if (!byTopic.has(t)) byTopic.set(t, []); byTopic.get(t).push(it.id); }
const bySource = new Map();
for (const it of items) { if (!bySource.has(it.sourceId)) bySource.set(it.sourceId, []); bySource.get(it.sourceId).push(it.id); }

const shared = (a, b) => a.topics.filter((t) => b.topics.includes(t));
const rank = (base, cand, preferSameFreq = 0) => {
  const sh = shared(base, cand);
  return sh.length * 10 + (preferSameFreq && cand.frequency === base.frequency ? 2 : 0) + (cand.group === base.group ? 1 : 0);
};
const uniq = (arr) => [...new Set(arr)];

const relations = {};
const stats = { sameSourcePairs: 0, sameTopicPairs: 0, comparePairs: 0, byTopic: {}, indicatorsWithNoPeer: [] };
for (const it of items) {
  const sameSource = (bySource.get(it.sourceId) || []).filter((id) => id !== it.id)
    .map((id) => byId.get(id)).sort((a, b) => rank(it, b, 1) - rank(it, a, 1) || a.id.localeCompare(b.id)).slice(0, 6).map((x) => x.id);
  const topicPool = uniq(it.topics.flatMap((t) => byTopic.get(t) || [])).filter((id) => id !== it.id && byId.get(id).sourceId !== it.sourceId);
  const sortedTopic = topicPool.map((id) => byId.get(id)).sort((a, b) => rank(it, b) - rank(it, a) || a.id.localeCompare(b.id));
  const sameTopic = sortedTopic.slice(0, 6).map((x) => x.id);
  const compare = sortedTopic.filter((x) => x.frequency === it.frequency).slice(0, 6).map((x) => x.id);
  relations[it.id] = { sourceId: it.sourceId, topics: it.topics, sameSource, sameTopic, compare };
  stats.sameSourcePairs += sameSource.length; stats.sameTopicPairs += sameTopic.length; stats.comparePairs += compare.length;
  if (sameSource.length === 0 && sameTopic.length === 0) stats.indicatorsWithNoPeer.push(it.id);
  for (const t of it.topics) stats.byTopic[t] = (stats.byTopic[t] || 0) + 1;
}

const out = {
  schema: 'data-relations/v1', generatedAt: new Date().toISOString(), asOf: DATE,
  policy: 'Static relations derived from registry only; sameSource = same sourceId; sameTopic = different source sharing a rule-based topic keyword; compare = sameTopic peers with identical frequency; no derived indicators, no causal claims.',
  counts: { indicators: items.length, sources: Object.keys(reg.sources).length, sameSourceLinks: stats.sameSourcePairs, sameTopicLinks: stats.sameTopicPairs, compareLinks: stats.comparePairs, indicatorsWithNoPeer: stats.indicatorsWithNoPeer.length, byTopic: stats.byTopic },
  topics: TOPIC_NAME,
  byIndicator: relations
};
fs.writeFileSync(path.join(ROOT, 'data-sources', `relations-${DATE}.json`), JSON.stringify(out, null, 2) + '\n', 'utf8');
fs.mkdirSync(path.join(CORE, 'src', 'modules', 'charts'), { recursive: true });
fs.writeFileSync(path.join(CORE, 'src', 'modules', 'charts', 'indicatorRelations.generated.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');

const md = [];
md.push(`# 指标关系元数据（同源 / 同主题 / 对比，${DATE}，R81 / Wave C4）`, '');
md.push(`> 生成脚本：\`content/economic-data-observatory/scripts/build-relations.mjs\`；输入仅为 \`registry.json\`（不读取也不生成任何派生指标）；输出 \`data-sources/relations-${DATE}.json\` 与 \`core/src/modules/charts/indicatorRelations.generated.json\`，供指标页“同源指标 / 同主题对比 / 来源台账”只读调用。`, '');
md.push('## 规则', '', '- **同源（sameSource）**：同一 `sourceId` 下的其他指标，最多 6 条；按共同主题数、同频率、同分组排序。', '- **同主题（sameTopic）**：不同来源、共享至少一个规则关键词主题的指标，最多 6 条；规则来自标题/简称/来源文本，属于可解释的粗分类，不是统计聚类。', '- **对比（compare）**：同主题候选中频率一致的指标，最多 6 条；只表示可并排比较，不代表因果或领先关系。', '- 未匹配到任何主题词的指标归入 `other`，仍可通过同源关系找到相邻指标。', '');
md.push('## 总览', '', '| 项目 | 数值 |', '| --- | --- |');
md.push(`| 指标数 | ${items.length} |`);
md.push(`| 来源数 | ${Object.keys(reg.sources).length} |`);
md.push(`| 同源关系边数 | ${stats.sameSourcePairs} |`);
md.push(`| 同主题关系边数 | ${stats.sameTopicPairs} |`);
md.push(`| 同频对比关系边数 | ${stats.comparePairs} |`);
md.push(`| 无任何同源/同主题关系的指标 | ${stats.indicatorsWithNoPeer.length} |`, '');
md.push('## 主题分布', '', '| 主题 | 中文 | English | 指标数 |', '| --- | --- | --- | --- |');
for (const [t, n] of Object.entries(stats.byTopic).sort((a, b) => b[1] - a[1])) md.push(`| \`${t}\` | ${TOPIC_NAME[t]?.zh || t} | ${TOPIC_NAME[t]?.en || t} | ${n} |`);
md.push('', '## 抽样（每个主题取 1 条）', '');
for (const t of Object.keys(stats.byTopic).slice(0, 12)) {
  const sampleId = (byTopic.get(t) || [])[0]; if (!sampleId) continue;
  const r = relations[sampleId]; const it = byId.get(sampleId);
  md.push(`- **${TOPIC_NAME[t]?.zh || t}** · \`${sampleId}\`（${it.titleZh}）：同源 ${r.sameSource.length} 条、同主题 ${r.sameTopic.length} 条（如 ${r.sameTopic.slice(0, 2).map((x) => '`' + x + '`').join('、') || '无'}）、同频对比 ${r.compare.length} 条`);
}
md.push('', '## 边界', '', '- 主题规则基于关键词，多语言标题写法变化可能漏分；每季度复核时随新增指标重跑。', '- 关系表不新增数据、不推断相关性强弱、不构成投资建议。', '- 指标页接入见 R82 / Wave D6。', '');
fs.writeFileSync(path.join(CORE, 'docs', `111-data-relations-${DATE}.md`), md.join('\n'), 'utf8');
console.log(`[build-relations] indicators=${items.length}; sameSource=${stats.sameSourcePairs}, sameTopic=${stats.sameTopicPairs}, compare=${stats.comparePairs}; noPeer=${stats.indicatorsWithNoPeer.length}; topics=${Object.keys(stats.byTopic).length}`);