// BotArena engine — deterministic sealed-bid delivery duels.
// Works in browser (window.BotArena) and Node (module.exports).
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BotArena = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const COST_PER_UNIT = 3;
  const START_CAPACITY = 24;
  const ORDERS_PER_DUEL = 30;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function generateOrders(seed) {
    const rng = mulberry32(hashSeed(String(seed)));
    const orders = [];
    for (let i = 0; i < ORDERS_PER_DUEL; i++) {
      const size = 1 + Math.floor(rng() * 5);            // 1..5
      const ceiling = 8 + Math.floor(rng() * 21);        // 8..28
      orders.push({ index: i, size, ceiling });
    }
    return orders;
  }
  // Bot interface: bot(state) -> integer bid or null (pass).
  // state: { order, orderIndex, ordersLeft, capacity, opponentCapacity, score, opponentScore, seat }
  const BOTS = {
    Sprint: {
      name: 'Sprint', version: '1.0', desc: 'Bids just above cost to win volume.',
      bid(s) {
        const cost = s.order.size * COST_PER_UNIT;
        const bid = cost + 1;
        return bid <= s.order.ceiling && s.capacity >= s.order.size ? bid : null;
      }
    },
    Marge: {
      name: 'Marge', version: '1.0', desc: 'Bids for margin: only plays when ceiling leaves room.',
      bid(s) {
        const cost = s.order.size * COST_PER_UNIT;
        if (s.capacity < s.order.size) return null;
        const bid = Math.min(s.order.ceiling, cost + Math.max(4, Math.round(s.order.size * 2.5)));
        return bid > cost && bid <= s.order.ceiling ? bid : null;
      }
    },
    Taktik: {
      name: 'Taktik', version: '1.0', desc: 'Adapts to remaining capacity and orders left.',
      bid(s) {
        const cost = s.order.size * COST_PER_UNIT;
        if (s.capacity < s.order.size) return null;
        const scarcity = s.capacity / Math.max(1, s.ordersLeft); // capacity per remaining order
        let markup;
        if (scarcity > 1.2) markup = 1;                        // plenty: win volume
        else if (scarcity > 0.7) markup = Math.round(s.order.size * 1.5);
        else markup = Math.round(s.order.size * 3);            // scarce: demand margin
        if (s.ordersLeft <= 3 && s.capacity >= s.order.size) markup = 1; // spend it or lose it
        const bid = cost + markup;
        return bid <= s.order.ceiling ? bid : null;
      }
    },
    'Taktik-X': {
      name: 'Taktik-X', version: '2.0', desc: 'Taktik v2: tighter late-game and ceiling-aware.',
      bid(s) {
        const cost = s.order.size * COST_PER_UNIT;
        if (s.capacity < s.order.size) return null;
        const headroom = s.order.ceiling - cost;
        if (headroom < 1) return null;
        const scarcity = s.capacity / Math.max(1, s.ordersLeft);
        let frac = scarcity > 1.2 ? 0.15 : scarcity > 0.7 ? 0.4 : 0.7;
        if (s.ordersLeft <= 4) frac = 0.1;
        if (s.score < s.opponentScore && s.ordersLeft <= 8) frac = Math.min(frac, 0.25);
        const bid = cost + Math.max(1, Math.floor(headroom * frac));
        return bid <= s.order.ceiling ? bid : null;
      }
    },
    'Zufall-fix': {
      name: 'Zufall-fix', version: '1.0', desc: 'Seeded pseudo-random bids (deterministic per seed+order).',
      bid(s) {
        const cost = s.order.size * COST_PER_UNIT;
        if (s.capacity < s.order.size) return null;
        const rng = mulberry32(hashSeed(s.seed + ':' + s.seat + ':' + s.orderIndex));
        const headroom = s.order.ceiling - cost;
        if (headroom < 1 || rng() < 0.15) return null;
        return cost + 1 + Math.floor(rng() * headroom);
      }
    }
  };

  function validBid(bid, order, capacity) {
    return Number.isInteger(bid) && bid > order.size * COST_PER_UNIT &&
      bid <= order.ceiling && capacity >= order.size;
  }

  // One leg: botA in seat 0, botB in seat 1. Seat 0 wins ties.
  function playLeg(botA, botB, seed) {
    const orders = generateOrders(seed);
    const cap = [START_CAPACITY, START_CAPACITY];
    const score = [0, 0];
    const log = [];
    orders.forEach((order, i) => {
      const bots = [botA, botB];
      const bids = bots.map((bot, seat) => {
        const raw = bot.bid({
          order, orderIndex: i, ordersLeft: ORDERS_PER_DUEL - i,
          capacity: cap[seat], opponentCapacity: cap[1 - seat],
          score: score[seat], opponentScore: score[1 - seat], seat, seed: String(seed)
        });
        return validBid(raw, order, cap[seat]) ? raw : null;
      });
      let winner = -1, reason;
      if (bids[0] === null && bids[1] === null) reason = 'both passed / invalid';
      else if (bids[1] === null) { winner = 0; reason = 'only seat 0 bid validly'; }
      else if (bids[0] === null) { winner = 1; reason = 'only seat 1 bid validly'; }
      else if (bids[0] < bids[1]) { winner = 0; reason = 'lower bid wins'; }
      else if (bids[1] < bids[0]) { winner = 1; reason = 'lower bid wins'; }
      else { winner = 0; reason = 'tie: seat priority (seat 0)'; }
      let profit = 0;
      if (winner >= 0) {
        profit = bids[winner] - order.size * COST_PER_UNIT;
        cap[winner] -= order.size;
        score[winner] += profit;
      }
      log.push({
        index: i, size: order.size, ceiling: order.ceiling,
        bids: bids.slice(), winner, reason, profit,
        capacityAfter: cap.slice(), scoreAfter: score.slice()
      });
    });
    return { seed: String(seed), bots: [botA.name, botB.name], orders: log, score: score.slice(), capacityLeft: cap.slice() };
  }

  // Full duel: same orders, seats swapped; totals decide.
  function playDuel(botA, botB, seed) {
    const leg1 = playLeg(botA, botB, seed);
    const leg2 = playLeg(botB, botA, seed);
    const totalA = leg1.score[0] + leg2.score[1];
    const totalB = leg1.score[1] + leg2.score[0];
    const result = {
      seed: String(seed), botA: botA.name, botB: botB.name,
      legs: [leg1, leg2], total: [totalA, totalB],
      winner: totalA > totalB ? botA.name : totalB > totalA ? botB.name : 'draw'
    };
    result.hash = hashLog(result);
    return result;
  }
  function hashLog(obj) {
    const s = JSON.stringify(obj, (k, v) => (k === 'hash' ? undefined : v));
    return ('0000000' + hashSeed(s).toString(16)).slice(-8);
  }

  function roundRobin(botNames, seeds) {
    const table = {};
    botNames.forEach(n => { table[n] = { name: n, wins: 0, draws: 0, losses: 0, points: 0, score: 0, duels: 0 }; });
    const duels = [];
    for (let i = 0; i < botNames.length; i++) for (let j = i + 1; j < botNames.length; j++) {
      seeds.forEach(seed => {
        const d = playDuel(BOTS[botNames[i]], BOTS[botNames[j]], seed);
        duels.push(d);
        const A = table[botNames[i]], B = table[botNames[j]];
        A.duels++; B.duels++; A.score += d.total[0]; B.score += d.total[1];
        if (d.winner === 'draw') { A.draws++; B.draws++; A.points++; B.points++; }
        else if (d.winner === botNames[i]) { A.wins++; B.losses++; A.points += 3; }
        else { B.wins++; A.losses++; B.points += 3; }
      });
    }
    const rows = Object.values(table).map(r => ({ ...r, avgScore: +(r.score / r.duels).toFixed(2) }))
      .sort((a, b) => b.points - a.points || b.avgScore - a.avgScore);
    return { rows, duels };
  }

  function compareVersions(nameX, nameY, opponents, seeds) {
    const out = { x: nameX, y: nameY, matches: [], totalX: 0, totalY: 0, changedOrders: [] };
    opponents.forEach(opp => seeds.forEach(seed => {
      const dx = playDuel(BOTS[nameX], BOTS[opp], seed);
      const dy = playDuel(BOTS[nameY], BOTS[opp], seed);
      out.totalX += dx.total[0]; out.totalY += dy.total[0];
      out.matches.push({ opponent: opp, seed: String(seed), xTotal: dx.total[0], yTotal: dy.total[0], oppVsX: dx.total[1], oppVsY: dy.total[1] });
      dx.legs.forEach((leg, li) => leg.orders.forEach((o, oi) => {
        const p = dy.legs[li].orders[oi];
        const xSeat = li === 0 ? 0 : 1;
        if (o.winner !== p.winner || o.bids[xSeat] !== p.bids[xSeat]) {
          out.changedOrders.push({ opponent: opp, seed: String(seed), leg: li + 1, order: oi + 1, xBid: o.bids[xSeat], yBid: p.bids[xSeat] });
        }
      }));
    }));
    return out;
  }

  return { COST_PER_UNIT, START_CAPACITY, ORDERS_PER_DUEL, BOTS, generateOrders, playLeg, playDuel, roundRobin, compareVersions, hashLog, validBid };
});
