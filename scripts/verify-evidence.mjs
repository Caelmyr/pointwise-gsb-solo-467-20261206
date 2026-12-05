#!/usr/bin/env node
// Independent checker for the generated records/ evidence package.
// Usage: node scripts/verify-evidence.mjs   (from the repository root)
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyAdoptionReceipt } from '../src/handover.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const R = p => join(ROOT, 'records', p);
const sha256 = buf => createHash('sha256').update(buf).digest('hex');
let failures = 0;
function check(name, condition, detail = '') {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!condition) failures += 1;
}
function json(p) { return JSON.parse(readFileSync(R(p), 'utf8')); }

if (!existsSync(R('MANIFEST.json'))) {
  console.error('records/MANIFEST.json missing — run: node scripts/build-evidence.mjs');
  process.exit(2);
}
const manifest = json('MANIFEST.json');
for (const entry of manifest.files) {
  const buf = readFileSync(join(ROOT, entry.path));
  check(`hash ${entry.path}`, sha256(buf) === entry.sha256 && buf.length === entry.bytes);
}

const copperPng = readFileSync(R('original/copper/end-ticket.png'));
const slatePng = readFileSync(R('original/slate/end-ticket.png'));
check('Copper/Slate old tickets are byte-identical', sha256(copperPng) === sha256(slatePng), sha256(copperPng).slice(0, 16));

const high = json('groove/card-high-read.json');
const low = json('groove/card-low-read.json');
const unread = json('groove/card-mid-unread.json');
check('groove high read -> 放行', high.status === 'pass' && high.stations[1].clearance === '-1/4');
check('groove low read -> 退回 with crossings', low.status === 'return'
  && low.mergedViolation.entersAtEquality.t === '1/8'
  && low.mergedViolation.exitsAtEquality.t === '3/8'
  && low.worstBias.clearance === '1/4');
check('groove unread -> 等读 with calibration range', unread.status === 'wait-read'
  && unread.calibrationRange.middleOffsetMin === '3/8'
  && unread.calibrationRange.middleOffsetMax === '7/8');
check('all three cards share the Copper (-8,+2) witness',
  [high, low, unread].every(c => c.witnessId === 'copper-arrival-witness' && c.velocityUsed.vx === -8 && c.velocityUsed.vy === 2));

const sheet = json('handover/handover-sheet.json');
const issued = sheet.issuedRoutes;
check('two issued routes compliant', issued.length === 2 && issued.every(r => r.compliant));
const rush = issued.find(r => r.routeId === 'hs-rush-n');
const soft = issued.find(r => r.routeId === 'hs-soft-direct');
check('rush route 48 clocks / 1 N touch / end (4,-4)',
  rush.metrics.endTick === 48 && rush.metrics.padCount === 1
  && rush.hits[0].pads[0] === 'N' && rush.metrics.endDirection.vx === 4 && rush.metrics.endDirection.vy === -4);
check('soft route 96 clocks / 0 touches / end (2,1)',
  soft.metrics.endTick === 96 && soft.metrics.padCount === 0 && soft.metrics.endDirection.vx === 2 && soft.metrics.endDirection.vy === 1);

const hp = json('handover/halfbeat-resume-proof.json');
check('new-route half-beat save reopened and finished', hp.reopenedStateDeepEqual && hp.equalsIssuedEvaluation);
const sp = json('original/slate/save-resume-proof-slate-halfbeat.json');
check('original Slate half-beat save resumed to identical finish', sp.equalsDirectCompleteRun && sp.touchLedgerNoMissingOrDuplicate);
const ap = json('original/ash/save-resume-proof-ash-corner-contact.json');
check('Ash corner save keeps E+N and both axes flipped once', ap.terminalContactIntact.bothAxesFlippedOnce && ap.touchLedgerNoMissingOrDuplicate);

const cert = json('groove/shift-takeover-certificate.json');
check('takeover certificate links 3 cards and unchanged upstream piece',
  cert.otherTableGrooveReads.length === 3 && cert.upstreamOriginalPiece.staysIdenticalAcrossAllThreeCards === true);

const receipt = json('handover/adoption-speed.receipt.json');
check('speed adoption receipt self-seals', verifyAdoptionReceipt(receipt, text => sha256(Buffer.from(text, 'utf8'))));
const cushionReceipt = json('handover/adoption-cushion.receipt.json');
check('cushion adoption receipt self-seals', verifyAdoptionReceipt(cushionReceipt, text => sha256(Buffer.from(text, 'utf8'))));

console.log(failures === 0 ? `\nAll evidence checks passed (${manifest.files.length} manifest files).` : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
