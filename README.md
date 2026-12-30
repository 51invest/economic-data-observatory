# 51invest · 数据观象台（图表分站）内容源

> 对应 GitHub 仓库：`51invest/economic-data-observatory`。本地目录为工作区 `content/economic-data-observatory/`（2026-12-28 起；核心/UI 仓在 `core/`）。
> 许可证：CC BY 4.0（可免费商用，必须署名来源 51Invest 并注明修改）；第三方图片与数据遵循各仓台账登记的原始许可。本仓已公开。

本仓承载图表分站 `charts.51invest.com` 的内容源。当前已完成 **1,554 个真实公开指标 / 89 个已清权来源 / 5,909 条序列 / 419,096 个观测点**（R69–R79 扩容，全部为原始公开指标，无派生或合成指标）：2026-12-22 快照 29 项 + 2026-12-29 快照 1,483 项 + 2026-12-30 快照 42 项（WDI 1,113 项、OWID 24 项、BLS/FRED 系列约 100 项、Eurostat 33 项、World Bank 其他数据集 30 个来源约 190 项、IMF 16、BIS 5、BoE/BoC/ONS/Comtrade/GitHub/OpenAlex/arXiv/FEMA/NASA POWER/Philadelphia Fed/St. Louis Fed 等；Wave D1 新增 Indeed Hiring Lab 2 项、TSA 1 项、Opportunity Insights 3 项、Open-Meteo 2 项、Treasury Fiscal Data 1 项；Wave D2 新增 ILOSTAT 2 项、EC AMECO 1 项、GGDC/PWT 1 项、UN WPP 2024 2 项；Wave D2b 新增 OWID 3 项与 Maddison Project Database 2023 1 项；Wave D3 新增 IMF PortWatch 2 项与 Wikimedia Pageviews 2 项；R77/Wave D4 新增 HM Land Registry UKHPI 2 项、PRISM 2 项、Census BFS 经 FRED 2 项、FAOSTAT 3 项，并用 ILOSTAT 官方 API 刷新失业率/非正规就业率；Wave D5（R78 全网审计）新增 IMF DataMapper / WEO 8 项宏观指标；R79/Wave A2 新增 FRED GDPNow（亚特兰大联储，季度 62 点）与 WEI 每周经济指数（Lewis–Mertens–Stock / 达拉斯联储，周度 990 点）2 项）。逐指标来源、许可、条款日期与方法/限制均写入 `data-sources/registry.json`，`audit:sources` PASS（1,554/1,554 台账完整，89 个 cleared 来源）。

- 指标快照：`data/snapshots/2026-12-22/indicators.json`（29 项）+ `data/snapshots/2026-12-29/indicators.json`（1,483 项）+ `data/snapshots/2026-12-30/indicators.json`（42 项：Wave D1 9 项 + Wave D2 6 项 + Wave D2b 4 项 + Wave D3 4 项 + Wave D4 9 项 + Wave D5 8 项 + R79 GDPNow/WEI 2 项；按 id 合并读取共 1,554 项）
- 原始文件：`data/raw/2026-12-22/`、`data/raw/2026-12-29/` 与 `data/raw/2026-12-30/`（FRED/BLS/BEA/Census CSV、WDI/OWID/Eurostat/World Bank 其他数据集/多源 API JSON、NASA POWER、BoE、BIS 等）
- 抓取脚本：`scripts/prototype/fetch-sample-data.mjs`、`scripts/fetch-wave-*.mjs`（含 `fetch-wave-wb-datasets-fast.mjs`、`fetch-wave-extra-indicators.mjs`、`fetch-wave-extra2.mjs`、`fetch-wave-eurostat-more.mjs`、`fetch-wave-new-sources.mjs`）、`scripts/merge-extra-original.mjs`、`scripts/build-source-ledger.mjs`、`scripts/build-curiosities.mjs`、`scripts/build-rooms.mjs`（31 个主题奇异图室）、`scripts/build-license-review.mjs`（季度许可复核）、`scripts/build-chart-methods.mjs`
- 数据说明：`method/wave-b-data-notes-2026-12-22.md`；来源与许可台账：`data-sources/README.md`、机器可读 `data-sources/registry.json`（1,554 条，1,554/1,554 完整）与 `data-sources/license-review-2026-Q4.json`（89 源季度复核：63 标准 / 21 观察 / 5 限展示）
- 奇趣对照：`data/curiosities.json`（347 组）与研究笔记：`data/research-notes.json`（347 篇；同期 235 / 描述 93 / 领先迹象 19）；奇异图室：`data/rooms.json`（31 个房间 / 63 张 SVG 图卡）；方法/复刻教程 20 篇双语
- 规划：`docs/00-master-plan-2026-12-22.md`；关联部署仓：`51invest/charts`

公开仓只放许可允许再分发的快照/原始数据；不把许可不明的商业门户原始数据或未 cleared 的 NC-SA 指标放入公开仓（WHO GHO 曾评估，因 CC BY-NC-SA 未进入构建，已从快照移除）。

## 许可证

原创文本、翻译、编排与元数据采用 [CC BY 4.0](LICENSE)（可免费商用，必须署名 51Invest 并链接到本仓或 https://51invest.com/，注明是否修改）。第三方图片、数据与引文仍遵循 `docs/photo-register.json`、`data-sources/README.md` 等台账中的原始许可；不将 CC BY 4.0 覆盖到第三方素材。










