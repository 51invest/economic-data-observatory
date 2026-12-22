# 方法与复刻教程（12 篇）

本目录收录数据观象台的方法规范与复刻教程，与 `site-charts` 的“方法与边界”页面同步。每篇均提供中英文双语版本，所有数字与口径均以 `data/snapshots/2026-12-22/indicators.json`（29 个指标）为准。

1. [数据来源与许可登记：先把出处写清楚](tutorials/01-source-license-register.md)
2. [快照与原始 CSV：怎么保证可复算](tutorials/02-snapshots-and-raw-csv.md)
3. [同比、环比与季调：三个口径不要混着讲](tutorials/03-yoy-mom-and-seasonality.md)
4. [利差与比值：把两个价格放在同一把尺子上](tutorials/04-spreads-and-ratios.md)
5. [指数化与基期：不同量纲如何放在一张图](tutorials/05-indexing-and-rebasing.md)
6. [移动平均与波动率：滤掉噪声，但别把信号也滤掉](tutorials/06-moving-averages-and-volatility.md)
7. [汇率与跨市场比较：相对价格没有单一原因](tutorials/07-currencies-and-cross-market.md)
8. [图形规范与双语可访问性：让图自己会说话](tutorials/08-chart-accessibility-bilingual.md)
9. [数据质量检查清单：发布前最后一道闸门](tutorials/09-data-quality-checklist.md)
10. [复刻教程：从零重建 29 指标数据观象台](tutorials/10-rebuild-observatory-from-scratch.md)
11. [宏观指标联动：利率、通胀、就业与信用](tutorials/11-macro-indicator-linkages.md)
12. [常见误读与反例：基数效应、修订、季调与读图陷阱](tutorials/12-common-misreadings-counterexamples.md)

构建时运行 `node scripts/build-chart-methods.mjs`（已并入 `npm run build:charts`），会把教程编译为 `site-core/src/modules/charts/methodTutorials.generated.ts`，供方法页直接渲染。不要手改生成文件。