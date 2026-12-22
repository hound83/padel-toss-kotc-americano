window.TeamUI = (() => {
  const { el, button, choice, dialog } = PlannerUI;
  const { Sortable, autoAnimate, icon } = PadelUI;
  const say = (s) => (nl, en) => (s.lang === 'en' ? en : nl);
  const initial = () => ({
    method: 'groups',
    players: [],
    pairs: [],
    locked: [],
    start: '21:00',
    end: '23:00',
    courts: 4,
    minutes: 0,
    rounds: 0,
    finals: 'none',
    scoring: 'match',
    unit: 'games',
  });
  function field(label, type, value, change) {
    const wrapper = el('label', 'v-field', label);
    const input = el('input');
    input.type = type;
    input.value = value;
    input.oninput = () => change(input.value);
    wrapper.append(input);
    return wrapper;
  }
  function setup(state, root, go, start, save, clock, rules) {
    root.cleanup?.();
    root.cleanup = null;
    const t = say(state),
      team = state.team,
      group = team.method === 'groups',
      rating = team.method === 'rating',
      first = state.step === 1;
    let selected = null,
      undo,
      plan;
    const methods = {
      groups: t('Uit twee groepen', 'From two groups'),
      rating: t('Op rating', 'By rating'),
      random: t('Willekeurig', 'Random'),
      manual: t('Zelf koppelen', 'Manual pairs'),
    };
    const title = el('h2', 'v-title', first ? t('Spelers', 'Players') : t('Vaste koppels', 'Fixed pairs')),
      count = el('small');
    const top = el('div', 'v-flex');
    const back = button('', () => go(first ? 0 : 1), 'ChevronRight', 'v-back');
    back.setAttribute('aria-label', t('Terug', 'Back'));
    top.append(back, title, count);
    const info = el('div', 'v-info');
    info.id = 'teamMessage';
    info.setAttribute('role', 'status');
    const next = button('', proceed, null, 'v-primary');
    const footer = el('div', 'v-footer');
    const main = el('div', 'v-main');
    root.replaceChildren(top, main, footer);
    const people = () => team.players.filter((p) => p.name.trim());
    function refresh() {
      const players = people(),
        n = players.length;
      count.textContent = first ? n + t(' spelers', ' players') : team.pairs.length + ' teams';
      const a = players.filter((p) => p.group === 0).length;
      root.querySelectorAll('.v-group-count').forEach((el, i) => (el.textContent = group ? (i ? n - a : a) : n));
      const fields = [];
      root.querySelectorAll('.v-list').forEach((list, i) => {
        list.querySelectorAll('.v-person input:first-child').forEach((input, j) => {
          input.dataset.position = (group ? (i ? 'B' : 'A') : '') + (j + 1);
          input.setAttribute('aria-label', list.querySelector('h3').firstChild.textContent + ' ' + (j + 1));
          fields.push(input);
        });
      });
      const duplicates = PlannerUI.markNames(fields, info);
      let error = '';
      if (n > 96) error = t('Maximaal 96 spelers.', 'Up to 96 players.');
      else if (duplicates.length)
        error = t('Maak dubbele namen uniek.', 'Make duplicate names unique.');
      else if (n < 4) error = t('Voeg minimaal vier spelers toe.', 'Add at least four players.');
      else if (group && a !== n - a)
        error =
          t('Maak de groepen even groot. Nog ', 'Balance the groups. Add ') +
          Math.abs(n - 2 * a) +
          t(' in groep ', ' to group ') +
          (a < n - a ? 'A' : 'B') +
          '.';
      else if (n % 2) error = t('Nog één speler nodig.', 'One more player needed.');
      else if (rating && players.some((p) => !(p.rating > 0 && p.rating <= 10)))
        error = t('Vul de ratings in (0–10).', 'Enter ratings (0–10).');
      else if (!first) {
        plan = Tournament.plan(n, team.courts, team);
        const duration = main.querySelector('.team-clock-duration');
        if (duration) duration.textContent = t('Volgt rondeduur', 'Round length') + ' · ' + (plan.minutes > 0 ? plan.minutes : '–') + ' min';
        const invalidCourts = PlannerUI.markCourts(main.querySelector('.toss-court-fields'), info.id);
        if (!Number.isInteger(team.courts) || team.courts < 2 || team.courts > 12)
          error = t('Kies 2–12 banen.', 'Select 2–12 courts.');
        else if (invalidCourts)
          error = t('Geef elke baan een unieke naam of een uniek nummer (maximaal 40 tekens).',
            'Give each court a unique name or number (up to 40 characters).');
        else if (!(plan.available > 0))
          error = t('Controleer de begin- en eindtijd.', 'Check start and end times.');
        else if (!Number.isInteger(plan.minutes) || plan.minutes < 1 || plan.minutes > 99)
          error = t('Kies 1–99 minuten.', 'Select 1–99 minutes.');
        else if (!Number.isInteger(plan.rounds) || plan.rounds < 1 || plan.rounds > plan.fit)
          error = t(
            'Te weinig tijd. Verkort de rondes of pas het aantal aan.',
            'Shorten the rounds or reduce their number.',
          );
        else if (plan.rounds > plan.complete)
          error =
            t('Iedereen heeft elkaar dan al ontmoet. Maximaal ', 'Everyone has played each other. Maximum ') +
            plan.complete +
            '.';
        else if (plan.rounds * plan.capacity * 2 < team.pairs.length) {
          const minimum = Math.ceil(team.pairs.length / (plan.capacity * 2));
          error = t('Kies minstens ', 'Choose at least ') + minimum +
            t(' rondes om elk team te laten spelen.', ' rounds so every team can play.');
        }
        const end = Tournament.time(team.start) + (plan.rounds + plan.finals) * plan.minutes;
        const clock = String(Math.floor(end / 60)).padStart(2, '0') + ':' + String(end % 60).padStart(2, '0');
        if (!error)
          info.textContent =
            (plan.rounds === plan.complete
              ? t('Iedereen tegen iedereen', 'Round robin')
              : t('Verkort schema', 'Short schedule')) +
            ' · ' +
            plan.rounds +
            ' × ' +
            plan.minutes +
            ' min' +
            (plan.finals ? ' + ' + plan.finals + t(' finaleronde(s)', ' finals round(s)') : '') +
            t(' · klaar om ', ' · ends ') +
            clock;
      }
      if (duplicates.length && n <= 96)
        PlannerUI.showDuplicates(info, error, duplicates, (field) => field.dataset.position);
      else if (first || error) info.textContent = error;
      info.hidden = !info.textContent;
      info.classList.toggle('v-warning', !!error);
      next.disabled = !!error;
      next.replaceChildren(
        first
          ? team.method === 'manual'
            ? t('Bekijk koppels', 'Review pairs')
            : t('Loot de koppels', 'Draw pairs')
          : t('Maak speelschema', 'Create schedule'),
        icon('ChevronRight'),
      );
      save();
    }
    function proceed() {
      if (next.disabled) return;
      if (first) {
        team.players = people().map((p) => ({ ...p, name: p.name.trim() }));
        const key = JSON.stringify([team.method, team.players]);
        if (key !== team.drawKey) {
          team.locked = [];
          team.pairs = Tournament.draw(team.players, team.method);
          team.drawKey = key;
        }
        go(2);
        save();
        return;
      }
      const names = team.pairs.flat();
      const rounds = Tournament.fixtures(team.pairs.length, team.courts, plan.rounds).map((games, i) =>
        Tournament.round(team.pairs, games, i + 1),
      );
      Object.assign(state, {
        courts: team.courts,
        names,
        playerCount: names.length,
        activeRoster: names.slice(),
        rounds: plan.rounds,
        totalRoundsPlanned: plan.rounds,
        splitDone: false,
        regroupEnabled: false,
        resultsEnabled: true,
        scoreMode: team.unit,
        scores: {},
        live: { mode: 'auto', round: 1, autoFloor: 1 },
        tossPlan: {
          startTime: team.start,
          roundMinutes: plan.minutes,
          courtNumbers: Array.from({ length: team.courts }, (_, i) => team.labels?.[i] || i + 1),
        },
        pools: [
          {
            id: 'main',
            label: null,
            players: names.slice(),
            courts: team.courts,
            resultsEnabled: true,
            startRound: 1,
            endRound: plan.rounds,
            rounds,
          },
        ],
      });
      start();
    }
    function paste() {
      const d = dialog(t('Namen plakken', 'Paste names'));
      const inputs = [];
      for (let i = 0; i < (group ? 2 : 1); i++) {
        const label = el(
          'label',
          'v-field',
          group ? t('Groep ', 'Group ') + (i ? 'B' : 'A') : t('Eén naam per regel', 'One name per line'),
        );
        const box = el('textarea');
        box.rows = group ? 5 : 9;
        label.append(box);
        d.append(label);
        inputs.push(box);
      }
      const err = el('p', 'v-warning');
      d.append(
        err,
        button(
          t('Toevoegen', 'Add'),
          () => {
            const players = inputs.flatMap((box, i) =>
              box.value
                .split(/[\n;\t]+/)
                .map((x) => x.trim())
                .filter(Boolean)
                .map((name) => ({ name, group: i })),
            );
            if (!players.length) return;
            const keep = people().filter((p) => !p.automatic || (group && !inputs[p.group].value.trim()));
            if (players.some((p) => p.name.length > 80) || keep.length + players.length > 96) {
              err.textContent = t(
                'Maximaal 96 spelers en 80 tekens per naam.',
                'Maximum 96 players and 80 characters per name.',
              );
              return;
            }
            team.players = keep.concat(players);
            d.close();
            renderPlayers();
          },
          null,
          'v-primary',
        ),
      );
    }
    function renderPlayers() {
      const grid = el('div', 'v-groups' + (group ? ' double' : ''));
      main.replaceChildren(
        choice(t('Koppelen', 'Pairing'), methods, team.method, (key) => {
          if (key === 'groups' && !group) people().forEach((p, i) => (p.group = i % 2));
          team.method = key;
          setup(state, root, go, start, save, clock, rules);
        }),
      );
      if (rating || team.method === 'manual')
        main.append(
          el(
            'p',
            'v-tip',
            rating
              ? t('Laagste rating met hoogste rating.', 'Lowest rating with highest rating.')
              : t(
                  'De eerste twee namen vormen team 1, de volgende twee team 2.',
                  'The first two names form team 1, the next two team 2.',
                ),
          ),
        );
      for (let i = 0; i < (group ? 2 : 1); i++) {
        const col = el('section', 'v-list'),
          head = el('h3');
        head.append(
          group ? t('Groep ', 'Group ') + (i ? 'B' : 'A') : t('Spelers', 'Players'),
          el('span', 'v-group-count'),
        );
        const list = el('div');
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) autoAnimate(list, { duration: 155 });
        function add(p) {
          const row = el('div', 'v-person');
          const inp = el('input');
          inp.value = p.name;
          if (p.automatic) PlannerUI.selectDefault(inp, () => delete p.automatic);
          inp.maxLength = 80;
          inp.placeholder = t('Naam', 'Name');
          inp.autocomplete = 'off';
          inp.setAttribute('aria-label', head.firstChild.textContent + ' ' + (list.childElementCount + 1));
          inp.oninput = () => {
            p.name = inp.value;
            refresh();
          };
          inp.onkeydown = (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              const target = row.nextElementSibling?.querySelector('input');
              if (target) target.focus();
              else more.click();
            }
          };
          row.append(inp);
          if (rating) {
            const value = el('input');
            value.inputMode = 'decimal';
            value.placeholder = '6,25';
            value.setAttribute('aria-label', 'Rating');
            value.value = p.rating || '';
            value.oninput = () => {
              p.rating = Number(value.value.replace(',', '.'));
              refresh();
            };
            row.append(value);
          }
          const remove = button(
            '',
            () => {
              team.players.splice(team.players.indexOf(p), 1);
              row.remove();
              refresh();
            },
            'X',
            'v-remove',
          );
          remove.setAttribute('aria-label', t('Verwijder speler', 'Remove player'));
          row.append(remove);
          list.append(row);
          return inp;
        }
        function create() {
          const name = PlannerUI.nextName(team.players.map((p) => p.name), (n) => t('Speler ', 'Player ') + n);
          const p = { name, group: i, automatic: true };
          team.players.push(p);
          return add(p);
        }
        const more = button(
          t('Toevoegen', 'Add'),
          () => {
            const input = create();
            refresh();
            input.focus();
          },
          'Plus',
        );
        team.players.filter((p) => !group || p.group === i).forEach(add);
        if (!list.children.length) for (let k = 0; k < (group ? 2 : 4); k++) create();
        col.append(head, list, more);
        grid.append(col);
      }
      main.append(grid, button(t('Namen plakken', 'Paste names'), paste, 'ClipboardPaste'));
      refresh();
    }
    function renderPairs() {
      const note = el('div', 'v-hint'),
        list = el('div', 'v-list'),
        tools = el('div', 'v-flex');
      main.append(note, list, tools);
      const locked = (i) => team.locked.includes(i);
      const allowed = (a, b) => a !== b && !locked(a >> 1) && !locked(b >> 1) && (!group || a % 2 === b % 2);
      function swap(a, b) {
        if (!allowed(a, b)) return;
        undo = structuredClone(team.pairs);
        const row = team.pairs[a >> 1],
          other = team.pairs[b >> 1];
        [row[a % 2], other[b % 2]] = [other[b % 2], row[a % 2]];
        selected = null;
        paint();
      }
      const buttons = [];
      function paint() {
        const names = team.pairs.flat();
        note.classList.toggle('active', selected !== null);
        note.replaceChildren(
          selected === null
            ? t('Tik op twee namen om te wisselen.', 'Tap two names to swap.')
            : t('Wissel ', 'Swap ') +
                names[selected] +
                (group ? t(' binnen groep ', ' within group ') + (selected % 2 ? 'B' : 'A') : '') +
                ' …',
        );
        if (selected !== null)
          note.append(
            button(t('Annuleren', 'Cancel'), () => {
              selected = null;
              paint();
            }),
          );
        for (const [i, b] of buttons.entries()) {
          b.replaceChildren(el('span', '', names[i]));
          b.disabled = locked(i >> 1) || (selected !== null && selected !== i && !allowed(selected, i));
          b.classList.toggle('v-target', selected !== null && !b.disabled && selected !== i);
          b.setAttribute('aria-pressed', String(selected === i));
          if (selected !== null && !b.disabled) b.append(icon(selected === i ? 'Check' : 'ArrowLeftRight'));
          b.title = names[i];
        }
        list.querySelectorAll('.v-lock').forEach((b, i) => {
          b.replaceChildren(icon(locked(i) ? 'Lock' : 'LockOpen'));
          b.setAttribute('aria-pressed', String(locked(i)));
          b.setAttribute(
            'aria-label',
            (locked(i) ? t('Maak los', 'Unlock') : t('Zet vast', 'Lock')) + ' · ' + team.pairs[i].join(' & '),
          );
        });
        const redraw = button(
          t('Opnieuw loten', 'Redraw'),
          () => {
            undo = team.pairs;
            team.pairs = Tournament.draw(team.players, group ? 'groups' : 'random', team.pairs, team.locked);
            selected = null;
            paint();
          },
          'Shuffle',
        );
        redraw.disabled = team.pairs.length - team.locked.length < 2;
        tools.replaceChildren(redraw, el('small', '', team.locked.length + t(' vastgezet', ' locked')));
        if (undo)
          tools.append(
            button(
              t('Herstel', 'Undo'),
              () => {
                team.pairs = undo;
                undo = null;
                selected = null;
                paint();
              },
              'RotateCcw',
            ),
          );
        refresh();
      }
      const sorters = [];
      team.pairs.forEach((pair, i) => {
        const row = el('div', 'v-pair');
        row.append(el('small', '', String(i + 1)));
        pair.forEach((_, j) => {
          const id = i * 2 + j;
          const b = button(
            '',
            () => {
              if (selected === null || selected === id) {
                selected = selected === id ? null : id;
                paint();
              } else swap(selected, id);
            },
            null,
            'v-partner',
          );
          b.dataset.slot = id;
          buttons.push(b);
          if (j) row.append(el('span', 'v-and', '&'));
          row.append(b);
        });
        row.append(
          button(
            '',
            () => {
              team.locked = locked(i) ? team.locked.filter((k) => k !== i) : team.locked.concat(i);
              selected = null;
              undo = null;
              paint();
            },
            null,
            'v-lock',
          ),
        );
        list.append(row);
        if (matchMedia('(pointer:fine)').matches)
          sorters.push(
            new Sortable(row, {
              swap: true,
              group: 'partners',
              draggable: '.v-partner',
              filter: ':disabled',
              animation: 140,
              swapClass: 'v-hover',
              onMove: (e) =>
                e.related.matches('.v-partner') && allowed(+e.dragged.dataset.slot, +e.related.dataset.slot),
              onEnd: (e) => {
                const a = +e.item.dataset.slot,
                  b = Number(e.swapItem?.dataset.slot);
                for (const [k, row] of Array.from(list.children).entries()) {
                  const and = row.querySelector('.v-and');
                  row.insertBefore(buttons[2 * k], and);
                  row.insertBefore(buttons[2 * k + 1], row.lastChild);
                }
                if (Number.isInteger(b)) swap(a, b);
              },
            }),
          );
      });
      root.cleanup = () => sorters.forEach((s) => s.destroy());
      const inputs = el('div', 'v-time');
      for (const [key, label] of [
        ['courts', t('Banen', 'Courts')],
        ['start', t('Start', 'From')],
        ['end', t('Einde', 'Until')],
      ]) {
        inputs.append(
          field(label, key === 'courts' ? 'number' : 'time', team[key], (v) => {
            team[key] = key === 'courts' ? Number(v) : v;
            if (key === 'courts' && Number.isInteger(team.courts) && team.courts >= 2 && team.courts <= 12)
              drawCourts();
            refresh();
          }),
        );
      }
      main.append(inputs);
      const advanced = el('details', 'v-advanced');
      advanced.append(el('summary', '', t('Extra instellingen', 'Extra settings')));
      const courtGroup = el('fieldset', 'toss-court-numbers');
      const courts = el('div', 'toss-court-fields');
      courtGroup.append(el('legend', '', t('Baannamen of nummers', 'Court names or numbers')), courts);
      team.labels ??= [];
      function drawCourts() {
        courts.replaceChildren();
        for (let i = 0; i < Math.min(12, team.courts); i++) {
          const input = el('input');
          input.type = 'text';
          input.maxLength = 40;
          input.setAttribute('aria-label', t('Baan ', 'Court ') + (i + 1));
          input.value = team.labels[i] ?? String(i + 1);
          input.oninput = () => {
            team.labels[i] = input.value.trim();
            refresh();
          };
          courts.append(input);
        }
      }
      drawCourts();
      const drawOptions = () => {
        const options = el('div', 'v-settings');
        for (const [key, label, values] of [
          [
            'finals',
            t('Finales', 'Finals'),
            {
              none: t('Geen', 'None'),
              top: t('Alleen 1 tegen 2', 'Only 1 vs 2'),
              all: t('Alle plaatsen', 'All positions'),
            },
          ],
          [
            'scoring',
            t('Stand', 'Standings'),
            { match: t('Winst 3 · gelijk 1', 'Win 3 · tie 1'), total: t('Totaalscore', 'Total score') },
          ],
          ['unit', t('Uitslag', 'Score'), { games: 'Games', points: t('Punten', 'Points') }],
        ]) {
          options.append(
            choice(label, values, team[key], (v) => {
              team[key] = v;
              rules();
              drawOptions();
              refresh();
            }),
          );
        }
        const rounds = el('div', 'v-rounds');
        for (const [key, label] of [
          ['minutes', t('Minuten per ronde', 'Minutes per round')],
          ['rounds', t('Rondes', 'Rounds')],
        ]) {
          const f = field(label, 'number', team[key] || '', (v) => {
            team[key] = Number(v);
            refresh();
          });
          f.lastChild.placeholder = 'Auto';
          rounds.append(f);
        }
        options.append(rounds, courtGroup);
        advanced.querySelector('.v-settings')?.remove();
        advanced.append(options);
      };
      drawOptions();
      const settings = el('div');
      settings.id = 'teamRoundSettings';
      clock(settings, (enabled) => {
        team.timer = enabled;
        refresh();
      });
      main.append(settings, advanced);
      paint();
    }
    footer.append(info, next);
    if (first) renderPlayers();
    else renderPairs();
    refresh();
  }

  function board(s, root, render, cut) {
    const t = say(s),
      team = s.team,
      pool = s.pools[0],
      { rows, average } = Tournament.ranking(s);
    const card = el('section', render ? 'v-board' : 'live-board'),
      table = el('table');
    root.style.display = '';
    root.replaceChildren(card);
    card.append(el('h3', '', Tournament.board(s).title), table);
    const head = table.createTHead().insertRow();
    for (const name of [
      '#',
      t('Koppel', 'Pair'),
      t('Ges.', 'Pl.'),
      average ? t('Gem.', 'Avg') : t('Ptn', 'Pts'),
      '+/−',
    ])
      head.append(el('th', '', name));
    const body = table.createTBody();
    rows.forEach((row, i) => {
      const line = body.insertRow();
      for (const val of [i + 1, row.name, row.played, Number(row.value.toFixed(2)), Number(row.balance.toFixed(2))])
        line.insertCell().textContent = val;
    });
    const tied = pool.rounds.some(
      (r) =>
        r.final &&
        r.courts.some((c) => {
          const sc = s.scores['main-' + c.courtIndex + '-' + r.round];
          return Number.isInteger(sc?.t1) && sc.t1 === sc.t2;
        }),
    );
    if (tied)
      card.append(
        el('p', 'v-warning', t('Speel een beslissend punt in de finale.', 'Play a deciding point in the final.')),
      );
    if (!render) return;
    card.append(
      el(
        'p',
        'v-tip',
        (team.seeds
          ? t(
              'Finales bepalen de volgorde. Cijfers uit de voorrondes. ',
              'Finals decide positions. Figures from preliminary rounds. ',
            )
          : '') +
          (team.scoring === 'match'
            ? t('Winst 3 · gelijk 1 · verlies 0. ', 'Win 3 · draw 1 · loss 0. ')
            : t('Totaalscore. ', 'Total score. ')) +
          (average ? t('Gemiddelde per wedstrijd. ', 'Average per match. ') : '') +
          t(
            'Bij gelijkstand tellen saldo, onderling resultaat bij twee teams en dan teamnummer.',
            'Ties use differential, head-to-head for two teams, then team number.',
          ),
      ),
    );
    if (team.finals !== 'none' && !team.seeds) {
      const btn = button(
        t('Finales indelen', 'Create finals'),
        () => {
          if (Tournament.addFinals(s)) render();
        },
        'Trophy',
        'v-primary',
      );
      btn.disabled = !pool.rounds.every((r) => Tournament.complete(s, r));
      card.append(btn);
      if (btn.disabled)
        card.append(el('small', '', t('Vul eerst alle uitslagen in.', 'Complete all scores first.')));
    }
    const last = pool.endRound + Number(team.finals !== 'none' && !team.seeds);
    if (cut() <= last)
      card.append(
        button(
          t('Invaller regelen', 'Substitute player'),
          () => {
            const d = dialog(t('Invaller regelen', 'Substitute player'));
            const select = el('select');
            select.setAttribute('aria-label', t('Speler', 'Player'));
            for (const name of team.pairs.flat()) select.append(new Option(name, name));
            const from = field(t('Vanaf ronde', 'From round'), 'number', cut(), preview);
            const input = field(t('Naam invaller', 'Substitute name'), 'text', '', preview);
            from.lastChild.min = cut();
            from.lastChild.max = last;
            input.lastChild.maxLength = 80;
            const hint = el('p', 'v-tip');
            const apply = button(
              t('Wissel bevestigen', 'Confirm substitution'),
              () => {
                preview();
                if (apply.disabled) return;
                const before = select.value,
                  after = input.lastChild.value.trim(),
                  n = Number(from.lastChild.value);
                const replace = (names) => names.map((name) => (name === before ? after : name));
                for (const rd of pool.rounds)
                  if (rd.round >= n) {
                    rd.resting = replace(rd.resting);
                    for (const c of rd.courts) {
                      c.team1 = replace(c.team1);
                      c.team2 = replace(c.team2);
                    }
                  }
                team.pairs = team.pairs.map(replace);
                s.activeRoster = replace(s.activeRoster);
                s.names = replace(s.names);
                pool.players.push(after);
                pool.frozenThrough = n - 1;
                d.close();
                render();
              },
              null,
              'v-primary',
            );
            function preview() {
              const n = Number(from.lastChild.value),
                name = input.lastChild.value.trim();
              const duplicate = pool.players.some((p) => p.toLowerCase() === name.toLowerCase());
              apply.disabled = !name || duplicate || !Number.isInteger(n) || n < cut() || n > last;
              hint.textContent = duplicate
                ? t('Naam al in gebruik.', 'Name in use.')
                : t('Vanaf ronde ', 'From round ') +
                  n +
                  ' · ' +
                  select.value +
                  ' → ' +
                  (name || '…') +
                  t(
                    '. Eerdere wedstrijden en teampunten blijven staan.',
                    '. Previous matches and team points stay unchanged.',
                  );
            }
            select.onchange = preview;
            d.append(select, input, from, hint, apply);
            preview();
            if (select.length > 10) new PadelUI.TomSelect(select, { create: false });
          },
          'Users',
        ),
      );
  }
  return { initial, setup, board };
})();
