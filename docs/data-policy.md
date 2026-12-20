# 数据口径与核验政策（Data Policy）

## 1. 两层公开数据严格隔离

| 数据层 | 目录 | 真实性与使用规则 |
| --- | --- | --- |
| 全球官方基准层 | `data/official/` | 来自公开官网定价页、官方 App Store 与 IMF 代表性汇率页，每条附带可点击 `sourceUrl` 与 `verifiedAt` / `asOf` 日期 |
| 合成演示层 | `data/demo/` | 独立生成的合成演示数据，统一使用 RFC 2606 `.example` 域名、`isDemo: true`，不对应真实商家与交易跳转 |

## 2. 官方最低价与周期核验的 5 条硬规则

1. **严禁推测价与未确认周期参评**：只有 `priceKind === "exact"`、`status === "verified"` 且 `billingPeriodConfirmed === true` 的官方记录才可参与比较；未明确周期的多档应用商店标价暂不纳入排名。
2. **明确区分三种年付状态**：所有记录显式标注 `annualStatus`（`available` 已核验年价 / `not_offered` 官方仅月付 / `unverified` 年价暂未核验），绝不将缺失年价误标为“仅月付”，绝不用“月价 × 10”推算官方年价。
3. **分离价格核验日期与汇率观测日期**：`verifiedAt` 记录官方原币标价核验日，`exchange-rates.json` 的 `asOf` 记录 IMF 代表性汇率观测日并附官方来源 URL。
4. **明确含税口径**：清晰区分官网不含税标价（如美国网页端）与含当地税费的应用商店档位价（如日本 10%、英国 20% VAT、印度 GST）。
5. **如实呈现年付倒挂**：当某渠道 `12 × 月付 < 年付`（例如 2026-12-20 核验的墨西哥区 App Store Claude Pro：12 × MX\$399 = MX\$4,788 < MX\$4,999，多花 MX\$211）时，系统自动标记年付倒挂并建议按月订阅。
