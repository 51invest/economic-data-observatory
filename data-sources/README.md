# 数据来源与许可台账（29 个指标）

> 本表对应 `data/snapshots/2026-12-22/indicators.json` 的 29 个指标（Wave A 14 + FRED 宏观扩展 10 + Wave C/D 公开源补充 5）。逐条登记网页展示、下载与再分发边界；本站为非商业免费发布，许可最终确认仍由权利人完成，本表不构成法律意见。原始抓取文件位于 `data/raw/2026-12-22/`，方法教程见 `method/tutorials/`（12 篇）。机器可读版本见 [`registry.json`](registry.json)：29 条记录与 `data/snapshots/2026-12-22/indicators.json` 同步，2026-12-29 补齐 15 项 FRED 扩展指标的中英文许可字段（现 29/29 指标许可字段完整）。

| 指标 ID | 中文名 | 频率 | 来源 | 许可 / 展示边界 |
| --- | --- | --- | --- | --- |
| `sse-composite` | 上证指数与成交量 | 日度 | 腾讯财经公开日 K（原始：上交所） | 公开网页接口，仅展示与评论，不批量再分发 |
| `fear-greed` | 加密恐惧与贪婪指数 | 日度 | Alternative.me 公开 API | 署名引用，仅展示 |
| `vix` | VIX 恐慌指数 | 日度 | FRED `VIXCLS`（原始：CBOE） | FRED 引用条款署名，非商业展示 |
| `t10y2y` | 美债 10Y–2Y 利差 | 日度 | FRED `T10Y2Y`（原始：美国财政部） | 美国联邦公开数据 / FRED 引用条款 |
| `usdcny` | 美元兑人民币 | 日度 | FRED `DEXCHUS`（原始：美联储 H.10） | FRED 引用条款，非商业展示 |
| `initial-claims` | 美国初请失业金人数 | 周度 | FRED `ICSA`（原始：DOL/ETA） | FRED 引用条款，非商业展示 |
| `mortgage30` | 美国 30 年按揭利率 | 周度 | FRED `MORTGAGE30US`（原始：Freddie Mac） | FRED 引用条款，非商业展示 |
| `copper-oil` | 铜油比 | 月度 | FRED `PCOPPUSDM` ÷ `POILBREUSDM`（原始：IMF） | FRED 引用条款；本站派生 |
| `gold-silver` | 金银比 | 月度 | World Bank Pink Sheet | CC BY 4.0，署名引用 |
| `us-gasoline` | 美国汽油零售价 | 周度 | FRED `GASREGW`（原始：EIA） | FRED 引用条款 / 美国联邦公开数据 |
| `us-unemployment` | 美国失业率 | 月度 | FRED `UNRATE`（原始：BLS） | FRED 引用条款 / 美国联邦公开数据 |
| `hang-seng` | 恒生指数与 MA20 | 日度 | 腾讯财经公开日 K（原始：港交所） | 公开网页接口，仅展示与评论，不批量再分发 |
| `usd-broad` | 美元广义指数 | 日度 | FRED `DTWEXBGS`（原始：美联储 H.10） | FRED 引用条款，非商业展示 |
| `crude-oil` | WTI 与布伦特原油现货价 | 日度 | FRED `DCOILWTICO` / `DCOILBRENTEU`（原始：EIA） | FRED 引用条款 / 美国联邦公开数据 |
| `us-10y` | 美国 10 年期国债收益率 | 日度 | FRED `DGS10`（原始：美联储 H.15） | FRED 引用条款 / 美国联邦公开数据 |
| `us-2y` | 美国 2 年期国债收益率 | 日度 | FRED `DGS2`（原始：美联储 H.15） | FRED 引用条款 / 美国联邦公开数据 |
| `fed-funds` | 联邦基金有效利率 | 日度 | FRED `DFF`（原始：美联储 H.15） | FRED 引用条款 / 美国联邦公开数据 |
| `us-cpi-yoy` | 美国 CPI 同比 | 月度 | FRED `CPIAUCSL`（原始：BLS） | FRED 引用条款 / 美国联邦公开数据 |
| `us-core-cpi-yoy` | 美国核心 CPI 同比 | 月度 | FRED `CPILFESL`（原始：BLS） | FRED 引用条款 / 美国联邦公开数据 |
| `us-industrial-yoy` | 美国工业产出同比 | 月度 | FRED `INDPRO`（原始：美联储 G.17） | FRED 引用条款 / 美国联邦公开数据 |
| `us-payrolls` | 美国非农新增就业 | 月度 | FRED `PAYEMS`（原始：BLS） | FRED 引用条款 / 美国联邦公开数据 |
| `us-sentiment` | 密歇根大学消费者信心指数 | 月度 | FRED `UMCSENT`（原始：密歇根大学） | FRED 引用条款，非商业展示 |
| `hy-spread` | 美国高收益债利差 | 日度 | FRED `BAMLH0A0HYM2`（原始：ICE BofA） | FRED 引用条款，非商业展示 |
| `usdjpy` | 美元兑日元 | 日度 | FRED `DEXJPUS`（原始：美联储 H.10） | FRED 引用条款，非商业展示 |
| `us-30y` | 美国 30 年期国债收益率 | 日度 | FRED `DGS30`（原始：美联储 H.15） | FRED 引用条款 / 美国联邦公开数据 |
| `term-spread-10y3m` | 美国 10 年—3 个月期限利差 | 日度 | FRED `T10Y3M`（原始：美联储 H.15） | FRED 引用条款 / 美国联邦公开数据 |
| `us-breakeven-5y` | 美国 5 年盈亏平衡通胀率 | 日度 | FRED `T5YIE`（原始：美联储 H.15 / 财政部） | FRED 引用条款 / 美国联邦公开数据 |
| `us-natural-gas` | 美国 Henry Hub 天然气现货价 | 日度 | FRED `DHHNGSP`（原始：EIA） | FRED 引用条款 / 美国联邦公开数据 |
| `nasdaq-composite` | 纳斯达克综合指数 | 日度 | FRED `NASDAQCOM`（原始：纳斯达克 OMX） | FRED 引用条款，非商业展示 |

## 备注

- FRED 引用条款要求署名来源并注明数据来自 FRED；本站在每个指标页的“口径与来源”与“来源与许可”页面展示来源链接与许可说明。
- 腾讯公开接口与 Alternative.me 仅作网页展示与派生指标呈现，不提供原始批量数据下载；若许可条款变化，保留替换为官方源或下架的权利。
- 原计划 Wave C（中文另类数据 10 项）与 Wave D（A 股情绪 5 项）涉及商业门户抓取与许可边界，本轮未纳入；在公开、可复算、许可清晰的 FRED 源内补充 5 项跨资产/利率/通胀预期指标，使总数达到 24—29 区间上限 29，并在文档中如实标注，不以合成数据充数。
- 每个指标的完整口径、窗口、变换与边界见 `method/wave-b-data-notes-2026-12-22.md`、`method/tutorials/` 及快照 JSON 中的 `read` / `limits` / `method` 字段。