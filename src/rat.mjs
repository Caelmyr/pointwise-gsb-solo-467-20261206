// Exact rational arithmetic for the guide-groove clearance ledger.
// Every groove station and tolerance here is dyadic (multiples of 1/8), so
// exact fractions keep the inclusive boundary checks honest (equality passes).

function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
}

export function rat(n, d = 1) {
  if (!Number.isInteger(n) || !Number.isInteger(d) || d === 0) {
    throw new RangeError('A rational needs integer numerator and non-zero denominator.');
  }
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d);
  return Object.freeze({ n: n / g, d: d / g });
}

export const Q = {
  of: rat,
  add: (a, b) => rat(a.n * b.d + b.n * a.d, a.d * b.d),
  sub: (a, b) => rat(a.n * b.d - b.n * a.d, a.d * b.d),
  mul: (a, b) => rat(a.n * b.n, a.d * b.d),
  div: (a, b) => rat(a.n * b.d, a.d * b.n),
  neg: a => rat(-a.n, a.d),
  cmp: (a, b) => a.n * b.d - b.n * a.d,
  eq: (a, b) => a.n * b.d === b.n * a.d,
  lt: (a, b) => a.n * b.d < b.n * a.d,
  le: (a, b) => a.n * b.d <= b.n * a.d,
  gt: (a, b) => a.n * b.d > b.n * a.d,
  ge: (a, b) => a.n * b.d >= b.n * a.d,
  toNumber: a => a.n / a.d,
  str: a => (a.d === 1 ? String(a.n) : `${a.n}/${a.d}`),
  mixed: a => (a.d === 1 ? String(a.n) : `${a.n}/${a.d}`),
};
