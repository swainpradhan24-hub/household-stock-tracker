// ContextMeter radial breakdown widget (adapted from React Bits <ContextMeter /> to vanilla JS)

(() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const DEFAULT_PALETTE = ['#46bfa6', '#a689ff', '#fc995c', '#f472b6', '#60a5fa', '#facc15'];

  let instanceCounter = 0;

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, val] of Object.entries(attrs)) {
      el.setAttribute(key, String(val));
    }
    return el;
  }

  function cleanValue(n) {
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.round(n * 100) / 100;
  }

  function formatNumber(n, locale = 'en-US') {
    return cleanValue(n).toLocaleString(locale, { maximumFractionDigits: 2 });
  }

  function createChevronSvg() {
    const svg = createSvgEl('svg', {
      viewBox: '0 0 24 24',
      width: 17,
      height: 17,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.85',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true'
    });
    svg.appendChild(createSvgEl('path', { d: 'M6 9l6 6 6-6' }));
    return svg;
  }

  // Mount an interactive ContextMeter inside a container element
  window.createContextMeter = function createContextMeter(container, initialConfig = {}) {
    if (!container) return null;

    instanceCounter += 1;
    const panelId = `context-meter-body-${instanceCounter}`;

    let config = {
      title: 'Stock available',
      items: [],
      segments: 48,
      defaultOpen: false,
      width: 300,
      radius: 22,
      duration: 360,
      displayMode: 'percent',
      valuePrefix: '',
      unitLabel: 'total stock',
      compactSuffix: 'in stock',
      footerLabel: 'Total stock',
      emptyLabel: 'No stock yet',
      onSelect: null,
      onOpenChange: null,
      ...initialConfig
    };

    let isOpen = Boolean(config.defaultOpen);
    let hoverIndex = -1;
    let focusIndex = -1;
    let pinnedIndex = -1;

    // Persistent DOM skeleton so CSS transitions animate smoothly on state changes
    const root = document.createElement('div');
    root.className = 'context-meter';

    const panel = document.createElement('div');
    panel.className = 'context-meter__panel';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'context-meter__toggle';
    toggleBtn.setAttribute('aria-controls', panelId);

    const dial = document.createElement('span');
    dial.className = 'context-meter__dial';
    dial.setAttribute('aria-hidden', 'true');

    const dialSvg = createSvgEl('svg', {
      viewBox: '0 0 80 80',
      width: '100%',
      height: '100%'
    });
    const percentEl = document.createElement('span');
    percentEl.className = 'context-meter__percent';
    dial.append(dialSvg, percentEl);

    const reading = document.createElement('span');
    reading.className = 'context-meter__reading';

    const detail = document.createElement('span');
    detail.className = 'context-meter__detail';
    const nameEl = document.createElement('span');
    nameEl.className = 'context-meter__name';
    const subEl = document.createElement('span');
    subEl.className = 'context-meter__sub';
    detail.append(nameEl, subEl);

    const compactEl = document.createElement('span');
    compactEl.className = 'context-meter__name context-meter__compact';
    reading.append(detail, compactEl);

    const chevron = document.createElement('span');
    chevron.className = 'context-meter__chevron';
    chevron.appendChild(createChevronSvg());

    toggleBtn.append(dial, reading, chevron);

    const clip = document.createElement('div');
    clip.className = 'context-meter__clip';
    clip.id = panelId;

    const body = document.createElement('div');
    body.className = 'context-meter__body';

    const list = document.createElement('div');
    list.className = 'context-meter__list';
    body.appendChild(list);
    clip.appendChild(body);

    panel.append(toggleBtn, clip);
    root.appendChild(panel);
    container.innerHTML = '';
    container.appendChild(root);

    // Pre-build radial tick lines once for smooth transitions
    const segmentCount = Math.max(16, Math.min(96, Math.round(config.segments || 48)));
    const tickLines = [];
    for (let i = 0; i < segmentCount; i++) {
      const g = createSvgEl('g', {
        transform: `rotate(${(360 * i) / segmentCount} 40 40)`
      });
      const line = createSvgEl('line', {
        x1: '40',
        y1: '3',
        x2: '40',
        y2: '12',
        'stroke-width': String(Math.min(5, 138 / segmentCount)),
        'stroke-linecap': 'round'
      });
      g.appendChild(line);
      dialSvg.appendChild(g);
      tickLines.push(line);
    }

    let prepared = [];
    let total = 0;
    let ends = [];
    let rowEls = [];
    let fillEls = [];

    function prepareData() {
      const rawItems = Array.isArray(config.items) ? config.items : [];
      prepared = rawItems.map((item, i) => ({
        ...item,
        value: cleanValue(item.value),
        color: item.color || DEFAULT_PALETTE[i % DEFAULT_PALETTE.length]
      }));

      total = prepared.reduce((sum, item) => cleanValue(sum + item.value), 0);
      let running = 0;
      ends = prepared.map((item) => {
        running += item.value;
        return total > 0 ? running / total : 0;
      });

      if (pinnedIndex >= prepared.length) pinnedIndex = -1;
      if (hoverIndex >= prepared.length) hoverIndex = -1;
      if (focusIndex >= prepared.length) focusIndex = -1;
    }

    function pctFor(value) {
      if (total <= 0) return 0;
      return Math.round((value / total) * 100);
    }

    function formatValue(value) {
      const locale = config.valuePrefix === '₹' ? 'en-IN' : 'en-US';
      return `${config.valuePrefix}${formatNumber(value, locale)}`;
    }

    function rebuildRows() {
      list.innerHTML = '';
      rowEls = [];
      fillEls = [];

      if (!prepared.length || total <= 0) {
        const empty = document.createElement('div');
        empty.className = 'context-meter__remaining';
        const emptyLabel = document.createElement('span');
        emptyLabel.textContent = config.emptyLabel;
        const emptyVal = document.createElement('span');
        emptyVal.textContent = formatValue(0);
        empty.append(emptyLabel, emptyVal);
        list.appendChild(empty);
        return;
      }

      prepared.forEach((item, i) => {
        const pct = pctFor(item.value);
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'context-meter__row';
        row.setAttribute('aria-pressed', String(pinnedIndex === i));

        const swatch = document.createElement('span');
        swatch.className = 'context-meter__swatch';
        swatch.style.background = item.color;

        const label = document.createElement('span');
        label.className = 'context-meter__item';
        label.textContent = item.label;

        const bar = document.createElement('span');
        bar.className = 'context-meter__bar';
        const fill = document.createElement('span');
        fill.className = 'context-meter__fill';
        fill.style.background = item.color;
        fill.style.transitionDelay = `${Math.min(i, 5) * 18}ms`;
        bar.appendChild(fill);

        const count = document.createElement('span');
        count.className = 'context-meter__count';
        count.textContent = config.displayMode === 'number' ? formatValue(item.value) : `${pct}%`;

        row.append(swatch, label, bar, count);

        row.addEventListener('pointermove', (event) => {
          if (event.pointerType === 'mouse' && hoverIndex !== i) {
            hoverIndex = i;
            syncVisuals();
          }
        });

        row.addEventListener('focus', () => {
          if (row.matches(':focus-visible')) {
            focusIndex = i;
            syncVisuals();
          }
        });

        row.addEventListener('blur', () => {
          if (focusIndex === i) {
            focusIndex = -1;
            syncVisuals();
          }
        });

        row.addEventListener('click', () => {
          pinnedIndex = pinnedIndex === i ? -1 : i;
          syncVisuals();
          if (typeof config.onSelect === 'function') {
            config.onSelect(pinnedIndex >= 0 ? prepared[pinnedIndex] : null);
          }
        });

        rowEls.push(row);
        fillEls.push(fill);
        list.appendChild(row);
      });

      const footer = document.createElement('div');
      footer.className = 'context-meter__remaining';
      const footerLeft = document.createElement('span');
      footerLeft.textContent = config.footerLabel;
      const footerRight = document.createElement('span');
      footerRight.textContent = formatValue(total);
      footer.append(footerLeft, footerRight);
      footer.addEventListener('pointerenter', () => {
        if (hoverIndex !== -1) {
          hoverIndex = -1;
          syncVisuals();
        }
      });
      list.appendChild(footer);
    }

    function syncVisuals() {
      const current = hoverIndex >= 0 ? hoverIndex : focusIndex >= 0 ? focusIndex : pinnedIndex;
      const chosen = prepared[current];
      const isNumberMode = config.displayMode === 'number';

      root.style.setProperty('--cm-radius', `${config.radius}px`);
      root.style.setProperty('--cm-duration', `${Math.max(0, config.duration)}ms`);
      root.classList.toggle('is-open', isOpen);

      toggleBtn.setAttribute('aria-expanded', String(isOpen));
      toggleBtn.setAttribute(
        'aria-label',
        `${config.title}, ${formatValue(total)} across ${prepared.length} categories`
      );
      clip.setAttribute('aria-hidden', String(!isOpen));
      clip.inert = !isOpen;

      // Update dial segments
      for (let i = 0; i < segmentCount; i++) {
        const line = tickLines[i];
        const owner = total > 0 ? ends.findIndex((end) => end > (i + 0.5) / segmentCount) : -1;
        const segment = owner >= 0 ? prepared[owner] : null;
        const lit = Boolean(chosen && owner === current);

        line.setAttribute('stroke', segment ? segment.color : 'var(--cm-empty)');
        line.setAttribute('y2', lit ? '15' : isOpen ? '12' : '14');
        line.style.opacity = chosen && !lit ? '0.24' : '1';
      }

      // Center dial label and header reading
      if (chosen) {
        percentEl.textContent = isNumberMode ? formatValue(chosen.value) : `${pctFor(chosen.value)}%`;
        nameEl.textContent = chosen.label;
        subEl.textContent = isNumberMode
          ? `${formatValue(chosen.value)} of ${formatValue(total)}`
          : `${formatValue(chosen.value)} in stock · ${pctFor(chosen.value)}%`;
      } else {
        percentEl.textContent = formatValue(total);
        nameEl.textContent = config.title;
        subEl.textContent = `${formatValue(total)} ${config.unitLabel} · ${prepared.length} ${prepared.length === 1 ? 'category' : 'categories'}`;
      }

      compactEl.textContent = `${formatValue(total)} ${config.compactSuffix}`;

      // Update rows and bar widths
      rowEls.forEach((row, i) => {
        const active = current === i;
        row.toggleAttribute('data-active', active);
        row.setAttribute('aria-pressed', String(pinnedIndex === i));
        const pct = pctFor(prepared[i].value);
        fillEls[i].style.width = isOpen ? `${pct}%` : '0%';
        fillEls[i].style.opacity = chosen && !active ? '0.45' : '1';
      });
    }

    function resetSelection() {
      const wasPinned = pinnedIndex !== -1;
      hoverIndex = -1;
      focusIndex = -1;
      pinnedIndex = -1;
      if (wasPinned && typeof config.onSelect === 'function') {
        config.onSelect(null);
      }
    }

    function toggle() {
      if (isOpen) resetSelection();
      isOpen = !isOpen;
      syncVisuals();
      if (typeof config.onOpenChange === 'function') {
        config.onOpenChange(isOpen);
      }
    }

    toggleBtn.addEventListener('click', toggle);
    list.addEventListener('pointerleave', () => {
      if (hoverIndex !== -1) {
        hoverIndex = -1;
        syncVisuals();
      }
    });
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isOpen) {
        event.preventDefault();
        toggle();
        toggleBtn.focus({ preventScroll: true });
      }
    });

    prepareData();
    rebuildRows();
    syncVisuals();

    return {
      update(nextConfig = {}) {
        config = { ...config, ...nextConfig };
        prepareData();
        rebuildRows();
        syncVisuals();
      },
      destroy() {
        container.innerHTML = '';
      }
    };
  };
})();
