# 方法与复刻教程（20 篇）

本目录收录数据观象台的方法规范与复刻教程，与 `site-charts` 的“方法与边界”页面同步。每篇均提供中英文双语版本，数字与口径以 `data/snapshots/2026-12-22/indicators.json`（29 个指标）与 `data/snapshots/2026-12-29/indicators.json`（1,483 个指标）合并快照为准（共 1,521 项）。

1. [数据来源与许可登记：先把出处写清楚](tutorials/01-source-license-register.md)
2. [快照与原始 CSV：怎么保证可复算](tutorials/02-snapshots-and-raw-csv.md)
3. [同比、环比与季调：三个口径不要混着讲](tutorials/03-yoy-mom-and-seasonality.md)
4. [利差与比值：把两个价格放在同一把尺子上](tutorials/04-spreads-and-ratios.md)
5. [指数化与基期：不同量纲如何放在一张图](tutorials/05-indexing-and-rebasing.md)
6. [移动平均与波动率：滤掉噪声，但别把信号也滤掉](tutorials/06-moving-averages-and-volatility.md)
7. [汇率与跨市场比较：相对价格没有单一原因](tutorials/07-currencies-and-cross-market.md)
8. [图形规范与双语可访问性：让图自己会说话](tutorials/08-chart-accessibility-bilingual.md)
9. [数据质量检查清单：发布前最后一道闸门](tutorials/09-data-quality-checklist.md)
10. [复刻教程：从零重建数据观象台](tutorials/10-rebuild-observatory-from-scratch.md)
11. [宏观指标联动：利率、通胀、就业与信用](tutorials/11-macro-indicator-linkages.md)
12. [常见误读与反例：基数效应、修订、季调与读图陷阱](tutorials/12-common-misreadings-counterexamples.md)
13. [奇异图室怎么读：象形图、轨迹图、山脊图、螺旋图与三元图](tutorials/13-visual-rooms-grammar.md)
14. [相关、领先滞后与反例：别把巧合当成因果](tutorials/14-correlation-lead-lag-counterexamples.md)
15. [数据卡与可下载 SVG：把一张图变成可分享的卡片](tutorials/15-data-cards-and-svg.md)
16. [总量、人均与结构占比：先把分母说清楚](tutorials/16-normalization-per-capita-shares.md)
17. [时间编码的陷阱：日历热力图、螺旋图与断点雷达](tutorials/17-time-encoding-heatmaps-spirals-breaks.md)
18. [国家对比与平行坐标：加权、汇率与可比性](tutorials/18-country-comparison-and-weighting.md)
19. [从原始 API 到可复现快照：抓取、哈希与许可台账](tutorials/19-raw-api-to-snapshot-provenance.md)
20. [发布前审计：1512 项指标的交叉校验与上线清单](tutorials/20-release-audit-1512-indicators.md)

构建时运行 `node scripts/build-chart-methods.mjs`（已并入 `npm run build:charts`），会把教程编译为 `core/src/modules/charts/methodTutorials.generated.ts`，供方法页直接渲染。不要手改生成文件。

