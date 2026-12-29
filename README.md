# 51invest · 数据观象台（图表分站）内容源

> 对应 GitHub 仓库：`51invest/economic-data-observatory`。本地目录为工作区 `content/economic-data-observatory/`（2026-12-28 起；核心/UI 仓在 `core/`）。
> 许可证：CC BY 4.0（可免费商用，必须署名来源 51Invest 并注明修改）；第三方图片与数据遵循各仓台账登记的原始许可。本仓已公开。

本仓承载图表分站 `charts.51invest.com` 的内容源。当前已完成 **302 个真实指标**：2026-12-22 快照 29 项经济金融指标（Wave A 8 + Wave B 6 + FRED 宏观/利率/信用扩展 10 + Wave C/D 公开源补充 5）+ 2026-12-29 快照 71 项世界银行 WDI 专题指标（人口与社会、环境与能源、日常生活、健康、教育与农业；World Bank Open Data，CC BY 4.0）。

- 指标快照：`data/snapshots/2026-12-22/indicators.json`（29 项经济金融指标；`sample-indicators.json` 保留为 M0 8 指标原型快照）+ `data/snapshots/2026-12-29/indicators.json`（71 项世界银行专题指标：人口/社会、环境/能源、日常、健康、教育、农业、经济与产业、对外部门；与 2026-12-22 快照按 id 合并读取）
- 原始文件：`data/raw/2026-12-22/`（FRED CSV、腾讯日 K、Alternative.me、World Bank Pink Sheet XLSX）与 `data/raw/2026-12-29/`（71 个 World Bank WDI API JSON）
- 方法/复刻教程（**12 篇双语**）：`method/tutorials/01`—`12`（新增 11《宏观指标联动：利率、通胀、就业与信用》与 12《常见误读与反例：基数效应、修订、季调与读图陷阱》；索引见 `method/tutorials/README.md`）；数据说明：`method/wave-b-data-notes-2026-12-22.md`；来源与许可台账：`data-sources/README.md` 与机器可读 `data-sources/registry.json`（100 条，100/100 许可字段完整）
- 抓取脚本：`scripts/prototype/fetch-sample-data.mjs`（Wave A 8 指标）、`scripts/fetch-wave-b.mjs`（Wave B 6 指标）、`scripts/fetch-wave-fred-extra.mjs`（FRED 扩展 10 指标）、`scripts/fetch-wave-cd-fred.mjs`（公开源补充 5 指标：us-30y、term-spread-10y3m、us-breakeven-5y、us-natural-gas、nasdaq-composite）；`scripts/fetch-wave-themes-wb.mjs`（第一批 11 项人口/环境/日常指标）、`scripts/fetch-wave-society-education.mjs`（第二批 20 项社会/健康/教育/农业指标）与 `scripts/fetch-wave-economy-industry.mjs`（第三批 20 项人口结构/劳动力/经济/贸易/产业/土地/医疗人力指标）与 `scripts/fetch-wave-economy-society-2.mjs`（第四批 20 项对外部门/教育/健康/环境/土地指标）、`scripts/build-chart-methods.mjs` 生成方法教程模块
- Wave C/D 原列“中文另类数据 10 + A 股情绪 5”因商业门户抓取与许可边界未纳入；本轮在 FRED 公开可复算源补至 29 上限，并在台账中如实说明，不以合成数据补数
- 规划：`docs/00-master-plan-2026-12-22.md`
- 关联部署仓：`51invest/charts`

当前共 **302 个指标**（29 项经济金融 + 250 项世界银行 WDI 指标，均为真实公开数据），方法/复刻教程 **12 篇**（8—12 篇区间上限）已完成；不新增合成指标，不把许可不明的商业门户数据纳入本仓。

公开仓只放许可允许再分发的快照/原始数据；不把许可不明的商业门户原始数据放入公开仓。

## 许可证

原创文本、翻译、编排与元数据采用 [CC BY 4.0](LICENSE)（可免费商用，必须署名 51Invest 并链接到本仓或 https://51invest.com/，注明是否修改）。第三方图片、数据与引文仍遵循 `docs/photo-register.json`、`data-sources/README.md` 等台账中的原始许可；不将 CC BY 4.0 覆盖到第三方素材。
