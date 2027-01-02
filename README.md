<p align="center">
  <img src="apps/web/public/approved/brand/aiduoduo.svg" width="88" height="88" alt="AI多多网社区版 Logo" />
</p>

<h1 align="center">AI多多网社区版 · AIduoduo Community Edition</h1>

<p align="center">
  <strong>查多地区 AI 订阅官方标价 · 算年付回本月份 · 固定 Token 工作负载估算 API 成本 · 本机检测 HTTP / SSE 接口</strong><br/>
  内置 28 条多地区官方订阅快照（覆盖 6 个国家/地区）、<strong>30 条 7 大厂商官方 API 短请求费率</strong>（OpenAI / Anthropic / Google / DeepSeek / xAI / Z.ai GLM / MiniMax）与 20 币种欧洲央行（ECB）官方参考汇率；商家与网关目录为 <code>.example</code> 合成演示样本。<br/>
  三个核心包与脚本采用 <strong>MIT</strong>；Web 应用采用<strong>非商业源码开放许可</strong>。本地浏览、测算与查看示例报告无需数据库或 API Key；真实接口检测需临时测试密钥。
</p>

<p align="center">
  <a href="https://github.com/RogueAI2077/aiduoduo/actions/workflows/ci.yml">
    <img src="https://github.com/RogueAI2077/aiduoduo/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" />
  </a>
  <img src="https://img.shields.io/badge/Core%20Packages-MIT%20License-166534?style=flat-square" alt="Core Packages MIT License" />
  <img src="https://img.shields.io/badge/Web%20App-Source--Available-6150b4?style=flat-square" alt="Web App Source-Available" />
  <img src="https://img.shields.io/badge/Node.js-%3E%3D20.9-25263a?style=flat-square" alt="Node.js >= 20.9" />
  <img src="https://img.shields.io/badge/Zero%20DB-Local%20Ready-7761d4?style=flat-square" alt="Zero DB Local Ready" />
</p>

<p align="center">
  <a href="#核心模块">核心模块</a> ·
  <a href="#真实价格洞察全球标价差价与年付倒挂实证">真实价格洞察</a> ·
  <a href="#快速开始零数据库一键运行">快速开始</a> ·
  <a href="#不使用-api-key也可以体验检测器">无 Key 体验检测器</a> ·
  <a href="#mit-本机-api-协议检测-cli">本机 API 检测 CLI</a> ·
  <a href="#排序透明度与收录规范">排序与收录规范</a> ·
  <a href="#许可证说明">许可证</a>
</p>

> **一个可以自己复算的例子**：2026-12-20 核验的墨西哥 Apple App Store「Claude Pro」标价中，月付 `MX$399`，连续 12 个月合计 `MX$4,788`，而同页年付标价 `MX$4,999`——按该次公开标价计算，**年付反而多花 `MX$211`**。

---

<p align="center">
  <img src="assets/home-desktop.png" alt="AI多多网社区版首页桌面端实拍截图" width="100%" />
</p>

## 为什么做 AI多多网社区版？

订阅 AI 会员和接入模型 API 时，开发者和个人用户常遇到 4 个信息不透明痛点：

1. **盲目选年付反而更贵**：不同国家/地区官网与 App Store 档位价存在差异，甚至出现“年付比连付 12 个月还贵”的倒挂；即使年付有折扣，提前换模型退订也可能亏损。
2. **第三方报价口径混乱**：不同周期、单席位与多席位起购总价、缺货报价及商家自行声明售后容易混为一谈，缺乏以官方价格为基准的可审计对比框架。
3. **API“平均倍率”与跨协议混排失真**：不同网关支持的协议与模型结构不同，看平均倍率没有横向意义，必须按同一基准模型、同一所需协议与固定短请求 Token 工作负载做成本估算。
4. **公网代持 Key 存在安全隐患**：把 API Key 粘贴到公网第三方代理页容易引发密钥记录、转发或 SSRF 风险，需要完全在开发者本机终端运行的开源 CLI 检测工具。

> **独立第三方声明**：本项目为 AI多多网维护的开源社区版，非交易型工具，不卖货、不收款、不担保。本项目与 OpenAI、Anthropic、Google、xAI、DeepSeek 等厂商无隶属或官方合作关系。

---

## 核心模块

| 模块 | 解决的问题 | 数据与能力边界 | 路由 |
| --- | --- | --- | --- |
| **多地区官方订阅价** | 对比 OpenAI、Anthropic、Google、xAI 官网与可核验 App Store 原币标价、含税口径与年付回本点 | 公开核验基准（覆盖 6 个国家/地区；欧洲央行 ECB 官方参考汇率实时核对，仅真实变动才更新），未确认周期档位不纳入最低价 | `/official-prices` |
| **第三方商家比价与收录框架** | 展示有货优先、无人工置顶的确定性排序、多席位起购总价与商家收录模板 | 本地合成 `.example` 演示样本（不含真实交易跳转与生产底库） | `/channels` · `/apply` |
| **官方 API 与网关成本估算** | 指定统一短请求 Token 规模与缓存读取比例，同模型、同协议横向估算官方直连与演示网关成本 | **30 个官方模型**公开短请求费率（7 大厂商，含错峰与 Batch 折扣）+ 协议准入过滤 | `/official-api` · `/api-gateways` |
| **API 协议与性能检测器** | 本机测试 OpenAI / Anthropic / Gemini 兼容接口连通性、首字节/TTFT/总耗时、SSE 有效文本与 Usage 完整性，网页离线导入脱敏报告 | **纯 MIT 本地 CLI**（临时 Key 仅直连你指定的目标接口，社区版不代理不保存） | `/api-gateways/inspector` |
| **交互式订阅测算器** | Claude Pro 年付回本与倒挂测算、ChatGPT Plus 加购额度支出临界点、Google AI 官方家庭预算分摊 | **纯 MIT 计算内核** `@aiduoduo/subscription-math` | `/compare/claude-pro` 等 |
| **网络与平台状态诊断** | 手动触发的 5 大官方 Statuspage 状态查询、纯离线 IPv4 CIDR 计算与本地零 STUN WebRTC 检查 | 无默认业务外联、零设备指纹、零 IP 历史落盘 | `/ip` |
| **原创选型与避坑指南** | 订阅回本、同条件比价、固定工作负载估算与本机检测实践 | 全部原创正文直接完整阅读，无需登录 | `/guides` |

---

## 真实价格洞察：全球标价差价与年付倒挂实证

> 完整 2026 年 12 月四大平台全球低价区对比表（含 ChatGPT Go/Plus/Pro、Claude Pro/Max、Google AI Pro/Ultra、Grok 全档位中英双语速览）见 **[docs/global-ai-prices-2026-12.md](./docs/global-ai-prices-2026-12.md)**，每日更新的 49 国/地区实时比价见 [aiduoduo.cc/official-prices](https://aiduoduo.cc/official-prices?utm_source=github&utm_medium=readme)。

| 订阅档位（月付） | 美区标价 | 全球最低区参考（标价快照 + 12-23 汇率折算） | 相对美区差价 |
| :--- | :--- | :--- | :---: |
| **ChatGPT Plus** | `$19.99`（≈ ¥133.9） | 菲律宾 App Store `PHP 999`（≈ ¥104.2） / Web 税前 `PHP 982.14`（≈ ¥102.5） | **-22%** |
| **ChatGPT Pro 200 刀档** | `$200`（≈ ¥1,340.0） | 菲律宾 App Store `PHP 9,990`（≈ ¥1,042.2） / Web 税前 `PHP 8,919.64`（≈ ¥930.5） | **-22% ~ -31%** |
| **Claude Pro** | `$20`（≈ ¥134.0） | 巴基斯坦 `PKR 4,900`（≈ ¥118.5） / 日本 `¥3,000`（≈ ¥124.3） | **-12%** |
| **Google AI Pro** | `$19.99`（≈ ¥133.9） | 玻利维亚 `BOB 139.99`（≈ ¥80.3） / 埃及 `EGP 809.99`（≈ ¥100.8） | **-40%** |
| **Google AI Ultra 5x** | `$99.99`（≈ ¥670.0） | 土耳其 Web `TRY 1,479.99`（≈ ¥192.6） | **-71%** |
| **Grok Plus / Super / Ultra** | `$8` / `$100` / `$200` | **美国 Web 直付即全球最低**（海外 App Store 普遍贵 10%–40%） | **美区最低** |

以 2026-12-20 核验的 [墨西哥区 Apple App Store「Claude by Anthropic」页面](https://apps.apple.com/mx/app/claude-by-anthropic/id6473753684) 为例：

| 付费方式 | 墨西哥比索 (MXN) | 对比结论 |
| --- | ---: | --- |
| 按月订阅 | `MX$399 / 月` | — |
| 连续月付 12 个月合计 | `MX$4,788` | 更便宜且随时可取消 |
| 一次性年付标价 | `MX$4,999` | **反而多花 `MX$211`（年付倒挂）** |

<p align="center">
  <img src="assets/official-prices-desktop.png" alt="AI多多网社区版多地区官方价格与年付倒挂警示界面" width="100%" />
</p>

### 同模型、同协议固定工作负载 API 成本估算

指定同一基准模型、同一协议、累计短请求输入/输出 Token 与缓存读取比例，将未声明支持该协议的演示网关单列排除原因，避免“平均倍率”失真：

<p align="center">
  <img src="assets/api-gateways-desktop.png" alt="AI多多网社区版 API 网关同协议固定工作负载估算界面" width="100%" />
</p>

<details>
  <summary>查看合成报价演示与移动端界面</summary>

  <p>
    <img src="assets/channels-desktop.png" alt="使用 .example 合成数据的透明报价排序演示" width="100%" />
  </p>

  <p align="center">
    <img src="assets/home-mobile.png" alt="AI多多网社区版移动端首页" width="360" />
  </p>
</details>

---

## 快速开始（零数据库一键运行）

需要 Node.js `>= 20.9`（CI 使用 Node.js 22 LTS）。本地浏览官方价格基准、使用测算器与查看示例报告无需数据库、无需 `.env`、无需 API Key：

```bash
npm ci               # 常规开发也可使用 npm install
npm run build:packages
npm run dev
```

本地开发服务默认绑定 `127.0.0.1:3000` 并显式关闭 Next.js 遥测（`NEXT_TELEMETRY_DISABLED=1`）。打开 `http://127.0.0.1:3000` 即可离线浏览所有多地区官方价格基准、测算器、演示目录与报告可视化界面。

### 常用验证命令

```bash
npm run test        # 校验全部数据完整性与约束 + 运行同步器与 3 个 MIT 核心包单元测试
npm run sync:check  # 只读检查最新欧洲央行 ECB 参考汇率与官方 API 标价偏移（零写入）
npm run typecheck   # 全 Monorepo TypeScript 严格类型检查
npm run build       # 构建全部 MIT 包与 Next.js 生产产物
```

### 数据透明更新机制（Real-Diff-Only）

- **汇率自动核对**：工作日通过 [`.github/workflows/sync-official-data.yml`](./.github/workflows/sync-official-data.yml) 核对欧洲央行（ECB）官方每日 XML 汇率；**仅在官方发布新日期且数值真实变化、并通过 ±20% 熔断与全套单测时才自动提交**，无变化零提交。
- **模型标价与限时价监控**：自动核对支持公开 Markdown 定价表的厂商（Anthropic / Z.ai）与 `promoEndsAt` 到期提醒（例如此前 `Gemini 3.8 Flash` 限时价于 `2026-12-31` 到期后即自动告警并已同步至 2027 标准价），仅在检出真实偏移时发单条去重告警供人工复核，详见 [官方数据变更日志](./docs/DATA_CHANGELOG.md)。

---

## 不使用 API Key，也可以体验检测器

1. 启动本地界面后访问 `/api-gateways/inspector`，点击 **「加载内置示例报告」**，即可离线查看完整的脱敏报告结构与检查明细（示例文件位于 `data/demo/inspector-sample-report.json`）。
2. 如需直接验证协议检测逻辑（包括识别“返回 HTTP 200 但 SSE 仅返回 `data: [DONE]`”的空流用例），可在本机运行模拟测试：

```bash
npm --workspace @aiduoduo/api-inspector run test
```

---

## MIT 本机 API 协议检测 CLI

`@aiduoduo/api-inspector` 在用户本机运行。临时 API Key 仅用于直接请求你指定的目标接口，**AI多多网社区版不接收、不代理、不保存该密钥**。请仅使用受测服务签发的低额度、短有效期临时密钥，并替换下方占位地址 `https://api.example.com/v1` 为你确认可信的目标接口（以下命令已同时验证兼容 **Bash 与 zsh**，执行时按受测服务支持的协议选择 `--protocol`）：

```bash
(
  set +x
  printf 'Temporary test API key: ' >&2
  IFS= read -rs AIDUODUO_INSPECT_KEY || exit 1
  printf '\n' >&2
  [ -n "$AIDUODUO_INSPECT_KEY" ] || exit 1
  AIDUODUO_INSPECT_KEY="$AIDUODUO_INSPECT_KEY" npm run inspect -- \
    --base-url 'https://api.example.com/v1' \
    --protocol 'openai-responses' \
    --model 'gpt-6.2-sol' \
    --out ./inspector-report.json
)
```

> **安全与计费边界**：每次检测最多发出 2 次探测请求（1 次非流式 + 1 次流式，每次输出上限 48 Token，可能产生实际 API 费用）。新建报告默认使用限制性 `0600` 权限、拒绝覆盖已有文件（已加入 `.gitignore`），并对密钥回显进行脱敏；对外分享报告前请自行核对 `baseUrl`、模型名称与时间戳。

生成的脱敏 `inspector-report.json` 可粘贴至本地 `/api-gateways/inspector` 页面离线可视化，或通过 `--format md` 导出 Markdown 摘要：

<p align="center">
  <img src="assets/inspector-desktop.png" alt="本机 API 协议检测命令与离线演示报告界面" width="100%" />
</p>

---

## 排序透明度与收录规范

> 本社区版默认按照库存状态及可比较报价排序，同价时使用固定 ID 排序；用户可以主动选择其他排序方式。商业合作、赞助、关联关系及商家申请顺序均不参与自然报价排序。不同计费周期、交付条件及协议支持范围分别披露。

相关公开治理文档：

- [第三方 AI 订阅商家公开收录规范](./docs/merchant-admission.md)
- [API 网关公开收录与披露规范](./docs/api-gateway-admission.md)（含关联运营利益冲突隔离准则）
- [数据口径与核验政策](./docs/data-policy.md)
- [官方数据变更日志（DATA_CHANGELOG）](./docs/DATA_CHANGELOG.md)
- [项目架构说明](./docs/architecture.md)

---

## 许可证说明

本仓库采用清晰的双层授权体系（详见 [LICENSE](./LICENSE)）：

- **`packages/*`、`scripts/*` 与根目录构建配置**：**MIT License**（完全开源，允许自由复用与二次开发）。
- **`apps/web/*`（社区版前端应用）**：**Source-Available 非商业源码开放许可**（允许学习、审计与个人本地运行；未经书面授权不得部署为公开网站/SaaS 或商业变现）。
- **数据、文档、商标与第三方素材**：请同时参阅 [DATA_LICENSE.md](./DATA_LICENSE.md)、[TRADEMARKS.md](./TRADEMARKS.md) 与 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
