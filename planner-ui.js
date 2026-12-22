/* Shared controls and locally generated QR codes. */
window.PlannerUI = (() => {
  const { icon, computePosition, flip, offset, shift, autoUpdate } = PadelUI;
  function el(tag, css, text) {
    const node = document.createElement(tag);
    node.className = css || '';
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(label, action, name, css = 'v-button') {
    const b = el('button', css);
    b.type = 'button';
    if (name) b.append(icon(name));
    b.append(label);
    b.onclick = action;
    return b;
  }
  function dialog(title, anchor) {
    const d = el('dialog', 'v-dialog'),
      header = el('header');
    const close = button('', () => d.close(), 'X');
    close.setAttribute('aria-label', document.documentElement.lang === 'en' ? 'Close' : 'Sluiten');
    header.append(el('strong', '', title), close);
    d.append(header);
    d.setAttribute('aria-label', title);
    document.body.append(d);
    d.onclick = (e) => {
      if (e.target === d && !d.matches(':hover')) d.close();
    };
    let cleanup;
    d.onclose = () => {
      cleanup?.();
      d.remove();
    };
    requestAnimationFrame(() => {
      if (!d.isConnected) return;
      d.showModal();
      if (anchor && matchMedia('(min-width:720px)').matches) {
        d.classList.add('v-pop');
        cleanup = autoUpdate(anchor, d, () =>
          computePosition(anchor, d, {
            strategy: 'fixed',
            placement: 'bottom-end',
            middleware: [offset(5), flip(), shift({ padding: 12 })],
          }).then(({ x, y }) => Object.assign(d.style, { left: x + 'px', top: y + 'px' })),
        );
      }
    });
    return d;
  }
  function choice(label, opts, value, onChange) {
    const b = button(
      '',
      () => {
        const d = dialog(label, b);
        for (const [key, text] of Object.entries(opts)) {
          const item = button(
            text,
            () => {
              d.close();
              onChange(key);
            },
            key === value ? 'Check' : null,
            'v-option',
          );
          if (value === key) item.autofocus = true;
          d.append(item);
        }
      },
      null,
      'v-choice',
    );
    b.append(el('span', '', label), el('strong', '', opts[value]), icon('ChevronDown'));
    b.setAttribute('aria-haspopup', 'dialog');
    return b;
  }
  function qr(url) {
    const link = new URL(url, location.origin);
    if (
      link.origin !== location.origin ||
      !/^\/(?:s|aanmelden)\/[a-z0-9-]+\/?$/i.test(link.pathname) ||
      link.search ||
      link.hash
    )
      throw Error('Invalid public link');
    const m = PadelUI.QRCode.create(link.href, { errorCorrectionLevel: 'M' }).modules;
    const runs = [];
    for (let y = 0; y < m.size; y++)
      for (let x = 0; x < m.size;) {
        if (!m.get(y, x)) {
          x++;
          continue;
        }
        const start = x;
        while (x < m.size && m.get(y, x)) x++;
        runs.push([start + 4, y + 4, x - start]);
      }
    return { size: m.size + 8, runs };
  }
  function svg(code) {
    const ns = 'http://www.w3.org/2000/svg',
      node = document.createElementNS(ns, 'svg'),
      path = document.createElementNS(ns, 'path');
    node.setAttribute('viewBox', '0 0 ' + code.size + ' ' + code.size);
    node.setAttribute('shape-rendering', 'crispEdges');
    node.setAttribute('class', 'v-qr');
    path.setAttribute('d', code.runs.map(([x, y, w]) => 'M' + x + ' ' + y + 'h' + w + 'v1h-' + w + 'Z').join(''));
    node.append(path);
    return node;
  }
  function qrButton(title, url) {
    const b = button(
      'QR',
      () => {
        const d = dialog(title);
        d.append(svg(qr(url)), el('p', 'v-url', url));
      },
      'QrCode',
    );
    b.setAttribute('aria-label', title + ' · QR');
    return b;
  }
  function nameKey(value) {
    return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  }
  function nextName(names, label) {
    const used = new Set(names.map(nameKey));
    let i = names.length + 1;
    while (used.has(nameKey(label(i)))) i++;
    return label(i);
  }
  function selectDefault(input, onEdit) {
    let restore;
    const select = () => input.setSelectionRange(0, input.value.length);
    function afterTap() {
      select();
      // WebKit can place the caret again after dispatching a touch click.
      clearTimeout(restore);
      restore = setTimeout(() => {
        if (document.activeElement === input) select();
      }, 0);
    }
    input.addEventListener('focus', select);
    input.addEventListener('click', afterTap);
    input.addEventListener('beforeinput', select);
    input.addEventListener('input', () => {
      clearTimeout(restore);
      input.removeEventListener('focus', select);
      input.removeEventListener('click', afterTap);
      input.removeEventListener('beforeinput', select);
      onEdit?.();
    }, { once: true });
  }
  function markNames(inputs, message, value = (input) => input.value) {
    const groups = new Map();
    for (const input of inputs) {
      const key = nameKey(value(input));
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(input);
    }
    const duplicates = [...groups.values()].filter((matches) => matches.length > 1);
    const invalid = new Set(duplicates.flat());
    for (const input of inputs) {
      input.classList.toggle('dup-name-input', invalid.has(input));
      if (invalid.has(input)) {
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', message.id);
      } else {
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
      }
    }
    return duplicates;
  }
  function showDuplicates(message, title, groups, position) {
    message.replaceChildren(title + ' ');
    for (const group of groups) {
      const link = el('button', 'duplicate-link', (group[0].value.trim() || group[0].placeholder) + ' · ' + group.map(position).join(', '));
      link.type = 'button';
      link.onclick = () => {
        group[0].focus({ preventScroll: true });
        group[0].scrollIntoView({ block: 'center' });
      };
      message.append(link);
    }
  }
  function markCourts(container, messageId) {
    const fields = [...container.querySelectorAll('input')];
    const labels = fields.map((field) => field.value.trim().toLowerCase());
    let hasError = false;
    fields.forEach((field, i) => {
      const label = labels[i];
      const invalid = !label || label.length > 40 || labels.indexOf(label) !== labels.lastIndexOf(label);
      field.setAttribute('aria-invalid', String(invalid));
      if (invalid) field.setAttribute('aria-describedby', messageId);
      else field.removeAttribute('aria-describedby');
      if (invalid) hasError = true;
    });
    return hasError;
  }
  return { el, button, choice, dialog, markCourts, qrButton, qr, svg, nameKey, nextName, selectDefault, markNames, showDuplicates };
})();
