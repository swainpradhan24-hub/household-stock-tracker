// AgentRelay animated horizontal selector (adapted from React Bits <AgentRelay /> to vanilla JS)

(() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SEGMENTS = [0.36, 0.22, 0.11, 0.04];

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, val] of Object.entries(attrs)) {
      el.setAttribute(key, String(val));
    }
    return el;
  }

  // Built-in geometric marks matching React Bits <AgentRelay />
  function createMarkSvg(index) {
    const svg = createSvgEl('svg', {
      viewBox: '0 0 24 24',
      fill: 'currentColor',
      width: 20,
      height: 20,
      'aria-hidden': 'true'
    });

    if (index % 3 === 0) {
      for (let i = 0; i < 10; i++) {
        svg.appendChild(
          createSvgEl('rect', {
            x: '10.65',
            y: '1',
            width: '2.7',
            height: '7.9',
            rx: '1.35',
            transform: `rotate(${i * 36} 12 12)`
          })
        );
      }
    } else if (index % 3 === 1) {
      svg.appendChild(
        createSvgEl('path', {
          d: 'M12 12A10 10 0 0 1 2 2h10zm0 0a10 10 0 0 1 10-10v10zm0 0a10 10 0 0 1 10 10H12zm0 0A10 10 0 0 1 2 22V12z'
        })
      );
    } else {
      svg.appendChild(
        createSvgEl('path', {
          d: 'm1 18 7-13h4l-7 13zm6 0 7-13h4l-7 13zm6 0 5.2-9.6L23 18z'
        })
      );
    }

    return svg;
  }

  function createHubSvg() {
    const svg = createSvgEl('svg', {
      viewBox: '0 0 28 28',
      width: 26,
      height: 26,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'aria-hidden': 'true'
    });

    for (const angle of [0, 90, 180, 270]) {
      svg.appendChild(
        createSvgEl('path', {
          d: 'M14 14C14 3 19 1 22 4C26 8 20 14 14 14Z',
          transform: `rotate(${angle} 14 14)`
        })
      );
    }

    return svg;
  }

  // Mount an interactive horizontal AgentRelay widget inside a container element
  window.createAgentRelay = function createAgentRelay(container, initialConfig = {}) {
    if (!container) return null;

    let config = {
      agents: [],
      value: undefined,
      onChange: null,
      label: 'Filter',
      ariaLabel: 'Filter by category',
      spacing: 10,
      duration: 720,
      showTasks: true,
      colored: true,
      disabled: false,
      className: '',
      ...initialConfig
    };

    let activeAnimations = [];
    let lastSelectedId = null;

    function cancelAnimations() {
      for (const anim of activeAnimations) {
        anim.cancel();
      }
      activeAnimations = [];
    }

    function runSignalAnimation(pulseGroup, hubSvg, targetMark) {
      if (
        !pulseGroup ||
        !hubSvg ||
        !targetMark ||
        !config.duration ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }

      const ms = Math.max(100, config.duration);
      const trail = Array.from(pulseGroup.children).map((path, i) => {
        const len = SEGMENTS[i];
        return path.animate(
          [
            { strokeDashoffset: String(0.08 + len), opacity: 0 },
            { strokeDashoffset: String(len - 0.31), opacity: 1, offset: 0.26 },
            { strokeDashoffset: String(len - 0.94), opacity: 1, offset: 0.72 },
            { strokeDashoffset: String(len - 1.42), opacity: 0 }
          ],
          { duration: ms, easing: 'cubic-bezier(.36,0,.26,1)' }
        );
      });

      const spin = hubSvg.animate(
        [{ transform: 'rotate(0deg)' }, { transform: 'rotate(90deg)' }],
        { duration: ms * 0.84, easing: 'cubic-bezier(.2,.82,.22,1)' }
      );

      const arrival = targetMark.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(0.9)', offset: 0.28 },
          { transform: 'scale(1.09)', offset: 0.58 },
          { transform: 'scale(1)' }
        ],
        { delay: ms * 0.5, duration: ms * 0.63 }
      );

      activeAnimations = [...trail, spin, arrival];
    }

    function renderRelay(focusSelected = false) {
      cancelAnimations();
      container.innerHTML = '';

      const agents = config.agents || [];
      if (!agents.length) {
        lastSelectedId = null;
        return;
      }

      const available = agents.filter((a) => !a.disabled);
      const selected = agents.find((a) => a.id === config.value) || available[0] || agents[0];
      const selectedIndex = agents.indexOf(selected);
      const shouldAnimate = lastSelectedId !== null && selected && selected.id !== lastSelectedId;
      lastSelectedId = selected ? selected.id : null;

      // Horizontal layout geometry: hub on top, wires fan down to a row of category options
      const gap = Math.max(0, config.spacing);
      const colWidth = 144;
      const wireHeight = 56;
      const step = colWidth + gap;
      const totalWidth = agents.length * step - gap;
      const minRowWidth = agents.length * 130 + (agents.length - 1) * gap;
      const maxRowWidth = Math.max(220, agents.length * 184 + (agents.length - 1) * gap);

      const wirePath = (i) => {
        const x = i * step + colWidth / 2;
        const startX = totalWidth / 2;
        return `M${startX} 0 C${startX} ${wireHeight * 0.58} ${x} ${wireHeight * 0.42} ${x} ${wireHeight}`;
      };

      const tintFor = (agent) =>
        config.colored && agent && agent.color ? agent.color : 'var(--ar-fg)';

      const root = document.createElement('div');
      root.className = `agent-relay${config.className ? ` ${config.className}` : ''}`;
      root.style.minWidth = `${minRowWidth}px`;
      root.style.maxWidth = `${maxRowWidth}px`;
      root.style.setProperty('--ar-tint', tintFor(selected));
      root.setAttribute('role', 'radiogroup');
      root.setAttribute('aria-label', config.ariaLabel);
      root.setAttribute('aria-disabled', String(Boolean(config.disabled)));

      // Top hub with label
      const source = document.createElement('div');
      source.className = 'agent-relay__source';
      const hubSvg = createHubSvg();
      source.appendChild(hubSvg);

      if (config.label) {
        const labelSpan = document.createElement('span');
        labelSpan.className = 'agent-relay__label';
        labelSpan.textContent = config.label;
        source.appendChild(labelSpan);
      }

      // Fan-out SVG wires connecting hub to each category option
      const wiresSvg = createSvgEl('svg', {
        class: 'agent-relay__wires',
        viewBox: `0 0 ${totalWidth} ${wireHeight}`,
        preserveAspectRatio: 'none',
        'aria-hidden': 'true',
        fill: 'none'
      });
      wiresSvg.style.height = `${wireHeight}px`;

      agents.forEach((_, i) => {
        wiresSvg.appendChild(
          createSvgEl('path', {
            d: wirePath(i),
            stroke: 'currentColor',
            opacity: '.22',
            'stroke-width': '1.4',
            'vector-effect': 'non-scaling-stroke'
          })
        );
      });

      let pulseGroup = null;
      if (selected && selectedIndex >= 0) {
        const d = wirePath(selectedIndex);
        const activeGroup = createSvgEl('g', {
          stroke: 'var(--ar-tint)',
          'stroke-width': '1.8',
          'stroke-linecap': 'round'
        });

        activeGroup.appendChild(
          createSvgEl('path', {
            d,
            opacity: '.88',
            'vector-effect': 'non-scaling-stroke'
          })
        );

        pulseGroup = createSvgEl('g');
        SEGMENTS.forEach((len, i) => {
          const attrs = {
            d,
            pathLength: '1',
            'stroke-opacity': String(i === 3 ? 0.95 : 0.34 + i * 0.25),
            'stroke-width': String(4 - i * 0.62),
            'stroke-dasharray': `${len} 2`,
            'stroke-dashoffset': '.45',
            opacity: '0',
            'vector-effect': 'non-scaling-stroke'
          };
          if (i === 3) attrs.stroke = 'white';
          pulseGroup.appendChild(createSvgEl('path', attrs));
        });

        activeGroup.appendChild(pulseGroup);
        wiresSvg.appendChild(activeGroup);
      }

      // Horizontal row of equal-width category buttons
      const list = document.createElement('div');
      list.className = 'agent-relay__list';
      list.style.gap = `${gap}px`;
      list.style.gridTemplateColumns = `repeat(${agents.length}, minmax(0, 1fr))`;

      const buttons = [];
      let targetMark = null;

      const choose = (agent, fromKeyboard = false) => {
        if (config.disabled || agent.disabled || (selected && selected.id === agent.id)) return;
        config.value = agent.id;
        renderRelay(fromKeyboard);
        if (typeof config.onChange === 'function') {
          config.onChange(agent.id);
        }
      };

      agents.forEach((agent, i) => {
        const active = selected && selected.id === agent.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'agent-relay__option';
        btn.style.setProperty('--ar-tint', tintFor(agent));
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', String(Boolean(active)));
        btn.tabIndex = active || (selected && selected.disabled && available[0] === agent) ? 0 : -1;
        btn.disabled = Boolean(config.disabled || agent.disabled);

        const mark = document.createElement('span');
        mark.className = 'agent-relay__mark';
        mark.setAttribute('aria-hidden', 'true');
        mark.appendChild(createMarkSvg(i));
        if (active) targetMark = mark;

        const text = document.createElement('span');
        text.className = 'agent-relay__text';
        text.textContent = agent.name;

        if (config.showTasks && agent.task) {
          const task = document.createElement('span');
          task.className = 'agent-relay__task';
          task.textContent = agent.task;
          text.appendChild(task);
        }

        const indicator = document.createElement('span');
        indicator.className = 'agent-relay__indicator';
        indicator.setAttribute('aria-hidden', 'true');

        btn.append(mark, text, indicator);

        btn.addEventListener('click', () => choose(agent, false));
        btn.addEventListener('keydown', (event) => {
          const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
          if (!keys.includes(event.key)) return;
          event.preventDefault();
          const delta = keys.indexOf(event.key) < 2 ? 1 : -1;
          const next =
            event.key === 'Home'
              ? available[0]
              : event.key === 'End'
                ? available[available.length - 1]
                : available[(available.indexOf(agent) + delta + available.length) % available.length];
          if (next) choose(next, true);
        });

        buttons.push(btn);
        list.appendChild(btn);
      });

      root.append(source, wiresSvg, list);
      container.appendChild(root);

      if (focusSelected && selectedIndex >= 0 && buttons[selectedIndex]) {
        buttons[selectedIndex].focus();
      }

      if (shouldAnimate) {
        runSignalAnimation(pulseGroup, hubSvg, targetMark);
      }
    }

    renderRelay();

    return {
      update(nextConfig = {}) {
        config = { ...config, ...nextConfig };
        renderRelay(false);
      },
      destroy() {
        cancelAnimations();
        container.innerHTML = '';
      }
    };
  };
})();
