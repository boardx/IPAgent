# IPAgent 全球专利检索的数据来源与边界

核对日期为 2026 年 12 月 25 日。先交付用户能复核的公开文献、技术对照和试验建议。当前可验证的零新增数据费路径是由用户打开查询、选择证据，再对自带的公开记录做本地比较。若要求在后台按任意问题自动检索多国专利，优先评估 EPO OPS 免费账户。本轮未开通账户、未启用计费，也未验证后台多国检索。

## 一个实际例子

**怎样在不拆电芯的条件下进行产线筛查？** 在普通浏览器打开 [ultrasonic battery inspection](https://patents.google.com/?q=ultrasonic+battery+inspection)，可见结果和 Download 入口。以下三份文献在本次结果中出现，已分别核对摘要。顺序与命中量可能变化。每行最后一列是建议的工程试验，尚无试验结果。

| 先分清的问题 | 公开文献提出的办法 | 可以少走的弯路 |
| --- | --- | --- |
| 怎么把检测接进产线 | [US12025586B2](https://patents.google.com/patent/US12025586B2/en) 描述输送电芯到测试位置、超声评估并依据结果分流 | 分开计时上料、检测、判定与分流。只追求更快的算法可能对整线节拍没有帮助 |
| 检测头能否不接触电芯 | [WO2025052491A1](https://patents.google.com/patent/WO2025052491A1/en) 描述非接触超声阵列和边缘处理 | 在相同样品上改变间距和倾角，与接触式基线对照。记录每档信噪比与未检出数 |
| 声学异常对应的到底是什么 | [US10132781B2](https://patents.google.com/patent/US10132781B2/en) 描述用声源与接收信号评估荷电状态、健康程度及内部状态 | 在已知荷电状态和温度的对照电芯上重复测量，再加入经过独立确认的缺陷样品，避免把正常状态变化当成缺陷 |

同一个问题产生了三个可独立验证的假设。摘要可以用于选题。工程性能要看实验，在目标市场实施前还要核对当地权利要求、同族与法律状态。若准备向专业人士咨询，附上原文链接、目标市场、拟采用的具体技术特征、差异与仍然缺失的证据。

## 来源选择

| 来源 | 适合做什么 | 成本和边界 | 本轮核验 |
| --- | --- | --- | --- |
| [Google Patents 覆盖说明](https://support.google.com/faqs/answer/7049585?hl=en) | 用非保密关键词发现多国公开文献。收录超过 100 个局的文献，全文只覆盖其中一部分 | [结果说明](https://support.google.com/faqs/answer/7049588?hl=en)指出同一简单同族通常只显示一个代表。人工点击 Download 最多导出前 1,000 条，实际可更少。不可把结果数当作权利数量或全量覆盖率 | 普通浏览器确认了上方链接和下载入口，未下载数据。网页链接可供用户导航，后台不调用页面内部接口 |
| [欧洲专利局 Espacenet](https://www.epo.org/en/searching-for-patents/technical/espacenet) | 由用户查询、检查同族和引证，补充第二种检索思路 | 免费。EPO 明确不支持机器人搜索或批量抓取。提供服务入口和可复制的关键词即可 | 核对服务规则，未发送自动查询 |
| [WIPO PATENTSCOPE](https://www.wipo.int/en/web/patentscope) | 用户通过官方入口按关键词、IPC 分类或文献号交叉核对 | [使用条款第 2 条](https://www.wipo.int/en/web/patentscope/data/terms_patentscope)限制自动检索、批量采集与再分发。未经许可不得出售或再许可数据。深链接先与 WIPO 确认授权，使用数据还涉及规定的署名与免责声明 | 核对入口和条款。仅引导至介绍页，不接入结果抓取或付费数据包 |
| [EPO Open Patent Services](https://www.epo.org/en/searching-for-patents/data/web-services/ops) | 最适合下一步接入后台，按公开问题检索书目、同族及可用的法律事件等。与 Espacenet 有共同来源，不能算独立交叉验证 | [注册](https://developers.epo.org/user/register)和 [OAuth](https://www.epo.org/en/service-support/faq/searching-patents/open-patent-services/ops-v32/why-registration-needed-ops-32) 必需。非付费用户每周至多 4 GB，有[动态频率限制](https://www.epo.org/en/service-support/faq/searching-patents/open-patent-services/general-information/are-there-any)。[第 3 至 4 条](https://www.epo.org/en/service-support/ordering/terms-and-conditions/ops-terms-and-conditions)允许将数据用于自有产品，禁止直接分发原始数据 | 只核对文档和注册入口。未注册、未获取密钥、未发起接口查询 |
| [EPO Linked open EP data](https://www.epo.org/en/searching-for-patents/data/linked-open-data) | 用已知申请号验证 EP 记录，学习申请及公开文献的关联方式 | 链接数据适用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。在线 API、SPARQL 限偶尔轻量使用。生产应用应下载批量数据，全文另有规则。范围偏欧洲，仍需评估存储成本 | 对[官方文档](https://data.epo.org/linked-data/documentation/api-overview)中的[样例申请](https://data.epo.org/linked-data/doc/application/EP/81850042.json)发出一次无密钥 GET，收到 HTTP 200 JSON |
| [Google Patents Public Datasets](https://cloud.google.com/blog/topics/public-datasets/google-patents-public-datasets-connecting-public-paid-and-private-patent-data) | 用 BigQuery 对多国书目信息做离线样本评估。具体表的覆盖、更新日期和许可须分别核验 | [BigQuery Sandbox](https://docs.cloud.google.com/bigquery/docs/sandbox) 可用无账单项目试验，每月可处理 1 TiB 查询数据，表有过期和功能限制。公共表规模大，先估算扫描量再决定是否查询 | 只核对文档，未创建项目或查询数据。不能直接替代低成本在线检索 |

EPO 样例的实测结果由欧洲专利局提供。依据上表许可摘录并规范日期，申请号 `EP 81850042` 关联 `EP 0037802 A2`（1981-10-14）与 `EP 0037802 A3`（1981-10-21）。这是区分申请号和公开号的最小测试用例。保留文献种类代码，按申请统计时再合并。缺失同族标识时应标注未知，避免仅凭相似标题合并。

## 检索与交付验收

1. **先处理保密信息。** 将可公开检索词与未公开发明细节分开。只在用户确认后将可见词组发往选定网站。提醒用户第三方可能记录查询，网址也可能进入浏览器历史。保留复制词组的备选操作。避免把原始问题、导入内容或外部结果网址写入统计事件。
2. **分开记录证据状态。** 生成检索式、打开外站、导入文献、核对原文和提出试验分别计数。没有返回的记录不能算命中。外站无结果、查询失败、配额不足以及用户尚未导入应分别提示。
3. **让用户能复核。** 每项技术判断附公开号、原始链接、依据所在位置、资料来源、检索日期和局限。区分原文陈述、推断和待测假设。记录漏查风险，例如仅有译文、只读了摘要、同族未展开、未查非专利文献或未查目标局登记簿。
4. **自动检索的启用条件。** 先取得获授权的 BoardX 非付费 OPS 账户，把 OAuth 凭据放入受控的机密存储。按周一 00:00 GMT 开始的自然周合计同一账户的用量，预留安全余量。无法核实余量、接近上限、认证失败或服务要求限流时暂停，保留用户自主查询。任何新增付费项目须另行确认。
5. **上线前做实测。** 使用上面的公开案例和至少一个其他行业的已知文献做回查。记录各来源的命中、去重、日期、引文位置与失败原因。通过前只描述已有的导航、样例和实际处理的文献，不承诺已完成全球检索、专利性评估、自由实施判断或申请代理。
