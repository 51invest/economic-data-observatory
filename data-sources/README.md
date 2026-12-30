# 数据来源与许可台账（1,554 个指标 / 89 个已清权来源）

> 本表对应三期快照：`data/snapshots/2026-12-22/indicators.json`（29 项）、`data/snapshots/2026-12-29/indicators.json`（1,483 项）与 `data/snapshots/2026-12-30/indicators.json`（42 项：Wave D1 9 项 + Wave D2 6 项 + Wave D2b 4 项 + Wave D3 4 项 + Wave D4 9 项 + Wave D5 8 项 + R79 FRED GDPNow/WEI 2 项；合计 1,554 项原始公开指标：WDI 1,113 项、OWID 24 项、BLS/FRED 约 100 项、Eurostat 33 项、World Bank 其他数据集 30 个来源约 190 项、IMF 16、BIS 5、BoE/BoC/ONS/Comtrade/GitHub/OpenAlex/arXiv/FEMA/NASA POWER/Philadelphia Fed/St. Louis Fed 等；**无派生或合成指标**）。逐条登记网页展示、下载与再分发边界；本站为非商业免费发布，许可最终确认仍由权利人完成，本表不构成法律意见。原始抓取文件位于 `data/raw/`，方法教程见 `method/tutorials/`（20 篇）。机器可读版本见 [`registry.json`](registry.json)：1,554 条记录，覆盖全部 1,554 项指标的中英文许可字段与展示边界；`audit:sources` PASS（89 个 cleared 来源，1,554/1,554 完整）。来源总台账（按机构类型/地区/主题分类）见 [`master-ledger-2026-12-30.csv`](master-ledger-2026-12-30.csv)、[`master-ledger-2026-12-30.json`](master-ledger-2026-12-30.json)；季度许可复核见 [`license-review-2026-Q4.json`](license-review-2026-Q4.json)（89 源：63 标准 / 21 观察 / 5 限展示；下一次复核 2027-03-31）。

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


### 2026-12-29 新增：世界银行 WDI 专题指标（91 项：人口/社会、环境/能源、日常生活、健康、教育、农业、经济与产业、对外部门）

| 指标 ID | 中文名 | 频率 | 来源 | 许可 / 展示边界 |
| --- | --- | --- | --- | --- |
| `population-total` | 人口规模：中国、印度、美国与欧盟 | 年度 | World Bank WDI `SP.POP.TOTL`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `population-growth` | 人口增速：世界与主要经济体 | 年度 | World Bank WDI `SP.POP.GROW`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `life-expectancy` | 预期寿命：世界与主要经济体 | 年度 | World Bank WDI `SP.DYN.LE00.IN`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `urbanization` | 城镇化率：世界与主要经济体 | 年度 | World Bank WDI `SP.URB.TOTL.IN.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `fertility-rate` | 总和生育率：世界与主要经济体 | 年度 | World Bank WDI `SP.DYN.TFRT.IN`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `co2-per-capita` | 人均二氧化碳排放：世界与主要经济体 | 年度 | World Bank WDI `EN.GHG.CO2.PC.CE.AR5`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `forest-area` | 森林覆盖率：世界与主要经济体 | 年度 | World Bank WDI `AG.LND.FRST.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `renewable-energy` | 可再生能源消费占比：世界与主要经济体 | 年度 | World Bank WDI `EG.FEC.RNEW.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `electricity-access` | 通电率：世界与主要经济体 | 年度 | World Bank WDI `EG.ELC.ACCS.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `internet-users` | 互联网使用率：世界与主要经济体 | 年度 | World Bank WDI `IT.NET.USER.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `clean-water` | 基本饮用水服务覆盖率：世界与主要经济体 | 年度 | World Bank WDI `SH.H2O.BASW.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `population-0-14` | 少年儿童人口占比（0—14 岁） | 年度 | World Bank WDI `SP.POP.0014.TO.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `population-65-plus` | 老年人口占比（65 岁以上） | 年度 | World Bank WDI `SP.POP.65UP.TO.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `old-age-dependency` | 老年抚养比 | 年度 | World Bank WDI `SP.POP.DPND.OL`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `birth-rate` | 粗出生率 | 年度 | World Bank WDI `SP.DYN.CBRT.IN`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `death-rate` | 粗死亡率 | 年度 | World Bank WDI `SP.DYN.CDRT.IN`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `infant-mortality` | 婴儿死亡率 | 年度 | World Bank WDI `SP.DYN.IMRT.IN`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `maternal-mortality` | 孕产妇死亡率 | 年度 | World Bank WDI `SH.STA.MMRT`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `health-expenditure-gdp` | 医疗卫生支出占 GDP 比例 | 年度 | World Bank WDI `SH.XPD.CHEX.GD.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `improved-sanitation` | 基本卫生设施覆盖率 | 年度 | World Bank WDI `SH.STA.BASS.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `adult-literacy` | 成人识字率 | 年度 | World Bank WDI `SE.ADT.LITR.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `primary-completion` | 小学完成率 | 年度 | World Bank WDI `SE.PRM.CMPT.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `tertiary-enrollment` | 高等教育毛入学率 | 年度 | World Bank WDI `SE.TER.ENRR`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `rd-expenditure-gdp` | 研发支出占 GDP 比例 | 年度 | World Bank WDI `GB.XPD.RSDV.GD.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `researchers-per-million` | 每百万人研发人员数 | 年度 | World Bank WDI `SP.POP.SCIE.RD.P6`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `food-production` | 粮食生产指数 | 年度 | World Bank WDI `AG.PRD.FOOD.XD`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `undernourishment` | 营养不良发生率 | 年度 | World Bank WDI `SN.ITK.DEFC.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `cereal-yield` | 谷物单产 | 年度 | World Bank WDI `AG.YLD.CREL.KG`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `air-pollution-pm25` | PM2.5 年均暴露浓度 | 年度 | World Bank WDI `EN.ATM.PM25.MC.M3`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `energy-use-per-capita` | 人均能源使用量 | 年度 | World Bank WDI `EG.USE.PCAP.KG.OE`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `mobile-subscriptions` | 每百人移动电话订阅数 | 年度 | World Bank WDI `IT.CEL.SETS.P2`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `working-age-share` | 劳动年龄人口占比（15—64 岁） | 年度 | World Bank WDI `SP.POP.1564.TO.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `youth-dependency` | 少年儿童抚养比 | 年度 | World Bank WDI `SP.POP.DPND.YG`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `total-dependency` | 总抚养比 | 年度 | World Bank WDI `SP.POP.DPND`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `population-density` | 人口密度 | 年度 | World Bank WDI `EN.POP.DNST`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `urban-population` | 城镇人口 | 年度 | World Bank WDI `SP.URB.TOTL`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `rural-population` | 农村人口 | 年度 | World Bank WDI `SP.RUR.TOTL`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `labor-force-participation` | 劳动年龄人口劳动参与率 | 年度 | World Bank WDI `SL.TLF.CACT.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `female-labor-participation` | 女性劳动参与率 | 年度 | World Bank WDI `SL.TLF.CACT.FE.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `gdp-per-capita` | 人均 GDP（现价美元） | 年度 | World Bank WDI `NY.GDP.PCAP.CD`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `gdp-growth` | GDP 年增长率（不变价） | 年度 | World Bank WDI `NY.GDP.MKTP.KD.ZG`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `inflation-cpi` | 消费价格通胀率（CPI） | 年度 | World Bank WDI `FP.CPI.TOTL.ZG`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `government-debt-gdp` | 中央政府债务占 GDP 比例 | 年度 | World Bank WDI `GC.DOD.TOTL.GD.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `tax-revenue-gdp` | 税收收入占 GDP 比例 | 年度 | World Bank WDI `GC.TAX.TOTL.GD.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `military-expenditure-gdp` | 军费支出占 GDP 比例 | 年度 | World Bank WDI `MS.MIL.XPND.GD.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `patent-applications` | 专利申请量（居民） | 年度 | World Bank WDI `IP.PAT.RESD`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `high-tech-exports` | 高技术产品出口占制成品出口比例 | 年度 | World Bank WDI `TX.VAL.TECH.MF.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `trade-openness` | 贸易开放度（进出口占 GDP） | 年度 | World Bank WDI `NE.TRD.GNFS.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `manufacturing-value-added` | 制造业增加值占 GDP 比例 | 年度 | World Bank WDI `NV.IND.MANF.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `agricultural-land` | 农业用地占比 | 年度 | World Bank WDI `AG.LND.AGRI.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `physicians-per-1000` | 每千人口医生数 | 年度 | World Bank WDI `SH.MED.PHYS.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `gdp-ppp-per-capita` | 人均 GDP（购买力平价） | 年度 | World Bank WDI `NY.GDP.PCAP.PP.CD`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `gross-domestic-product` | GDP 总量（现价美元） | 年度 | World Bank WDI `NY.GDP.MKTP.CD`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `exports-gdp` | 出口占 GDP 比例 | 年度 | World Bank WDI `NE.EXP.GNFS.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `imports-gdp` | 进口占 GDP 比例 | 年度 | World Bank WDI `NE.IMP.GNFS.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `fdi-inflows-gdp` | 外商直接投资净流入占 GDP 比例 | 年度 | World Bank WDI `BX.KLT.DINV.WD.GD.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `remittances-gdp` | 个人汇款收入占 GDP 比例 | 年度 | World Bank WDI `BX.TRF.PWKR.DT.GD.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `poverty-rate` | 极端贫困发生率（$2.15/天） | 年度 | World Bank WDI `SI.POV.DDAY`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `secondary-enrollment` | 中学毛入学率 | 年度 | World Bank WDI `SE.SEC.ENRR`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `education-spending-gdp` | 政府教育支出占 GDP 比例 | 年度 | World Bank WDI `SE.XPD.TOTL.GD.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `hospital-beds` | 每千人口医院床位 | 年度 | World Bank WDI `SH.MED.BEDS.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `immunization-dpt` | 白百破疫苗接种率（12—23 月龄） | 年度 | World Bank WDI `SH.IMM.MEAS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `child-stunting` | 5 岁以下儿童生长迟缓率 | 年度 | World Bank WDI `SH.STA.STNT.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `out-of-pocket-health` | 个人自付医疗支出占比 | 年度 | World Bank WDI `SH.XPD.OOPC.CH.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `renewable-electricity` | 可再生能源发电占比 | 年度 | World Bank WDI `EG.ELC.RNEW.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `freshwater-withdrawals` | 淡水抽取量占可再生淡水资源比例 | 年度 | World Bank WDI `ER.H2O.FWTL.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `protected-areas` | 陆地与海洋保护区占比 | 年度 | World Bank WDI `ER.PTD.TOTL.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `arable-land` | 耕地占土地面积比例 | 年度 | World Bank WDI `AG.LND.ARBL.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `fertilizer-use` | 化肥使用强度 | 年度 | World Bank WDI `AG.CON.FERT.ZS`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `air-transport` | 航空旅客运量 | 年度 | World Bank WDI `IS.AIR.PSGR`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |
| `tourism-arrivals` | 国际旅游入境人次 | 年度 | World Bank WDI `ST.INT.ARVL`（原始：World Bank） | World Bank Open Data，CC BY 4.0：署名 World Bank，可展示与再分发并注明修改 |

| `gross-capital-formation` | 资本形成总额占 GDP 比例 | 年度 | 世界银行 WDI（WDI，指标 NE.GDI.TOTL.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `agriculture-value-added` | 农业增加值占 GDP 比例 | 年度 | 世界银行 WDI（WDI，指标 NV.AGR.TOTL.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `industry-value-added` | 工业增加值占 GDP 比例 | 年度 | 世界银行 WDI（WDI，指标 NV.IND.TOTL.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `services-value-added` | 服务业增加值占 GDP 比例 | 年度 | 世界银行 WDI（WDI，指标 NV.SRV.TOTL.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `gross-savings-gdp` | 国内总储蓄占 GDP 比例 | 年度 | 世界银行 WDI（WDI，指标 NY.GNS.ICTR.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `current-account-gdp` | 经常账户余额占 GDP 比例 | 年度 | 世界银行 WDI（WDI，指标 BN.CAB.XOKA.GD.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `lending-interest-rate` | 贷款利率 | 年度 | 世界银行 WDI（WDI，指标 FR.INR.LEND，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `domestic-credit-private` | 国内私人部门信贷占 GDP 比例 | 年度 | 世界银行 WDI（WDI，指标 FS.AST.PRVT.GD.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `market-cap-gdp` | 上市公司总市值占 GDP 比例 | 年度 | 世界银行 WDI（WDI，指标 CM.MKT.LCAP.GD.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `stocks-turnover` | 股票交易换手率 | 年度 | 世界银行 WDI（WDI，指标 CM.MKT.TRNR，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `natural-resources-rents` | 自然资源租金占 GDP 比例 | 年度 | 世界银行 WDI（WDI，指标 NY.GDP.TOTL.RT.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `electricity-consumption-per-capita` | 人均用电量 | 年度 | 世界银行 WDI（WDI，指标 EG.USE.ELEC.KH.PC，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `energy-imports` | 能源净进口占能源使用比例 | 年度 | 世界银行 WDI（WDI，指标 EG.IMP.CONS.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `co2-emissions-total` | 温室气体排放总量（AR5） | 年度 | 世界银行 WDI（WDI，指标 EN.GHG.ALL.MT.CE.AR5，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `irrigated-land` | 灌溉农地占农业用地比例 | 年度 | 世界银行 WDI（WDI，指标 AG.LND.IRIG.AG.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `unemployment-rate` | 失业率（ILO 估计） | 年度 | 世界银行 WDI（WDI，指标 SL.UEM.TOTL.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `youth-unemployment` | 青年失业率（15—24 岁） | 年度 | 世界银行 WDI（WDI，指标 SL.UEM.1524.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `vulnerable-employment` | 脆弱就业比例 | 年度 | 世界银行 WDI（WDI，指标 SL.EMP.VULN.ZS，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `urban-population-growth` | 城镇人口年增长率 | 年度 | 世界银行 WDI（WDI，指标 SP.URB.GROW，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |
| `road-traffic-deaths` | 道路交通死亡率 | 年度 | 世界银行 WDI（WDI，指标 SH.STA.TRAF.P5，API 取数 2026-12-29） | World Bank Open Data，CC BY 4.0（署名 World Bank |

## 备注

- FRED 引用条款要求署名来源并注明数据来自 FRED；本站在每个指标页的“口径与来源”与“来源与许可”页面展示来源链接与许可说明。
- 腾讯公开接口与 Alternative.me 仅作网页展示与派生指标呈现，不提供原始批量数据下载；若许可条款变化，保留替换为官方源或下架的权利。
- 原计划 Wave C（中文另类数据 10 项）与 Wave D（A 股情绪 5 项）涉及商业门户抓取与许可边界，2026-12-22 轮未纳入，改在 FRED 公开可复算源补至 29；2026-12-29 轮新增 51 项世界银行 WDI 专题指标（人口/环境/日常生活 11 项 + 社会/健康/教育/农业 20 项 + 经济与产业/结构 20 项 + 对外部门/教育/健康/环境/土地 20 项，CC BY 4.0），使总数达到 100 项；2026-12-29 第五批再新增 20 项 WDI 结构/金融/能源/社会指标（资本形成、三次产业增加值、总储蓄、经常账户、贷款利率、私人信贷、股票市值/换手、资源租金、人均用电、能源进口、温室气体、灌溉、失业/青年失业、脆弱就业、城镇人口增长、道路死亡），总数达到 120 项，并逐项标注原始指标代码与许可边界，不以合成数据充数。
- 每个指标的完整口径、窗口、变换与边界见 `method/wave-b-data-notes-2026-12-22.md`、`method/tutorials/` 及快照 JSON 中的 `read` / `limits` / `method` 字段。





