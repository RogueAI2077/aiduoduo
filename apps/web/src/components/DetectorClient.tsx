'use client';

import { useState } from 'react';
import {
  isHttpsUrl,
  validateInspectorReport,
  type ApiProtocol,
  type InspectorReport,
} from '@aiduoduo/price-schema';

interface Props {
  sampleReport: InspectorReport;
}

const VERDICT_META: Record<string, { label: string; cls: string }> = {
  compatible: { label: '协议兼容 (Compatible)', cls: 'badge-ok' },
  partial: { label: '部分兼容 (Partial)', cls: 'badge-warn' },
  incompatible: { label: '不兼容 (Incompatible)', cls: 'badge-danger' },
  failed: { label: '本次检测失败 (Failed)', cls: 'badge-danger' },
  insufficient_evidence: { label: '证据不足', cls: 'badge-muted' },
};

const SAFE_MODEL_RE = /^[A-Za-z0-9._:/-]{1,100}$/;

function posixSingleQuote(value: string): string {
  return `'${value.replace(/'/g, "'\"'\"'")}'`;
}

export function DetectorClient({ sampleReport }: Props) {
  const [baseUrl, setBaseUrl] = useState('https://api.example.com/v1');
  const [protocol, setProtocol] = useState<ApiProtocol>('openai-responses');
  const [model, setModel] = useState('gpt-6.2-sol');
  const [copyStatus, setCopyStatus] = useState<'idle' | 'ok' | 'err'>('idle');

  const [report, setReport] = useState<InspectorReport | null>(sampleReport);
  const [isExternalImport, setIsExternalImport] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [error, setError] = useState('');

  const cleanUrl = baseUrl.trim();
  const cleanModel = model.trim();
  let urlValid = false;
  try {
    const parsed = new URL(cleanUrl);
    urlValid = isHttpsUrl(cleanUrl) && !parsed.search && !parsed.hash;
  } catch {
    urlValid = false;
  }
  const modelValid = SAFE_MODEL_RE.test(cleanModel);
  const commandReady = urlValid && modelValid;

  const cliCommand = commandReady
    ? [
        '(',
        '  set +x',
        `  printf 'Temporary test API key: ' >&2`,
        '  IFS= read -rs AIDUODUO_INSPECT_KEY || exit 1',
        `  printf '\\n' >&2`,
        '  [ -n "$AIDUODUO_INSPECT_KEY" ] || exit 1',
        `  AIDUODUO_INSPECT_KEY="$AIDUODUO_INSPECT_KEY" npm run inspect -- \\`,
        `    --base-url ${posixSingleQuote(cleanUrl)} \\`,
        `    --protocol ${posixSingleQuote(protocol)} \\`,
        `    --model ${posixSingleQuote(cleanModel)} \\`,
        `    --out ./inspector-report.json`,
        ')',
      ].join('\n')
    : '# 请先输入合法的纯 HTTPS Base URL（不含查询参数或锚点）与仅含字母/数字/._:/- 的模型名';

  const copyCommand = async () => {
    if (!commandReady) return;
    try {
      await navigator.clipboard.writeText(cliCommand);
      setCopyStatus('ok');
      setTimeout(() => setCopyStatus('idle'), 2000);
    } catch {
      setCopyStatus('err');
    }
  };

  const handleImportJson = () => {
    setError('');
    if (jsonInput.length > 131_072) {
      setError('导入内容超过 128 KiB 上限，已拒绝解析。');
      return;
    }
    try {
      const parsed = JSON.parse(jsonInput);
      const check = validateInspectorReport(parsed);
      if (!check.valid) {
        setError(`报告校验未通过：${check.errors.join('；')}`);
        return;
      }
      setReport(parsed as InspectorReport);
      setIsExternalImport(true);
    } catch {
      setError('JSON 解析失败，请粘贴由 @aiduoduo/api-inspector (schemaVersion 1.1.0) 生成的完整脱敏报告。');
    }
  };

  const verdictInfo = report ? VERDICT_META[report.verdict] || VERDICT_META.insufficient_evidence : null;

  return (
    <main className="site-width hub-main">
      <div className="page-header">
        <div>
          <h1>AI API 协议兼容性与性能检测器（本机 CLI + 离线报告）</h1>
          <p>
            由 MIT 开源工具 <code>@aiduoduo/api-inspector</code> 驱动。检测程序在用户本机运行，本网页不充当公网代理，仅生成经参数转义的本机命令并离线渲染脱敏报告。
          </p>
        </div>
      </div>

      <div className="callout callout-ok" style={{ marginBottom: 18 }}>
        <strong>密钥安全边界说明：</strong>
        检测程序在你的本机终端运行，临时 API Key 仅用于直接请求你指定的目标接口，<strong>AI多多网社区版不接收、不代理、不保存该密钥</strong>。请仅使用受测服务签发的<strong>低额度、短有效期临时密钥</strong>，勿传入主力官方 Key；报告固定标注{' '}
        <code>upstreamOrigin: &quot;unverified&quot;</code>（协议探针无法替代合同级上游授权审查）。
      </div>

      <div className="grid-2">
        <section className="card stack-md" aria-labelledby="cli-builder-heading">
          <div>
            <h2 id="cli-builder-heading" style={{ fontSize: 17 }}>
              第一步：生成本机 CLI 检测命令（兼容 Bash / zsh 静默读入）
            </h2>
            <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
              支持 OpenAI Chat、OpenAI Responses、Anthropic Messages 与 Google Gemini；禁止 HTTP 重定向，最多发 2 次探测请求（非流式 + 流式，每次上限 48 Token，可能产生费用），参数采用 POSIX 单引号转义。默认 <code>api.example.com</code> 为占位地址，实测前请替换为可信接口。
            </p>
          </div>

          <div className="field">
            <label htmlFor="det-url">目标接口 Base URL（仅 HTTPS，不含 ? 查询参数或 #）</label>
            <input
              id="det-url"
              className="input"
              value={baseUrl}
              onChange={(e) => {
                setBaseUrl(e.target.value);
                setCopyStatus('idle');
              }}
              placeholder="https://api.example.com/v1"
            />
            {!urlValid && (
              <small style={{ color: 'var(--danger-ink)' }}>
                请输入合法的纯 HTTPS 地址（不含账号密码、查询参数或片段）。
              </small>
            )}
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="det-proto">协议类型</label>
              <select
                id="det-proto"
                className="select"
                value={protocol}
                onChange={(e) => setProtocol(e.target.value as ApiProtocol)}
              >
                <option value="openai-chat">OpenAI Chat Completions</option>
                <option value="openai-responses">OpenAI Responses</option>
                <option value="anthropic-messages">Anthropic Messages</option>
                <option value="gemini-generate-content">Google Gemini GenerateContent</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="det-model">待测模型名</label>
              <input
                id="det-model"
                className="input"
                value={model}
                onChange={(e) => {
                  setModel(e.target.value);
                  setCopyStatus('idle');
                }}
                placeholder="gpt-6.2-sol"
              />
              {!modelValid && (
                <small style={{ color: 'var(--danger-ink)' }}>
                  仅允许字母、数字与 <code>._:/-</code> 字符。
                </small>
              )}
            </div>
          </div>

          <pre className="code-box">{cliCommand}</pre>

          <div className="pill-row">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!commandReady}
              onClick={copyCommand}
            >
              {copyStatus === 'ok' ? '已复制命令 ✓' : '复制本机执行命令'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setReport(sampleReport);
                setIsExternalImport(false);
                setJsonInput(JSON.stringify(sampleReport, null, 2));
                setError('');
              }}
            >
              加载内置示例报告
            </button>
          </div>
          {copyStatus === 'err' && (
            <small style={{ color: 'var(--danger-ink)' }}>
              浏览器剪贴板受限，请直接手动选中上方代码块复制。
            </small>
          )}
        </section>

        <section className="card stack-md" aria-labelledby="import-heading">
          <div>
            <h2 id="import-heading" style={{ fontSize: 17 }}>
              第二步：离线导入脱敏 JSON 报告
            </h2>
            <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
              将本机生成的 <code>inspector-report.json</code> 粘贴到下方即可在当前浏览器离线解析渲染（不会向任何服务器发送数据，且严格校验结构与拦截常见密钥模式；对外分享报告前请自行检查目标地址、模型名与时间戳）。
            </p>
          </div>

          <textarea
            className="textarea"
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            placeholder="粘贴 @aiduoduo/api-inspector 输出的完整 JSON 报告…"
            aria-label="脱敏 JSON 报告输入框"
            style={{ minHeight: 165, fontFamily: 'var(--mono)', fontSize: 11.5 }}
          />

          {error && (
            <div className="callout" style={{ background: 'var(--danger-bg)', color: 'var(--danger-ink)' }}>
              {error}
            </div>
          )}

          <div className="pill-row">
            <button type="button" className="btn btn-primary" onClick={handleImportJson}>
              本地校验并渲染报告
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setJsonInput(JSON.stringify(sampleReport, null, 2));
                setError('');
              }}
            >
              填入示例 JSON
            </button>
          </div>
        </section>
      </div>

      {report && (
        <section className="card stack-md" style={{ marginTop: 20 }} aria-label="检测报告结果">
          {isExternalImport && (
            <div className="callout callout-warn">
              当前展示的是你本地粘贴导入的外部 JSON 文件内容，仅代表该报告自述的探测结果，未经 AI多多网独立复核。
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div className="pill-row" style={{ marginBottom: 6 }}>
                {verdictInfo && <span className={`badge ${verdictInfo.cls}`}>{verdictInfo.label}</span>}
                <span className="badge badge-muted">来源状态：{report.upstreamOrigin}（未经合同验证）</span>
                {report.isSample && <span className="badge badge-purple">演示报告样本</span>}
              </div>
              <h2 style={{ fontSize: 19 }}>
                {report.target.requestedModel} @ <code>{report.target.baseUrl}</code>
              </h2>
              <p style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4 }}>
                协议：{report.target.protocol} · 生成时间：{report.generatedAt} · 响应声明模型：
                <strong>{report.summary.declaredModel || '未返回'}</strong>
              </p>
            </div>
            <div className="pill-row">
              <div className="card" style={{ padding: '10px 14px' }}>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>首字节 First-Byte</div>
                <div className="price-purple">
                  {report.summary.firstByteMs != null ? `${report.summary.firstByteMs} ms` : '—'}
                </div>
              </div>
              <div className="card" style={{ padding: '10px 14px' }}>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>首有效文本 TTFT</div>
                <div className="price-purple">
                  {report.summary.ttftMs != null ? `${report.summary.ttftMs} ms` : '—'}
                </div>
              </div>
              <div className="card" style={{ padding: '10px 14px' }}>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>完整响应耗时</div>
                <div className="price-purple">
                  {report.summary.totalLatencyMs != null ? `${report.summary.totalLatencyMs} ms` : '—'}
                </div>
              </div>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>检测项</th>
                  <th>结论</th>
                  <th>证据明细</th>
                </tr>
              </thead>
              <tbody>
                {report.checks.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.label}</strong>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          c.status === 'pass'
                            ? 'badge-ok'
                            : c.status === 'warn'
                              ? 'badge-warn'
                              : c.status === 'fail'
                                ? 'badge-danger'
                                : 'badge-muted'
                        }`}
                      >
                        {c.status.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--muted)' }}>{c.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p style={{ fontSize: 11.5, color: 'var(--muted)' }}>边界声明：{report.disclaimer}</p>
        </section>
      )}
    </main>
  );
}
