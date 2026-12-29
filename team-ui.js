window.TeamUI = (() => {
  const { el, button, choice, dialog } = PlannerUI;
  const { autoAnimate, icon } = PadelUI;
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
  // Pointer capture keeps the original button in place. Only the small grip
  // takes over touch scrolling. The rest of each card still scrolls or taps.
  function draggable(source, selector, accepts, drop) {
    source.classList.add('v-drag');
    source.addEventListener('touchmove', (e) => {
      // Prevent a fast drag on the grip from becoming a scroll fling.
      if (e.cancelable && e.target.closest('.v-grip')) e.preventDefault();
    }, { passive: false });
    source.onpointerdown = (start) => {
      if (!start.isPrimary || start.button || source.disabled) return;
      if (start.pointerType === 'touch' && !start.target.closest('.v-grip')) return;
      const id = start.pointerId;
      source.setPointerCapture(id);
      let ghost, target, frame, x, y;
      function track() {
        const edge = y < 64 ? -10 : y > innerHeight - 80 ? 10 : 0;
        if (edge) window.scrollBy(0, edge);
        const hit = document.elementFromPoint(x, y)?.closest(selector);
        target?.classList.remove('v-hover');
        target = hit && hit !== source && accepts(hit) ? hit : null;
        target?.classList.add('v-hover');
        frame = requestAnimationFrame(track);
      }
      source.onpointermove = (e) => {
        if (e.pointerId !== id) return;
        x = e.clientX;
        y = e.clientY;
        if (!ghost) {
          if (Math.hypot(x - start.clientX, y - start.clientY) < 6) return;
          ghost = el('div', 'v-float', source.title || source.textContent);
          document.body.append(ghost);
          source.classList.add('v-dragging');
          track();
        }
        ghost.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%, -125%)';
      };
      source.onlostpointercapture = source.onpointerup = source.onpointercancel = (e) => {
        if (e.pointerId !== id) return;
        source.onpointermove = source.onpointerup = source.onpointercancel = source.onlostpointercapture = null;
        if (!ghost) return;
        cancelAnimationFrame(frame);
        ghost.remove();
        source.classList.remove('v-dragging');
        target?.classList.remove('v-hover');
        if (e.type !== 'pointerup') return;
        const stop = (click) => {
          if (click.pointerId !== undefined && click.pointerId !== id) return;
          click.preventDefault();
          click.stopImmediatePropagation();
        };
        source.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(() => source.removeEventListener('click', stop, true), 350);
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest(selector);
        if (hit && hit !== source && accepts(hit)) drop(hit);
      };
    };
  }
  function grip() {
    const handle = el('i', 'v-grip');
    handle.setAttribute('aria-hidden', 'true');
    return handle;
  }
  function setup(state, root, go, start, save, clock, rules) {
    root.cleanup?.();
    root.cleanup = null;
    const t = say(state),
      team = state.team,
      group = team.method === 'groups',
      rating = team.method === 'rating',
      first = state.step === 1,
      building = first && Array.isArray(team.draft);
    const redrawSetup = () => setup(state, root, go, start, save, clock, rules);
    const key = () => JSON.stringify([team.method, team.players]);
    let selected = null,
      undo,
      plan;
    const methods = {
      groups: t('Uit twee groepen', 'From two groups'),
      rating: t('Op rating', 'By rating'),
      random: t('Eén lijst', 'One list'),
    };
    const title = el('h2', 'v-title', building ? t('Zelf indelen', 'Pick pairs') : first ? t('Spelers', 'Players') : t('Vaste koppels', 'Fixed pairs')),
      count = el('small');
    const top = el('div', 'v-flex');
    const back = button('', () => {
      if (building) {
        team.partial = team.draft;
        team.partialKey = key();
        delete team.draft;
        redrawSetup();
      } else go(first ? 0 : 1);
    }, 'ChevronRight', 'v-back');
    back.setAttribute('aria-label', t('Terug', 'Back'));
    top.append(back, title, count);
    const info = el('div', 'v-info');
    info.id = 'teamMessage';
    info.setAttribute('role', 'status');
    const next = button('', proceed, null, 'v-primary');
    const manual = button(t('Zelf indelen', 'Pick pairs'), () => {
      team.players = people().map((p) => ({ ...p, name: p.name.trim() }));
      const prior = team.partialKey === key() ? team.partial : team.manualKey === key() ? team.pairs : [];
      team.draft = Tournament.validDraft(team, prior) ? structuredClone(prior) : [];
      delete team.partial;
      delete team.partialKey;
      redrawSetup();
      root.scrollIntoView({ block: 'start' });
    });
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
      else if (building) {
        const left = n / 2 - team.draft.length;
        count.textContent = team.draft.length + ' / ' + n / 2 + ' teams';
        if (left) error = t('Nog te maken teams · ', 'Teams left · ') + left;
      } else if (!first) {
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
        else if (!team.mexicano && plan.rounds > plan.complete)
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
            (team.mexicano ? 'Team Mexicano' : plan.rounds === plan.complete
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
      info.classList.toggle('v-warning', !!error && !building);
      manual.disabled = next.disabled = !!error;
      next.replaceChildren(
        first
          ? building
            ? t('Bekijk koppels', 'Review pairs')
            : t('Loot de koppels', 'Draw pairs')
          : team.mexicano ? t('Loot ronde 1', 'Draw round 1') : t('Maak speelschema', 'Create schedule'),
        icon('ChevronRight'),
      );
      save();
    }
    function proceed() {
      if (next.disabled) return;
      if (first) {
        team.players = people().map((p) => ({ ...p, name: p.name.trim() }));
        if (building) {
          team.pairs = team.draft;
          team.locked = [];
          team.manualKey = team.drawKey = key();
          delete team.draft;
        } else if (key() !== team.drawKey || team.manualKey) {
          delete team.partial;
          delete team.partialKey;
          delete team.manualKey;
          team.locked = [];
          team.pairs = Tournament.draw(team.players, team.method);
          team.drawKey = key();
        }
        go(2);
        save();
        return;
      }
      const names = team.pairs.flat();
      const rounds = Tournament.fixtures(team.pairs.length, team.courts, team.mexicano ? 1 : plan.rounds).map((games, i) =>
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
            endRound: rounds.length,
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
      if (team.method === 'manual') {
        team.method = 'random';
        if (team.pairs.length) team.manualKey = key();
      }
      const grid = el('div', 'v-groups' + (group ? ' double' : ''));
      main.replaceChildren(
        choice(t('Koppelen', 'Pairing'), methods, team.method, (key) => {
          if (key === 'groups' && !group && !people().some((p) => p.group === 1)) people().forEach((p, i) => (p.group = i % 2));
          team.method = key;
          setup(state, root, go, start, save, clock, rules);
        }),
      );
      if (rating) main.append(el('p', 'v-tip', t('Laagste rating met hoogste rating.', 'Lowest rating with highest rating.')));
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
    function renderDraft() {
      const pairs = team.draft;
      const used = new Set(pairs.flat());
      const available = team.players.filter(p => !used.has(p.name));
      const grid = el('div', 'v-groups double v-pool');
      const tip = el('p', 'v-tip');
      tip.setAttribute('role', 'status');
      const controls = new Map();
      function allowed(a, b) { return a !== b && (!group || a.group !== b.group); }
      function join(a, b) {
        if (!allowed(a, b)) return;
        pairs.push(group && a.group ? [b.name, a.name] : [a.name, b.name]);
        selected = null;
        renderDraft();
        main.querySelector('.v-free')?.focus({ preventScroll: true });
      }
      function select(p) {
        if (selected && p !== selected) return join(selected, p);
        selected = selected === p ? null : p;
        for (const [other, b] of controls) {
          b.disabled = !!selected && other !== selected && !allowed(selected, other);
          b.setAttribute('aria-pressed', String(other === selected));
        }
        tip.textContent = selected
          ? t('Kies een partner voor ', 'Pick a partner for ') + selected.name + '.'
          : t('Sleep een naam op een partner of tik twee namen aan.', 'Drag one name onto another or tap two names.');
      }
      main.replaceChildren();
      if (available.length) {
        for (let i = 0; i < 2; i++) {
          const col = el('section', 'v-list');
          if (group) col.append(el('h3', '', t('Groep ', 'Group ') + (i ? 'B' : 'A')));
          available.forEach((p, index) => {
            if ((group ? p.group : index % 2) !== i) return;
            const b = button('', () => select(p), null, 'v-partner v-free');
            b.append(grip(), el('span', '', p.name));
            b.dataset.player = index;
            b.title = p.name;
            controls.set(p, b);
            draggable(b, '.v-free', hit => !hit.disabled && allowed(p, available[hit.dataset.player]),
              hit => join(p, available[hit.dataset.player]));
            col.append(b);
          });
          grid.append(col);
        }
        main.append(tip, grid);
        select(null);
      }
      if (pairs.length) {
        const list = el('div', 'v-list');
        list.append(el('h3', '', t('Gemaakte teams', 'Your teams')));
        pairs.forEach((pair, i) => {
          const row = el('div', 'v-pair v-made');
          const remove = button('', () => {
            pairs.splice(i, 1);
            selected = null;
            renderDraft();
          }, 'X', 'v-remove');
          remove.setAttribute('aria-label', t('Maak los · ', 'Unpair · ') + pair.join(' & '));
          row.append(el('small', '', i + 1), el('span', '', pair[0]), el('span', 'v-and', '&'), el('span', '', pair[1]), remove);
          list.append(row);
        });
        main.append(list);
      }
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
        const moving = typeof selected === 'string';
        list.querySelectorAll('.v-team-number').forEach((b, i) => {
          b.disabled = locked(i) || typeof selected === 'number';
          b.setAttribute('aria-pressed', String(selected === String(i)));
        });
        note.classList.toggle('active', selected !== null);
        note.replaceChildren(
          selected === null
            ? t('Sleep of tik twee namen of teamnummers om te wisselen.', 'Drag or tap two names or team numbers to swap.')
             : moving ? t('Wissel team ', 'Swap team ') + (+selected + 1) + ' …'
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
          b.replaceChildren(grip(), el('span', '', names[i]));
          b.disabled = moving || locked(i >> 1) || (selected !== null && selected !== i && !allowed(selected, i));
          b.classList.toggle('v-target', selected !== null && !b.disabled && selected !== i);
          b.setAttribute('aria-pressed', String(selected === i));
          if (selected === i) b.append(icon('Check'));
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
      function moveTeam(a, b) {
        if (a === b || locked(a) || locked(b)) return;
        undo = structuredClone(team.pairs);
        [team.pairs[a], team.pairs[b]] = [team.pairs[b], team.pairs[a]];
        selected = null;
        paint();
      }
      team.pairs.forEach((pair, i) => {
        const row = el('div', 'v-pair');
        const handle = button(String(i + 1), () => {
          if (typeof selected === 'string' && selected !== String(i)) moveTeam(+selected, i);
          else {
            selected = selected === String(i) ? null : String(i);
            paint();
          }
        }, null, 'v-button v-team-number');
        handle.dataset.team = i;
        handle.title = 'Team ' + (i + 1);
        handle.setAttribute('aria-label', handle.title);
        handle.prepend(grip());
        draggable(handle, '.v-pair', hit => !locked(+hit.dataset.team), hit => moveTeam(i, +hit.dataset.team));
        row.dataset.team = i;
        row.append(handle);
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
          draggable(b, '.v-partner', hit => allowed(id, +hit.dataset.slot), hit => swap(id, +hit.dataset.slot));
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
      });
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
      const format = el('div', 'v-segments');
      const explain = el('p', 'v-tip');
      function updateFormat() {
        Array.from(format.children).forEach((b, i) => b.setAttribute('aria-pressed', String(!!team.mexicano === !!i)));
        explain.hidden = !team.mexicano;
        explain.textContent = t('We loten ronde 1 en de rustbeurten. Daarna bepaalt de stand wie van de beschikbare koppels tegen elkaar spelen.',
          'Round 1 and rest turns are drawn together. Available teams then face their neighbours in the standings.');
      }
      for (const mexicano of [false, true]) {
        format.append(button(mexicano ? 'Team Mexicano' : t('Vast schema', 'Fixed schedule'), () => {
          if (!!team.mexicano === mexicano) return;
          const previous = { scoring: team.scoring, unit: team.unit, minutes: team.minutes, rounds: team.rounds };
          const { scoring = 'total', unit = 'points', minutes = 0, rounds = 0 } = team.otherSettings || {};
          Object.assign(team, { scoring, unit, minutes, rounds });
          team.otherSettings = previous;
          team.mexicano = mexicano;
          updateFormat();
          drawOptions();
          rules();
          refresh();
        }, null, 'v-format'));
      }
      updateFormat();
      main.append(format, explain, inputs);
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
    footer.append(info);
    if (first && !building && !rating) {
      const actions = el('div', 'v-build-actions');
      actions.append(manual, next);
      footer.append(actions);
    } else footer.append(next);
    if (building) renderDraft();
    else if (first) renderPlayers();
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
    const restOpen = !!root.querySelector('.v-rest[open]');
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
    if (team.mexicano && Tournament.restSchedule) {
      const rests = Tournament.restSchedule(s);
      if (rests.length) {
        const panel = el('details', 'v-rest');
        panel.open = restOpen;
        const summary = el('summary', '', t('Rustschema', 'Rest schedule'));
        const list = el('ol');
        rests.forEach((ids, i) => {
          const line = el('li');
          const label = t('Ronde ', 'Round ') + (i + 1);
          // Earlier rounds retain the names used before a substitution.
          const names = pool.rounds[i]?.resting || ids.flatMap(id=>team.pairs[id]);
          const pairs = [];
          for (let k=0; k<names.length; k+=2) pairs.push(names.slice(k,k+2).join(' & '));
          line.append(el('strong','',label),el('span','',pairs.join(' · ')));
          if (i===pool.endRound) {
            line.className = 'v-rest-next';
            summary.append(el('span','',label+' · '+pairs.join(' · ')));
          }
          list.append(line);
        });
        panel.append(summary, list);
        card.append(panel);
      }
    }
    if (Tournament.pending(s)) {
      const n = pool.endRound + 1;
      const btn = button(t('Ronde ' + n + ' indelen', 'Draw round ' + n), () => {
        if (Tournament.nextMexicano(s)) render(n);
      }, 'ChevronRight', 'v-primary');
      btn.disabled = !pool.rounds.every(r => Tournament.complete(s, r));
      card.append(btn);
      if (btn.disabled) {
        const missing = pool.rounds.find(r => !Tournament.complete(s, r));
        card.append(el('small', '', t('Vul alle uitslagen in van ronde ', 'Complete the scores for round ') + missing.round + '.'));
      }
    } else if (team.finals !== 'none' && !team.seeds) {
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
    const last = pool.endRound + Number(Tournament.pending(s) || (team.finals !== 'none' && !team.seeds));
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
