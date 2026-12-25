# IPAgent

IPAgent 是 BoardX 的中英文专利研究工作台。研发人员可以从工程问题生成检索式，导入公开专利记录，比较不同设计的技术证据，再把待验证的假设整理成试验计划。

[在线体验](https://ipagent.boardx.workers.dev/?lang=zh) · [文献对比](https://ipagent.boardx.workers.dev/evidence/?lang=zh) · [中英文报告样例](https://ipagent.boardx.workers.dev/project/sample/zh/) · [English workspace](https://ipagent.boardx.workers.dev/?lang=en)

## 从一个工程问题开始

打开[行李箱轮降噪案例](https://ipagent.boardx.workers.dev/evidence/?case=luggage&lang=zh)，对比轮架隔振和轮缘变形等不同设计。点开专利原文，核对每条线索的位置，记录需要补充的证据。可以导出 HTML 简报和 CSV，稍后继续编辑。

免费工作台在浏览器内处理文献和笔记。提交研究报价需要单独同意。案例中的试验方案供讨论，不能替代工程实测、专利法律意见或专业检索。

## 本地运行

使用 Node.js 22.23.1 或兼容版本和 npm。在项目目录安装依赖并运行测试。

```sh
npm ci
npm test
npm run build
npm run build:ops
```

下面的命令创建本地 D1 数据库，准备示例研究内容，并在回环地址启动开发服务。两个构建命令都只检查打包结果。

```sh
npx wrangler d1 migrations apply ipagent-data --local
node scripts/research-content.mjs
npx wrangler d1 execute ipagent-data --local --file .local/research-demo.sql
npm run dev -- --ip 127.0.0.1 --port 8899 --inspector-port 0
```

打开 [localhost](http://127.0.0.1:8899/)。站点附带公开 NASA 技术目录快照。若需测试目录同步，可用 `node scripts/seed.mjs --download` 重新生成快照，再用 `npx wrangler d1 execute ipagent-data --local --file .local/seed.sql` 导入。该步骤会更新 `public/catalog.json`。

用 `node scripts/project-local.mjs` 可在独立的本地数据库中测试五个课题的报价、模拟付款、重复通知、报告交付和退款。它使用模拟邮件与支付签名，不会扣款或向用户发信。

## 内容和部署

- [静态站点](public/)提供公开书目、免费案例和行李箱滚轮报告样例。[报告引擎](src/research/engine.js)按优先条件排列文献，保留证据位置与验证建议。
- [D1 内容表](migrations/0011_research_content.sql)按版本保存五个课题、双语评审指南和两套 NASA 研究资料。Worker 使用 `DB` 绑定与 `RESEARCH_RELEASE` 选择版本，读取时核对内容摘要。单项目报价会固定当次报告，付款前只返回摘要和范围。
- 仓库中的其他分析、外联记录与支付配置用于演示或测试。`demo` 版本关闭结账。客户数据、正式研究正文和生产密钥均不随仓库发布。
- 部署独立实例时，使用自己的 D1、Worker 名称、站点地址、发件域名和 Stripe 配置。私有内容通过受控渠道写入 D1，使用独立的版本号。将 Webhook 密钥作为 Worker secret 配置。不要把私有 SQL、真实报价或密钥放入静态资源或 Git。

## 资料

[导入规范](docs/import.md) · [公开专利案例](docs/patent-cases.md) · [专利数据来源](docs/data-access.md) · [跨国申请准备](docs/protection-sources.md) · [专业人士名录](docs/expert-sources.md) · [NASA 编号核对](docs/references.md)
