import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { clock, launcher } from '../src/stock.mjs';
import { sample, touches, sampleCode, touchesCode } from '../src/rebound.mjs';
import { apply, read, setup } from '../src/bench.mjs';
import { ticket, nativeWidth, nativeHeight } from '../src/paper.mjs';
import { encodePng } from '../src/png.mjs';
import { Q, rat } from '../src/rat.mjs';
import {
  ISSUED_ROUTES, TRIAL_ROUTES, evaluateRoute, compareIssuedRoutes,
  enumerateCandidateCodes, setupHandover, applyHandover, readHandover,
  saveHandover, resumeHandover, buildAdoptionReceipt, verifyAdoptionReceipt,
  receiptCanonicalText, stableStringify,
} from '../src/handover.mjs';
import {
  GROOVE_SPEC, GROOVE_CARDS, copperWitnessFromRead, analyzeGrooveCards, clearanceSvg,
} from '../src/groove.mjs';
import { createHash } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const text = path => readFile(join(root, path), 'utf8');
const sha256 = s => createHash('sha256').update(s).digest('hex');
const goOriginal = id => apply(apply(setup(id), 'launch'), 'finish');

test('rat | exact dyadic arithmetic keeps inclusive boundary semantics', () => {
  assert.equal(Q.str(Q.add(rat(1, 8), rat(1, 8))), '1/4');
  assert.ok(Q.cmp(rat(1, 8), rat(1)) < 0);
  assert.ok(Q.lt(rat(1, 8), rat(1)));
  assert.ok(Q.eq(Q.sub(rat(1, 2), rat(1, 4)), rat(1, 4)));
  assert.equal(Q.str(Q.mul(rat(1, 8), rat(48))), '6');
});

test('rebound | code-based API reproduces every original launcher', () => {
  for (const id of ['copper', 'slate', 'ivory', 'ash']) {
    const code = launcher(id);
    assert.deepEqual(sampleCode(code, code.end), sample(id, code.end));
    assert.deepEqual(touchesCode(code, code.end), touches(id, code.end));
  }
});

test('handover | the two issued routes are both genuinely compliant with the tradeoff', () => {
  const [rush, soft] = compareIssuedRoutes();
  assert.equal(rush.routeId, 'hs-rush-n');
  assert.equal(rush.compliant, true);
  assert.deepEqual(rush.metrics, {
    endTick: 48, endBeat: 1, eighthSteps: 8, padCount: 1, contactMoments: 1, cornerMoments: 0,
    endPosition: { x: 6, y: 3 }, endDirection: { vx: 4, vy: -4 },
  });
  assert.deepEqual(rush.hits[0], {
    contactNo: 1, tick: 36, beat: 0.75, clockCell: 36, pads: ['N'],
    padDetails: [rush.hits[0].padDetails[0]],
    x: 5, y: 4, incoming: { vx: 4, vy: 4 }, outgoing: { vx: 4, vy: -4 },
  });
  assert.equal(soft.routeId, 'hs-soft-direct');
  assert.equal(soft.compliant, true);
  assert.equal(soft.metrics.endTick, 96);
  assert.equal(soft.metrics.padCount, 0);
  assert.deepEqual(soft.metrics.endDirection, { vx: 2, vy: 1 });
  assert.deepEqual(soft.hits, []);
  // The pair really presents the operator choice: faster clock vs fewer contacts.
  assert.ok(rush.metrics.endTick < soft.metrics.endTick);
  assert.ok(rush.metrics.padCount > soft.metrics.padCount);
  for (const route of ISSUED_ROUTES) assert.ok(evaluateRoute(route).checks.every(c => c.ok));
});

test('handover | actually-tried non-compliant routes carry computed reasons', () => {
  const ash = evaluateRoute(TRIAL_ROUTES.find(r => r.id === 'trial-ash-corner'));
  assert.equal(ash.compliant, false);
  assert.equal(ash.metrics.padCount, 2);
  assert.deepEqual(ash.metrics.endPosition, { x: 8, y: 4 });
  assert.match(ash.reasons.join(' '), /触垫量最多一/);
  const miss = evaluateRoute(TRIAL_ROUTES.find(r => r.id === 'trial-miss-dock'));
  assert.equal(miss.compliant, false);
  assert.deepEqual(miss.metrics.endPosition, { x: 5, y: 3 });
  const long = evaluateRoute(TRIAL_ROUTES.find(r => r.id === 'trial-over-two-beats'));
  assert.equal(long.compliant, false);
  assert.match(long.reasons.join(' '), /不超过两拍/);
  const two = evaluateRoute(TRIAL_ROUTES.find(r => r.id === 'trial-two-separate'));
  assert.equal(two.metrics.contactMoments, 2);
  assert.equal(two.metrics.padCount, 2);
});

test('handover | exhaustive clock-aligned search keeps the ten delivered single-pad routes', () => {
  const rows = enumerateCandidateCodes();
  const keys = new Set(rows.map(r => `${r.code.end}:${r.code.vx},${r.code.vy}`));
  for (const key of ['48:4,4', '48:4,2', '48:8,2', '48:-8,2', '48:4,-4', '96:2,1', '96:2,2']) {
    assert.ok(keys.has(key), `expected searched route ${key}`);
  }
  assert.equal(rows.length, 10);
});

test('handover | half-beat save reopens and really finishes with no lost or duplicated touch', () => {
  let state = setupHandover('hs-rush-n');
  state = applyHandover(state, 'launch');
  for (let i = 0; i < 4; i += 1) state = applyHandover(state, 'step');
  assert.equal(state.tick, 24);
  const saved = saveHandover(state);
  const opened = resumeHandover(saved);
  assert.deepEqual(opened, state);
  assert.deepEqual(readHandover(opened).hits, readHandover(state).hits);
  const done = applyHandover(opened, 'finish');
  const result = readHandover(done);
  assert.equal(result.delivered, true);
  assert.equal(result.point.tick, 48);
  assert.deepEqual([result.point.x, result.point.y], [6, 3]);
  assert.deepEqual([result.point.vx, result.point.vy], [4, -4]);
  assert.equal(result.count, 1);
  assert.equal(result.hits.length, 1);
  assert.deepEqual(result.hits[0].pads, ['N']);
  // Replaying the saved text again yields the same ledger (no accumulation).
  const again = readHandover(applyHandover(resumeHandover(saved), 'finish'));
  assert.deepEqual(again.hits, result.hits);
});

test('handover | sealed adoption receipts verify and reject tampering', () => {
  const receipt = buildAdoptionReceipt({
    sheetId: 'TEST-SHEET', routeId: 'hs-rush-n', operator: 'tester',
    adoptedAt: '2026-12-05T00:00:00.000Z', hashHex: r => sha256(receiptCanonicalText(r)),
  });
  assert.equal(verifyAdoptionReceipt(receipt, sha256), true);
  const tampered = JSON.parse(JSON.stringify(receipt));
  tampered.adoptedRoute.endRealDirection.vx = 0;
  assert.equal(verifyAdoptionReceipt(tampered, sha256), false);
  assert.throws(() => buildAdoptionReceipt({ sheetId: 'x', routeId: 'trial-ash-corner' }), /Only an issued handover route/);
  assert.throws(() => setupHandover('does-not-exist'), /Unknown handover route/);
});

test('groove | witness is the exact Copper complete-run arrival and pins (-8,+2)', () => {
  const witness = copperWitnessFromRead(read(goOriginal('copper')));
  assert.equal(witness.witnessId, 'copper-arrival-witness');
  assert.deepEqual(witness.intersection, { x: 6, y: 3 });
  assert.deepEqual(witness.velocity, { vx: -8, vy: 2 });
  assert.deepEqual(witness.upstreamContact, {
    tick: 36, pad: 'E', x: 8, y: 2.5,
    incoming: { vx: 8, vy: 2 }, outgoing: { vx: -8, vy: 2 },
  });
  assert.throws(() => copperWitnessFromRead(read(goOriginal('slate'))), /Copper arrival witness/);
});

test('groove | high real read passes with worst bias -1/4 at the middle station', () => {
  const w = copperWitnessFromRead(read(goOriginal('copper')));
  const [high, low, unread] = analyzeGrooveCards(w);
  assert.equal(high.cardId, 'G1-READ-HIGH');
  assert.equal(high.status, 'pass');
  assert.equal(high.decisionLabel, '放行');
  assert.deepEqual(high.stations.map(s => s.clearance), ['0', '-1/4', '0']);
  assert.equal(high.worstBias.side, 'negative');
  assert.equal(high.worstBias.clearance, '-1/4');
  assert.equal(high.worstBias.t, '1/4');
  assert.equal(high.worstBias.x, '4');
  assert.equal(high.worstBias.bandMargin, '1/8');
  assert.equal(high.violations.length, 0);
});

test('groove | low real read is returned with full-span crossings at t=1/8 and t=3/8', () => {
  const w = copperWitnessFromRead(read(goOriginal('copper')));
  const [, low] = analyzeGrooveCards(w);
  assert.equal(low.status, 'return');
  assert.equal(low.decisionLabel, '退回');
  assert.deepEqual(low.stations.map(s => s.clearance), ['0', '1/4', '0']);
  assert.equal(low.worstBias.side, 'positive');
  assert.equal(low.worstBias.clearance, '1/4');
  assert.equal(low.worstBias.t, '1/4');
  assert.equal(low.worstBias.x, '4');
  const m = low.mergedViolation;
  assert.ok(m.forbiddenOpenInterval.includes('(1/8, 3/8)'));
  assert.equal(m.entersAtEquality.t, '1/8');
  assert.equal(m.entersAtEquality.clockCell, '6');
  assert.equal(m.entersAtEquality.x, '5');
  assert.equal(m.entersAtEquality.yBall, '13/4');
  assert.equal(m.entersAtEquality.clearance, '1/8');
  assert.equal(m.exitsAtEquality.t, '3/8');
  assert.equal(m.exitsAtEquality.clockCell, '18');
  assert.equal(m.exitsAtEquality.x, '3');
  assert.equal(m.exitsAtEquality.yBall, '15/4');
  assert.equal(m.exitsAtEquality.clearance, '1/8');
  assert.equal(m.deepest.clearance, '1/4');
  // The violation is inside BOTH segments, not just at head/tail.
  assert.deepEqual(low.segments.map(s => s.id), ['S1', 'S2']);
  assert.equal(low.segments[0].highCrossing.t, '1/8');
  assert.equal(low.segments[1].highCrossing.t, '3/8');
});

test('groove | unread middle card waits and hands over the exact calibration range', () => {
  const w = copperWitnessFromRead(read(goOriginal('copper')));
  const [, , unread] = analyzeGrooveCards(w);
  assert.equal(unread.status, 'wait-read');
  assert.equal(unread.decisionLabel, '等读');
  assert.equal(unread.stations[1].clearance, null);
  assert.equal(unread.calibrationRange.middleOffsetMin, '3/8');
  assert.equal(unread.calibrationRange.middleOffsetMax, '7/8');
  assert.equal(unread.calibrationRange.middleYMin, '27/8');
  assert.equal(unread.calibrationRange.middleYMax, '31/8');
  // The three cards share the identical upstream witness.
  const cards = analyzeGrooveCards(w);
  assert.ok(cards.every(c => c.witnessId === 'copper-arrival-witness' && c.velocityUsed.vx === -8 && c.velocityUsed.vy === 2));
});

test('groove | svg charts expose band, stations and equality crossings', () => {
  const w = copperWitnessFromRead(read(goOriginal('copper')));
  const [high, low, unread] = analyzeGrooveCards(w);
  assert.match(clearanceSvg(high), /\[−3\/8, \+1\/8\]|容差带/);
  assert.match(clearanceSvg(low), /@t=1\/8/);
  assert.match(clearanceSvg(low), /@t=3\/8/);
  assert.match(clearanceSvg(unread), /中站待读|q∈/);
});

test('png | encoder writes a valid 12x8 RGBA PNG carrying the exact ticket pixels', () => {
  const pixels = ticket(goOriginal('copper'));
  const png = encodePng(nativeWidth, nativeHeight, pixels);
  assert.deepEqual([...png.slice(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), nativeWidth);
  assert.equal(png.readUInt32BE(20), nativeHeight);
  // Decode chunks and the filter-0 scanlines.
  let i = 8; let idat = Buffer.alloc(0);
  while (i < png.length) {
    const len = png.readUInt32BE(i);
    const type = png.toString('ascii', i + 4, i + 8);
    if (type === 'IDAT') idat = Buffer.concat([idat, png.subarray(i + 8, i + 8 + len)]);
    i += 12 + len;
  }
  const raw = inflateSync(idat);
  const stride = nativeWidth * 4;
  const decoded = Buffer.alloc(nativeWidth * nativeHeight * 4);
  for (let y = 0; y < nativeHeight; y += 1) {
    assert.equal(raw[y * (stride + 1)], 0);
    raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)).copy(decoded, y * stride);
  }
  assert.deepEqual([...decoded], [...pixels]);
});

test('evidence tree | generated records are present, hashed and internally consistent', async (t) => {
  const manifestPath = join(root, 'records', 'MANIFEST.json');
  if (!existsSync(manifestPath)) { t.skip('Run node scripts/build-evidence.mjs to generate records/.'); return; }
  const manifest = JSON.parse(await text('records/MANIFEST.json'));
  for (const entry of manifest.files) {
    const buf = await readFile(join(root, entry.path));
    assert.equal(createHash('sha256').update(buf).digest('hex'), entry.sha256, `hash mismatch ${entry.path}`);
    assert.equal(buf.length, entry.bytes, `size mismatch ${entry.path}`);
  }
  const copperPng = await readFile(join(root, 'records/original/copper/end-ticket.png'));
  const slatePng = await readFile(join(root, 'records/original/slate/end-ticket.png'));
  assert.equal(sha256(copperPng), sha256(slatePng));
  const low = JSON.parse(await text('records/groove/card-low-read.json'));
  assert.equal(low.status, 'return');
  assert.equal(low.mergedViolation.entersAtEquality.t, '1/8');
  const high = JSON.parse(await text('records/groove/card-high-read.json'));
  assert.equal(high.status, 'pass');
  const unread = JSON.parse(await text('records/groove/card-mid-unread.json'));
  assert.equal(unread.status, 'wait-read');
  const proof = JSON.parse(await text('records/handover/halfbeat-resume-proof.json'));
  assert.equal(proof.reopenedStateDeepEqual, true);
  assert.equal(proof.equalsIssuedEvaluation, true);
  const slateProof = JSON.parse(await text('records/original/slate/save-resume-proof-slate-halfbeat.json'));
  assert.equal(slateProof.equalsDirectCompleteRun, true);
  assert.equal(slateProof.touchLedgerNoMissingOrDuplicate, true);
  const ashProof = JSON.parse(await text('records/original/ash/save-resume-proof-ash-corner-contact.json'));
  assert.equal(ashProof.terminalContactIntact.bothAxesFlippedOnce, true);
  const receipt = JSON.parse(await text('records/handover/adoption-speed.receipt.json'));
  assert.equal(verifyAdoptionReceipt(receipt, sha256), true);
  const cert = JSON.parse(await text('records/groove/shift-takeover-certificate.json'));
  assert.equal(cert.otherTableGrooveReads.length, 3);
  assert.equal(cert.upstreamOriginalPiece.staysIdenticalAcrossAllThreeCards, true);
  assert.equal(cert.upstreamOriginalPiece.arrivalWitness.velocity.vx, -8);
});
