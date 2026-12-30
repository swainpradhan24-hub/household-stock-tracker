// BranchedMenu animated vertical tree menu (adapted from React Bits <BranchedMenu /> to vanilla JS)

(() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const PAD = 6;
  const MARK = 16;

  // Crisp 16px inline SVG icons (Hugeicons-style 1.8 stroke)
  const ICONS = {
    chevron: '<path d="M6 9l6 6 6-6"/>',
    box: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/><path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.8a1.5 1.5 0 0 0 1.4-1.1L21 8H6"/>',
    wallet: '<path d="M3 7a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/><path d="M16 12h4"/><circle cx="16" cy="12" r="1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    download: '<path d="M12 4v11m0 0l-4-4m4 4l4-4"/><path d="M4 19h16"/>',
    upload: '<path d="M12 15V4m0 0L8 8m4-4l4 4"/><path d="M4 19h16"/>'
  };

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, val] of Object.entries(attrs)) {
      el.setAttribute(key, String(val));
    }
    return el;
  }

  function createIconEl(name, strokeWidth = 1.8) {
    const svg = createSvgEl('svg', {
      viewBox: '0 0 24 24',
      width: 16,
      height: 16,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': String(strokeWidth),
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true'
    });
    svg.innerHTML = ICONS[name] || '';
    return svg;
  }

  function toSet(open) {
    if (Array.isArray(open)) return new Set(open);
    return new Set(open >= 0 ? [open] : []);
  }

  // Mount an interactive BranchedMenu inside a container element
  window.createBranchedMenu = function createBranchedMenu(container, initialConfig = {}) {
    if (!container) return null;

    let config = {
      items: [],
      defaultOpen: [0, 1],
      defaultActive: '',
      onSelect: null,
      onToggle: null,
      color: '#ffffff',
      accentColor: '#ffe8cc',
      lineColor: '#4a3b47',
      width: 240,
      rowHeight: 38,
      indent: 38,
      trunk: 14,
      radius: 10,
      lineWidth: 1.5,
      fontSize: 14,
      drawDuration: 400,
      foldDuration: 300,
      className: '',
      ...initialConfig
    };

    const openSections = toSet(config.defaultOpen);
    let activeValue = config.defaultActive;
    if (!activeValue) {
      const firstOpen = config.items.find((it, i) => it.children && openSections.has(i));
      activeValue = firstOpen && firstOpen.children[0] ? firstOpen.children[0].value : '';
    }

    const nav = document.createElement('nav');
    nav.className = `branched-menu${config.className ? ` ${config.className}` : ''}`;
    nav.setAttribute('aria-label', 'Main navigation');

    const marker = document.createElement('span');
    marker.className = 'branched-menu__marker';
    marker.setAttribute('aria-hidden', 'true');
    nav.appendChild(marker);

    container.innerHTML = '';
    container.appendChild(nav);

    let sectionNodes = [];

    function applyCssVars() {
      nav.style.setProperty('--bm-w', `${config.width}px`);
      nav.style.setProperty('--bm-ink', config.color);
      nav.style.setProperty('--bm-accent', config.accentColor);
      nav.style.setProperty('--bm-line', config.lineColor);
      nav.style.setProperty('--bm-font', `${config.fontSize}px`);
      nav.style.setProperty('--bm-row', `${config.rowHeight}px`);
      nav.style.setProperty('--bm-indent', `${config.indent}px`);
      nav.style.setProperty('--bm-line-w', String(config.lineWidth));
      nav.style.setProperty('--bm-draw', `${config.drawDuration}ms`);
      nav.style.setProperty('--bm-fold', `${config.foldDuration}ms`);
    }

    function placeMarker(glide) {
      const activeSection = config.items.findIndex(
        (it) => it.children && it.children.some((kid) => kid.value === activeValue)
      );
      const shown = activeSection >= 0 && openSections.has(activeSection);
      const headEl = sectionNodes[activeSection] ? sectionNodes[activeSection].head : null;
      const on = Boolean(shown && headEl);

      if (!glide) marker.style.transition = 'none';
      if (on) {
        marker.style.top = `${headEl.offsetTop + (headEl.offsetHeight - MARK) / 2}px`;
      }
      marker.toggleAttribute('data-on', on);
      if (!glide) {
        void marker.offsetHeight;
        marker.style.transition = '';
      }
    }

    function syncStates(glideMarker = true) {
      sectionNodes.forEach((sec, i) => {
        const item = config.items[i];
        const kids = item.children;
        const isOpen = kids ? openSections.has(i) : false;

        if (kids) {
          sec.section.toggleAttribute('data-open', isOpen);
          sec.head.setAttribute('aria-expanded', String(isOpen));
          sec.tree.setAttribute('aria-hidden', String(!isOpen));

          sec.kids.forEach((kidNode, k) => {
            const kid = kids[k];
            const isActive = kid.value === activeValue;
            kidNode.button.toggleAttribute('data-active', isActive);
            if (isActive) kidNode.button.setAttribute('aria-current', 'true');
            else kidNode.button.removeAttribute('aria-current');
            kidNode.button.tabIndex = isOpen ? 0 : -1;
            kidNode.reach.style.strokeDashoffset = isActive ? '0' : String(kidNode.length);
            if (kidNode.label.textContent !== kid.label) {
              kidNode.label.textContent = kid.label;
            }
          });
        } else {
          const leafValue = item.value ?? item.label;
          const leafActive = leafValue === activeValue;
          sec.head.toggleAttribute('data-active', leafActive);
          if (leafActive) sec.head.setAttribute('aria-current', 'true');
          else sec.head.removeAttribute('aria-current');
        }
      });

      placeMarker(glideMarker);
    }

    function buildStructure() {
      applyCssVars();

      // Clear everything except the gliding marker
      while (nav.lastChild && nav.lastChild !== marker) {
        nav.removeChild(nav.lastChild);
      }
      sectionNodes = [];

      const { rowHeight, indent, trunk, radius } = config;
      const r = Math.max(0, Math.min(radius, rowHeight / 2 - 2, indent - trunk - 8));
      const endX = Math.max(trunk, indent - 8);
      const rowY = (k) => PAD + k * rowHeight + rowHeight / 2;
      const branchPath = (k) =>
        `M ${trunk} ${rowY(k) - r} A ${r} ${r} 0 0 0 ${trunk + r} ${rowY(k)} H ${endX}`;
      const reachPath = (k) =>
        `M ${trunk} 0 V ${rowY(k) - r} A ${r} ${r} 0 0 0 ${trunk + r} ${rowY(k)} H ${endX}`;
      const pathLen = (k) => rowY(k) - r + (Math.PI * r) / 2 + (endX - trunk - r);

      config.items.forEach((item, i) => {
        const kids = item.children;
        const section = document.createElement('div');
        section.className = 'branched-menu__section';

        const head = document.createElement('button');
        head.type = 'button';
        head.className = 'branched-menu__head';
        head.textContent = item.label;

        if (kids) {
          const chevron = document.createElement('span');
          chevron.className = 'branched-menu__chevron';
          chevron.setAttribute('aria-hidden', 'true');
          chevron.appendChild(createIconEl('chevron', 2));
          head.appendChild(chevron);

          head.addEventListener('click', () => {
            const nextOpen = !openSections.has(i);
            if (nextOpen) openSections.add(i);
            else openSections.delete(i);
            syncStates(true);
            if (typeof config.onToggle === 'function') {
              config.onToggle(i, nextOpen);
            }
          });
        } else {
          const leafValue = item.value ?? item.label;
          head.addEventListener('click', () => {
            activeValue = leafValue;
            syncStates(true);
            if (typeof config.onSelect === 'function') {
              config.onSelect(leafValue, item);
            }
          });
        }

        section.appendChild(head);

        const secRecord = { section, head, tree: null, kids: [] };

        if (kids) {
          const bodyH = PAD * 2 + kids.length * rowHeight;
          const body = document.createElement('div');
          body.className = 'branched-menu__body';

          const fold = document.createElement('div');
          fold.className = 'branched-menu__fold';

          const tree = document.createElement('div');
          tree.className = 'branched-menu__tree';
          tree.style.height = `${bodyH}px`;
          secRecord.tree = tree;

          const svg = createSvgEl('svg', {
            class: 'branched-menu__lines',
            width: indent,
            height: bodyH,
            'aria-hidden': 'true'
          });

          // Trunk line
          svg.appendChild(
            createSvgEl('path', {
              class: 'branched-menu__base',
              d: `M ${trunk} 0 V ${rowY(kids.length - 1) - r}`
            })
          );

          // Static base branches
          kids.forEach((_, k) => {
            svg.appendChild(
              createSvgEl('path', {
                class: 'branched-menu__base',
                d: branchPath(k)
              })
            );
          });

          // Animated accent reach paths
          const reachPaths = kids.map((_, k) => {
            const len = pathLen(k);
            const path = createSvgEl('path', {
              class: 'branched-menu__reach',
              d: reachPath(k)
            });
            path.style.strokeDasharray = String(len);
            path.style.strokeDashoffset = String(len);
            svg.appendChild(path);
            return { path, len };
          });

          tree.appendChild(svg);

          kids.forEach((kid, k) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'branched-menu__item';

            if (kid.icon) {
              const iconSpan = document.createElement('span');
              iconSpan.className = 'branched-menu__icon';
              iconSpan.setAttribute('aria-hidden', 'true');
              iconSpan.appendChild(createIconEl(kid.icon));
              btn.appendChild(iconSpan);
            }

            const labelSpan = document.createElement('span');
            labelSpan.className = 'branched-menu__label';
            labelSpan.textContent = kid.label;
            btn.appendChild(labelSpan);

            btn.addEventListener('click', () => {
              if (!kid.ephemeral) {
                activeValue = kid.value;
                syncStates(true);
              }
              if (typeof config.onSelect === 'function') {
                config.onSelect(kid.value, kid);
              }
            });

            tree.appendChild(btn);
            secRecord.kids.push({
              button: btn,
              label: labelSpan,
              reach: reachPaths[k].path,
              length: reachPaths[k].len
            });
          });

          fold.appendChild(tree);
          body.appendChild(fold);
          section.appendChild(body);
        }

        nav.appendChild(section);
        sectionNodes.push(secRecord);
      });

      syncStates(false);
    }

    let firstResize = true;
    const resizeObserver = new ResizeObserver(() => {
      if (firstResize) {
        firstResize = false;
        return;
      }
      placeMarker(false);
    });
    resizeObserver.observe(nav);

    buildStructure();

    return {
      // Update labels/active value without breaking open states or CSS transitions
      updateLabels(nextItems) {
        config.items = nextItems;
        syncStates(true);
      },
      setActive(value) {
        if (activeValue === value) return;
        activeValue = value;
        syncStates(true);
      },
      refreshMarker() {
        placeMarker(false);
      },
      destroy() {
        resizeObserver.disconnect();
        container.innerHTML = '';
      }
    };
  };
})();
