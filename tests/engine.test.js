const assert = require('assert');
const BA = require('../game/engine.js');
let n = 0; const ok = (c, m) => { assert(c, m); n++; console.log('ok -', m); };

// orders shape
const orders = BA.generateOrders('arena-1');
ok(orders.length === 30, '30 orders');
ok(orders.every(o => o.size >= 1 && o.size <= 5 && o.ceiling >= 8 && o.ceiling <= 28), 'size 1-5, ceiling 8-28');
ok(JSON.stringify(BA.generateOrders('arena-1')) === JSON.stringify(orders), 'order generation deterministic');

// duel determinism + hash
const d1 = BA.playDuel(BA.BOTS.Taktik, BA.BOTS.Sprint, 'arena-1');
const d2 = BA.playDuel(BA.BOTS.Taktik, BA.BOTS.Sprint, 'arena-1');
ok(JSON.stringify(d1) === JSON.stringify(d2), 'same seed+bots = identical duel log');
ok(d1.hash === BA.hashLog(d1), 'log hash verifies');
ok(d1.legs.length === 2 && d1.legs[0].bots[0] === 'Taktik' && d1.legs[1].bots[0] === 'Sprint', 'seats swapped in leg 2');

// rules invariants across many seeds/bots
for (const a of Object.values(BA.BOTS)) for (const b of Object.values(BA.BOTS)) {
  const d = BA.playDuel(a, b, 'inv-' + a.name + b.name);
  for (const leg of d.legs) {
    ok(leg.orders.length === 30, 'leg has 30 orders');
    for (const o of leg.orders) {
      o.bids.forEach(bid => ok(bid === null || (bid > o.size * 3 && bid <= o.ceiling), 'bid valid or pass'));
      ok(o.capacityAfter.every(c => c >= 0 && c <= 24), 'capacity in range');
      if (o.winner >= 0) ok(o.profit === o.bids[o.winner] - o.size * 3, 'profit = bid - cost');
    }
  }
  ok(d.total[0] === d.legs[0].score[0] + d.legs[1].score[1], 'total A sums both legs');
}

// tie goes to seat 0: identical Sprint bots, leg1 seat0 should win every contested tie
const tie = BA.playLeg(BA.BOTS.Sprint, BA.BOTS.Sprint, 'tie-seed');
ok(tie.orders.filter(o => o.bids[0] !== null && o.bids[0] === o.bids[1]).every(o => o.winner === 0), 'ties to seat 0');

// leaderboard + compare run
const board = BA.roundRobin(Object.keys(BA.BOTS), ['s1', 's2']);
ok(board.rows.length === 5 && board.rows.every(r => r.duels === 8), 'round-robin rows/duels');
const cmp = BA.compareVersions('Taktik', 'Taktik-X', ['Sprint', 'Marge', 'Zufall-fix'], ['c1', 'c2', 'c3']);
ok(cmp.matches.length === 9, 'compare 3 opponents x 3 seeds');
console.log('sample duel', d1.botA, d1.total[0], '-', d1.total[1], d1.botB, 'winner', d1.winner, 'hash', d1.hash);
console.log('board', board.rows.map(r => `${r.name}:${r.points}pts/${r.avgScore}`).join(' '));
console.log(`ALL ${n} CHECKS PASSED`);
