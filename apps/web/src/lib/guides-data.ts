export interface CommunityGuide {
  slug: string;
  category: string;
  title: string;
  summary: string;
  readMinutes: number;
  updatedAt: string;
  sections: {
    heading: string;
    paragraphs: string[];
  }[];
}

export const COMMUNITY_GUIDES: CommunityGuide[] = [
  {
    slug: 'annual-vs-monthly-guide',
    category: '官方订阅决策',
    title: '别盲目选年付：从墨西哥区 Claude Pro 年付倒挂 MX$211 看订阅回本点',
    summary:
      '很多用户默认年付一定打折，但跨区应用商店定价经常出现汇率错位或“年付比 12 个月月付更贵”的倒挂现象。本文讲清如何用回本临界点做决策。',
    readMinutes: 4,
    updatedAt: '2026-12-20',
    sections: [
      {
        heading: '1. 可核验案例：为什么年付反而多花 MX$211？',
        paragraphs: [
          '以 2026-12-20 核验的墨西哥区 Apple App Store「Claude by Anthropic」页面为例：月付标价 MX$399，连续订阅 12 个月总计 MX$4,788；而同页年付标价为 MX$4,999——一次性锁死一年反而多花 MX$211。',
          '出现倒挂通常是因为应用商店档位价调整周期与原币汇率变动不同步。因此，在任何地区点击“年度订阅”前，务必先把月付 × 12 与年付原币价格直接相减。',
        ],
      },
      {
        heading: '2. 即使年付有折扣，也要看“第几个月回本”',
        paragraphs: [
          '以美国官网 Claude Pro 为例：月付 $20、年付 $200，满 12 个月省 $40（约 16.7%），但回本临界点在第 10 个月；而在日本区 Apple App Store，月付 ¥3,000、年付 ¥35,000，回本临界点延迟到了第 12 个月。',
          '你可以直接打开本站的「Claude Pro 年付测算」工具，输入预计使用月数，查看提前退订时的支出差额与回本节点。',
        ],
      },
      {
        heading: '3. 区分原币标价、结账税费与汇率日期',
        paragraphs: [
          '美国官网标价通常不含当地销售税，而日本（10%）、英国（20% VAT）、印度（GST）等应用商店档位价大多已含税。跨区比价时，必须同时标明“是否含税”“价格核验日期”与“参考汇率观测日期”，不能混为一谈。',
        ],
      },
    ],
  },
  {
    slug: 'official-vs-channel-risk',
    category: '渠道比价与避坑',
    title: '官方订阅与第三方商家报价怎么同条件对比？看懂这 3 个核心核验维度',
    summary:
      '面对不同价格的第三方 AI 订阅报价，只看单价最容易踩坑。本文梳理了社区版透明比价坚持的对比原则与商家收录边界。',
    readMinutes: 5,
    updatedAt: '2026-12-20',
    sections: [
      {
        heading: '1. 先看官方基准价，再核对同周期与起购总价',
        paragraphs: [
          '任何脱离官方定价基准的“低价”都没有参考意义。社区版以全球官方订阅价为锚点，同时区分月付与年付、单价与多席位起购总价，严禁用“月价 × 10”等经验系数去推算未核验的官方年价。',
        ],
      },
      {
        heading: '2. 有货优先、无人工置顶、明确售后归属',
        paragraphs: [
          '社区版采用可公开审计的确定性排序：所有排序模式下有货报价均排在缺货前，缺货报价在界面中明确标注且不参与最低价推荐；商业合作、赞助或申请顺序不改变自然排序。',
          '所有页面展示的“商家自行声明售后”均由商家独立声明，本社区版不卖货、不收款、不代购、不提供交易担保。',
        ],
      },
      {
        heading: '3. 明确不收录的高风险品类',
        paragraphs: [
          '为保护用户资产与平台合规，本社区版收录规范明确拒绝短信验证/接码类服务、账号买卖、凭据共享、代认证以及规避访问限制的工具或渠道。',
        ],
      },
    ],
  },
  {
    slug: 'api-workload-pricing',
    category: 'API 成本核算',
    title: '别被“平均倍率”误导：如何用固定 Token 工作负载估算 API 成本',
    summary:
      '不同 API 网关收录的模型与协议支持不同，单纯对比“平均倍率”毫无意义。本文介绍同协议、同模型固定工作负载估算方法。',
    readMinutes: 5,
    updatedAt: '2026-12-20',
    sections: [
      {
        heading: '1. 为什么“平均倍率”和跨协议混排会失真？',
        paragraphs: [
          '如果站点 A 只收录低价轻量模型或仅支持 Chat 协议，而你需要调用 Responses 或原生 Gemini 协议，直接拿整站平均倍率排名会严重误导。只有在同一模型、同一所需协议下，将充值汇率与单模型倍率相乘才有可比性。',
        ],
      },
      {
        heading: '2. 固定工作负载法：明确估算边界',
        paragraphs: [
          '在「官方 API」与「API 网关」栏目中，我们统一按指定短请求工作负载（如 100 万输入、20 万输出及指定缓存读取命中率）做横向估算，并明确注明：长上下文阶梯加价、缓存写入/存储费及限时促销到期时间需以厂商官方文档结账口径为准。',
        ],
      },
      {
        heading: '3. 成本之外必须核验的披露指标',
        paragraphs: [
          '接入第三方网关前应重点核验：协议兼容清单、上游来源声明、限流口径（RPM/TPM）、余额有效期、退款政策与公开状态页，并先用低额度临时测试 Key 在本机运行协议检测。',
        ],
      },
    ],
  },
  {
    slug: 'local-api-inspection',
    category: '开发者安全工具',
    title: '如何用本地 CLI 安全检测 OpenAI / Anthropic 兼容接口？',
    summary:
      '不要把 API Key 粘贴到陌生的公网代理网页。本文说明如何用 MIT 开源的 @aiduoduo/api-inspector 在本机完成协议、流式与延迟检测。',
    readMinutes: 4,
    updatedAt: '2026-12-20',
    sections: [
      {
        heading: '1. 为什么坚持“本机执行 + 网页离线看报告”？',
        paragraphs: [
          '把 API Key 发给公网第三方检测服务器，既存在密钥被日志/错误监控记录或转发的风险，也容易让服务端演变为 SSRF 代理。使用本地 CLI 运行时，临时测试 Key 仅从你的终端直连你指定的目标接口，AI多多网社区版不接收、不代理、不保存该密钥。',
        ],
      },
      {
        heading: '2. CLI 能测什么、不能证明什么？',
        paragraphs: [
          '本地检测器可客观记录 HTTP 状态码、响应体完整耗时、首字节时间（First-Byte）、首个有效文本分片时间（TTFT）、SSE 有效文本分片、声明模型名一致性、Usage 字段完整性与 JSON 文本输出表现。',
          '我们坚持科学边界：协议探针无法单独证明上游商业合同授权，因此每份报告均固定保留 upstreamOrigin="unverified" 与客观免责声明。',
        ],
      },
    ],
  },
];

export function findGuide(slug: string): CommunityGuide | undefined {
  return COMMUNITY_GUIDES.find((g) => g.slug === slug);
}
