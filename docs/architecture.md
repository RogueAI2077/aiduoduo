# 架构说明（Architecture）

AI多多网社区版采用清晰的分层 Monorepo 架构，不依赖任何外部数据库、云厂商绑定或生产密钥即可在本地启动完整界面与核心计算能力。

```text
aiduoduo/
├── packages/                   # 全部纯 MIT 开源，可独立复用
│   ├── price-schema/           # 公开数据结构、校验规则与纯透明排序（无置顶/无隐藏下限）
│   ├── subscription-math/      # ISO 4217 整数精算、年付回本/倒挂判定、固定工作负载 API 核算
│   └── api-inspector/          # 100% 本地执行的 API 协议兼容性与性能检测 CLI
├── data/                       # 三层透明数据体系
│   ├── official/               # 2026-12-20 公开核验的全球官方订阅与官方 API 价格
│   ├── demo/                   # RFC 2606 .example 合成演示商家、报价与网关样例
│   └── schemas/                # JSON Schema 校验定义
├── apps/web/                   # Source-Available Next.js 16 + React 19 社区版前端
├── docs/                       # 公开收录标准、数据口径与利益冲突隔离规范
└── scripts/                    # 公开数据完整性自检脚本
```

## 核心设计原则

1. **零数据库、零密钥、零静默外联**：下载依赖后即可完全离线浏览价格、运行三大测算器与导入离线检测报告。
2. **排序 100% 公开可审计**：`sortOffersTransparently()` 与 `compareGatewaysForWorkload()` 均为纯函数，不存在任何商家置顶、暗中隐藏低价或价格锚点下限逻辑。
3. **Key 永不触网代理**：`@aiduoduo/api-inspector` 在用户终端本地直连目标接口，网页端仅离线渲染脱敏 JSON 报告。
