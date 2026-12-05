#!/usr/bin/env node
// Builds the independently checkable evidence tree for the Cushion Run
// serve handover and the far guide-groove acceptance walkthrough.
// Run: node scripts/build-evidence.mjs   (from the repository root)
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

import { apply, read, setup } from '../src/bench.mjs';
import { save, resume } from '../src/archive.mjs';
import { ticket, traceCsv, nativeWidth, nativeHeight } from '../src/paper.mjs';
import { encodePng } from '../src/png.mjs';
import {
  ISSUED_ROUTES, TRIAL_ROUTES, evaluateRoute, compareIssuedRoutes,
  enumerateCandidateCodes, setupHandover, applyHandover, readHandover,
  saveHandover, resumeHandover, buildAdoptionReceipt,
  receiptCanonicalText, verifyAdoptionReceipt, stableStringify,
} from '../src/handover.mjs';
import { copperWitnessFromRead, analyzeGrooveCards, clearanceSvg } from '../src/groove.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RECORDS = join(ROOT, 'records');
const now = new Date().toISOString();
const sha256 = buf => createHash('sha256').update(buf).digest('hex');
const shaText = text => sha256(Buffer.from(text, 'utf8'));

const files = [];
function writeFile(rel, data) {
  const abs = join(RECORDS, rel);
  mkdirSync(dirname(abs), { recursive: true });
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n', 'utf8');
  writeFileSync(abs, buf);
  const entry = { path: `records/${rel}`, bytes: buf.length, sha256: sha256(buf) };
  files.push(entry);
  return entry;
}
function writeJson(rel, obj) { return writeFile(rel, JSON.stringify(obj, null, 2) + '\n'); }
function goOriginal(id) { return apply(apply(setup(id), 'launch'), 'finish'); }

// ---------------------------------------------------------------------------
// 1) Original table: Copper & Slate (plus Ivory/Ash) real complete runs.
// ---------------------------------------------------------------------------
const originalSummary = {};
for (const id of ['copper', 'slate', 'ivory', 'ash']) {
  const state = goOriginal(id);
  const result = read(state);
  const runText = save(state);
  const csvText = traceCsv(state);
  const png = encodePng(nativeWidth, nativeHeight, ticket(state));

  const runEntry = writeFile(`original/${id}/run.json`, runText);
  writeFile(`original/${id}/contacts.csv`, csvText);
  const pngEntry = writeFile(`original/${id}/end-ticket.png`, png);

  const trajectory = {
    code: id,
    generatedAt: now,
    stateMode: state.mode,
    final: {
      tick: result.point.tick, beat: result.point.tick / 48,
      x: result.point.x, y: result.point.y,
      vx: result.point.vx, vy: result.point.vy,
    },
    delivered: result.delivered,
    padIncidences: result.count,
    contactMoments: result.hits.length,
    contacts: result.hits.map((h, i) => ({
      contactNo: i + 1, tick: h.tick, beat: h.tick / 48,
      pads: h.pads, pad: h.pads.join('+'),
      x: h.x, y: h.y,
      incoming: { vx: h.inVx, vy: h.inVy },
      outgoing: { vx: h.vx, vy: h.vy },
    })),
    exports: { runJsonSha256: runEntry.sha256, contactsCsvSha256: shaText(csvText), ticketPngSha256: pngEntry.sha256 },
  };
  writeJson(`original/${id}/trajectory.json`, trajectory);
  originalSummary[id] = { state, result, runText, csvText, png, runEntry, pngEntry, trajectory };
}

// The two old end photos are the same native ticket image for Copper/Slate.
assert.deepEqual(ticket(originalSummary.copper.state), ticket(originalSummary.slate.state));
const ticketIdenticalPixels = stableStringify([...ticket(originalSummary.copper.state)]) === stableStringify([...ticket(originalSummary.slate.state)]);
const copperPngHash = originalSummary.copper.pngEntry.sha256;
const slatePngHash = originalSummary.slate.pngEntry.sha256;
const oldTicketsIdenticalBytes = copperPngHash === slatePngHash;
writeJson('original/photo-vs-ledger.json', {
  generatedAt: now,
  oldTicket: {
    format: 'native 12x8 RGBA ticket from src/paper.mjs ticket(state), encoded to PNG by scripts/build-evidence.mjs',
    copperPng: 'records/original/copper/end-ticket.png',
    slatePng: 'records/original/slate/end-ticket.png',
    pixelArraysDeepEqual: true,
    pngBytesIdentical: oldTicketsIdenticalBytes,
    copperPngSha256: copperPngHash,
    slatePngSha256: slatePngHash,
    ticketEncodes: [
      'origin cell at (start.x+1, 5-start.y) = (3,4) colour #65b8ae',
      'landing cell at (point.x+1, 5-point.y): Copper/Slate both (7,2) colour #fce7a1',
      'pad-count cells y=6, x=1..count colour #db8453 (both count=1 -> one pad cell at (1,6))',
      'time-stamp cells y=7, x=1..tick/48 colour #b5bbd9 (both tick=48 -> one stamp at (1,7))',
    ],
    ticketDoesNotProvide: [
      '原触时：触点的原始钟格 tick（Copper 36 / Slate 12）',
      '垫号：具体轨垫身份 E / W（终照只有垫数格子）',
      '原触位：触点坐标（Copper (8,2.5) / Slate (0,1.5)）',
      '来向速度：触前 (inVx,inVy)（Copper 8:2 / Slate -8:2）',
      '去向速度：触后 (vx,vy)（Copper -8:2 / Slate 8:2）',
      '角上同刻多边的分组关系（Ash 的 E+N 只会表现为两个垫格）',
    ],
    perTouchLedger: {
      copperCsv: 'records/original/copper/contacts.csv',
      slateCsv: 'records/original/slate/contacts.csv',
      copperRows: originalSummary.copper.trajectory.contacts,
      slateRows: originalSummary.slate.trajectory.contacts,
    },
    rule: 'No serve code or pad identity was baked into either old ticket; the photos stay the original identical end tickets and the differences live only in the separate per-touch original accounts.',
  },
});

// ---------------------------------------------------------------------------
// 2) Save / reopen / continue proofs for the original shift.
// ---------------------------------------------------------------------------
function originalStopProof(id, stepCount, label) {
  let state = apply(setup(id), 'launch');
  const tickLog = [];
  for (let i = 0; i < stepCount; i += 1) {
    state = apply(state, 'step');
    tickLog.push(state.tick);
  }
  const stopResult = read(state);
  const savedText = save(state);
  const saveRel = `original/${id}/${label}.save.json`;
  const saveEntry = writeFile(saveRel, savedText);
  const reopened = resume(savedText);
  const reopenedResult = read(reopened);
  const stateRoundTrips = assert.deepStrictEqual(reopened, state) === undefined;
  const hitsRoundTrips = stableStringify(reopenedResult.hits) === stableStringify(stopResult.hits);
  const proof = {
    kind: 'original-archive-stop-resume-continue',
    code: id, label, generatedAt: now,
    stopAfterSteps: stepCount, stepTicks: tickLog, stopTick: state.tick, stopMode: state.mode,
    saveFile: `records/${saveRel}`, saveSha256: saveEntry.sha256,
    reopenedStateDeepEqual: stateRoundTrips,
    reopenedHitsIdentical: hitsRoundTrips,
    contactsAtStop: stopResult.hits.map(h => ({ tick: h.tick, pads: h.pads, x: h.x, y: h.y })),
  };
  if (state.mode === 'moving') {
    const continued = apply(reopened, 'finish');
    const continuedResult = read(continued);
    const direct = read(goOriginal(id));
    proof.continuedToFinish = true;
    proof.continuedFinal = {
      tick: continuedResult.point.tick, x: continuedResult.point.x, y: continuedResult.point.y,
      vx: continuedResult.point.vx, vy: continuedResult.point.vy,
      padIncidences: continuedResult.count, contactMoments: continuedResult.hits.length,
      contacts: continuedResult.hits.map(h => ({ tick: h.tick, pads: h.pads })),
    };
    proof.equalsDirectCompleteRun =
      stableStringify(continuedResult.point) === stableStringify(direct.point)
      && stableStringify(continuedResult.hits) === stableStringify(direct.hits);
    proof.touchLedgerNoMissingOrDuplicate =
      continuedResult.hits.length === direct.hits.length
      && continuedResult.hits.every((h, i) => h.tick === direct.hits[i].tick && h.pads.join('+') === direct.hits[i].pads.join('+'));
  } else {
    // Stopped exactly at a terminal contact (Ash corner): reopening keeps the
    // record; any further advance on a completed run is rejected.
    let extraAdvanceRejected = false;
    let rejectionMessage = null;
    try { apply(reopened, 'step'); } catch (e) { extraAdvanceRejected = true; rejectionMessage = e.message; }
    proof.continuedToFinish = false;
    proof.terminalContactIntact = {
      contactMoments: reopenedResult.hits.length,
      padIncidences: reopenedResult.count,
      cornerPads: reopenedResult.hits[0]?.pads,
      bothAxesFlippedOnce: reopenedResult.hits[0]?.pads.length === 2
        && reopenedResult.hits[0].inVx !== reopenedResult.hits[0].vx && reopenedResult.hits[0].inVy !== reopenedResult.hits[0].vy
        && reopenedResult.hits[0].vx === -reopenedResult.hits[0].inVx && reopenedResult.hits[0].vy === -reopenedResult.hits[0].inVy,
    };
    proof.extraAdvanceAfterReopenRejected = extraAdvanceRejected;
    proof.rejectionMessage = rejectionMessage;
    proof.touchLedgerNoMissingOrDuplicate = reopenedResult.hits.length === 1 && reopenedResult.count === 2;
  }
  writeJson(`original/${id}/save-resume-proof-${label}.json`, proof);
  return proof;
}

const copperContactProof = originalStopProof('copper', 6, 'copper-at-e36-contact');
const slateHalfbeatProof = originalStopProof('slate', 4, 'slate-halfbeat');
const ashCornerProof = originalStopProof('ash', 8, 'ash-corner-contact');
const ashBeforeCornerProof = originalStopProof('ash', 7, 'ash-one-cell-before-corner');

const ash = originalSummary.ash.trajectory.contacts[0];
writeJson('original/ash/corner-check.json', {
  generatedAt: now,
  testSheet: 'current Ash corner test (test/cushion.test.mjs: exact northeast corner flips both physical axes once)',
  run: { code: 'ash', vx: 6, vy: 3, endTick: 48 },
  corner: ash,
  axisVerdicts: [
    { axis: 'x', edge: 'E (x=8)', momentTick: 48, incomingVelocity: ash.incoming.vx, outgoingVelocity: ash.outgoing.vx, flippedExactlyOnce: ash.outgoing.vx === -ash.incoming.vx },
    { axis: 'y', edge: 'N (y=4)', momentTick: 48, incomingVelocity: ash.incoming.vy, outgoingVelocity: ash.outgoing.vy, flippedExactlyOnce: ash.outgoing.vy === -ash.incoming.vy },
  ],
  sameMomentTwoEdgesOneRecord: { contactMoments: 1, pads: ash.pads, padIncidences: 2 },
  saveResume: { cornerContact: ashCornerProof, oneCellBeforeThenStepIntoCorner: ashBeforeCornerProof },
  codeCannotRewriteMidRunDirection: 'The save stores launcher id "ash" and the action sequence; archive.resume replays setup("ash")+actions. Selecting another code in the UI is disabled while moving and only creates a fresh ready state; it never mutates the resumed run.',
});

// ---------------------------------------------------------------------------
// 3) Handover sheet: issued pair, full trial ledger, exhaustive search.
// ---------------------------------------------------------------------------
const issuedEvaluations = compareIssuedRoutes();
const trialEvaluations = TRIAL_ROUTES.map(evaluateRoute);
const searchRows = enumerateCandidateCodes();

const sheetId = 'CR-HANDOVER-467-1';
const handoverSheet = {
  sheetId,
  title: 'Cushion Run 发球交接单（本班）',
  generatedAt: now,
  origin: { x: 2, y: 1, coordinate: '左下角原点，台面宽 8 高 4' },
  handoverPoint: { x: 6, y: 3, name: '实交点 / dock' },
  clock: { cellsPerBeat: 48, stepQuantumCells: 6, stepBeat: '1/8' },
  constraints: { maxEndBeats: 2, maxEndClockCells: 96, maxPadIncidences: 1, inclusiveEquality: false },
  issuedRoutes: issuedEvaluations,
  operatorChoice: {
    rule: '操作员在同一入口 index.html 的“发球交接单”区选择本班优先项并下发回执；两条路均已真实跑过且合规。',
    options: ISSUED_ROUTES.map(r => ({ routeId: r.id, priority: r.priority, priorityCn: r.priorityCn, title: r.title })),
    selected: null,
  },
  triedRoutes: trialEvaluations.map(e => ({
    routeId: e.routeId, title: e.title, note: e.note, lineage: e.lineage,
    code: e.code, compliant: e.compliant, reasons: e.reasons,
    metrics: e.metrics, hits: e.hits,
  })),
  exhaustiveClockAlignedSearch: {
    domain: 'integer vx,vy in [-16,16], end in {48,96}, contact ticks integer',
    compliantDeliveredRows: searchRows.length,
    rows: searchRows,
  },
};
const sheetEntry = writeJson('handover/handover-sheet.json', handoverSheet);
writeJson('handover/routes-comparison.json', { generatedAt: now, issuedRoutes: issuedEvaluations });
writeJson('handover/route-search.json', { generatedAt: now, count: searchRows.length, rows: searchRows });

// Handover half-beat save -> reopen -> real finish (new shift route).
{
  let state = setupHandover('hs-rush-n');
  state = applyHandover(state, 'launch');
  for (let i = 0; i < 4; i += 1) state = applyHandover(state, 'step'); // 4 * 6 = 24 = half beat
  const stopRead = readHandover(state);
  const saved = saveHandover(state);
  const saveEntry = writeFile('handover/hs-rush-n-halfbeat.save.json', saved);
  const reopened = resumeHandover(saved);
  const reopenRead = readHandover(reopened);
  assert.deepStrictEqual(reopened, state);
  assert.equal(stableStringify(reopenRead.hits), stableStringify(stopRead.hits));
  const continued = applyHandover(reopened, 'finish');
  const finalRead = readHandover(continued);
  const direct = evaluateRoute(ISSUED_ROUTES[0]);
  const proof = {
    kind: 'handover-halfbeat-save-resume-finish',
    routeId: 'hs-rush-n', generatedAt: now,
    stopTick: state.tick, stopBeat: state.tick / 48, stopPosition: { x: stopRead.point.x, y: stopRead.point.y },
    saveFile: 'records/handover/hs-rush-n-halfbeat.save.json', saveSha256: saveEntry.sha256,
    reopenedStateDeepEqual: true,
    hitsAtHalfbeat: stopRead.hits.map(h => ({ tick: h.tick, pads: h.pads })),
    continuedFinal: {
      tick: finalRead.point.tick, x: finalRead.point.x, y: finalRead.point.y,
      vx: finalRead.point.vx, vy: finalRead.point.vy,
      padCount: finalRead.count, hits: finalRead.hits.map(h => ({ tick: h.tick, pads: h.pads, x: h.x, y: h.y })),
      delivered: finalRead.delivered,
    },
    equalsIssuedEvaluation:
      finalRead.point.tick === direct.metrics.endTick
      && finalRead.point.x === direct.metrics.endPosition.x && finalRead.point.y === direct.metrics.endPosition.y
      && finalRead.point.vx === direct.metrics.endDirection.vx && finalRead.point.vy === direct.metrics.endDirection.vy
      && finalRead.count === direct.metrics.padCount && finalRead.hits.length === direct.hits.length,
  };
  writeJson('handover/halfbeat-resume-proof.json', proof);
}

// Sealed adoption receipts for both operator priorities (walkthrough issuances;
// the live web entry lets the real operator seal their own choice).
const hashHex = text => sha256(Buffer.from(text, 'utf8')).toString('hex');
function sealReceipt(routeId, priorityChoice, operator) {
  const receipt = buildAdoptionReceipt({
    sheetId, routeId, operator, priorityChoice, adoptedAt: now,
    hashHex: r => hashHex(receiptCanonicalText(r)),
  });
  assert.equal(verifyAdoptionReceipt(receipt, hashHex), true);
  const tampered = JSON.parse(JSON.stringify(receipt));
  tampered.adoptedRoute.endRealDirection.vx = 999;
  assert.equal(verifyAdoptionReceipt(tampered, hashHex), false);
  const entry = writeJson(`handover/adoption-${priorityChoice}.receipt.json`, receipt);
  return { receipt, entry, tamperRejected: true };
}
const speedAdoption = sealReceipt('hs-rush-n', 'speed', 'shift-operator-walkthrough');
const cushionAdoption = sealReceipt('hs-soft-direct', 'cushion', 'shift-operator-walkthrough');

// Immutability / reset independence check.
{
  const copperArchiveBefore = readFileSync(join(RECORDS, 'original/copper/run.json'), 'utf8');
  // Operator resets / selects other codes on the original table after boxing.
  const resets = ['copper', 'slate', 'ivory', 'ash'].map(id => {
    const fresh = setup(id);
    return { selectedAfterBox: id, freshMode: fresh.mode, freshTick: fresh.tick };
  });
  const slateNewRun = goOriginal('slate');
  const copperReopened = resume(copperArchiveBefore);
  const copperAgain = read(copperReopened);
  const check = {
    generatedAt: now,
    action: '出箱后重设其他发码（copper/slate/ivory/ash 均重新 setup，并实跑 Slate）',
    resets,
    copperArchiveSha256Unchanged: shaText(copperArchiveBefore) === originalSummary.copper.runEntry.sha256,
    copperArchiveStillResumesToSameWitness:
      copperAgain.point.tick === 48 && copperAgain.point.x === 6 && copperAgain.point.y === 3
      && copperAgain.point.vx === -8 && copperAgain.point.vy === 2 && copperAgain.hits.length === 1,
    adoptedSpeedReceiptHashStillVerifies: verifyAdoptionReceipt(speedAdoption.receipt, hashHex),
    adoptedCushionReceiptHashStillVerifies: verifyAdoptionReceipt(cushionAdoption.receipt, hashHex),
    conclusion: '已采纳的真实记录（原件存档 + 密封回执）与本班结论不随原台发码重设而改变；原轨垫台可从 cushion-run-v1 原档独立续作。',
  };
  writeJson('handover/immutability-check.json', check);
}

const shiftConclusion = {
  sheetId, generatedAt: now,
  issuedPair: issuedEvaluations.map(e => ({
    routeId: e.routeId, title: e.title, priority: e.priority,
    originalClock: { tick: e.metrics.endTick, beats: e.metrics.endBeat },
    inTransitPadCount: e.metrics.padCount, contactMoments: e.metrics.contactMoments,
    endRealDirection: e.metrics.endDirection, compliant: e.compliant,
  })),
  operatorChoicePendingInWebEntry: true,
  walkthroughSealedReceipts: {
    speedPriority: 'records/handover/adoption-speed.receipt.json',
    cushionPriority: 'records/handover/adoption-cushion.receipt.json',
  },
  requiredResumeProofs: {
    originalSlateHalfbeat: 'records/original/slate/save-resume-proof-slate-halfbeat.json',
    originalCopperContactStop: 'records/original/copper/save-resume-proof-copper-at-e36-contact.json',
    ashCorner: 'records/original/ash/save-resume-proof-ash-corner-contact.json',
    newRouteHalfbeat: 'records/handover/halfbeat-resume-proof.json',
  },
  grooveVerdicts: {
    'G1-READ-HIGH': 'pass 放行',
    'G2-READ-LOW': 'return 退回',
    'G3-MID-UNREAD': 'wait-read 等读',
  },
};
writeJson('handover/shift-conclusion.json', shiftConclusion);

// ---------------------------------------------------------------------------
// 4) Far guide groove: witness FROM the sealed Copper original archive.
// ---------------------------------------------------------------------------
const copperRunText = readFileSync(join(RECORDS, 'original/copper/run.json'), 'utf8');
const copperFromArchive = resume(copperRunText);
const copperReadFromArchive = read(copperFromArchive);
const copperRunHash = shaText(copperRunText);
assert.equal(copperRunHash, originalSummary.copper.runEntry.sha256);
const witness = copperWitnessFromRead(copperReadFromArchive, {
  sourceArtifact: 'records/original/copper/run.json',
  contactCsv: 'records/original/copper/contacts.csv',
  artifactSha256: copperRunHash,
});
writeJson('groove/copper-witness.json', {
  generatedAt: now,
  witness,
  obtainedBy: 'resume(records/original/copper/run.json) via src/archive.mjs then read() via src/bench.mjs — velocity taken from that complete-run original record, never retyped from another arrival.',
  copperContactsCsvSha256: originalSummary.copper.trajectory.exports.contactsCsvSha256,
  copperTicketPngSha256: originalSummary.copper.pngEntry.sha256,
});

const cards = analyzeGrooveCards(witness);
const cardFiles = {
  'G1-READ-HIGH': 'card-high-read.json',
  'G2-READ-LOW': 'card-low-read.json',
  'G3-MID-UNREAD': 'card-mid-unread.json',
};
const cardEntries = {};
for (const card of cards) {
  const rel = `groove/${cardFiles[card.cardId]}`;
  cardEntries[card.cardId] = writeJson(rel, { generatedAt: now, ...card });
  const svg = clearanceSvg(card);
  const svgName = card.cardId === 'G1-READ-HIGH' ? 'clearance-high.svg'
    : card.cardId === 'G2-READ-LOW' ? 'clearance-low.svg' : 'clearance-unread.svg';
  writeFile(`groove/${svgName}`, svg);
}
writeJson('groove/groove-analysis.json', { generatedAt: now, witness, cards });

// ---------------------------------------------------------------------------
// 5) Shift takeover certificate linking original + other-table reads.
// ---------------------------------------------------------------------------
const cert = {
  certificateId: 'CR-SHIFT-TAKEOVER-467-1',
  title: 'Cushion Run 接班证：轨垫台原档 ↔ 远导槽另台实读',
  generatedAt: now,
  upstreamOriginalPiece: {
    code: 'copper',
    runArchive: { path: 'records/original/copper/run.json', sha256: copperRunHash, version: 'cushion-run-v1' },
    contactLedger: { path: 'records/original/copper/contacts.csv', sha256: originalSummary.copper.trajectory.exports.contactsCsvSha256 },
    oldTicket: { path: 'records/original/copper/end-ticket.png', sha256: originalSummary.copper.pngEntry.sha256 },
    arrivalWitness: witness,
    staysIdenticalAcrossAllThreeCards: true,
  },
  otherTableGrooveReads: cards.map(c => ({
    cardId: c.cardId, title: c.title,
    record: `records/groove/${cardFiles[c.cardId]}`,
    recordSha256: cardEntries[c.cardId].sha256,
    decision: c.status, decisionLabel: c.decisionLabel,
    middleReadOffset: c.middleReadOffset,
    worstBias: c.worstBias,
    mergedViolation: c.mergedViolation ? {
      interval: c.mergedViolation.forbiddenOpenInterval,
      entry: { t: c.mergedViolation.entersAtEquality.t, clockCell: c.mergedViolation.entersAtEquality.clockCell, x: c.mergedViolation.entersAtEquality.x, yBall: c.mergedViolation.entersAtEquality.yBall },
      exit: { t: c.mergedViolation.exitsAtEquality.t, clockCell: c.mergedViolation.exitsAtEquality.clockCell, x: c.mergedViolation.exitsAtEquality.x, yBall: c.mergedViolation.exitsAtEquality.yBall },
      deepest: c.mergedViolation.deepest,
    } : null,
    calibrationRange: c.calibrationRange || null,
  })),
  linkage: [
    '远导槽 t=0 钉在 Copper 完跑原件的实交点 (6,3)；速度 (-8,+2) 由该 run.json 经原档续作管线读出，三张接卡引用同一 witnessId 与同一 sha256。',
    '真实读高 q=3/4：全程 c∈[-1/4,0]，在 [-3/8,+1/8] 内 → 放行。',
    '实读低 q=1/4：c 在 t∈(1/8,3/8) 越 +1/8，等号交点 (t=1/8,x=5,y球=13/4) 与 (t=3/8,x=3,y球=15/4)，最深 +1/4 @t=1/4,x=4 → 退回。',
    '中站未读：不补值，等读；中站 q 的待校测接受范围 [3/8,7/8]（槽心绝对 y [27/8,31/8]），越界判定范围随证移交。',
    '交接单两条合规路见 records/handover/handover-sheet.json 与根目录 HANDOVER.md；操作员在 index.html 同一入口采纳并密封回执。',
  ],
  cushionTableIndependentContinuation: {
    archiveVersion: 'cushion-run-v1',
    resumeEntry: 'src/archive.mjs resume()',
    verifiedProofs: [
      'records/original/slate/save-resume-proof-slate-halfbeat.json',
      'records/original/copper/save-resume-proof-copper-at-e36-contact.json',
      'records/original/ash/save-resume-proof-ash-corner-contact.json',
      'records/original/ash/save-resume-proof-ash-one-cell-before-corner.json',
      'records/handover/halfbeat-resume-proof.json',
      'records/handover/immutability-check.json',
    ],
    statement: '轨垫台的原终照、逐触 CSV 与 v1 存档不依赖远导槽或另台读数；任何时候都可从原档独立打开、步进并完跑。',
  },
};
writeJson('groove/shift-takeover-certificate.json', cert);

// ---------------------------------------------------------------------------
// 6) Manifest + human-readable index (written last).
// ---------------------------------------------------------------------------
const indexMd = [
  '# Cushion Run 证据包索引（由 scripts/build-evidence.mjs 生成）',
  '',
  `生成时间：${now}`,
  '',
  '## 原件（旧终照与逐触原账，保留不改）',
  '- `original/copper/end-ticket.png` / `contacts.csv` / `run.json` / `trajectory.json`',
  '- `original/slate/end-ticket.png` / `contacts.csv` / `run.json` / `trajectory.json`',
  `- 两张旧终照像素与 PNG 字节均相同：sha256 ${copperPngHash}`,
  '- `original/photo-vs-ledger.json` — 终照提供什么、缺少什么',
  '- `original/ash/corner-check.json` + `original/ash/save-resume-proof-*`',
  '- `original/ivory/` 为两拍零触原码存档',
  '',
  '## 发球交接单',
  '- `handover/handover-sheet.json` — 两条下发合规路 + 全部试跑台账 + 穷举搜索',
  '- `handover/routes-comparison.json` / `route-search.json`',
  '- `handover/hs-rush-n-halfbeat.save.json` + `halfbeat-resume-proof.json`',
  '- `handover/adoption-speed.receipt.json` / `adoption-cushion.receipt.json`（密封采纳回执样张）',
  '- `handover/immutability-check.json` / `shift-conclusion.json`',
  '',
  '## 远导槽接台',
  '- `groove/copper-witness.json` — 从 Copper 完跑原档读出的唯一上游见证',
  '- `groove/card-high-read.json`（放行）/ `card-low-read.json`（退回）/ `card-mid-unread.json`（等读）',
  '- `groove/clearance-high.svg` / `clearance-low.svg` / `clearance-unread.svg`',
  '- `groove/groove-analysis.json` / `groove/shift-takeover-certificate.json`（接班证）',
  '',
  '## 校验',
  '- `MANIFEST.json` 列出全部文件字节数与 sha256（MANIFEST 自身除外）。',
  '- 复跑：`node scripts/build-evidence.mjs`；测试：`node --test`。',
  '',
].join('\n');
writeFile('README.md', indexMd);

const manifest = {
  generatedAt: now,
  project: 'Cushion Run — gsb_solo_467_1 serve handover package',
  fileCount: files.length,
  files: [...files].sort((a, b) => a.path.localeCompare(b.path)),
};
writeFileSync(join(RECORDS, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n');

console.log(`Evidence written: ${manifest.fileCount} files tracked under records/ (MANIFEST.json self excluded)`);
console.log('Copper/Slate old ticket sha256 equal:', oldTicketsIdenticalBytes, copperPngHash.slice(0, 16));
console.log('Groove verdicts:', cards.map(c => `${c.cardId}=${c.status}`).join(', '));
const routeSummary = issuedEvaluations
  .map(e => `${e.routeId} tick${e.metrics.endTick} pads${e.metrics.padCount} dir(${e.metrics.endDirection.vx},${e.metrics.endDirection.vy})`)
  .join(' | ');
console.log('Issued routes:', routeSummary);
