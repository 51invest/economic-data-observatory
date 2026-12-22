---
slug: 05-indexing-and-rebasing
order: 5
titleZh: 指数化与基期：不同量纲如何放在一张图
titleEn: Indexing and rebasing: comparing different units on one chart
summaryZh: 把不同单位序列指数化到同一基期，可以比较相对走势，但会隐去绝对水平和波动差异。
summaryEn: Rebasing series with different units to a common start lets you compare relative paths, but hides absolute levels and volatility differences.
updated: 2026-12-22
---

## 中文

当一张图要同时展示指数点位、汇率和商品价格时，直接共用纵轴没有意义：上证指数三千多点、美元兑日元一百多、天然气几美元，量级差距太大。常见做法是选择同一基期（例如窗口首日或某年 1 月），把每条序列都换算成“基期 = 100”的指数。

指数化公式很简单：新值 = 当期值 ÷ 基期值 × 100。它保留相对涨跌幅，适合比较“过去五年谁涨得更多”“某事件后谁恢复得更快”。但要注意，基期选择会改变视觉印象：选在低点，后续看起来涨得更多；选在高点，则相反。因此必须把基期日期写在图例或脚注里。

指数化也会掩盖波动率与绝对水平。两个序列都从 100 涨到 120，可能一个是平稳上行，另一个中途腰斩再翻倍；图形相似不代表风险相似。对于利率、利差和百分比指标，通常不应指数化，直接展示百分点更有意义。

如果确实需要把不同单位放在一起，优先考虑双轴图要谨慎：双轴容易制造虚假相关，因为左右轴刻度可以人为调整。更稳妥的方案是分成小多图（small multiples），每张图保留自己的纵轴，用同一时间轴对齐比较。

## English

When one chart mixes an equity index, an exchange rate and a commodity price, a shared vertical axis is meaningless: the levels differ by orders of magnitude. A common solution is to pick one base date, such as the first day of the window or a January, and rebase every series to 100.

The formula is simple: new value = current value ÷ base value × 100. It preserves relative percentage moves and answers questions such as who rose more over five years or who recovered faster after a shock. But the base date changes the visual impression: starting at a trough makes later gains look larger, while starting at a peak does the opposite. Always print the base date in the legend or footnote.

Indexing also hides volatility and absolute level. Two series can both go from 100 to 120 while one climbs steadily and the other halves and doubles along the way. Similar lines do not mean similar risk. Rates, spreads and percentage series should usually not be rebased; show percentage points directly.

If mixed units must share a page, be careful with dual axes: arbitrary left and right scaling can manufacture spurious correlation. Small multiples, each with its own axis and a shared time axis, are a safer default.