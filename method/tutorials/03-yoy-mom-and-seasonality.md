---
slug: 03-yoy-mom-and-seasonality
order: 3
titleZh: 同比、环比与季调：三个口径不要混着讲
titleEn: YoY, MoM and seasonal adjustment: keep the definitions apart
summaryZh: 同比、环比与季调后环比回答不同问题；把它们混在同一个标题里，最容易制造误读。
summaryEn: Year-over-year, month-over-month and seasonally adjusted changes answer different questions; mixing them in one label is a reliable way to mislead.
updated: 2026-12-22
---

## 中文

同比（YoY）比较的是本月与去年同月，天然消除了大部分季节效应，适合看年度趋势，但会被去年基数影响：去年很低时，今年同比很容易显得很高。环比（MoM）比较相邻月份，对转折更敏感，却包含季节因素，春节、暑假、能源需求都会造成规律性波动。

季调（seasonally adjusted）用统计方法剔除季节规律，但季调因子会每年更新并回溯修订历史。对 CPI、工业产出、非农就业这类月频数据，先看季调后的环比与三个月折年率，再看同比，通常比只看一个同比数字更稳健。

计算时要注意三点：第一，同比至少需要 12 个月历史，不足 12 个月不出数；第二，不要用“同比的环比”这种二次加工口径，容易产生伪信号；第三，百分比变化的基期不能为零或负数，遇到负值序列（如某些利润或价差）应直接展示水平值或差值。

在图表说明里，最安全的写法是同时写出“指标名 + 变化方式 + 时间窗口”。例如“核心 CPI 季调同比，最近 10 年”，而不是只写“通胀”。读者能复述口径，误读就会少很多。

## English

Year-over-year compares this month with the same month last year. It removes most seasonality and suits annual trends, but it is base-dependent: a low base last year makes this year's growth look large. Month-over-month compares adjacent months and is more sensitive to turning points, yet it includes seasonality from holidays, summer and energy demand.

Seasonal adjustment removes regular seasonal patterns statistically, but seasonal factors are revised annually and reshape history. For monthly series such as CPI, industrial production and payrolls, read the seasonally adjusted monthly change and its three-month annualised pace before looking at YoY.

Three calculation rules matter. First, require at least twelve months of history before printing a YoY value. Second, avoid second-stage constructs such as the month-over-month change of a YoY rate; they generate spurious signals. Third, percentage changes need a non-zero, positive base: for series that can go negative, show the level or difference instead.

The safest chart label states indicator, transformation and window together, for example “core CPI, seasonally adjusted YoY, last ten years” rather than just “inflation”. When readers can restate the definition, misreading falls.