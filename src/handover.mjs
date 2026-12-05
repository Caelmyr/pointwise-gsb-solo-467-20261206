// 发球交接单 (Serve Handover Sheet) domain logic.
//
// Two issued routes for this shift both start at the original origin (2,1)
// and hand over at the real intersection / dock (6,3):
//   * hs-rush-n      : one beat (48 original clock cells), one real N-cushion
//                      touch, single-axis flip; speed priority.
//   * hs-soft-direct : two beats (96 cells), zero cushion touches; care
//                      priority while the cushions are being replaced.
// Every route is evaluated by the SAME physical engine as the original table
// (rebound.sampleCode / touchesCode); nothing here is a paper-only claim.

import { clock, dock, quantum, start } from './stock.mjs';
import { sampleCode, touchesCode } from './rebound.mjs';

export const HANDOVER_VERSION = 'cushion-handover-v1';
export const RECEIPT_VERSION = 'cushion-handover-adoption-v1';

// Stable cushion numbers / side identities used by the touch inspector.
export const PAD_INFO = Object.freeze({
  W: { pad: 'W', padNo: 'W-01', side: 'west', cn: '西轨垫（左）', axis: 'x', edge: 0 },
  E: { pad: 'E', padNo: 'E-03', side: 'east', cn: '东轨垫（右）', axis: 'x', edge: 8 },
  S: { pad: 'S', padNo: 'S-02', side: 'south', cn: '南轨垫（下）', axis: 'y', edge: 0 },
  N: { pad: 'N', padNo: 'N-04', side: 'north', cn: '北轨垫（上）', axis: 'y', edge: 4 },
});

export const ISSUED_ROUTES = Object.freeze([
  {
    id: 'hs-rush-n',
    sheetLine: '交接路 A',
    priority: 'speed',
    priorityCn: '赶交优先（更快）',
    title: '一拍北垫单触快路',
    code: Object.freeze({ vx: 4, vy: 4, end: 48 }),
    dispatchRule: '完跑 1 拍（48 原钟格）；在 tick 36 真实触及北轨垫 (5,4)，仅 y 轴翻转一次；末端实向 (+4,-4)。',
  },
  {
    id: 'hs-soft-direct',
    sheetLine: '交接路 B',
    priority: 'cushion',
    priorityCn: '护垫优先（台垫换新，实际少碰）',
    title: '两拍原线零触稳路',
    code: Object.freeze({ vx: 2, vy: 1, end: 96 }),
    dispatchRule: '完跑 2 拍（96 原钟格）；沿 (2,1)→(6,3) 原直线，全程不碰任何轨垫；末端实向 (+2,+1)，与已验证 Ivory 同线、交接单新码独立留档。',
  },
]);

// Actually-tried candidates kept on the new sheet, including non-compliant
// routes and the wider clock-aligned search landscape. Reasons are recomputed
// by evaluateRoute; the note is the operator's trial annotation.
export const TRIAL_ROUTES = Object.freeze([
  { id: 'hs-direct-1beat-zero', title: '一拍零触直走（搜索备选）', code: { vx: 4, vy: 2, end: 48 },
    note: '搜索发现的合规备选：与快路同拍但零触；本班两条下发路按两个优先口径各发一条，此路留作同入口比选台账。' },
  { id: 'hs-rush-e-copper-line', title: '一拍东垫单触（Copper 同几何的交接编码）', code: { vx: 8, vy: 2, end: 48 },
    lineage: 'copper', note: '与原班 Copper 完跑同几何；Copper 原件是远导槽的唯一上游见证，不在此重复充当导槽输入。' },
  { id: 'hs-rush-w-slate-line', title: '一拍西垫单触（Slate 同几何的交接编码）', code: { vx: -8, vy: 2, end: 48 },
    lineage: 'slate', note: '与原班 Slate 完跑同几何，旧终照与 Copper 完全相同但逐触账不同。' },
  { id: 'hs-south-single', title: '一拍南垫单触', code: { vx: 4, vy: -4, end: 48 }, note: 'tick 12 触 S (3,0)，单轴翻转，合规。' },
  { id: 'hs-2beat-east', title: '两拍东垫单触', code: { vx: 4, vy: 1, end: 96 }, note: 'tick 72 触 E (8,2.5)，合规。' },
  { id: 'hs-2beat-west', title: '两拍西垫单触', code: { vx: -4, vy: 1, end: 96 }, note: 'tick 24 触 W (0,1.5)，合规。' },
  { id: 'hs-2beat-north', title: '两拍北垫单触', code: { vx: 2, vy: 2, end: 96 }, note: 'tick 72 触 N (5,4)，合规。' },
  { id: 'hs-2beat-south', title: '两拍南垫单触', code: { vx: 2, vy: -2, end: 96 }, note: 'tick 24 触 S (3,0)，合规。' },
  { id: 'trial-ash-corner', title: 'Ash 角试（角上双轴）', code: { vx: 6, vy: 3, end: 48 },
    note: '当前 Ash 角试单：tick 48 同时触 E+N 两角边，垫次=2，超过“最多一”；且终位 (8,4) 不是 (6,3)。保留为角核验原件，不作下发路。' },
  { id: 'trial-corner-en', title: '试路：tick36 东北角 E+N', code: { vx: 8, vy: 4, end: 48 },
    note: '虽在 tick48 回到 (6,3)，但 tick36 同一时刻两条边都触，垫次=2，违反触垫量上限。' },
  { id: 'trial-two-separate', title: '试路：两次独立触垫', code: { vx: 8, vy: -4, end: 48 },
    note: 'tick12 触 S (4,0)、tick36 触 E (8,2)，两个触刻共 2 垫次，违反上限。' },
  { id: 'trial-miss-dock', title: '试路：零触但未到交点', code: { vx: 3, vy: 2, end: 48 },
    note: '全程无触垫，但末端 (5,3) ≠ (6,3)，交接未达成。' },
  { id: 'trial-over-two-beats', title: '试路：三拍超限且终在角上', code: { vx: 2, vy: 1, end: 144 },
    note: 'end=144 格=3 拍，超过最多两拍；tick144 在 (8,4) 角上 E+N 双触，交接失败。' },
  { id: 'trial-wild-bounce', title: '试路：高速多次折返', code: { vx: 16, vy: 8, end: 48 },
    note: 'tick18 角 E+N、tick42 角 W+S，共 4 垫次且末端回到 (2,1)，多重不合规。' },
]);

export function routeById(id) {
  const all = [...ISSUED_ROUTES, ...TRIAL_ROUTES];
  const route = all.find(r => r.id === id);
  if (!route) throw new RangeError(`Unknown handover route: ${id}`);
  return route;
}

function serializeHit(hit, contactNo) {
  return {
    contactNo,
    tick: hit.tick,
    beat: hit.tick / clock,
    clockCell: hit.tick,
    pads: hit.pads,
    padDetails: hit.pads.map(p => PAD_INFO[p]),
    x: hit.x, y: hit.y,
    incoming: { vx: hit.inVx, vy: hit.inVy },
    outgoing: { vx: hit.vx, vy: hit.vy },
  };
}

// Run one route descriptor through the real engine at its completion.
export function evaluateRoute(route) {
  const code = route.code;
  const endPoint = sampleCode(code, code.end);
  const rawHits = touchesCode(code, code.end);
  const hits = rawHits.map((h, i) => serializeHit(h, i + 1));
  const padCount = hits.reduce((n, h) => n + h.pads.length, 0);
  const cornerMoments = hits.filter(h => h.pads.length > 1).length;
  const delivered = endPoint.x === dock.x && endPoint.y === dock.y;
  const clockAligned = rawHits.every(h => Number.isInteger(h.tick));
  const checks = [
    {
      key: 'beats', label: '完跑不超过两拍',
      ok: code.end <= 2 * clock,
      detail: `原钟 ${code.end} 格 = ${code.end / clock} 拍（上限 96 格 / 2 拍）`,
    },
    {
      key: 'pads', label: '实际触垫量最多一',
      ok: padCount <= 1,
      detail: `在途 ${hits.length} 个触刻、${padCount} 个垫次（角上同刻两边计 2；上限 1 垫次）`,
    },
    {
      key: 'dock', label: '末端实到交点 (6,3)',
      ok: delivered,
      detail: `末端实位 (${endPoint.x}, ${endPoint.y})，末端实向 (${endPoint.vx}, ${endPoint.vy})`,
    },
    {
      key: 'clock', label: '触点落在原钟格（整数 tick）',
      ok: clockAligned,
      detail: clockAligned ? '全部触刻为 48 钟格制整数格' : '存在非整数原钟触刻',
    },
  ];
  const compliant = checks.every(c => c.ok);
  const reasons = checks.filter(c => !c.ok).map(c => `${c.label}：${c.detail}`);
  return {
    routeId: route.id,
    sheetLine: route.sheetLine || null,
    priority: route.priority || null,
    priorityCn: route.priorityCn || null,
    title: route.title,
    note: route.note || null,
    lineage: route.lineage || null,
    code: { ...code },
    metrics: {
      endTick: code.end,
      endBeat: code.end / clock,
      eighthSteps: code.end / quantum,
      padCount,
      contactMoments: hits.length,
      cornerMoments,
      endPosition: { x: endPoint.x, y: endPoint.y },
      endDirection: { vx: endPoint.vx, vy: endPoint.vy },
    },
    start: { ...start },
    dock: { ...dock },
    hits,
    checks,
    compliant,
    reasons,
  };
}

export function compareIssuedRoutes() {
  return ISSUED_ROUTES.map(evaluateRoute);
}

// Exhaustive clock-aligned search over integer serve codes, used to prove the
// comparison is a real search rather than a hand-picked pair.
export function enumerateCandidateCodes({ maxSpeed = 16, ends = [48, 96] } = {}) {
  const tapTicks = (startAt, speed, size, end) => {
    if (speed === 0) return [];
    const period = (size * clock) / Math.abs(speed);
    const far = speed > 0;
    const first = ((far ? size - startAt : startAt) * clock) / Math.abs(speed);
    const out = [];
    for (let tick = first; tick <= end + 1e-9; tick += period) {
      out.push(Math.round(tick * 1e9) / 1e9);
    }
    return out;
  };
  const rows = [];
  for (const end of ends) {
    for (let vx = -maxSpeed; vx <= maxSpeed; vx += 1) {
      for (let vy = -maxSpeed; vy <= maxSpeed; vy += 1) {
        if (vx === 0 || vy === 0) continue;
        const code = { vx, vy, end };
        const ticks = [
          ...tapTicks(start.x, vx, 8, end),
          ...tapTicks(start.y, vy, 4, end),
        ];
        if (!ticks.every(Number.isInteger)) continue;
        let evaluation;
        try {
          evaluation = evaluateRoute({ id: `search-${end}-${vx}-${vy}`, title: 'search', code });
        } catch { continue; }
        if (evaluation.compliant) {
          rows.push({
            code, endBeat: end / clock,
            padCount: evaluation.metrics.padCount,
            contactMoments: evaluation.metrics.contactMoments,
            endDirection: evaluation.metrics.endDirection,
            contacts: evaluation.hits.map(h => ({ tick: h.tick, pads: h.pads, x: h.x, y: h.y })),
          });
        }
      }
    }
  }
  return rows;
}

// --- Minimal state machine for stepping a handover route at 1/8 beat -------

export function setupHandover(routeId) {
  const route = routeById(routeId);
  return { version: HANDOVER_VERSION, routeId: route.id, mode: 'ready', tick: 0, actions: [] };
}

export function applyHandover(state, type) {
  if (type === 'launch' && state.mode === 'ready') {
    return { ...state, mode: 'moving', actions: [...state.actions, type] };
  }
  if (state.mode !== 'moving' || !['step', 'finish'].includes(type)) {
    throw new RangeError('Launch the handover route before moving it.');
  }
  const { end } = routeById(state.routeId).code;
  const tick = type === 'finish' ? end : Math.min(state.tick + quantum, end);
  return { ...state, tick, mode: tick === end ? 'done' : 'moving', actions: [...state.actions, type] };
}

export function readHandover(state) {
  const evaluation = evaluateRoute(routeById(state.routeId));
  const point = sampleCode(routeById(state.routeId).code, state.tick);
  const hits = touchesCode(routeById(state.routeId).code, state.tick).map((h, i) => serializeHit(h, i + 1));
  const padCount = hits.reduce((n, h) => n + h.pads.length, 0);
  return {
    point, hits, count: padCount,
    delivered: state.mode === 'done' && point.x === dock.x && point.y === dock.y,
    full: evaluation,
  };
}

export function saveHandover(state) {
  return JSON.stringify({ version: HANDOVER_VERSION, routeId: state.routeId, actions: state.actions }, null, 2) + '\n';
}

export function resumeHandover(text) {
  const raw = JSON.parse(text);
  if (raw?.version !== HANDOVER_VERSION || !Array.isArray(raw.actions) || raw.actions.length > 20) {
    throw new RangeError('Choose an intact Cushion Handover file.');
  }
  return raw.actions.reduce((s, type) => applyHandover(s, type), setupHandover(raw.routeId));
}

// --- Sealed operator adoption receipts -------------------------------------

export function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map(k => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

export function buildAdoptionReceipt({ sheetId, routeId, operator = 'shift-operator', priorityChoice, adoptedAt, hashHex }) {
  const route = ISSUED_ROUTES.find(r => r.id === routeId);
  if (!route) throw new RangeError('Only an issued handover route can be adopted.');
  const evaluation = evaluateRoute(route);
  if (!evaluation.compliant) throw new RangeError('Cannot adopt a non-compliant route.');
  const receipt = {
    kind: RECEIPT_VERSION,
    sheetId,
    adoptedAt: adoptedAt || null,
    operator,
    priorityChoice: priorityChoice || route.priority,
    adoptedRoute: {
      routeId: evaluation.routeId,
      sheetLine: evaluation.sheetLine,
      title: evaluation.title,
      priority: evaluation.priority,
      priorityCn: evaluation.priorityCn,
      code: evaluation.code,
      delivered: true,
      originalClock: { tick: evaluation.metrics.endTick, beats: evaluation.metrics.endBeat, clockCells: evaluation.metrics.endTick },
      inTransit: { padCount: evaluation.metrics.padCount, contactMoments: evaluation.metrics.contactMoments, hits: evaluation.hits.map(h => ({ tick: h.tick, pads: h.pads, x: h.x, y: h.y, incoming: h.incoming, outgoing: h.outgoing })) },
      endRealDirection: evaluation.metrics.endDirection,
      endPosition: evaluation.metrics.endPosition,
    },
    issuedPair: compareIssuedRoutes().map(e => ({
      routeId: e.routeId, originalClock: e.metrics.endTick, padCount: e.metrics.padCount,
      endDirection: e.metrics.endDirection, compliant: e.compliant,
    })),
    resetIndependence: 'The receipt is a standalone sealed record; resetting the original table launcher or selecting other serve codes never rewrites it.',
  };
  if (hashHex) receipt.receiptSha256 = hashHex(receipt);
  return receipt;
}

export function receiptCanonicalText(receipt) {
  const { receiptSha256, ...withoutHash } = receipt;
  return stableStringify(withoutHash);
}

export function verifyAdoptionReceipt(receipt, hashHex) {
  if (!receipt || receipt.kind !== RECEIPT_VERSION) return false;
  const expected = receipt.receiptSha256;
  if (!expected || typeof hashHex !== 'function') return false;
  return hashHex(receiptCanonicalText(receipt)) === expected;
}
