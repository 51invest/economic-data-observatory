---
slug: 06-moving-averages-and-volatility
order: 6
titleZh: 移动平均与波动率：滤掉噪声，但别把信号也滤掉
titleEn: Moving averages and volatility: filter noise without erasing signal
summaryZh: MA20、实际波动率与 z-score 都是描述工具；窗口长度决定你看到什么，也决定你错过什么。
summaryEn: MA20, realised volatility and z-scores are descriptive tools; the window length determines both what you see and what you miss.
updated: 2026-12-22
---

## 中文

移动平均（MA）是最常用的平滑方法。以 MA20 为例，它取最近 20 个交易日收盘价的算术平均，前 19 个交易日因为样本不足而留空。MA 的作用是滤掉单日噪声，让趋势更易读；代价是滞后：转折发生时，均线总是慢半拍。

使用均线时要避免三个误区。第一，把“价格站上 MA20”当成买入信号——它只是状态描述，不包含估值、风险和交易成本。第二，不断更换窗口直到图形好看——这是事后挑参数。第三，把不同频率的均线混用，例如日线数据算 MA20 与周线 MA20 含义完全不同。

波动率常用日收益率的标准差年化：先计算每日对数或简单收益率，取滚动 20 日标准差，再乘以 √252（假设一年 252 个交易日）。波动率是风险的事后度量，不是方向预测；低波动之后既可能继续低波动，也可能突然跳升。

Z-score 用来衡量当前值偏离历史均值多少个标准差：z = (当前值 − 均值) ÷ 标准差。它适合把不同指标放到同一“偏离程度”尺度上，但历史窗口的选择会显著影响结果，且金融序列常有厚尾，z 值超过 2 并不罕见。展示时把窗口、均值和标准差都写清楚。

## English

A moving average smooths a series. MA20 is the arithmetic mean of the last twenty closing prices, left blank for the first nineteen observations. It filters single-day noise so trends are easier to read, at the cost of lag: at turning points the average is always late.

Three pitfalls recur. First, treating “price above MA20” as a buy signal ignores valuation, risk and trading costs; it is a state description. Second, changing the window until the chart looks good is post-hoc parameter fitting. Third, mixing frequencies: a 20-day average on daily data means something different from a 20-week average on weekly data.

Realised volatility usually takes the standard deviation of daily returns, rolls it over twenty days and annualises by multiplying by the square root of 252 trading days. It is a backward-looking risk measure, not a direction forecast; low volatility can persist or jump suddenly.

A z-score measures how many standard deviations a value sits from its historical mean: z = (value − mean) ÷ standard deviation. It puts indicators with different units on a comparable “deviation” scale, but the lookback window matters and financial series have fat tails, so values beyond 2 are not rare. Print the window, mean and standard deviation.