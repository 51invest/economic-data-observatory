# 51invest · 数据观象台（图表分站）内容源

> 对应 GitHub 仓库：`51invest/economic-data-observatory`。本地目录为工作区 `content/economic-data-observatory/`（2026-12-28 起；核心/UI 仓在 `core/`）。
> 许可证：CC BY 4.0（可免费商用，必须署名来源 51Invest 并注明修改）；第三方图片与数据遵循各仓台账登记的原始许可。本仓已公开。

本仓承载图表分站 `charts.51invest.com` 的内容源。当前已完成 **823 个真实公开指标 / 41 个已清权来源**（R68 全域数据接入）：2026-12-22 快照 29 项经济金融指标 + 2026-12-29 快照 794 项（**全部为原始公开指标，无派生或合成指标**；WDI 原始指标 720 项、OWID 24 项、BLS 11 项、Eurostat 9 项、Fed/Treasury/BEA/Census/OECD/S&P DJI/NAR/NBER/Chicago Fed/Cleveland Fed/FEMA/OpenAlex/arXiv/ONS/BIS/Bank of Canada/UN Comtrade/GitHub/BoE/FRED 等）。逐指标来源、许可、条款日期与方法/限制均写入 `data-sources/registry.json`，`audit:sources` PASS（823/823 台账完整，41 个 cleared 来源）。

- 指标快照：`data/snapshots/2026-12-22/indicators.json`（29 项；`sample-indicators.json` 保留为 M0 原型）+ `data/snapshots/2026-12-29/indicators.json`（794 项原始指标；与旧快照按 id 合并读取）
- 原始文件：`data/raw/2026-12-22/` 与 `data/raw/2026-12-29/`（FRED/BLS/BEA/Census CSV、WDI/OWID/Eurostat/多源 API JSON、BIS/ONS/OpenAlex/arXiv/GitHub/FEMA/Comtrade/BOC/BoE 等抓取中间件）
- 抓取脚本：`scripts/prototype/fetch-sample-data.mjs`、`scripts/fetch-wave-*.mjs`、`scripts/fetch-wave-wdi-bulk.mjs`、`scripts/fetch-wave-owid-more.mjs`、`scripts/fetch-wave-universal.mjs`、`scripts/fetch-wave-universal2.mjs`、`scripts/fetch-wave-universal3.mjs`、`scripts/fetch-wave-more-sources.mjs`、`scripts/merge-extra-original.mjs`、`scripts/build-source-ledger.mjs`、`scripts/build-curiosities.mjs`（生成 148 组奇趣对照与 148 篇结构化研究笔记）、`scripts/build-chart-methods.mjs`
- 数据说明：`method/wave-b-data-notes-2026-12-22.md`；来源与许可台账：`data-sources/README.md` 与机器可读 `data-sources/registry.json`（823 条，823/823 完整）
- 奇趣对照：`data/curiosities.json`（148 组）与研究笔记：`data/research-notes.json`（148 篇）；方法/复刻教程 12 篇双语
- 规划：`docs/00-master-plan-2026-12-22.md`；关联部署仓：`51invest/charts`

公开仓只放许可允许再分发的快照/原始数据；不把许可不明的商业门户原始数据或未 cleared 的 NC-SA 指标放入公开仓（WHO GHO 曾评估，因 CC BY-NC-SA 未进入构建，已从快照移除）。

## 许可证

原创文本、翻译、编排与元数据采用 [CC BY 4.0](LICENSE)（可免费商用，必须署名 51Invest 并链接到本仓或 https://51invest.com/，注明是否修改）。第三方图片、数据与引文仍遵循 `docs/photo-register.json`、`data-sources/README.md` 等台账中的原始许可；不将 CC BY 4.0 覆盖到第三方素材。
