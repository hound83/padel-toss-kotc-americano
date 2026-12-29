/* Rules shared by the organizer and the score-entry API. Team indices stay
   stable across substitutions. Each fixture keeps its original four names. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.Tournament = factory();
})(globalThis, function () {
  'use strict';
  function shuffled(list, random = Math.random) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  function draw(players, method, previous = [], locked = []) {
    const fixed = new Set(locked.flatMap((i) => previous[i]));
    const free = players.filter((p) => !fixed.has(p.name));
    let pairs = [];
    if (method === 'groups') {
      const a = free.filter((p) => p.group === 0),
        b = shuffled(free.filter((p) => p.group === 1));
      if (a.length !== b.length) throw Error('groups');
      pairs = a.map((p, i) => [p.name, b[i].name]);
    } else {
      const order = method === 'random' ? shuffled(free) : free.slice();
      if (method === 'rating') order.sort((a, b) => a.rating - b.rating);
      while (order.length >= 2)
        pairs.push([order.shift().name, (method === 'rating' ? order.pop() : order.shift()).name]);
    }
    return Array.from({ length: players.length / 2 }, (_, i) =>
      locked.includes(i) ? previous[i].slice() : pairs.shift(),
    );
  }
  const time = (s) => (s && /^\d\d:\d\d$/.test(s) ? Number(s.slice(0, 2)) * 60 + Number(s.slice(-2)) : NaN);
  function plan(count, courts, settings) {
    const teams = count / 2,
      capacity = Math.min(courts, Math.floor(teams / 2));
    const total = (teams * (teams - 1)) / 2;
    const complete = Math.max(teams % 2 ? teams : teams - 1, Math.ceil(total / capacity));
    const finals =
      settings.finals === 'none' ? 0 : settings.finals === 'top' ? 1 : Math.ceil(Math.floor(teams / 2) / courts);
    const available = time(settings.end) - time(settings.start);
    if (settings.mexicano) {
      const minutes = settings.minutes || 20;
      const fit = Math.min(1000 - finals, Math.floor(available / minutes) - finals);
      return { minutes, available, fit, rounds: settings.rounds || fit, finals, capacity };
    }
    const minutes = settings.minutes || Math.max(10, Math.min(99, Math.floor(available / (complete + finals)) - 2));
    const fit = Math.floor(available / minutes) - finals;
    const rounds = settings.rounds || Math.min(complete, fit);
    return { minutes, available, fit, rounds, complete, finals, capacity, total };
  }
  // Two matchings form paths and cycles. Flipping an alternating path with
  // one more game in the fuller round moves a game without double-booking.
  function balance(a, b) {
    const edges = a.concat(b);
    const adjacent = new Map();
    for (const edge of edges)
      for (const id of edge) {
        if (!adjacent.has(id)) adjacent.set(id, []);
        adjacent.get(id).push(edge);
      }
    for (const [id, touching] of adjacent) {
      if (touching.length !== 1 || !a.includes(touching[0])) continue;
      let node = id,
        previous;
      const path = new Set();
      for (;;) {
        const edge = adjacent.get(node).find((e) => e !== previous);
        if (!edge) break;
        path.add(edge);
        node = edge[0] === node ? edge[1] : edge[0];
        previous = edge;
      }
      if (path.size % 2) {
        const first = new Set(a);
        a.length = b.length = 0;
        for (const e of edges) (first.has(e) !== path.has(e) ? a : b).push(e);
        return;
      }
    }
    throw Error('unbalanced matching');
  }
  function fixtures(n, courts, rounds) {
    const indices = shuffled(Array.from({ length: n }, (_, i) => i));
    const wheel = indices.slice();
    if (n % 2) wheel.push(null);
    const result = Array.from({ length: rounds }, () => []);
    const played = Array(n).fill(0);
    let remaining = rounds * Math.min(courts, Math.floor(n / 2));
    for (let i = 0; i < wheel.length - 1 && remaining; i++) {
      const pairs = [];
      for (let j = 0; j < wheel.length / 2; j++) {
        const a = wheel[j],
          b = wheel[wheel.length - 1 - j];
        if (a !== null && b !== null) pairs.push([a, b]);
      }
      const load = ([a, b]) => played[a] + played[b];
      pairs.sort((a, b) => load(a) - load(b));
      for (const pair of pairs.slice(0, remaining)) {
        result[i].push(pair);
        pair.forEach((id) => played[id]++);
        remaining--;
      }
      wheel.splice(1, 0, wheel.pop());
    }
    // A partial last rotation with an odd number of teams can leave a
    // two-game gap. Replace a busy team with a less active one on a free edge.
    while (Math.max(...played) - Math.min(...played) > 1) {
      const high = played.indexOf(Math.max(...played)),
        low = played.indexOf(Math.min(...played));
      const opponent = (edge, id) => (edge[0] === id ? edge[1] : edge[0]);
      const used = new Set(
        result
          .flat()
          .filter((e) => e.includes(low))
          .map((e) => opponent(e, low)),
      );
      const target = result.find(
        (rd) =>
          !rd.some((e) => e.includes(low)) && rd.some((e) => e.includes(high) && !used.has(opponent(e, high))),
      );
      if (!target) break;
      const edge = target.find((e) => e.includes(high) && !used.has(opponent(e, high)));
      edge[edge.indexOf(high)] = low;
      played[high]--;
      played[low]++;
    }
    for (;;) {
      result.sort((a, b) => b.length - a.length);
      if (result[0].length - result.at(-1).length <= 1) break;
      balance(result[0], result.at(-1));
    }
    const ordered = [];
    let rested = new Set();
    while (result.length) {
      const priority = (games) => games.flat().filter((id) => rested.has(id)).length;
      result.sort((a, b) => priority(b) - priority(a) || b.length - a.length);
      const next = result.shift();
      ordered.push(next);
      rested = new Set(indices.filter((i) => !next.flat().includes(i)));
    }
    return ordered;
  }
  function round(pairs, matches, number, final = false) {
    const active = new Set(matches.flat());
    return {
      round: number,
      final,
      courts: matches.map(([a, b], i) => ({
        courtIndex: i + 1,
        ids: [a, b],
        team1: pairs[a].slice(),
        team2: pairs[b].slice(),
      })),
      resting: pairs.filter((_, i) => !active.has(i)).flat(),
    };
  }
  const score = (state, rd, court) => state.scores['main-' + court.courtIndex + '-' + rd.round];
  function complete(state, rd) {
    return rd.courts.every((c) => {
      const s = score(state, rd, c);
      return Number.isInteger(s?.t1) && Number.isInteger(s?.t2) && (!rd.final || s.t1 !== s.t2);
    });
  }
  function ranking(state) {
    const settings = state.team;
    const rows = settings.pairs.map((pair, id) => ({
      id,
      name: pair.join(' & '),
      played: 0,
      points: 0,
      diff: 0,
      wins: 0,
    }));
    const h2h = new Map();
    for (const rd of state.pools[0].rounds) {
      if (rd.final) continue;
      for (const c of rd.courts) {
        const s = score(state, rd, c);
        if (!Number.isInteger(s?.t1) || !Number.isInteger(s?.t2)) continue;
        c.ids.forEach((id, i) => {
          const own = i ? s.t2 : s.t1,
            other = i ? s.t1 : s.t2,
            row = rows[id];
          row.played++;
          row.diff += own - other;
          row.wins += Number(own > other);
          row.points += settings.scoring === 'total' ? own : own > other ? 3 : own === other ? 1 : 0;
          const key = id + '-' + c.ids[1 - i];
          h2h.set(key, (h2h.get(key) || 0) + own - other);
        });
      }
    }
    const average = rows.some((r) => r.played !== rows[0].played);
    for (const row of rows) {
      const divisor = average ? Math.max(1, row.played) : 1;
      row.value = row.points / divisor;
      row.balance = row.diff / divisor;
    }
    rows.sort((a, b) => b.value - a.value || b.balance - a.balance || a.id - b.id);
    // Head-to-head only breaks a two-way tie. Initial draw order resolves
    // remaining ties and is persisted so a refresh cannot change the final.
    for (let i = 0; i < rows.length;) {
      const a = rows[i];
      let end = i + 1;
      while (end < rows.length && a.value === rows[end].value && a.balance === rows[end].balance) end++;
      if (end - i === 2 && h2h.get(a.id + '-' + rows[i + 1].id) < 0) [rows[i], rows[i + 1]] = [rows[i + 1], a];
      i = end;
    }
    const ordered = settings.seeds ? settings.seeds.map((id) => rows.find((r) => r.id === id)) : rows;
    for (const rd of state.pools[0].rounds.filter((r) => r.final)) {
      for (const c of rd.courts) {
        const s = score(state, rd, c);
        if (!Number.isInteger(s?.t1) || !Number.isInteger(s?.t2) || s.t2 <= s.t1) continue;
        const [a, b] = c.ids.map((id) => ordered.findIndex((r) => r.id === id));
        [ordered[a], ordered[b]] = [ordered[b], ordered[a]];
      }
    }
    return { rows: ordered, average };
  }
  function pending(state) {
    return !!state.team?.mexicano && !state.team.seeds && state.pools[0]?.rounds.length < state.rounds;
  }
  // The random opening draw is already present in every saved session.
  // Reuse it as the lottery for equal playing time, without storing a second
  // draw. Later court order is based on scores and must never break rest ties.
  function restSchedule(state) {
    const pool = state.pools[0], size = state.team.pairs.length;
    const seats = 2 * Math.min(state.courts, Math.floor(size / 2));
    if (!state.team.mexicano || seats === size || !pool?.rounds.length) return [];
    let seed = 2166136261;
    for (const court of pool.rounds[0].courts)
      for (const id of court.ids) seed = Math.imul(seed ^ (id + 1), 16777619);
    const order = shuffled(Array.from({length:size}, (_,i)=>i), () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    });
    const played = Array(size).fill(0), last = Array(size).fill(0);
    const rests = [];
    for (let i = 0; i < state.rounds; i++) {
      // Replay every published round, even one drawn by an older planner.
      // For the future, prioritise fewer games and then the longest wait.
      const existing = pool.rounds[i];
      const active = new Set(existing ? existing.courts.flatMap(c=>c.ids) :
        order.slice().sort((a,b)=>played[a]-played[b] || last[a]-last[b]).slice(0,seats));
      for (const id of active) {
        played[id]++;
        last[id] = i+1;
      }
      rests.push(order.filter(id=>!active.has(id)).sort((a,b)=>a-b));
    }
    return rests;
  }

  // The standings decide opponents only after the rest rotation is fixed.
  function nextMexicano(state) {
    if (!pending(state)) return false;
    const pool = state.pools[0];
    if (!pool.rounds.every(rd => complete(state, rd))) return false;
    const resting = new Set(restSchedule(state)[pool.rounds.length]);
    const ids = ranking(state).rows.filter(row => !resting.has(row.id)).map(row => row.id);
    const matches = [];
    for (let i = 0; i < ids.length; i += 2) matches.push(ids.slice(i, i + 2));
    pool.rounds.push(round(state.team.pairs, matches, pool.rounds.length + 1));
    pool.endRound = pool.rounds.length;
    return true;
  }
  function board(state) {
    const en = state.lang === 'en',
      { rows, average } = ranking(state);
    const done =
      !pending(state) && state.pools[0].rounds.every((r) => complete(state, r)) && (state.team.finals === 'none' || state.team.seeds);
    return {
      poolId: 'main',
      title: done ? (en ? 'Final standings' : 'Eindstand') : en ? 'Team standings' : 'Teamklassement',
      unit: average ? (en ? 'Avg' : 'Gem.') : en ? 'Pts' : 'Ptn',
      rows: rows.map((r, i) => [i + 1, r.name, Number(r.value.toFixed(2))]),
    };
  }
  function addFinals(state) {
    const pool = state.pools[0],
      team = state.team;
    if (pending(state) || team.seeds || team.finals === 'none' || !pool.rounds.every((r) => complete(state, r))) return false;
    team.seeds = ranking(state).rows.map((r) => r.id);
    const limit = team.finals === 'top' ? 2 : team.seeds.length;
    const pairs = [];
    for (let i = 0; i + 1 < limit; i += 2) pairs.push(team.seeds.slice(i, i + 2));
    while (pairs.length)
      pool.rounds.push(round(team.pairs, pairs.splice(0, state.courts), pool.rounds.length + 1, true));
    pool.endRound = state.totalRoundsPlanned = pool.rounds.length;
    return true;
  }
  function validDraft(team, draft) {
    return Array.isArray(draft) && draft.length * 2 <= team.players.length &&
      draft.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every((name, i) =>
        team.players.some(p => p.name === name && (team.method !== 'groups' || p.group === i)))) &&
      new Set(draft.flat()).size === draft.length * 2;
  }
  function valid(state) {
    const team = state?.team;
    if (
      !team ||
      !Array.isArray(team.players) ||
      team.players.length > 96 ||
      !Array.isArray(team.pairs) ||
      !Array.isArray(team.locked)
    )
      return false;
    if (
      !Array.isArray(state.pools) ||
      !['groups', 'manual', 'random', 'rating'].includes(team.method) ||
      !['none', 'top', 'all'].includes(team.finals) ||
      !['match', 'total'].includes(team.scoring) ||
      team.players.some((p) => typeof p?.name !== 'string') ||
      !team.locked.every((i) => Number.isInteger(i) && i >= 0 && i < team.pairs.length)
    )
      return false;
    if (team.draft !== undefined && (state.step !== 1 || !validDraft(team, team.draft))) return false;
    if (!state.pools.length && state.step !== 2) return true;
    const size = team.pairs.length;
    if (
      size < 2 ||
      size > 48 ||
      team.pairs.some((p) => !Array.isArray(p) || p.length !== 2 || p.some((n) => typeof n !== 'string')) ||
      new Set(team.pairs.flat()).size !== 2 * size
    )
      return false;
    const validId = (id) => Number.isInteger(id) && id >= 0 && id < size;
    if (
      team.seeds &&
      (!Array.isArray(team.seeds) ||
        new Set(team.seeds).size !== size ||
        team.seeds.length !== size ||
        !team.seeds.every(validId))
    )
      return false;
    if (!state.pools.length) return true;
    if (team.mexicano) {
      const pool = state.pools[0];
      if (!Number.isInteger(state.rounds) || state.rounds < 1 || state.rounds > 1000 ||
          !Array.isArray(pool?.rounds) || pool.endRound !== pool.rounds.length ||
          (team.seeds ? pool.endRound <= state.rounds : pool.endRound > state.rounds) ||
          pool.rounds.some((r,i) => r?.round !== i + 1 || !!r.final !== (i >= state.rounds) ||
            !Array.isArray(r.courts) || !r.courts.length ||
            (!r.final && r.courts.length !== Math.min(state.courts, Math.floor(size / 2))) ||
            new Set(r.courts.flatMap(c => c?.ids)).size !== 2 * r.courts.length)) return false;
    }
    return (
      Number.isInteger(state.courts) &&
      state.courts >= 2 &&
      state.courts <= 12 &&
      state.pools.length === 1 &&
      Array.isArray(state.pools[0]?.rounds) &&
      state.pools[0].rounds.length > 0 &&
      state.pools[0].rounds.every(
        (r) =>
          Array.isArray(r?.courts) &&
          r.courts.every(
            (c) => Array.isArray(c?.ids) && c.ids.length === 2 && c.ids.every(validId) && c.ids[0] !== c.ids[1],
          ),
      )
    );
  }
  return { draw, plan, fixtures, round, ranking, board, pending, restSchedule, nextMexicano, addFinals, complete, validDraft, valid, time };
});
