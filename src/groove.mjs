// Far guide groove (远导槽) acceptance analysis.
//
// The groove clock t=0 is the real Copper arrival intersection (6,3).
// Its x-station timing and the puck's continuing line are taken from the
// Copper complete-run original record's terminal real velocity (-8,+2)
// (position units per beat; one beat = 48 original clock cells).
// The measured groove y-centres are independent other-table readings:
//   stations t = 0, 1/4, 1/2 with y-offset 0, q, 1 (q = 3/4 high, 1/4 low,
//   or null when the middle station was not read).
// Clearance at the same x station is the signed real y difference
//   c(t) = y_ball(t) - y_groove(t),  allowed inclusive band [-3/8, +1/8].

import { clock } from './stock.mjs';
import { Q, rat } from './rat.mjs';

export const GROOVE_SPEC = Object.freeze({
  sheet: 'cushion-far-groove-v1',
  tHead: rat(0),
  tMid: rat(1, 4),
  tTail: rat(1, 2),
  headOffset: rat(0),
  tailOffset: rat(1),
  bandLow: rat(-3, 8),
  bandHigh: rat(1, 8),
  clockCellsPerBeat: clock,
  // Middle offset q that keeps every point of the piecewise line in band.
  calibrationMin: rat(3, 8),
  calibrationMax: rat(7, 8),
});

export const GROOVE_CARDS = Object.freeze([
  { cardId: 'G1-READ-HIGH', key: 'high-read', title: '接卡一 · 真实读高', q: rat(3, 4), expected: 'pass' },
  { cardId: 'G2-READ-LOW', key: 'low-read', title: '接卡二 · 实读低', q: rat(1, 4), expected: 'return' },
  { cardId: 'G3-MID-UNREAD', key: 'mid-unread', title: '接卡三 · 中站未读', q: null, expected: 'wait-read' },
]);

const fs = q => (q === null || q === undefined ? null : Q.str(q));
const ns = q => (q === null || q === undefined ? null : Q.toNumber(q));
const absRat = c => rat(Math.abs(c.n), c.d);
function parseFraction(str) {
  const [n, d = 1] = String(str).split('/').map(Number);
  return rat(n, d);
}

// Build the immutable upstream witness from a real Copper completed read().
export function copperWitnessFromRead(result, meta = {}) {
  const p = result.point;
  const hit = result.hits[0];
  const ok = p.tick === 48 && p.x === 6 && p.y === 3 && p.vx === -8 && p.vy === 2
    && result.hits.length === 1 && hit.tick === 36 && hit.pads.join('+') === 'E'
    && hit.x === 8 && hit.y === 2.5 && hit.inVx === 8 && hit.inVy === 2
    && hit.vx === -8 && hit.vy === 2;
  if (!ok) throw new RangeError('Copper arrival witness does not match the fully correct original run.');
  return Object.freeze({
    witnessId: 'copper-arrival-witness',
    sourceCode: 'copper',
    sourceArtifact: meta.sourceArtifact || 'records/original/copper/run.json',
    contactCsv: meta.contactCsv || 'records/original/copper/contacts.csv',
    originalTick: 48,
    beat: 1,
    intersection: { x: 6, y: 3 },
    // Terminal real direction at the intersection — the only velocity the
    // groove may use. It is the post-E-rebound vector from the end CSV row.
    velocity: { vx: p.vx, vy: p.vy },
    upstreamContact: {
      tick: 36, pad: 'E', x: 8, y: 2.5,
      incoming: { vx: hit.inVx, vy: hit.inVy },
      outgoing: { vx: hit.vx, vy: hit.vy },
    },
    artifactSha256: meta.artifactSha256 || null,
  });
}

function pointAt(witness, t, grooveOffset) {
  const x = Q.add(rat(witness.intersection.x), Q.mul(rat(witness.velocity.vx), t));
  const yBall = Q.add(rat(witness.intersection.y), Q.mul(rat(witness.velocity.vy), t));
  const yGroove = grooveOffset === null ? null : Q.add(rat(witness.intersection.y), grooveOffset);
  const clearance = grooveOffset === null ? null : Q.sub(yBall, yGroove);
  return {
    t: fs(t), tNumber: ns(t), clockCell: Q.str(Q.mul(t, rat(clock))),
    absoluteClockTick: String(48 + Q.toNumber(Q.mul(t, rat(clock)))),
    x: fs(x), xNumber: ns(x),
    yBall: fs(yBall), yBallNumber: ns(yBall),
    yGroove: yGroove === null ? null : fs(yGroove), yGrooveNumber: ns(yGroove),
    grooveOffset: fs(grooveOffset),
    clearance: clearance === null ? null : fs(clearance),
    clearanceNumber: ns(clearance),
  };
}

// Piecewise-linear groove offset through the three stations.
function offsetAt(t, q) {
  const { tHead, tMid, tTail, headOffset, tailOffset } = GROOVE_SPEC;
  if (Q.le(t, tMid)) {
    const k = Q.div(Q.sub(t, tHead), Q.sub(tMid, tHead));
    return Q.add(headOffset, Q.mul(Q.sub(q, headOffset), k));
  }
  const k = Q.div(Q.sub(t, tMid), Q.sub(tTail, tMid));
  return Q.add(q, Q.mul(Q.sub(tailOffset, q), k));
}

function crossing(tA, tB, cA, cB, boundary) {
  if (Q.eq(cA, boundary)) return { t: tA, c: boundary };
  if (Q.eq(cB, boundary)) return { t: tB, c: boundary };
  const dc = Q.sub(cB, cA);
  if (Q.eq(dc, rat(0))) return null;
  const k = Q.div(Q.sub(boundary, cA), dc);
  const t = Q.add(tA, Q.mul(Q.sub(tB, tA), k));
  if (Q.lt(t, tA) || Q.gt(t, tB)) return null;
  return { t, c: boundary };
}

function pointForClearance(witness, t, c) {
  const off = Q.sub(Q.mul(rat(witness.velocity.vy), t), c); // c = vy*t - offset
  return pointAt(witness, t, off);
}

function analyzeReadCard(witness, card) {
  const { q } = card;
  const spec = GROOVE_SPEC;
  const base = {
    cardId: card.cardId, title: card.title, key: card.key,
    middleReadOffset: fs(q),
    middleReadY: q === null ? null : fs(Q.add(rat(witness.intersection.y), q)),
    witnessId: witness.witnessId, witnessArtifact: witness.sourceArtifact,
    artifactSha256: witness.artifactSha256,
    velocityUsed: { ...witness.velocity },
    xDirectionRule: 'x(t) = 6 + vx*t = 6 - 8t：自实交点沿原 x 负向，每单位时间 8 个原位置单位',
    yBallRule: 'y_ball(t) = 3 + vy*t = 3 + 2t：沿原 y 正向，每单位时间 2 个原位置单位',
    band: { low: fs(spec.bandLow), high: fs(spec.bandHigh), inclusive: true },
  };

  if (q === null) {
    const head = pointAt(witness, spec.tHead, spec.headOffset);
    const tail = pointAt(witness, spec.tTail, spec.tailOffset);
    const mid = pointAt(witness, spec.tMid, null);
    return {
      ...base,
      status: 'wait-read',
      decisionLabel: '等读',
      decisionReason: '中站 (t=1/4, x=4) 槽心未读，三段折线缺中间控制点；不得以头尾直线（q=1/2）冒充实读，接卡挂起待校测。',
      stations: [head, mid, tail],
      calibrationRange: {
        middleOffsetMin: fs(spec.calibrationMin), middleOffsetMax: fs(spec.calibrationMax),
        middleYMin: fs(Q.add(rat(witness.intersection.y), spec.calibrationMin)),
        middleYMax: fs(Q.add(rat(witness.intersection.y), spec.calibrationMax)),
        derivation: '中站有号差 c(1/4)=1/2-q；两段折线的差均在端点间线性，故全程入带当且仅当 -3/8 <= 1/2-q <= +1/8，即 3/8 <= q <= 7/8（两端等号放行）。',
      },
      worstBias: null, violations: [], segments: [], mergedViolation: null,
    };
  }

  const stationTimes = [spec.tHead, spec.tMid, spec.tTail];
  const stationOffsets = [spec.headOffset, q, spec.tailOffset];
  const stations = stationTimes.map((t, i) => pointAt(witness, t, stationOffsets[i]));
  const stationC = stationTimes.map((t, i) => Q.sub(Q.mul(rat(witness.velocity.vy), t), stationOffsets[i]));

  const segmentDefs = [
    { id: 'S1', name: '头站 0 → 中站 1/4（x: 6 → 4）', tA: spec.tHead, tB: spec.tMid, cA: stationC[0], cB: stationC[1] },
    { id: 'S2', name: '中站 1/4 → 尾站 1/2（x: 4 → 2）', tA: spec.tMid, tB: spec.tTail, cA: stationC[1], cB: stationC[2] },
  ];

  const segments = [];
  const violations = [];
  for (const seg of segmentDefs) {
    const hiCross = crossing(seg.tA, seg.tB, seg.cA, seg.cB, spec.bandHigh);
    const loCross = crossing(seg.tA, seg.tB, seg.cA, seg.cB, spec.bandLow);
    const excursions = [];
    if (Q.gt(seg.cB, spec.bandHigh)) {
      const entryT = Q.gt(seg.cA, spec.bandHigh) ? seg.tA : hiCross?.t;
      excursions.push({
        side: 'positive', boundary: '+1/8',
        from: entryT === undefined ? null : pointForClearance(witness, entryT, spec.bandHigh),
        to: pointForClearance(witness, seg.tB, seg.cB),
        openInterval: `t ∈ (${fs(entryT)}, ${fs(seg.tB)}]`,
      });
    } else if (Q.gt(seg.cA, spec.bandHigh)) {
      excursions.push({
        side: 'positive', boundary: '+1/8',
        from: pointForClearance(witness, seg.tA, seg.cA),
        to: hiCross ? pointForClearance(witness, hiCross.t, spec.bandHigh) : null,
        openInterval: `t ∈ [${fs(seg.tA)}, ${hiCross ? fs(hiCross.t) : fs(seg.tB)})`,
      });
    }
    if (Q.lt(seg.cB, spec.bandLow)) {
      const entryT = Q.lt(seg.cA, spec.bandLow) ? seg.tA : loCross?.t;
      excursions.push({
        side: 'negative', boundary: '-3/8',
        from: entryT === undefined ? null : pointForClearance(witness, entryT, spec.bandLow),
        to: pointForClearance(witness, seg.tB, seg.cB),
        openInterval: `t ∈ (${fs(entryT)}, ${fs(seg.tB)}]`,
      });
    } else if (Q.lt(seg.cA, spec.bandLow)) {
      excursions.push({
        side: 'negative', boundary: '-3/8',
        from: pointForClearance(witness, seg.tA, seg.cA),
        to: loCross ? pointForClearance(witness, loCross.t, spec.bandLow) : null,
        openInterval: `t ∈ [${fs(seg.tA)}, ${loCross ? fs(loCross.t) : fs(seg.tB)})`,
      });
    }
    segments.push({
      id: seg.id, name: seg.name,
      tRange: [fs(seg.tA), fs(seg.tB)],
      clockCellRange: [fs(Q.mul(seg.tA, rat(clock))), fs(Q.mul(seg.tB, rat(clock)))],
      clearanceStart: fs(seg.cA), clearanceEnd: fs(seg.cB),
      highCrossing: hiCross ? { t: fs(hiCross.t), clockCell: fs(Q.mul(hiCross.t, rat(clock))), point: pointForClearance(witness, hiCross.t, spec.bandHigh) } : null,
      lowCrossing: loCross ? { t: fs(loCross.t), clockCell: fs(Q.mul(loCross.t, rat(clock))), point: pointForClearance(witness, loCross.t, spec.bandLow) } : null,
      excursions,
    });
    for (const v of excursions) violations.push({ segment: seg.id, segmentName: seg.name, ...v });
  }

  // c is linear on each segment -> the global extremum is at a station.
  let worstIndex = 0;
  stationC.forEach((c, i) => { if (Q.gt(absRat(c), absRat(stationC[worstIndex]))) worstIndex = i; });
  const worstC = stationC[worstIndex];
  const worstPoint = stations[worstIndex];
  const worstSide = Q.gt(worstC, rat(0)) ? 'positive' : Q.lt(worstC, rat(0)) ? 'negative' : 'zero';
  const outOfBand = violations.length > 0;
  const status = outOfBand ? 'return' : 'pass';

  let mergedViolation = null;
  if (outOfBand && violations.some(v => v.side === 'positive') && segments.length === 2) {
    const s1 = segments[0].excursions.find(v => v.side === 'positive');
    const s2 = segments[1].excursions.find(v => v.side === 'positive');
    if (s1 && s2 && s1.from && s2.to) {
      mergedViolation = {
        side: 'positive', boundary: '+1/8',
        segmentChain: ['S1', 'S2'],
        segmentNames: segmentDefs.map(s => s.name),
        entersAtEquality: s1.from,
        exitsAtEquality: s2.to,
        forbiddenOpenInterval: `t ∈ (${s1.from.t}, ${s2.to.t}) 拍；导槽原钟格 ${s1.from.clockCell} → ${s2.to.clockCell}（自 Copper 完跑 tick 48 的实交点起算；接续上游原钟为 tick ${s1.from.absoluteClockTick} → ${s2.to.absoluteClockTick}）`,
        deepest: {
          t: stations[1].t, clockCell: stations[1].clockCell, x: stations[1].x,
          yBall: stations[1].yBall, yGroove: stations[1].yGroove, clearance: stations[1].clearance,
          note: `中站实读 q=${fs(q)}（槽心 y=${stations[1].yGroove}），球线 y=${stations[1].yBall}，有号差 ${stations[1].clearance}`,
        },
      };
    }
  }

  return {
    ...base,
    status,
    decisionLabel: status === 'pass' ? '放行' : '退回',
    decisionReason: status === 'pass'
      ? `连续全程（含两段直线内部）最偏点在 ${worstPoint.t} 站（x=${worstPoint.x}）：c=${fs(worstC)}，位于容差带 [${fs(spec.bandLow)}, ${fs(spec.bandHigh)}] 内，碰等号规则不触发越界。`
      : `连续全程出现越带：最偏为 ${worstSide === 'positive' ? '正侧（球高于槽心）' : '负侧（球低于槽心）'} c=${fs(worstC)} @ t=${worstPoint.t}（x=${worstPoint.x}）；越界不只在头尾，而贯穿 S1/S2 两段直线内部，等号交点与区间见下方越界框。`,
    stations, segments, violations, mergedViolation,
    worstBias: {
      side: worstSide,
      sideLabel: worstSide === 'positive' ? '正侧最偏：y球 − y槽 为正（球在槽心上方 / 槽读低）' : '负侧最偏：y球 − y槽 为负（球在槽心下方 / 槽读高）',
      clearance: fs(worstC), clearanceNumber: Q.toNumber(worstC),
      t: worstPoint.t, clockCell: worstPoint.clockCell, x: worstPoint.x,
      yBall: worstPoint.yBall, yGroove: worstPoint.yGroove,
      withinBand: !outOfBand,
      bandMargin: worstSide === 'negative'
        ? fs(Q.sub(worstC, spec.bandLow))
        : fs(Q.sub(spec.bandHigh, worstC)),
    },
  };
}

export function analyzeGrooveCards(witness) {
  return GROOVE_CARDS.map(card => analyzeReadCard(witness, card));
}

// Compact SVG clearance chart shared by the web entry and the evidence files.
export function clearanceSvg(card, { width = 760, height = 320 } = {}) {
  const padL = 60, padR = 18, padT = 34, padB = 44;
  const w = width - padL - padR, h = height - padT - padB;
  const cMin = -0.42, cMax = 0.20;
  const X = t => padL + (Q.toNumber(t) / 0.5) * w;
  const Y = c => padT + ((cMax - c) / (cMax - cMin)) * h;
  const bandY1 = Y(1 / 8), bandY2 = Y(-3 / 8);
  const gridValues = [-3 / 8, -1 / 4, -1 / 8, 0, 1 / 8];
  const grid = gridValues.map(c => {
    const y = Y(c);
    const label = c === 0 ? '0' : (c === -3 / 8 ? '-3/8' : c === -1 / 4 ? '-1/4' : c === -1 / 8 ? '-1/8' : '+1/8');
    return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="#3d6270" stroke-width="1"/>` +
      `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#b5ccd0" font-family="monospace">${label}</text>`;
  }).join('');
  const stationTs = [rat(0), rat(1, 4), rat(1, 2)];
  const stationMarks = stationTs.map(t => {
    const x = X(t);
    const s = card.stations.find(st => st.t === Q.str(t));
    let mark;
    if (s && s.clearance !== null) {
      const bad = card.status === 'return' && s.clearanceNumber > 1 / 8;
      mark = `<circle cx="${x}" cy="${Y(s.clearanceNumber)}" r="5" fill="${bad ? '#ff7a6b' : '#8ff8de'}" stroke="#182d38" stroke-width="1.5"/>`;
    } else {
      // Unread middle: show the calibration band span at that x station.
      mark = `<line x1="${x}" y1="${Y(1 / 8)}" x2="${x}" y2="${Y(-3 / 8)}" stroke="#f0c882" stroke-width="3" stroke-dasharray="5 3"/>` +
        `<rect x="${x - 7}" y="${Y(0) - 7}" width="14" height="14" rx="2" fill="none" stroke="#f0c882" stroke-width="2" transform="rotate(45 ${x} ${Y(0)})"/>` +
        `<text x="${x + 12}" y="${Y(-3 / 8) + 14}" font-size="11" fill="#f0c882" font-family="monospace">中站未读 · 待校 q∈[3/8,7/8]</text>`;
    }
    return `<line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + h}" stroke="#2c4d59" stroke-width="1" stroke-dasharray="4 4"/>` +
      `<text x="${x}" y="${height - 22}" text-anchor="middle" font-size="11" fill="#b5ccd0" font-family="monospace">t=${Q.str(t)} 拍</text>` +
      `<text x="${x}" y="${height - 8}" text-anchor="middle" font-size="10.5" fill="#8fa9b0" font-family="monospace">${s ? `钟格${s.clockCell} · x=${s.x}` : ''}</text>${mark}`;
  }).join('');
  const polyPts = card.status === 'wait-read' ? '' : card.stations
    .filter(s => s.clearance !== null)
    .map(s => `${X(parseFraction(s.t))},${Y(s.clearanceNumber)}`).join(' ');
  const crossings = (card.segments || []).flatMap(seg => [seg.highCrossing, seg.lowCrossing])
    .filter(Boolean).map(cr => {
      const t = parseFraction(cr.t);
      const c = parseFraction(cr.point.clearance);
      const y = Y(Q.toNumber(c));
      const label = cr.point.clearance === '1/8' ? '+1/8 等号' : '-3/8 等号';
      return `<circle cx="${X(t)}" cy="${y}" r="4" fill="#f0c882" stroke="#182d38" stroke-width="1"/>` +
        `<text x="${X(t) + 7}" y="${y - 7}" font-size="10.5" fill="#f0c882" font-family="monospace">${label} @t=${cr.t}（格${cr.clockCell}）</text>`;
    }).join('');
  const statusColor = card.status === 'pass' ? '#8ff8de' : card.status === 'return' ? '#ff7a6b' : '#f0c882';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${card.title} clearance chart">
<rect width="${width}" height="${height}" fill="#1e333d" rx="8"/>
<rect x="${padL}" y="${bandY1.toFixed(1)}" width="${w}" height="${(bandY2 - bandY1).toFixed(1)}" fill="#2f6b57" opacity="0.4"/>
<line x1="${padL}" y1="${Y(1 / 8)}" x2="${width - padR}" y2="${Y(1 / 8)}" stroke="#8ff8de" stroke-width="1.3"/>
<line x1="${padL}" y1="${Y(-3 / 8)}" x2="${width - padR}" y2="${Y(-3 / 8)}" stroke="#8ff8de" stroke-width="1.3"/>
${grid}
${stationMarks}
${polyPts ? `<polyline points="${polyPts}" fill="none" stroke="${statusColor}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
${crossings}
<text x="${padL}" y="18" font-size="13.5" font-weight="700" fill="#f2f5e7">${card.title}｜c = y球 − y槽，容差带 [−3/8, +1/8]（碰等号可）｜判定：${card.decisionLabel}</text>
<text x="${padL}" y="32" font-size="11" fill="#b5ccd0" font-family="monospace">上游同一 Copper 见证：(6,3) v=(-8,+2)；t 为导槽原时（拍），钟格 = t×48</text>
</svg>`;
}
