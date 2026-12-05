// Browser entry for the Serve Handover board. All numbers are computed live by
// the same engine modules used by the Node evidence generator and tests.
import {
  ISSUED_ROUTES, TRIAL_ROUTES, evaluateRoute, compareIssuedRoutes,
  enumerateCandidateCodes, buildAdoptionReceipt, receiptCanonicalText,
} from './handover.mjs';
import { copperWitnessFromRead, analyzeGrooveCards, clearanceSvg } from './groove.mjs';
import { apply as benchApply, read as benchRead, setup as benchSetup } from './bench.mjs';
import { save as archiveSave, resume as archiveResume } from './archive.mjs';

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function downloadJson(name, object) {
  const blob = new Blob([JSON.stringify(object, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = name; link.hidden = true;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

// Compact exact geometry track diagram for a handover route evaluation.
function routeTrackSvg(e) {
  const s = 34, m = 26, w = 8 * s + m * 2, h = 4 * s + m * 2 + 18;
  const X = x => m + x * s;
  const Y = y => m + (4 - y) * s;
  const verts = [{ x: e.start.x, y: e.start.y }, ...e.hits.map(h => ({ x: h.x, y: h.y })), e.metrics.endPosition];
  const poly = verts.map(p => `${X(p.x)},${Y(p.y)}`).join(' ');
  const grid = [1, 2, 3, 4, 5, 6, 7].map(x => `<line x1="${X(x)}" y1="${Y(0)}" x2="${X(x)}" y2="${Y(4)}" stroke="#3d6270" stroke-width="1"/>`).join('')
    + [1, 2, 3].map(y => `<line x1="${X(0)}" y1="${Y(y)}" x2="${X(8)}" y2="${Y(y)}" stroke="#3d6270" stroke-width="1"/>`).join('');
  const hits = e.hits.map(h => `<circle cx="${X(h.x)}" cy="${Y(h.y)}" r="6" fill="#ffbc84" stroke="#182d38" stroke-width="1.5"><title>tick ${h.tick} ${h.pads.join('+')} (${h.x},${h.y})</title></circle>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" class="route-svg" role="img" aria-label="${esc(e.title)}轨迹">
<rect x="${m}" y="${m}" width="${8 * s}" height="${4 * s}" fill="#204854" stroke="#9cc6c1" stroke-width="3"/>
${grid}
<polyline points="${poly}" fill="none" stroke="#e5bc71" stroke-width="2.4" stroke-linejoin="round"/>
<rect x="${X(e.start.x) - 5}" y="${Y(e.start.y) - 5}" width="10" height="10" fill="#65b8ae" stroke="#182d38"/>
<circle cx="${X(e.dock.x)}" cy="${Y(e.dock.y)}" r="10" fill="none" stroke="#8ff8de" stroke-width="2.5"/>
${hits}
<circle cx="${X(e.metrics.endPosition.x)}" cy="${Y(e.metrics.endPosition.y)}" r="6" fill="#f0f7e9" stroke="#182d38" stroke-width="1.5"/>
<text x="${m}" y="${h - 4}" font-size="10.5" fill="#b5ccd0" font-family="monospace">起点 (2,1) ■ · 交点/ dock (6,3) ◎ · 末端实向 (${e.metrics.endDirection.vx},${e.metrics.endDirection.vy})</text>
</svg>`;
}

function metric(label, value, cls = '') {
  return `<div class="ho-metric ${cls}"><dt>${esc(label)}</dt><dd>${value}</dd></div>`;
}

function renderRouteCards() {
  const evaluations = compareIssuedRoutes();
  $('ho-routes').innerHTML = evaluations.map((e, i) => {
    const checkItems = e.checks.map(c => `<li class="${c.ok ? 'ok' : 'bad'}"><span aria-hidden="true">${c.ok ? '✓' : '✗'}</span>${esc(c.label)}<small>${esc(c.detail)}</small></li>`).join('');
    const contactRows = e.hits.length
      ? e.hits.map(h => `<tr><td>#${h.contactNo}</td><td>${h.tick}（${h.beat} 拍）</td><td>${h.pads.join('+')}</td><td>(${h.x}, ${h.y})</td><td>(${h.incoming.vx},${h.incoming.vy})</td><td>(${h.outgoing.vx},${h.outgoing.vy})</td></tr>`).join('')
      : '<tr><td colspan="6" class="muted">全程零触垫</td></tr>';
    return `<article class="route-card ${e.priority}" data-route="${e.routeId}">
      <div class="route-card-head">
        <label class="priority-pick"><input type="radio" name="ho-priority" value="${e.routeId}" ${i === 0 ? 'checked' : ''}>
          <span class="badge ${e.priority}">${esc(e.priorityCn)}</span></label>
        <h3>${esc(e.sheetLine)} · ${esc(e.title)}</h3>
      </div>
      <div class="route-svg-wrap">${routeTrackSvg(e)}</div>
      <dl class="ho-metrics">
        ${metric('原钟 / 拍', `<b>${e.metrics.endTick}</b> 格 = ${e.metrics.endBeat} 拍（${e.metrics.eighthSteps} 个 ⅛ 步）`)}
        ${metric('在途触数', `<b>${e.metrics.padCount}</b> 垫次 / ${e.metrics.contactMoments} 触刻`)}
        ${metric('末端实位', `(${e.metrics.endPosition.x}, ${e.metrics.endPosition.y})`)}
        ${metric('末端实向', `(<b>${e.metrics.endDirection.vx}</b>, <b>${e.metrics.endDirection.vy}</b>)`)}
      </dl>
      <table class="contact-mini"><thead><tr><th>触序</th><th>原触时</th><th>垫号</th><th>原触位</th><th>来向</th><th>去向</th></tr></thead>
      <tbody>${contactRows}</tbody></table>
      <ul class="check-list">${checkItems}</ul>
      <p class="route-rule">${esc(ISSUED_ROUTES.find(r => r.id === e.routeId).dispatchRule)}</p>
    </article>`;
  }).join('');
}

function renderTrials() {
  const rows = TRIAL_ROUTES.map(route => {
    const e = evaluateRoute(route);
    const verdict = e.compliant
      ? '<span class="verdict ok">合规（搜索/同族备选）</span>'
      : '<span class="verdict bad">不合规 · 留存</span>';
    const reason = e.compliant ? esc(route.note || '满足全部下发约束。') : e.reasons.map(esc).join('；');
    return `<tr class="${e.compliant ? 'row-ok' : 'row-bad'}">
      <td>${esc(route.title)}<br><small class="muted">${esc(route.id)}${route.lineage ? ` · 同源 ${esc(route.lineage)}` : ''}</small></td>
      <td class="mono">(${e.code.vx}, ${e.code.vy}, ${e.code.end})</td>
      <td class="mono">${e.metrics.endTick} 格 / ${e.metrics.endBeat} 拍</td>
      <td class="mono">${e.metrics.padCount} 垫次${e.metrics.cornerMoments ? `（含 ${e.metrics.cornerMoments} 角刻）` : ''}</td>
      <td class="mono">(${e.metrics.endPosition.x},${e.metrics.endPosition.y})<br>(${e.metrics.endDirection.vx},${e.metrics.endDirection.vy})</td>
      <td>${verdict}<br><small>${reason}</small></td>
    </tr>`;
  }).join('');
  const searchCount = enumerateCandidateCodes().length;
  $('ho-trials').querySelector('tbody').innerHTML = rows
    + `<tr class="row-search"><td colspan="6">钟格对齐穷举搜索（整数 vx,vy ∈ [-16,16]，end ∈ {48,96}）共得 <b>${searchCount}</b> 条满足“≤2 拍、≤1 垫次、实到 (6,3)”的路线，已全部写入 records/handover/route-search.json；上表为交接单点名试跑台账。</td></tr>`;
}

function renderAsh() {
  const state = benchApply(benchApply(benchSetup('ash'), 'launch'), 'finish');
  const r = benchRead(state);
  const h = r.hits[0];
  $('ho-ash-body').innerHTML = `
    <table class="ash-table">
      <thead><tr><th>核验轴</th><th>触边/垫号</th><th>同刻原钟</th><th>来件速度</th><th>翻后速度</th><th>每轴只反一次</th></tr></thead>
      <tbody>
        <tr><td>x 轴</td><td>E 东轨垫 (x=8)</td><td class="mono">tick ${h.tick}</td><td class="mono">${h.inVx}</td><td class="mono">${h.vx}</td><td class="ok-text">${h.vx === -h.inVx ? '是 ✓' : '否 ✗'}</td></tr>
        <tr><td>y 轴</td><td>N 北轨垫 (y=4)</td><td class="mono">tick ${h.tick}</td><td class="mono">${h.inVy}</td><td class="mono">${h.vy}</td><td class="ok-text">${h.vy === -h.inVy ? '是 ✓' : '否 ✗'}</td></tr>
      </tbody>
    </table>
    <p class="ho-note">角点记录：<b>1 个触刻</b>（tick ${h.tick}，位置 (${h.x}, ${h.y})）合并 <b>${h.pads.length} 条触边</b> ${h.pads.join(' + ')}，垫次计 ${r.count}；终态 (${r.point.x},${r.point.y}) 非交点，Ash 不作下发路，只作角试原件。</p>`;
  $('ho-ash-check').addEventListener('click', runAshProof);
}

function runAshProof() {
  const out = $('ho-ash-proof');
  try {
    const finished = benchApply(benchApply(benchSetup('ash'), 'launch'), 'finish');
    const text = archiveSave(finished);
    const reopened = archiveResume(text);
    const sameState = JSON.stringify(reopened) === JSON.stringify(finished);
    const sameHits = JSON.stringify(benchRead(reopened).hits) === JSON.stringify(benchRead(finished).hits);

    let pre = benchApply(benchSetup('ash'), 'launch');
    for (let i = 0; i < 7; i += 1) pre = benchApply(pre, 'step'); // to tick 42, one quantum before corner
    const preReopened = archiveResume(archiveSave(pre));
    const intoCorner = benchApply(preReopened, 'step'); // tick 48
    const cornerRead = benchRead(intoCorner);
    const corner = cornerRead.hits[0];
    const ok = sameState && sameHits && corner.tick === 48 && corner.pads.join('+') === 'E+N'
      && corner.vx === -corner.inVx && corner.vy === -corner.inVy && cornerRead.hits.length === 1 && cornerRead.count === 2;
    out.className = `ho-proof ${ok ? 'proof-ok' : 'proof-bad'}`;
    out.textContent = ok
      ? `存接校验通过：Ash 角点存档重开状态深等、触账完全一致（无漏/重）；从 tick 42 存局打开后单步进入 tick 48 角点，仍只有 1 条 E+N 合并原触、两轴各反一次。重开后更换发码只产生新的 ready 状态，不改这份 Ash 方向。`
      : '存接校验未通过，请查看控制台与 records/original/ash/ 证据。';
  } catch (error) {
    out.className = 'ho-proof proof-bad';
    out.textContent = `存接校验出错：${error.message}`;
  }
}

function receiptHtml(r, verified) {
  const a = r?.adoptedRoute;
  if (!a) return '<p class="ho-note">尚无采纳回执。选择路线后点“下发所选路线回执”。</p>';
  const badge = verified === true ? '<span class="verdict ok">哈希核验通过</span>'
    : verified === false ? '<span class="verdict bad">哈希核验失败</span>' : '<span class="verdict">本机已采纳（待核验）</span>';
  return `<div class="receipt-card">
    <div class="receipt-head"><strong>${esc(a.sheetLine)} · ${esc(a.title)}</strong>${badge}</div>
    <dl class="ho-metrics">
      ${metric('本班优先', esc(a.priorityCn))}
      ${metric('原钟', `${a.originalClock.tick} 格 = ${a.originalClock.beats} 拍`)}
      ${metric('在途触数', `${a.inTransit.padCount} 垫次 / ${a.inTransit.contactMoments} 触刻`)}
      ${metric('末端实向', `(${a.endRealDirection.vx}, ${a.endRealDirection.vy}) @ (${a.endPosition.x},${a.endPosition.y})`)}
    </dl>
    <p class="receipt-hash">回执 sha256：<code>${esc(r.receiptSha256 || '（未密封）')}</code><br>采纳时间：${esc(r.adoptedAt || '—')} · 操作员：${esc(r.operator || '—')}</p>
  </div>`;
}

function renderAdoption(r, verified, message) {
  $('ho-adopt-current').innerHTML = receiptHtml(r, verified);
  if (message) $('ho-adopt-msg').textContent = message;
}

function mountAdoption() {
  const STORAGE_KEY = 'cushion-handover-adoption-v1';
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch { stored = null; }
  if (stored) {
    sha256Hex(receiptCanonicalText(stored)).then(hash => renderAdoption(stored, hash === stored.receiptSha256,
      hash === stored.receiptSha256 ? '本机已采纳记录仍在；重设原台发码不影响此回执。' : '本机回执哈希与内容不一致。'));
  } else {
    renderAdoption(null);
  }
  $('ho-issue').addEventListener('click', async () => {
    const chosen = document.querySelector('input[name="ho-priority"]:checked');
    if (!chosen) { $('ho-adopt-msg').textContent = '请先选择一条本班优先路线。'; return; }
    const routeId = chosen.value;
    const receipt = buildAdoptionReceipt({
      sheetId: 'CR-HANDOVER-467-1', routeId,
      operator: 'shift-operator（本机入口）', adoptedAt: new Date().toISOString(),
    });
    receipt.receiptSha256 = await sha256Hex(receiptCanonicalText(receipt));
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(receipt)); } catch { /* storage may be unavailable */ }
    renderAdoption(receipt, true, `已下发并密封 ${routeId}；回执 JSON 已下载，可独立核验与归档。`);
    downloadJson(`handover-adoption-${routeId}.json`, receipt);
  });
  $('ho-receipt-open').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const receipt = JSON.parse(await file.text());
      const ok = receipt.receiptSha256 && (await sha256Hex(receiptCanonicalText(receipt))) === receipt.receiptSha256;
      renderAdoption(receipt, ok, ok ? '外部回执核验通过：内容与 sha256 一致，可作为本班结论原件。' : '外部回执核验失败：内容被改动或不是本单回执。');
    } catch (error) {
      $('ho-adopt-msg').textContent = `回执读取失败：${error.message}`;
    } finally { event.target.value = ''; }
  });
}

async function renderGroove() {
  const copperState = benchApply(benchApply(benchSetup('copper'), 'launch'), 'finish');
  const engineWitness = copperWitnessFromRead(benchRead(copperState));
  let sealedWitness = null;
  try {
    const response = await fetch('records/groove/copper-witness.json');
    if (response.ok) sealedWitness = (await response.json()).witness || null;
  } catch { /* opened via file:// or server without records */ }
  const witness = sealedWitness || engineWitness;
  $('groove-witness').innerHTML = `上游实件三张卡保持同一：<b>Copper 完跑原件</b> ${esc(witness.sourceArtifact)}`
    + (witness.artifactSha256 ? `（sha256 <code>${esc(String(witness.artifactSha256).slice(0, 20))}…</code>）` : '（当前为引擎即时见证；经 http 服务打开可读取 records 密封件）')
    + ` → t=0 实交点 (${witness.intersection.x},${witness.intersection.y})，取得末端实向 <b>(${witness.velocity.vx}, ${witness.velocity.vy})</b>（x 负向 8、y 正向 2 / 单位时间）。不填反号、不换到达、不把导槽重算进上游。`;
  const cards = analyzeGrooveCards(witness);
  $('groove-cards').innerHTML = cards.map(c => {
    const rows = c.stations.map(s => `<tr>
      <td class="mono">${esc(s.t)}${s.tNumber !== null ? `（格 ${esc(s.clockCell)}）` : ''}</td>
      <td class="mono">${esc(s.x)}</td>
      <td class="mono">${esc(s.yBall)}</td>
      <td class="mono">${s.yGroove ? esc(s.yGroove) : '<span class="muted">未读</span>'}</td>
      <td class="mono ${s.clearance !== null && Number(s.clearanceNumber) > 1 / 8 ? 'cell-bad' : s.clearance !== null && Number(s.clearanceNumber) < -3 / 8 ? 'cell-bad' : ''}"><b>${s.clearance ? esc(s.clearance) : '—'}</b></td>
    </tr>`).join('');
    let verdictBlock = '';
    if (c.status === 'wait-read') {
      verdictBlock = `<p class="groove-reason">${esc(c.decisionReason)}</p>
        <p class="groove-range">待校测范围：中站槽心偏移 q ∈ [${c.calibrationRange.middleOffsetMin}, ${c.calibrationRange.middleOffsetMax}]，即槽心绝对 y ∈ [${c.calibrationRange.middleYMin}, ${c.calibrationRange.middleYMax}]（两端等号放行）。</p>`;
    } else {
      const w = c.worstBias;
      const sideText = w.side === 'positive' ? '正侧（球在槽心上方 / 槽读低）' : '负侧（球在槽心下方 / 槽读高）';
      verdictBlock = `<p class="groove-reason">${esc(c.decisionReason)}</p>
        <p class="groove-worst">全程最偏在<b>${sideText}</b>：c=<b>${esc(w.clearance)}</b> @ t=${esc(w.t)} 拍（钟格 ${esc(w.clockCell)}，x=${esc(w.x)}，y球=${esc(w.yBall)}，y槽=${esc(w.yGroove)}）；距最近容差边余量 ${esc(w.bandMargin)}。</p>`;
      if (c.mergedViolation) {
        const m = c.mergedViolation;
        verdictBlock += `<div class="violation-box">
          <b>越界段（连续，不只头尾）：</b>${esc(m.forbiddenOpenInterval)}<br>
          进入等号点：t=${m.entersAtEquality.t}（格 ${m.entersAtEquality.clockCell}）位置 (x=${m.entersAtEquality.x}, y球=${m.entersAtEquality.yBall})，c=+1/8；
          退出等号点：t=${m.exitsAtEquality.t}（格 ${m.exitsAtEquality.clockCell}）位置 (x=${m.exitsAtEquality.x}, y球=${m.exitsAtEquality.yBall})，c=+1/8。<br>
          最深点：t=${m.deepest.t}（格 ${m.deepest.clockCell}）x=${m.deepest.x}，y球=${m.deepest.yBall}，y槽=${m.deepest.yGroove}，c=${m.deepest.clearance}。
        </div>`;
      }
    }
    return `<article class="groove-card status-${c.status}">
      <header><h3>${esc(c.title)}</h3><span class="groove-badge ${c.status}">${esc(c.decisionLabel)}</span></header>
      <table class="station-table"><thead><tr><th>同 x 站 t</th><th>x</th><th>y球</th><th>y槽心</th><th>有号差 c=y球−y槽</th></tr></thead><tbody>${rows}</tbody></table>
      ${verdictBlock}
      <div class="svg-wrap">${clearanceSvg(c)}</div>
    </article>`;
  }).join('');
}

export function mountHandoverBoard() {
  renderRouteCards();
  renderTrials();
  renderAsh();
  mountAdoption();
  for (const [buttonId, id] of [['ho-open-copper', 'copper'], ['ho-open-slate', 'slate'], ['ho-open-ash', 'ash'], ['ho-open-ivory', 'ivory']]) {
    $(buttonId).addEventListener('click', () => window.dispatchEvent(new CustomEvent('cushion:open-original', { detail: { id } })));
  }
  renderGroove().catch(error => { $('groove-witness').textContent = `远导槽走查加载失败：${error.message}`; });
}
