'use client';

import { useState, type FormEvent } from 'react';
import { isHttpsUrl } from '@aiduoduo/price-schema';

export function ApplyClient({ initialType = 'merchant' }: { initialType?: string }) {
  const [kind, setKind] = useState<'merchant' | 'gateway'>(
    initialType === 'gateway' ? 'gateway' : 'merchant',
  );
  const [name, setName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [pricingUrl, setPricingUrl] = useState('');
  const [statusUrl, setStatusUrl] = useState('');
  const [rechargeRate, setRechargeRate] = useState('');
  const [protocols, setProtocols] = useState('');
  const [upstreamNote, setUpstreamNote] = useState('');
  const [rateLimitNote, setRateLimitNote] = useState('');
  const [aftersalesNote, setAftersalesNote] = useState('');

  // Explicit unchecked self-declarations (NEVER auto-populated as true!)
  const [declNoBypass, setDeclNoBypass] = useState(false);
  const [declNoProhibited, setDeclNoProhibited] = useState(false);
  const [declPublicPricing, setDeclPublicPricing] = useState(false);

  const [error, setError] = useState('');
  const [generatedJson, setGeneratedJson] = useState('');
  const [isCompleteSubmission, setIsCompleteSubmission] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'ok' | 'err'>('idle');

  const invalidateOutput = () => {
    setGeneratedJson('');
    setCopyStatus('idle');
  };

  const handleGenerate = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setCopyStatus('idle');
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError('请填写 2 个字以上的公开店铺或站点名称。');
      return;
    }
    if (!isHttpsUrl(websiteUrl.trim())) {
      setError('请填写有效的公开 HTTPS 网站主页地址（不含账号密码）。');
      return;
    }
    if (pricingUrl.trim() && !isHttpsUrl(pricingUrl.trim())) {
      setError('公开价格页 / 商品页链接必须是有效的 HTTPS 地址。');
      return;
    }
    if (kind === 'gateway' && statusUrl.trim() && !isHttpsUrl(statusUrl.trim())) {
      setError('公开状态监测页链接必须是有效的 HTTPS 地址。');
      return;
    }

    const allConfirmed = declNoBypass && declNoProhibited && declPublicPricing;
    const missingRequired: string[] = [];
    if (!pricingUrl.trim()) missingRequired.push('publicPricingUrl');
    if (!aftersalesNote.trim()) missingRequired.push('aftersalesOrRefundPolicy');
    if (kind === 'gateway') {
      if (!statusUrl.trim()) missingRequired.push('publicStatusUrl');
      if (!rechargeRate.trim()) missingRequired.push('rechargeRatio');
      if (!protocols.trim()) missingRequired.push('supportedProtocols');
      if (!upstreamNote.trim()) missingRequired.push('upstreamDisclosure');
      if (!rateLimitNote.trim()) missingRequired.push('rateLimitPolicy');
    }
    if (!allConfirmed) missingRequired.push('applicantSelfDeclarations');

    const ready = missingRequired.length === 0;
    setIsCompleteSubmission(ready);

    const payload =
      kind === 'merchant'
        ? {
            submissionType: 'third-party-subscription-merchant',
            submissionStatus: ready ? 'applicant_ready_unverified' : 'draft_incomplete',
            platformVerified: false,
            missingFields: missingRequired,
            name: cleanName,
            websiteUrl: websiteUrl.trim(),
            publicCatalogUrl: pricingUrl.trim() || null,
            merchantStatedAftersales: aftersalesNote.trim() || null,
            applicantSelfDeclarations: {
              noAccessControlBypass: declNoBypass,
              noSmsOrAccountTrading: declNoProhibited,
              publicTransparentPricing: declPublicPricing,
            },
            preparedAt: new Date().toISOString(),
          }
        : {
            submissionType: 'api-gateway-station',
            submissionStatus: ready ? 'applicant_ready_unverified' : 'draft_incomplete',
            platformVerified: false,
            missingFields: missingRequired,
            name: cleanName,
            websiteUrl: websiteUrl.trim(),
            publicPricingUrl: pricingUrl.trim() || null,
            publicStatusUrl: statusUrl.trim() || null,
            rechargeRatio: rechargeRate.trim() || null,
            supportedProtocols: protocols
              .split(/[,，\s]+/)
              .map((s) => s.trim())
              .filter(Boolean),
            upstreamDisclosure: upstreamNote.trim() || null,
            rateLimitPolicy: rateLimitNote.trim() || null,
            refundAndAftersalesPolicy: aftersalesNote.trim() || null,
            applicantSelfDeclarations: {
              noAccessControlBypass: declNoBypass,
              noReverseEngineeredConsumerPools: declNoProhibited,
              publicTransparentPricing: declPublicPricing,
            },
            preparedAt: new Date().toISOString(),
          };
    setGeneratedJson(JSON.stringify(payload, null, 2));
  };

  const handleCopy = async () => {
    if (!generatedJson) return;
    try {
      await navigator.clipboard.writeText(generatedJson);
      setCopyStatus('ok');
      setTimeout(() => setCopyStatus('idle'), 2000);
    } catch {
      setCopyStatus('err');
    }
  };

  return (
    <main className="site-width hub-main">
      <div className="page-header">
        <div>
          <h1>第三方商家与 API 网关收录规范及本地模板生成器</h1>
          <p>
            本工具仅在浏览器本地校验公开资料字段、生成结构化 JSON 申请模板并实时预览展示卡片，不会上传任何数据。请勿在 GitHub Issues 集中发布商业推广链接。
          </p>
        </div>
      </div>

      <div className="callout callout-warn" style={{ marginBottom: 18 }}>
        <strong>收录边界与安全提示：</strong>
        请勿填写任何账号密码、验证码、Cookie、API Key 或支付信息。社区版收录规范明确拒绝短信验证/接码类服务、账号交易与凭据共享、逆向消费级号池，以及规避登录墙/验证码/WAF 的站点。所有合规项须由申请人逐项主动勾选确认。
      </div>

      <div className="grid-2">
        <form className="card stack-md" onSubmit={handleGenerate} noValidate>
          <div className="pill-row">
            <button
              type="button"
              className="filter-pill"
              aria-pressed={kind === 'merchant'}
              onClick={() => {
                setKind('merchant');
                invalidateOutput();
              }}
            >
              AI 订阅商家模板
            </button>
            <button
              type="button"
              className="filter-pill"
              aria-pressed={kind === 'gateway'}
              onClick={() => {
                setKind('gateway');
                invalidateOutput();
              }}
            >
              API 网关模板（8 项完整字段）
            </button>
          </div>

          <div className="field">
            <label htmlFor="ap-name">{kind === 'merchant' ? '店铺公开名称 *' : 'API 网关公开名称 *'}</label>
            <input
              id="ap-name"
              className="input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                invalidateOutput();
              }}
              placeholder={kind === 'merchant' ? '例如：星河数字订阅服务' : '例如：Harbor AI Gateway'}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="ap-web">公开 HTTPS 网站主页 *</label>
            <input
              id="ap-web"
              className="input"
              type="url"
              value={websiteUrl}
              onChange={(e) => {
                setWebsiteUrl(e.target.value);
                invalidateOutput();
              }}
              placeholder="https://example.com"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="ap-price">
              {kind === 'merchant' ? '公开商品目录页链接 *' : '公开价格页 / 只读模型价格接口 *'}
            </label>
            <input
              id="ap-price"
              className="input"
              type="url"
              value={pricingUrl}
              onChange={(e) => {
                setPricingUrl(e.target.value);
                invalidateOutput();
              }}
              placeholder="https://example.com/pricing"
            />
          </div>

          {kind === 'gateway' && (
            <>
              <div className="field">
                <label htmlFor="ap-status">公开状态监测页（Status Page）*</label>
                <input
                  id="ap-status"
                  className="input"
                  type="url"
                  value={statusUrl}
                  onChange={(e) => {
                    setStatusUrl(e.target.value);
                    invalidateOutput();
                  }}
                  placeholder="https://status.example.com"
                />
              </div>
              <div className="grid-2">
                <div className="field">
                  <label htmlFor="ap-rate">充值汇率口径 *</label>
                  <input
                    id="ap-rate"
                    className="input"
                    value={rechargeRate}
                    onChange={(e) => {
                      setRechargeRate(e.target.value);
                      invalidateOutput();
                    }}
                    placeholder="如 ¥7.00 = $1 额度"
                  />
                </div>
                <div className="field">
                  <label htmlFor="ap-proto">支持协议列表 *</label>
                  <input
                    id="ap-proto"
                    className="input"
                    value={protocols}
                    onChange={(e) => {
                      setProtocols(e.target.value);
                      invalidateOutput();
                    }}
                    placeholder="openai-chat, anthropic-messages"
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="ap-up">上游来源与模型倍率披露 *</label>
                <input
                  id="ap-up"
                  className="input"
                  value={upstreamNote}
                  onChange={(e) => {
                    setUpstreamNote(e.target.value);
                    invalidateOutput();
                  }}
                  placeholder="例如：官方企业 API 直连，各模型 1.0x"
                />
              </div>
              <div className="field">
                <label htmlFor="ap-limit">限流口径（并发 / RPM / TPM）*</label>
                <input
                  id="ap-limit"
                  className="input"
                  value={rateLimitNote}
                  onChange={(e) => {
                    setRateLimitNote(e.target.value);
                    invalidateOutput();
                  }}
                  placeholder="例如：单 Key 60 RPM / 200K TPM"
                />
              </div>
            </>
          )}

          <div className="field">
            <label htmlFor="ap-after">公开售后、最低充值、余额有效期与退款说明 *</label>
            <textarea
              id="ap-after"
              className="textarea"
              value={aftersalesNote}
              onChange={(e) => {
                setAftersalesNote(e.target.value);
                invalidateOutput();
              }}
              placeholder="请明确填写退款条件、余额有效期与售后渠道…"
            />
          </div>

          <fieldset style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 12 }}>
            <legend style={{ fontSize: 12, fontWeight: 650, paddingInline: 6 }}>
              申请人自行声明（默认未勾选，须主动确认）
            </legend>
            <div className="stack-md" style={{ gap: 8, fontSize: 12 }}>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={declPublicPricing}
                  onChange={(e) => {
                    setDeclPublicPricing(e.target.checked);
                    invalidateOutput();
                  }}
                />
                确认所填网站主页与价格页公开可访问，明码标价且不混淆官方身份。
              </label>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={declNoBypass}
                  onChange={(e) => {
                    setDeclNoBypass(e.target.checked);
                    invalidateOutput();
                  }}
                />
                确认不要求或鼓励绕过登录墙、验证码、WAF 或其他访问限制。
              </label>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={declNoProhibited}
                  onChange={(e) => {
                    setDeclNoProhibited(e.target.checked);
                    invalidateOutput();
                  }}
                />
                {kind === 'merchant'
                  ? '确认不含短信验证/接码、账号买卖、凭据共享或代认证品类。'
                  : '确认不含未经授权的消费级网页 Cookie 逆向号池服务。'}
              </label>
            </div>
          </fieldset>

          {error && (
            <div className="callout" style={{ background: 'var(--danger-bg)', color: 'var(--danger-ink)' }}>
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary">
            本地校验并生成模板 JSON
          </button>
        </form>

        <section className="card stack-md">
          <h2 style={{ fontSize: 17 }}>实时卡片预览（本地演示，未经平台核验）</h2>
          <div className="callout" style={{ background: 'var(--surface)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong>{name.trim() || '（待填写公开名称）'}</strong>
              <span className="badge badge-muted">申请人自行填写 · 待核验</span>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 6 }}>
              <div>主页：{websiteUrl.trim() || '未填写'}</div>
              <div>价格页：{pricingUrl.trim() || '未填写'}</div>
              {kind === 'gateway' && (
                <>
                  <div>协议：{protocols.trim() || '未填写'} · 汇率：{rechargeRate.trim() || '未填写'}</div>
                  <div>上游：{upstreamNote.trim() || '未填写'} · 限流：{rateLimitNote.trim() || '未填写'}</div>
                </>
              )}
              <div>售后/退款：{aftersalesNote.trim() || '未填写'}</div>
            </div>
          </div>

          <h3 style={{ fontSize: 15, marginTop: 6 }}>收录与排序边界</h3>
          <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
            <li>本社区版生成的文件仅代表<strong>申请人自行声明</strong>，不等于平台核验通过。</li>
            <li>自然报价排序按库存、协议兼容性与可比较价格确定性生成，商业合作或申请顺序不参与排序。</li>
            <li>完整收录规则见仓库文档 <code>docs/merchant-admission.md</code> 与 <code>docs/api-gateway-admission.md</code>。</li>
          </ol>

          {generatedJson && (
            <div className="stack-md" style={{ marginTop: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className={`badge ${isCompleteSubmission ? 'badge-ok' : 'badge-warn'}`}>
                  {isCompleteSubmission ? '字段与自声明完整（待平台核验）' : '草稿（仍缺必填项或未勾选声明）'}
                </span>
                <button type="button" className="btn btn-secondary" onClick={handleCopy}>
                  {copyStatus === 'ok' ? '已复制 ✓' : '复制 JSON'}
                </button>
              </div>
              {copyStatus === 'err' && (
                <small style={{ color: 'var(--danger-ink)' }}>剪贴板写入失败，请手动选中复制。</small>
              )}
              <pre className="code-box">{generatedJson}</pre>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
