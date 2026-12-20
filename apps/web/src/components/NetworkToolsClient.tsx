'use client';

import { useState } from 'react';

interface StatusItem {
  id: string;
  name: string;
  url: string;
  indicator: 'none' | 'minor' | 'major' | 'critical' | 'unknown';
  description: string;
}

function parseIpv4Cidr(cidr: string): {
  network: string;
  broadcast: string;
  firstHost: string;
  lastHost: string;
  usableHosts: number;
  mask: string;
} | null {
  const m = cidr.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
  if (!m) return null;
  const octets = m.slice(1, 5).map(Number);
  const prefix = Number(m[5]);
  if (octets.some((o) => o < 0 || o > 255) || prefix < 0 || prefix > 32) return null;
  const ip =
    (((octets[0] << 24) >>> 0) | ((octets[1] << 16) >>> 0) | ((octets[2] << 8) >>> 0) | octets[3]) >>>
    0;
  const maskNum = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const net = (ip & maskNum) >>> 0;
  const bcast = (net | (~maskNum >>> 0)) >>> 0;
  const toStr = (n: number) => `${(n >>> 24) & 255}.${(n >>> 16) & 255}.${(n >>> 8) & 255}.${n & 255}`;
  const total = 2 ** (32 - prefix);
  const usableHosts = prefix >= 31 ? total : Math.max(0, total - 2);
  const first = prefix >= 31 ? net : (net + 1) >>> 0;
  const last = prefix >= 31 ? bcast : (bcast - 1) >>> 0;
  return {
    network: toStr(net),
    broadcast: toStr(bcast),
    firstHost: toStr(first),
    lastHost: toStr(last),
    usableHosts,
    mask: toStr(maskNum),
  };
}

export function NetworkToolsClient() {
  const [statuses, setStatuses] = useState<StatusItem[] | null>(null);
  const [checkedAt, setCheckedAt] = useState<string>('');
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState('');

  const [cidr, setCidr] = useState('192.168.10.0/24');
  const cidrResult = parseIpv4Cidr(cidr);

  const [webrtcCandidates, setWebrtcCandidates] = useState<string[] | null>(null);
  const [webrtcRunning, setWebrtcRunning] = useState(false);

  const fetchStatuses = async () => {
    setStatusLoading(true);
    setStatusError('');
    try {
      const res = await fetch('/api/status', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { checkedAt: string; services: StatusItem[] };
      setStatuses(data.services);
      setCheckedAt(data.checkedAt);
      if (data.services.every((s) => s.indicator === 'unknown')) {
        setStatusError('当前运行环境可能离线或受限，5 个上游官方状态服务均暂不可达（不代表厂商故障）。');
      }
    } catch {
      setStatusError('查询本地状态接口失败；如之前已有结果，请留意上方上次检查时间。');
    } finally {
      setStatusLoading(false);
    }
  };

  const runWebRtcCheck = async () => {
    if (typeof RTCPeerConnection === 'undefined') {
      setWebrtcCandidates(['当前浏览器不支持 RTCPeerConnection']);
      return;
    }
    setWebrtcRunning(true);
    let pc: RTCPeerConnection | null = null;
    try {
      const found = new Set<string>();
      pc = new RTCPeerConnection({ iceServers: [] });
      pc.createDataChannel('local-probe');
      pc.onicecandidate = (e) => {
        if (e.candidate?.candidate) found.add(e.candidate.candidate);
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await new Promise((r) => setTimeout(r, 1000));
      setWebrtcCandidates(
        found.size > 0
          ? Array.from(found)
          : ['未收集到本地 ICE 候选（浏览器可能已屏蔽 mDNS/本地候选）'],
      );
    } catch (err) {
      setWebrtcCandidates([
        `浏览器环境已禁用或拦截 WebRTC：${err instanceof Error ? err.message : '未知错误'}`,
      ]);
    } finally {
      pc?.close();
      setWebrtcRunning(false);
    }
  };

  return (
    <main className="site-width hub-main">
      <div className="page-header">
        <div>
          <h1>网络与 AI 平台服务状态诊断（手动触发 · 无默认业务外联）</h1>
          <p>
            本页面默认不发起业务级外部网络请求、不采集 Canvas/WebGL 设备指纹、不保存 IP 历史。联网查询均需你主动点击触发（框架自身遥测已通过 <code>NEXT_TELEMETRY_DISABLED=1</code> 关闭）。
          </p>
        </div>
      </div>

      <div className="stack-md">
        <section className="card stack-md" aria-labelledby="st-heading">
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 id="st-heading" style={{ fontSize: 17 }}>
                1. 主流 AI 与云平台官方状态页查询
              </h2>
              <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                点击后由本地服务端仅向白名单内 5 个官方 Statuspage（OpenAI、Claude、GitHub、Cloudflare、Vercel）发起只读查询（60 秒合并缓存）。
                {checkedAt && ` · 上次检查：${checkedAt}`}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={statusLoading}
              onClick={fetchStatuses}
            >
              {statusLoading ? '查询中…' : '手动查询官方状态'}
            </button>
          </div>

          {statusError && <div className="callout callout-warn">{statusError}</div>}

          {statuses && (
            <div className="grid-3">
              {statuses.map((s) => (
                <a
                  key={s.id}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="callout"
                  style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{s.name}</strong>
                    <span
                      className={`badge ${
                        s.indicator === 'none'
                          ? 'badge-ok'
                          : s.indicator === 'unknown'
                            ? 'badge-muted'
                            : 'badge-warn'
                      }`}
                    >
                      {s.indicator === 'none' ? '正常' : s.indicator === 'unknown' ? '暂不可达' : s.indicator}
                    </span>
                  </div>
                  <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>{s.description}</span>
                </a>
              ))}
            </div>
          )}
        </section>

        <div className="grid-2">
          <section className="card stack-md" aria-labelledby="cidr-heading">
            <div>
              <h2 id="cidr-heading" style={{ fontSize: 17 }}>
                2. IPv4 CIDR 子网计算器（100% 纯离线）
              </h2>
              <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                零外部请求，用于核对防火墙白名单、子网掩码与可用主机范围。
              </p>
            </div>
            <div className="field">
              <label htmlFor="cidr-input">输入 IPv4 CIDR</label>
              <input
                id="cidr-input"
                className="input"
                value={cidr}
                onChange={(e) => setCidr(e.target.value)}
                placeholder="192.168.10.0/24"
              />
            </div>
            {cidrResult ? (
              <div className="grid-2" style={{ fontSize: 12 }}>
                <div className="callout">网络地址：<strong>{cidrResult.network}</strong></div>
                <div className="callout">子网掩码：<strong>{cidrResult.mask}</strong></div>
                <div className="callout">可用起止：<strong>{cidrResult.firstHost} ~ {cidrResult.lastHost}</strong></div>
                <div className="callout">可用主机数：<strong>{cidrResult.usableHosts.toLocaleString()}</strong></div>
              </div>
            ) : (
              <div className="callout callout-warn">请输入合法的 IPv4 CIDR 格式（例如 10.0.0.0/16）。</div>
            )}
          </section>

          <section className="card stack-md" aria-labelledby="rtc-heading">
            <div>
              <h2 id="rtc-heading" style={{ fontSize: 17 }}>
                3. 本地 WebRTC 候选检查（零外部 STUN）
              </h2>
              <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                使用空 <code>iceServers: []</code> 仅在浏览器本地检查是否暴露局域网候选地址，不连接任何第三方 STUN 服务器。
              </p>
            </div>
            <div>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={webrtcRunning}
                onClick={runWebRtcCheck}
              >
                {webrtcRunning ? '本地检测中…' : '手动运行本地 WebRTC 检查'}
              </button>
            </div>
            {webrtcCandidates && (
              <pre className="code-box" style={{ maxHeight: 160 }}>
                {webrtcCandidates.join('\n')}
              </pre>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
