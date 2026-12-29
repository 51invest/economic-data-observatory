// Fetch fourth batch of World Bank WDI indicators: output/external sector, education, health capacity, environment/land.
// Appends to the 2026-12-29 snapshot; run: node scripts/fetch-wave-economy-society-2.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT_DATE = '2026-12-29';
const RAW_DIR = path.join(ROOT, 'data', 'raw', SNAPSHOT_DATE);
const SNAP_FILE = path.join(ROOT, 'data', 'snapshots', SNAPSHOT_DATE, 'indicators.json');
fs.mkdirSync(RAW_DIR, { recursive: true });
const UA = '51invest Data Observatory research@51invest.com';
const COUNTRIES = ['WLD', 'CHN', 'IND', 'USA', 'EUU'];
const META = { WLD: ['world','世界','World'], CHN: ['china','中国','China'], IND: ['india','印度','India'], USA: ['usa','美国','United States'], EUU: ['eu','欧盟','European Union'] };
// [id, code, group, titleZh, titleEn, unitZh, unitEn, decimals, shortZh, shortEn, readZh, readEn, limitsZh, limitsEn]
const ROWS = [
  [
    "gross-capital-formation",
    "NE.GDI.TOTL.ZS",
    "economy",
    "资本形成总额占 GDP 比例",
    "Gross capital formation (% of GDP)",
    "% GDP",
    "% of GDP",
    1,
    "固定资本与存货投资占 GDP 比重：投资率与未来产能的粗略刻度。",
    "Investment in fixed capital and inventories as a share of GDP: a rough gauge of investment and future capacity.",
    [
      [
        "中国投资率显著高于美国、欧盟与世界平均；印度居中。",
        "高投资率可来自基础设施与制造业，也可能是低效重复建设。"
      ],
      [
        "不区分公共/私人投资与投资效率。",
        "存货变动会放大短期波动。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 NE.GDI.TOTL.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Gross capital formation (% of GDP) (NE.GDI.TOTL.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "agriculture-value-added",
    "NV.AGR.TOTL.ZS",
    "economy",
    "农业增加值占 GDP 比例",
    "Agriculture, forestry, and fishing, value added (% of GDP)",
    "% GDP",
    "% of GDP",
    1,
    "农林渔业增加值占 GDP 比重：农业在经济中的规模与就业压力。",
    "Value added in agriculture, forestry and fishing as a share of GDP.",
    [
      [
        "印度农业占比最高，中国居中，美国与欧盟很低；世界平均约 4%。",
        "农业占比下降通常伴随工业与服务化，但不等于农业变弱。"
      ],
      [
        "不反映农业就业占比、粮食安全或土地分配。",
        "价格与汇率波动会改变占比。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 NV.AGR.TOTL.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Agriculture, forestry, and fishing, value added (% of GDP) (NV.AGR.TOTL.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "industry-value-added",
    "NV.IND.TOTL.ZS",
    "economy",
    "工业增加值占 GDP 比例",
    "Industry (including construction), value added (% of GDP)",
    "% GDP",
    "% of GDP",
    1,
    "工业与建筑业增加值占 GDP 比重：制造业与基础设施在产业结构中的位置。",
    "Industry including construction value added as a share of GDP.",
    [
      [
        "中国工业占比高于美国、欧盟与印度。",
        "高占比可来自制造业升级，也可能依赖重工业与资源。"
      ],
      [
        "不区分制造业、采矿与建筑。",
        "不反映技术水平、污染与增加值质量。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 NV.IND.TOTL.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Industry (including construction), value added (% of GDP) (NV.IND.TOTL.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "services-value-added",
    "NV.SRV.TOTL.ZS",
    "economy",
    "服务业增加值占 GDP 比例",
    "Services, value added (% of GDP)",
    "% GDP",
    "% of GDP",
    1,
    "服务业增加值占 GDP 比重：金融、贸易、教育、医疗、数字服务等的合计。",
    "Services value added as a share of GDP: finance, trade, education, health, digital services and more.",
    [
      [
        "美国与欧盟服务业占比最高，中国接近世界平均，印度高于中国。",
        "服务业占比高既可能是发达，也可能是去工业化。"
      ],
      [
        "不区分现代服务业与传统服务业。",
        "不反映服务业生产率与可贸易性。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 NV.SRV.TOTL.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Services, value added (% of GDP) (NV.SRV.TOTL.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "gross-savings-gdp",
    "NY.GNS.ICTR.ZS",
    "economy",
    "国内总储蓄占 GDP 比例",
    "Adjusted savings: gross savings (% of GDP)",
    "% GDP",
    "% of GDP",
    1,
    "国民总储蓄占 GDP 比重：资金供给与资本形成的内源基础。",
    "Gross national savings as a share of GDP: domestic funding for investment.",
    [
      [
        "中国储蓄率显著高于美国与欧盟。",
        "高储蓄支撑高投资，也可能对应内需不足。"
      ],
      [
        "不反映储蓄在部门间分配或配置效率。",
        "跨国口径可能包含净要素收入调整。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 NY.GNS.ICTR.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Adjusted savings: gross savings (% of GDP) (NY.GNS.ICTR.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "current-account-gdp",
    "BN.CAB.XOKA.GD.ZS",
    "economy",
    "经常账户余额占 GDP 比例",
    "Current account balance (% of GDP)",
    "% GDP",
    "% of GDP",
    1,
    "货物、服务、初次与二次收入账户之和占 GDP 比重：对外收支的宽口径。",
    "Current account balance as a share of GDP: trade, services, primary and secondary income.",
    [
      [
        "中国与德国等顺差，美国逆差较大；欧盟接近平衡。",
        "顺差意味着储蓄大于投资，逆差不必然是坏事。"
      ],
      [
        "不区分贸易差额与投资收益。",
        "受汇率、大宗商品价格与跨国企业利润转移影响。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 BN.CAB.XOKA.GD.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Current account balance (% of GDP) (BN.CAB.XOKA.GD.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "lending-interest-rate",
    "FR.INR.LEND",
    "economy",
    "贷款利率",
    "Lending interest rate (%)",
    "% 年利率",
    "% per annum",
    2,
    "银行对私人部门贷款的名义年利率：实体融资成本的价格刻度。",
    "Nominal bank lending rate to the private sector.",
    [
      [
        "印度贷款利率较高，中国、美国、欧盟较低。",
        "需与通胀、国债收益率与信用利差一起看实际融资成本。"
      ],
      [
        "不反映不同借款人风险与期限。",
        "各国基准利率报价口径不同。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 FR.INR.LEND，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Lending interest rate (%) (FR.INR.LEND) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "domestic-credit-private",
    "FS.AST.PRVT.GD.ZS",
    "economy",
    "国内私人部门信贷占 GDP 比例",
    "Domestic credit to private sector (% of GDP)",
    "% GDP",
    "% of GDP",
    1,
    "银行等金融机构对私人部门信贷存量占 GDP 比重：金融深化与杠杆。",
    "Domestic credit to the private sector as a share of GDP: financial depth and leverage.",
    [
      [
        "美国、欧盟与中国较高，印度较低但上升。",
        "信贷高可能支持投资，也积累债务风险。"
      ],
      [
        "不反映信贷质量、利率与影子银行。",
        "高杠杆不一定意味着高风险，取决于资产与期限匹配。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 FS.AST.PRVT.GD.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Domestic credit to private sector (% of GDP) (FS.AST.PRVT.GD.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "market-cap-gdp",
    "CM.MKT.LCAP.GD.ZS",
    "economy",
    "上市公司总市值占 GDP 比例",
    "Market capitalization of listed domestic companies (% of GDP)",
    "% GDP",
    "% of GDP",
    1,
    "上市公司总市值占 GDP 比重：资本市场规模与融资结构。",
    "Market capitalisation of listed domestic companies as a share of GDP.",
    [
      [
        "美国与欧盟股市市值高，中国与印度相对较低。",
        "市值受估值周期影响，不等于经济体量或企业盈利。"
      ],
      [
        "不反映自由流通市值、跨市场上市与退市。",
        "资产价格泡沫会放大占比。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 CM.MKT.LCAP.GD.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Market capitalization of listed domestic companies (% of GDP) (CM.MKT.LCAP.GD.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "stocks-turnover",
    "CM.MKT.TRNR",
    "economy",
    "股票交易换手率",
    "Stocks traded, turnover ratio (%)",
    "% 市值",
    "% of market cap",
    1,
    "年度股票成交额除以平均总市值：交易活跃度与投机程度。",
    "Annual value of shares traded divided by average market capitalisation.",
    [
      [
        "中国换手率较高，美国与欧盟较低；散户占比高的市场通常换手更高。",
        "高换手可能带来流动性与定价，也推高交易成本。"
      ],
      [
        "不反映做空、衍生品与高频交易。",
        "各国统计口径与自由流通调整不同。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 CM.MKT.TRNR，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Stocks traded, turnover ratio (%) (CM.MKT.TRNR) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "natural-resources-rents",
    "NY.GDP.TOTL.RT.ZS",
    "environment",
    "自然资源租金占 GDP 比例",
    "Total natural resources rents (% of GDP)",
    "% GDP",
    "% of GDP",
    1,
    "石油、天然气、煤、矿产、森林等资源租金占 GDP 比重：资源依赖度。",
    "Total natural resources rents (oil, gas, coal, minerals, forest) as a share of GDP: resource dependence.",
    [
      [
        "资源出口国占比较高，中国、美国、欧盟较低。",
        "高租金可能带来财政红利，也可能带来“资源诅咒”。"
      ],
      [
        "不反映资源价格波动与投资收益。",
        "租金核算依赖国际价格与储量估算。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 NY.GDP.TOTL.RT.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Total natural resources rents (% of GDP) (NY.GDP.TOTL.RT.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "electricity-consumption-per-capita",
    "EG.USE.ELEC.KH.PC",
    "environment",
    "人均用电量",
    "Electric power consumption per capita (kWh)",
    "千瓦时 / 人",
    "kWh per capita",
    0,
    "每人每年用电量：工业化、电气化与生活水平的能源刻度。",
    "Electricity consumption per person per year: a gauge of industrialisation, electrification and living standards.",
    [
      [
        "美国、欧盟人均用电远高于中国与印度；中国已接近 OECD 中位。",
        "与通电率、GDP、可再生能源占比同看。"
      ],
      [
        "不反映来源结构、电网效率与浪费。",
        "各国统计口径与自备电厂处理不同。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 EG.USE.ELEC.KH.PC，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Electric power consumption per capita (kWh) (EG.USE.ELEC.KH.PC) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "energy-imports",
    "EG.IMP.CONS.ZS",
    "environment",
    "能源净进口占能源使用比例",
    "Energy imports, net (% of energy use)",
    "% 能源使用量",
    "% of energy use",
    1,
    "能源净进口占一次能源使用比重：能源对外依赖度；负数表示净出口。",
    "Net energy imports as % of energy use: dependence on foreign energy; negative means net exports.",
    [
      [
        "欧盟、中国与印度为正依赖，美国接近零，世界为净进口。",
        "高依赖意味着价格与地缘冲击会传导到通胀与生产。"
      ],
      [
        "不区分石油、天然气与煤炭。",
        "受能源价格与库存变化影响。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 EG.IMP.CONS.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Energy imports, net (% of energy use) (EG.IMP.CONS.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "co2-emissions-total",
    "EN.GHG.ALL.MT.CE.AR5",
    "environment",
    "温室气体排放总量（AR5）",
    "Total greenhouse gas emissions (AR5)",
    "百万吨 CO₂ 当量",
    "Mt CO₂e",
    0,
    "AR5 口径下全部温室气体折算的年度排放总量（百万吨 CO₂ 当量）。",
    "Total annual greenhouse-gas emissions in Mt CO₂e under the AR5 methodology.",
    [
      [
        "中国与美国总量最高，欧盟与印度次之。",
        "总量与人均、历史累积排放并非一回事。"
      ],
      [
        "不区分排放部门与气体种类。",
        "土地利用与森林碳汇核算不确定性大。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 EN.GHG.ALL.MT.CE.AR5，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Total greenhouse gas emissions (AR5) (EN.GHG.ALL.MT.CE.AR5) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "irrigated-land",
    "AG.LND.IRIG.AG.ZS",
    "environment",
    "灌溉农地占农业用地比例",
    "Agricultural irrigated land (% of total agricultural land)",
    "% 农业用地",
    "% of agricultural land",
    1,
    "有灌溉设施的农业用地占全部农业用地比重：水资源利用与农业稳产能力。",
    "Agricultural land under irrigation as a share of total agricultural land.",
    [
      [
        "印度灌溉比例较高，中国居中，美国与欧盟较低。",
        "高灌溉比例提高产量稳定性，也增加水资源压力。"
      ],
      [
        "不反映灌溉效率与地下水超采。",
        "各国“灌溉”定义与统计年份不同。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 AG.LND.IRIG.AG.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Agricultural irrigated land (% of total agricultural land) (AG.LND.IRIG.AG.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "unemployment-rate",
    "SL.UEM.TOTL.ZS",
    "society",
    "失业率（ILO 估计）",
    "Unemployment, total (% of labor force, ILO modeled estimate)",
    "% 劳动力",
    "% of labor force",
    1,
    "劳动力中处于失业状态的比例：就业市场松紧与宏观周期。",
    "Share of the labour force that is unemployed: labour-market slack and the business cycle.",
    [
      [
        "美国、欧盟、中国、印度失业率通常低于 10%，但各国差异明显。",
        "需与劳动参与率、非正规就业和工时一起看。"
      ],
      [
        "不反映就业质量、低薪与工时不足。",
        "ILO 模型估计与各国官方口径可能不同。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 SL.UEM.TOTL.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Unemployment, total (% of labor force, ILO modeled estimate) (SL.UEM.TOTL.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "youth-unemployment",
    "SL.UEM.1524.ZS",
    "society",
    "青年失业率（15—24 岁）",
    "Unemployment, youth total (% of labor force ages 15–24, ILO estimate)",
    "% 青年劳动力",
    "% of youth labor force",
    1,
    "15—24 岁人口失业率：青年进入劳动力市场的困难程度。",
    "Unemployment among 15–24 year-olds: how hard it is for young people to enter the labour market.",
    [
      [
        "青年失业率普遍高于总体，印度、欧盟部分国家较高。",
        "青年失业与教育、技能错配、人口结构相关。"
      ],
      [
        "不反映长期失业或非正规就业。",
        "样本小、波动大，跨国比较需谨慎。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 SL.UEM.1524.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Unemployment, youth total (% of labor force ages 15–24, ILO estimate) (SL.UEM.1524.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "vulnerable-employment",
    "SL.EMP.VULN.ZS",
    "society",
    "脆弱就业比例",
    "Vulnerable employment (% of total employment, ILO model)",
    "% 总就业",
    "% of total employment",
    1,
    "自雇与家庭帮工占就业比例：非正规、无保障就业的规模。",
    "Own-account and contributing family workers as a share of total employment: the size of informal, unprotected work.",
    [
      [
        "印度脆弱就业比例最高，中国居中，美国与欧盟很低。",
        "高比例意味着缺乏社保、稳定收入与劳动保护。"
      ],
      [
        "不反映工资水平与实际工时。",
        "ILO 模型估计与各国调查口径不同。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 SL.EMP.VULN.ZS，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Vulnerable employment (% of total employment, ILO model) (SL.EMP.VULN.ZS) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "urban-population-growth",
    "SP.URB.GROW",
    "society",
    "城镇人口年增长率",
    "Urban population growth (annual %)",
    "% 年增长",
    "% annual",
    1,
    "城镇人口年度增长率：城市化速度与基础设施需求压力。",
    "Annual urban population growth: the speed of urbanisation and infrastructure demand.",
    [
      [
        "印度与非洲等地区城镇人口增长较快，中国放缓，欧美接近 0。",
        "快于就业与住房供给时，可能推高贫民窟与通勤成本。"
      ],
      [
        "不反映城市人口规模、密度与户籍制度。",
        "受行政区划调整影响。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 SP.URB.GROW，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Urban population growth (annual %) (SP.URB.GROW) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ],
  [
    "road-traffic-deaths",
    "SH.STA.TRAF.P5",
    "society",
    "道路交通死亡率",
    "Road traffic deaths (per 100,000 people)",
    "每 10 万人死亡人数",
    "per 100,000 people",
    1,
    "每 10 万人口道路交通死亡数：交通安全与道路治理的公共卫生指标。",
    "Road traffic deaths per 100,000 people: a public-health gauge of road safety.",
    [
      [
        "印度与部分发展中国家较高，美国、欧盟较低。",
        "与车辆保有量、道路设计、执法和酒驾相关。"
      ],
      [
        "不反映事故数量与受伤人数。",
        "报告与登记质量跨国差异大。"
      ]
    ],
    [
      null,
      null
    ],
    [
      "World Bank WDI 指标 SH.STA.TRAF.P5，含世界、中国、印度、美国、欧盟；空值不插值。",
      "Road traffic deaths (per 100,000 people) (SH.STA.TRAF.P5) from World Bank WDI for world, China, India, US, EU; nulls dropped."
    ]
  ]
];

async function fetchSpec(code) {
  const url = `https://api.worldbank.org/v2/country/${COUNTRIES.join(';')}/indicator/${code}?format=json&per_page=1000&date=1960:2025`;
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(45000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (!Array.isArray(json) || !Array.isArray(json[1])) throw new Error(`unexpected response for ${code}`);
  return json;
}

const base = JSON.parse(fs.readFileSync(SNAP_FILE, 'utf8'));
const newIds = new Set(ROWS.map((r) => r[0]));
const kept = (base.indicators || []).filter((x) => !newIds.has(x.id));
const results = [];
for (const [id, code, group, titleZh, titleEn, unitZh, unitEn, decimals, shortZh, shortEn, read, limits, method] of ROWS) {
  let json;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { json = await fetchSpec(code); break; }
    catch (err) { if (attempt === 3) throw new Error(`${id} (${code}) failed: ${err.message}`); await new Promise((r) => setTimeout(r, 1500 * attempt)); }
  }
  fs.writeFileSync(path.join(RAW_DIR, `worldbank-${id}.json`), JSON.stringify(json, null, 2) + '\n', 'utf8');
  const byIso = new Map();
  for (const row of json[1]) {
    if (row.value === null || row.value === undefined) continue;
    if (!byIso.has(row.countryiso3code)) byIso.set(row.countryiso3code, []);
    byIso.get(row.countryiso3code).push([String(row.date), Number(row.value)]);
  }
  const series = [];
  for (const iso of COUNTRIES) {
    const pts = (byIso.get(iso) || []).sort((a, b) => a[0].localeCompare(b[0]));
    if (!pts.length) continue;
    const [key, nameZh, nameEn] = META[iso];
    const rounded = pts.map(([d, v]) => [d, decimals === 0 ? Math.round(v) : Math.round(v * 10 ** decimals) / 10 ** decimals]);
    series.push({ key, nameZh, nameEn, unitZh, unitEn, points: rounded });
  }
  if (series.length < 2) throw new Error(`${id}: fewer than 2 series with data`);
  const allDates = series.flatMap((s) => s.points.map((p) => p[0])).sort();
  results.push({
    id, group, titleZh, titleEn, shortZh, shortEn, unitZh, unitEn, frequency: 'annual',
    sourceZh: `World Bank World Development Indicators（WDI，指标 ${code}，API 取数 ${SNAPSHOT_DATE}）`,
    sourceEn: `World Bank World Development Indicators (WDI, series ${code}, API retrieved ${SNAPSHOT_DATE})`,
    sourceUrl: `https://data.worldbank.org/indicator/${code}`,
    licenseZh: 'World Bank Open Data，CC BY 4.0（署名 World Bank；可展示与再分发，须注明是否修改）。',
    licenseEn: 'World Bank Open Data, CC BY 4.0 (attribution to World Bank; display and redistribution permitted with modification notice).',
    methodZh: method[0], methodEn: method[1], readZh: [read[0]], readEn: [read[1]], limitsZh: [limits[0]], limitsEn: [limits[1]], chartType: 'line-area', series
  });
  console.log(id, code, `${allDates[0]}–${allDates.at(-1)}`, series.map((s) => s.key).join(','));
}
const snapshot = {
  ...base,
  snapshotId: SNAPSHOT_DATE,
  retrievedAt: new Date().toISOString(),
  note: '2026-12-29 专题快照：世界银行 WDI 专题指标（第一批 11 + 第二批 20 + 第三批 20 + 第四批 20 + 第五批 20 = 91 项）；与 2026-12-22 的 29 项指标快照合并读取，共 120 项。',
  indicators: [...kept, ...results]
};
fs.writeFileSync(SNAP_FILE, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`wrote ${SNAP_FILE} total ${snapshot.indicators.length} indicators in snapshot; new ${results.length}`);