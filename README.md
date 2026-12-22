# 51invest · 数据观象台（图表分站）内容源

> 目标 GitHub 仓库：`51invest/economic-data-observatory`（尚未创建远端、未 push）。本地目录与 `site-core` 同级，2026-12-22 本地目录拆分生成。
> 许可证：CC BY 4.0（可免费商用，必须署名来源 51Invest 并注明修改）；第三方图片与数据遵循各仓台账登记的原始许可。本仓已公开。

本仓承载图表分站 `charts.51invest.com` 的内容源。当前已完成 **29 个真实指标**（Wave A 8 + Wave B 6 + FRED 宏观/利率/信用扩展 10 + Wave C/D 公开源补充 5），由统一快照驱动 `site-core` 图表站（**91 HTML**，29 个指标详情 × 中英 + 12 张核验图表 × 中英 + 10 篇双语方法/复刻教程 + 总览/方法/来源/搜索/404）。

- 29 指标快照：`data/snapshots/2026-12-22/indicators.json`（`sample-indicators.json` 保留为 M0 8 指标原型快照）
- 原始文件：`data/raw/2026-12-22/`（FRED CSV、腾讯日 K、Alternative.me、World Bank Pink Sheet XLSX）
- 方法/复刻教程（10 篇双语）：`method/tutorials/01`—`10`（索引见 `method/tutorials/README.md`）；数据说明：`method/wave-b-data-notes-2026-12-22.md`；来源与许可台账：`data-sources/README.md`
- 抓取脚本：`scripts/prototype/fetch-sample-data.mjs`（Wave A 8 指标）、`scripts/fetch-wave-b.mjs`（Wave B 6 指标）、`scripts/fetch-wave-fred-extra.mjs`（FRED 扩展 10 指标）、`scripts/fetch-wave-cd-fred.mjs`（公开源补充 5 指标：us-30y、term-spread-10y3m、us-breakeven-5y、us-natural-gas、nasdaq-composite）；`scripts/build-chart-methods.mjs` 生成方法教程模块
- Wave C/D 原列“中文另类数据 10 + A 股情绪 5”因商业门户抓取与许可边界未纳入；本轮在 FRED 公开可复算源补至 29 上限，并在台账中如实说明，不以合成数据补数
- 规划：`docs/00-master-plan-2026-12-22.md`
- M0 UI 单文件原型现已移入工作区 `site-core/prototypes/charts-m0/`，作为只读对照；正式版已并入统一 `site-core` 图表模块
- 关联部署仓：`51invest/charts`

当前达到目标区间 **24—29 个指标** 的下限（24 个）。Wave C（中文另类数据 10 个）与 Wave D（A 股情绪 5 个）属于区间上限方向的后续扩展，尚未开始；8—12 篇方法/复刻教程仍待补。

公开仓只放许可允许再分发的快照/原始数据；不把许可不明的商业门户原始数据放入公开仓。

## 许可证

原创文本、翻译、编排与元数据采用 [CC BY 4.0](LICENSE)（可免费商用，必须署名 51Invest 并链接到本仓或 https://51invest.com/，注明是否修改）。第三方图片、数据与引文仍遵循 `docs/photo-register.json`、`data-sources/README.md` 等台账中的原始许可；不将 CC BY 4.0 覆盖到第三方素材。
