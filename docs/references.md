# 专利编号核验记录

2026 年 12 月 24 日核对了以下 20 个 [NASA 技术转让目录](https://technology.nasa.gov/api/)条目的 Technology Details → Patent(s) 栏。下表链接指向各条目的原始证据，数据保存在 [references.json](../src/references.json)。

| NASA 技术条目 | 技术方向 | 页面列出的美国专利号或申请标记 |
| --- | --- | --- |
| [MSC-TOPS-40](https://technology.nasa.gov/patent/MSC-TOPS-40) | 电池管理 | 8183870、8570047 |
| [MSC-TOPS-35](https://technology.nasa.gov/patent/MSC-TOPS-35) | 充电均衡 | 8896315 |
| [LAR-TOPS-378](https://technology.nasa.gov/patent/LAR-TOPS-378) | 电池指纹检测 | 申请中 |
| [MSC-TOPS-136](https://technology.nasa.gov/patent/MSC-TOPS-136) | 电池热失控测试 | 申请中 |
| [MFS-TOPS-75](https://technology.nasa.gov/patent/MFS-TOPS-75) | 固态超级电容混合电池 | 10325724、9745481、10573464、10573465、10453621 |
| [MSC-TOPS-141](https://technology.nasa.gov/patent/MSC-TOPS-141) | 电池包防护 | 申请中 |
| [LAR-TOPS-395](https://technology.nasa.gov/patent/LAR-TOPS-395) | 电池超声检测 | 申请中 |
| [MSC-TOPS-119](https://technology.nasa.gov/patent/MSC-TOPS-119) | 热失控防护套 | 申请中 |
| [MSC-TOPS-75](https://technology.nasa.gov/patent/MSC-TOPS-75) | 内部短路测试 | 9142829 |
| [LEW-TOPS-187](https://technology.nasa.gov/patent/LEW-TOPS-187) | 固态电池等压外壳 | 申请中 |
| [LEW-TOPS-167](https://technology.nasa.gov/patent/LEW-TOPS-167) | SABERS 固态锂硫电池组合 | 申请中 |
| [LEW-TOPS-188](https://technology.nasa.gov/patent/LEW-TOPS-188) | SABERS 2.0 固态锂硫电池组合 | 申请中 |
| [LAR-TOPS-375](https://technology.nasa.gov/patent/LAR-TOPS-375) | 固态电池碳双极膜 | 12832972 |
| [LEW-TOPS-186](https://technology.nasa.gov/patent/LEW-TOPS-186) | 固态电池正极与电解质 | 申请中 |
| [MSC-TOPS-77](https://technology.nasa.gov/patent/MSC-TOPS-77) | 锂离子电芯量热仪 | 11201358 |
| [LAR-TOPS-302](https://technology.nasa.gov/patent/LAR-TOPS-302) | 无溶剂多孔石墨烯网 | 10836137、11413850 |
| [GSC-TOPS-360](https://technology.nasa.gov/patent/GSC-TOPS-360) | 柔性视觉检测机器人 | 12139279 |
| [MSC-TOPS-70](https://technology.nasa.gov/patent/MSC-TOPS-70) | 基础设施巡检机器人 | 9739411 |
| [MSC-TOPS-81](https://technology.nasa.gov/patent/MSC-TOPS-81) | 开口环式扭矩传感器 | 10293481 |
| [MSC-TOPS-104](https://technology.nasa.gov/patent/MSC-TOPS-104) | 机器人感知 | 8244402、8371177、8056423、8280837、7784363、8265792、8442684、8412378 |

## 核验口径

- 每个 `TOPS` 编号标识一项 NASA 技术或技术组合，一项技术可能涉及多件专利。仅将页面列出并链接到美国专利商标局的纯数字授权号收录到 `patents`，保留字符串并移除千位逗号。MSC-TOPS-104 另有外观设计专利 D628,609，此处保留完整前缀说明，避免将其误作普通数字编号。
- `pending: true` 表示核对当天页面明确标有 “Patent Pending”。`false` 仅表示未看到该标记。缺少条目表示尚未核验。`checked` 记录人工查阅日期，常规目录刷新不会自动更新此日期。
- 引用反映目录中的披露情况。商业决策前应通过 [USPTO](https://www.uspto.gov/patents/search) 复核权利范围与法律状态，并向 [NASA 技术许可团队](https://technology.nasa.gov/license) 确认许可条件。产品独立运营，NASA 未对产品作出背书。
- 复核时打开原始链接，核对 Reference Number 和 Patent(s)，同时更新本表、对应的 JSON 数据和查阅日期。遇到页面失效或数据不一致时，先撤下相关编号，待查证后恢复。
