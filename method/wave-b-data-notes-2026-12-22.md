# Wave B 数据说明（2026-12-22）

> 本文记录数据观象台 Wave B 新增 6 个指标的真实来源、抓取日期、窗口、变换与边界。配套脚本：`scripts/fetch-wave-b.mjs`；标准化快照：`data/snapshots/2026-12-22/indicators.json`（14 指标）；原始文件：`data/raw/2026-12-22/`。所有指标均为历史读数展示，不构成预测或投资建议；AI-only 复核不冒充人工签字。

## 1. 金银比（`gold-silver`）

- **来源**：World Bank Commodity Price Data（The Pink Sheet, Monthly Prices），更新日期 2026-10-02；原始文件 `data/raw/2026-12-22/worldbank-CMO-Historical-Data-Monthly.xlsx`。
- **许可**：CC BY 4.0；署名 “World Bank Commodity Price Data (The Pink Sheet), CC BY 4.0.”。
- **口径**：同月黄金、白银名义美元/金衡盎司价格相除，保留两位小数；不插值；展示最近 10 年（2016-11 至 2026-11，121 个月）。
- **边界**：月度为均价，与期货/现货收盘价不可直接拼接；比值是相对价格，不预示均值回归。

## 2. 美国汽油零售价（`us-gasoline`）

- **来源**：FRED `GASREGW`（原始发布：EIA），原始文件 `data/raw/2026-12-22/fred-GASREGW.csv`。
- **许可**：FRED 引用条款；原始序列为美国联邦政府公开数据（EIA）；非商业展示并署名。
- **口径**：全美常规汽油零售均价（所有配方/销售方式），周度，美元/加仑；最近 5 年（2021-12-20 至 2026-12-14，261 周）；缺失值剔除、不插值。
- **边界**：全国均价掩盖州税与地区价差；零售价粘性使其不能与原油期货机械对应。

## 3. 美国失业率（`us-unemployment`）

- **来源**：FRED `UNRATE`（原始发布：BLS），原始文件 `data/raw/2026-12-22/fred-UNRATE.csv`。
- **许可**：FRED 引用条款；原始序列为美国联邦政府公开数据（BLS）；非商业展示并署名。
- **口径**：月度季调失业率（%），最近 10 年（2016-12 至 2026-11，120 个月）；缺失值剔除、不插值；图表采用阶梯线。
- **边界**：滞后指标；不统计灰心工人与工时不足；跨国口径不可直接比较。

## 4. 恒生指数与 MA20（`hang-seng`）

- **来源**：腾讯财经公开日 K 接口 `hkHSI`（原始行情：香港交易所及指数编制方），原始文件 `data/raw/2026-12-22/tencent-hkHSI-day.json`。
- **许可**：公开网页行情接口，仅用于指标展示与评论，不批量再分发；原始行情归交易所与数据提供方。
- **口径**：最近 260 个交易日收盘价；MA20 为最近 20 个交易日收盘均值，前 19 日留空；2025-12-02 至 2026-12-22。
- **边界**：科技与金融权重高，不等于多数港股；价格指数不含股息；公开网页接口与官方收盘价可能有细微差异。

## 5. 美元广义指数（`usd-broad`）

- **来源**：FRED `DTWEXBGS`（原始发布：美联储 H.10），原始文件 `data/raw/2026-12-22/fred-DTWEXBGS.csv`。
- **许可**：FRED 引用条款；原始序列为美联储公开数据；非商业展示并署名。
- **口径**：日度名义广义美元指数（2006-01 = 100），最近 5 年（2021-12-20 至 2026-12-18，1,305 个观测）；缺失值剔除、不插值。
- **边界**：权重由美联储贸易数据决定，不是可交易合约；名义指数不含通胀差。

## 6. WTI 与布伦特原油现货价（`crude-oil`）

- **来源**：FRED `DCOILWTICO` / `DCOILBRENTEU`（原始发布：EIA），原始文件 `data/raw/2026-12-22/fred-DCOILWTICO.csv`、`fred-DCOILBRENTEU.csv`。
- **许可**：FRED 引用条款；原始序列为美国联邦政府公开数据（EIA）；非商业展示并署名。
- **口径**：日度现货价（美元/桶），最近 5 年（2021-12-16 至 2026-12-15，各 1,304 个观测）；主图绘 WTI，数据表同时提供布伦特；缺失值剔除、不插值。
- **边界**：现货报价不是期货，不含展期收益；美元计价，非美投资者还需考虑汇率。

## 复现

```powershell
$env:PATH = 'C:\Program Files\nodejs;' + $env:PATH
cd C:\Users\chenhua\Desktop\51invest\content-economic-data-observatory
node scripts/fetch-wave-b.mjs
```

脚本会重新抓取上述公开数据并覆盖 `data/raw/2026-12-22/` 与 `data/snapshots/2026-12-22/indicators.json`；`site-core` 通过 `npm run sync:content` 读取快照后重新构建图表站。数据源接口可能变动；失败时保留上一版快照并标注 stale。