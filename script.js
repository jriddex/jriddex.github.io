/*
 * MONTRAE — page runtime
 * A small helper that drives the page from the Component class below:
 * it fills the {{bindings}} in the HTML, shows and hides blocks, renders
 * the attached-files list and wires up the buttons, form and timers.
 */
'use strict';

const PROPS = {
  accent: '#C4A574',   // gold accent
  display: 'Serif',    // 'Serif' or 'Sans' for headlines
  autoplay: true       // hero and testimonial sliders move on their own
};

class DCLogic {
  constructor(props) {
    this.props = props || {};
    this.state = null;
  }
  setState(partial, callback) {
    const prev = this.state || {};
    const next = typeof partial === 'function' ? partial(prev, this.props) : partial;
    this.state = Object.assign({}, prev, next || {});
    if (this.__render) this.__render();
    if (typeof callback === 'function') callback();
  }
  forceUpdate(callback) {
    if (this.__render) this.__render();
    if (typeof callback === 'function') callback();
  }
}

/* Page behaviour: sliders, navigation, process stages, form */
class Component extends DCLogic {
  componentDidMount() {
    this.measure = () => {
      const pin = document.getElementById('c-process-pin');
      const stage = document.getElementById('c-process-stage');
      this.pinSticky = !!(pin && stage && window.getComputedStyle(stage).position === 'sticky');
      this.pinTotal = this.pinSticky ? pin.offsetHeight - stage.offsetHeight : 0;
    };
    this.handleScroll = () => {
      const y = window.scrollY || 0;
      const scrolled = y > 40;
      const st = this.state || {};
      const next = {};
      if (scrolled !== !!st.scrolled) next.scrolled = scrolled;
      // Process: while the section is pinned, scroll position picks the stage
      const m = this.processMetrics();
      if (m) {
        const top = m.pin.getBoundingClientRect().top;
        const p = Math.min(1, Math.max(0, -top / m.total));
        const s = Math.min(4, Math.floor(p * 5));
        const cur = typeof st.step === 'number' ? st.step : 0;
        if (s !== cur) next.step = s;
        // Stages can only be clicked once the section has locked in place
        const engaged = top <= 2;
        if (engaged !== (st.prEngaged !== false)) next.prEngaged = engaged;
      } else if (st.prEngaged === false) {
        next.prEngaged = true;
      }
      if (Object.keys(next).length) this.setState(next);
    };
    this.onScroll = () => {
      if (this.scrollQueued) return;
      this.scrollQueued = true;
      requestAnimationFrame(() => { this.scrollQueued = false; this.handleScroll(); });
    };
    this.onResize = () => { this.measure(); this.onScroll(); };
    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('resize', this.onResize);
    this.measure();
    this.handleScroll();
    this.initSmoothScroll();
    this.startTimer();
    this.startTTimer();
  }

  componentWillUnmount() {
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.onResize);
    if (this.onWheel) window.removeEventListener('wheel', this.onWheel);
    cancelAnimationFrame(this.sRaf);
    clearInterval(this.timer);
    clearInterval(this.tTimer);
  }

  // Smoothed mouse-wheel scrolling: eases between wheel notches. Full-window only;
  // touch screens, reduced-motion users and the canvas preview keep normal scrolling.
  initSmoothScroll() {
    const mq = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
    if (mq('(prefers-reduced-motion: reduce)') || mq('(pointer: coarse)') || window.innerHeight > 1400) return;
    this.sTarget = window.scrollY;
    this.sCurrent = window.scrollY;
    this.sRunning = false;
    this.sLast = 0;
    this.sTick = (now) => {
      const dt = this.sLast ? Math.min(64, now - this.sLast) : 16.7;
      this.sLast = now;
      const k = 1 - Math.pow(1 - 0.09, dt / 16.7);
      this.sCurrent += (this.sTarget - this.sCurrent) * k;
      if (Math.abs(this.sTarget - this.sCurrent) < 0.5) {
        this.sCurrent = this.sTarget;
        this.sRunning = false;
        this.sLast = 0;
      }
      window.scrollTo({ top: this.sCurrent, behavior: 'instant' });
      if (this.sRunning) this.sRaf = requestAnimationFrame(this.sTick);
    };
    this.onWheel = (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const t = e.target;
      if (t && t.closest && t.closest('textarea, [role="dialog"]')) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 0) return;
      if (!this.sRunning) { this.sTarget = window.scrollY; this.sCurrent = window.scrollY; }
      const dy = e.deltaMode === 1 ? e.deltaY * 40 : (e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY);
      const nextTarget = Math.max(0, Math.min(max, this.sTarget + dy));
      if (nextTarget === this.sTarget && !this.sRunning) return;
      e.preventDefault();
      this.sTarget = nextTarget;
      if (!this.sRunning) { this.sRunning = true; this.sLast = 0; this.sRaf = requestAnimationFrame(this.sTick); }
    };
    window.addEventListener('wheel', this.onWheel, { passive: false });
  }

  startTTimer() {
    clearInterval(this.tTimer);
    if ((this.props.autoplay ?? true) === false || (this.state && this.state.tPaused)) return;
    this.tTimer = setInterval(() => {
      const st = this.state || {};
      this.setState({ tSlide: ((st.tSlide || 0) + 1) % 3, tTick: (st.tTick || 0) + 1 });
    }, 9000);
  }

  goT(i) {
    const st = this.state || {};
    this.setState({ tSlide: (i + 3) % 3, tTick: (st.tTick || 0) + 1 });
    this.startTTimer();
  }

  processMetrics() {
    const pin = document.getElementById('c-process-pin');
    const stage = document.getElementById('c-process-stage');
    if (!pin || !stage || !this.pinSticky) return null;
    const total = this.pinTotal;
    return total > 0 ? { pin: pin, total: total } : null;
  }

  goStep(i) {
    const step = Math.max(0, Math.min(4, i));
    const m = this.processMetrics();
    if (m) {
      cancelAnimationFrame(this.sRaf);
      this.sRunning = false;
      const top = window.scrollY + m.pin.getBoundingClientRect().top + m.total * ((step + 0.5) / 5);
      window.scrollTo({ top: top, behavior: 'smooth' });
    } else {
      this.setState({ step: step });
    }
  }

  componentDidUpdate(prevProps) {
    if ((prevProps.autoplay ?? true) !== (this.props.autoplay ?? true)) { this.startTimer(); this.startTTimer(); }
  }

  startTimer() {
    clearInterval(this.timer);
    if ((this.props.autoplay ?? true) === false || (this.state && this.state.heroPaused)) return;
    this.timer = setInterval(() => {
      const st = this.state || {};
      this.goSlide(((st.slide || 0) + 1) % 4);
    }, 8000);
  }

  goSlide(i) {
    const st = this.state || {};
    this.setState({ slide: i, tick: (st.tick || 0) + 1 });
  }

  renderVals() {
    const st = this.state || {};
    const accent = this.props.accent ?? '#C4A574';
    const choice = this.props.display ?? 'Serif';
    const display = choice === 'Sans'
      ? "'Jost', 'Century Gothic', 'Futura', sans-serif"
      : "'Newsreader', 'Iowan Old Style', Georgia, serif";
    const autoplay = (this.props.autoplay ?? true) !== false;

    // Hero slider: 8s per slide, 2.2s crossfade, slow push-in
    const N = 4;
    const slide = st.slide || 0;
    const tick = st.tick || 0;
    const heroPaused = !!st.heroPaused;
    const fill = (tick % 2 === 0 ? 'mtFillA' : 'mtFillB') + ' 8000ms linear forwards ' + (heroPaused ? 'paused' : 'running');
    const hero = {};
    for (let i = 0; i < N; i++) {
      hero['o' + i] = i === slide ? '1' : '0';
      hero['k' + i] = i === slide ? '1.05' : '1';
      hero['b' + i] = (i < slide || (i === slide && !autoplay)) ? '1' : '0';
      hero['a' + i] = (i === slide && autoplay) ? fill : 'none';
    }

    const scrolled = !!st.scrolled;

    // Testimonials slider
    const T = 3;
    const tSlide = st.tSlide || 0;
    const tTick = st.tTick || 0;
    const tPaused = !!st.tPaused;
    const tFill = (tTick % 2 === 0 ? 'mtFillA' : 'mtFillB') + ' 9000ms linear forwards ' + (tPaused ? 'paused' : 'running');
    const tv = {};
    for (let i = 0; i < T; i++) {
      const on = i === tSlide;
      tv['to' + i] = on ? '1' : '0';
      tv['ty' + i] = on ? '0px' : '16px';
      tv['th' + i] = on ? 'false' : 'true';
      tv['tpe' + i] = on ? 'auto' : 'none';
      tv['tb' + i] = (on && !autoplay) ? '1' : '0';
      tv['ta' + i] = (on && autoplay) ? tFill : 'none';
      tv['tGo' + i] = () => this.goT(i);
    }

    // Process stepper
    const step = typeof st.step === 'number' ? st.step : 0;
    const last = 4;
    const titles = ['Consultation', 'Design', 'Proposal', 'Installation', 'Handover'];
    const steps = titles.map((title, i) => ({
      num: '0' + (i + 1),
      title: title,
      tabId: 'c-process-tab-' + i,
      ariaSelected: i === step ? 'true' : 'false',
      lineColor: accent,
      fill: i <= step ? '1' : '0',
      numColor: i === step ? '#F2EDE4' : '#8F897F',
      titleColor: i === step ? '#F2EDE4' : '#8F897F',
      font: display,
      pick: () => this.goStep(i)
    }));

    // Process panels: all five stacked, crossfading
    const pv = {};
    for (let i = 0; i < 5; i++) {
      const on = i === step;
      pv['po' + i] = on ? '1' : '0';
      pv['py' + i] = on ? '0px' : '14px';
      pv['ph' + i] = on ? 'false' : 'true';
      pv['ppe' + i] = on ? 'auto' : 'none';
      // Outgoing stage fades out quickly; the next one fades in only after it has gone (no ghosting)
      pv['pt' + i] = on
        ? 'opacity 750ms ease 380ms, transform 1000ms cubic-bezier(0.2, 0.6, 0.2, 1) 380ms'
        : 'opacity 320ms ease, transform 320ms ease';
    }

    // Form
    const errors = st.errors || {};
    const files = (st.files || []).map((name) => ({ name: name }));
    const line = (key) => (errors[key] ? '#E3A08F' : '#3A3733');

    return Object.assign({}, hero, tv, pv, {
      accent: accent,
      display: display,

      prPe: st.prEngaged === false ? 'none' : 'auto',
      tCounter: '0' + (tSlide + 1) + ' / 03',
      tPrev: () => this.goT(tSlide - 1),
      tNext: () => this.goT(tSlide + 1),

      heroPauseLabel: heroPaused ? 'Play slideshow' : 'Pause slideshow',
      heroIcon: heroPaused ? 'M8 5.5v13l11-6.5z' : 'M9 6v12M15 6v12',
      toggleHero: () => {
        const cur = this.state || {};
        const p = !cur.heroPaused;
        this.setState({ heroPaused: p, tick: (cur.tick || 0) + (p ? 0 : 1) }, () => this.startTimer());
      },
      tPauseLabel: tPaused ? 'Play testimonials' : 'Pause testimonials',
      tIcon: tPaused ? 'M8 5.5v13l11-6.5z' : 'M9 6v12M15 6v12',
      toggleT: () => {
        const cur = this.state || {};
        const p = !cur.tPaused;
        this.setState({ tPaused: p, tTick: (cur.tTick || 0) + (p ? 0 : 1) }, () => this.startTTimer());
      },
      slideNum: '0' + (slide + 1),
      prevSlide: () => { this.goSlide((slide - 1 + N) % N); this.startTimer(); },
      nextSlide: () => { this.goSlide((slide + 1) % N); this.startTimer(); },

      navBg: scrolled ? 'rgba(13, 12, 11, 0.96)' : 'rgba(13, 12, 11, 0)',
      navLine: scrolled ? '#221F1D' : 'rgba(242, 237, 228, 0.12)',
      navH: scrolled ? '76px' : '96px',
      menuOpen: !!st.menuOpen,
      menuExpanded: st.menuOpen ? 'true' : 'false',
      openMenu: () => this.setState({ menuOpen: true }),
      closeMenu: () => this.setState({ menuOpen: false }),

      steps: steps,
      activeTabId: 'c-process-tab-' + step,
      is0: step === 0,
      is1: step === 1,
      is2: step === 2,
      is3: step === 3,
      is4: step === 4,
      counter: '0' + (step + 1) + ' / 05',
      atStart: step === 0,
      atEnd: step === last,
      prevOpacity: step === 0 ? '0.3' : '1',
      nextOpacity: step === last ? '0.3' : '1',
      prev: () => this.goStep(step - 1),
      next: () => this.goStep(step + 1),
      // Swipe left/right on the stage panel (phones and tablets)
      prTouchStart: (e) => {
        const t = e.touches && e.touches[0];
        if (t) { this.swipeX = t.clientX; this.swipeY = t.clientY; }
      },
      prTouchEnd: (e) => {
        const t = e.changedTouches && e.changedTouches[0];
        if (!t || this.swipeX == null) return;
        const dx = t.clientX - this.swipeX;
        const dy = t.clientY - this.swipeY;
        this.swipeX = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) this.goStep(step + (dx < 0 ? 1 : -1));
      },

      sent: !!st.sent,
      notSent: !st.sent,
      sentName: st.sentName ? ', ' + st.sentName : '',
      hasErrName: !!errors.name,
      errName: errors.name || '',
      nameInvalid: errors.name ? 'true' : 'false',
      nameLine: line('name'),
      hasErrEmail: !!errors.email,
      errEmail: errors.email || '',
      emailInvalid: errors.email ? 'true' : 'false',
      emailLine: line('email'),
      hasErrMessage: !!errors.message,
      errMessage: errors.message || '',
      messageInvalid: errors.message ? 'true' : 'false',
      messageLine: line('message'),
      files: files,
      hasFiles: files.length > 0,
      dropLine: st.dragging ? accent : '#3A3733',
      dropBg: st.dragging ? 'rgba(196, 165, 116, 0.06)' : 'transparent',

      clearErr: (e) => {
        const key = e && e.target ? e.target.name : '';
        const cur = (this.state || {}).errors || {};
        if (key && cur[key]) {
          const nextErr = Object.assign({}, cur);
          delete nextErr[key];
          this.setState({ errors: nextErr });
        }
      },
      pickFiles: (e) => {
        const list = e && e.target && e.target.files ? Array.from(e.target.files) : [];
        this.setState({ files: list.map((f) => f.name) });
      },
      dragOver: (e) => { e.preventDefault(); if (!(this.state || {}).dragging) this.setState({ dragging: true }); },
      dragLeave: () => this.setState({ dragging: false }),
      dropFiles: (e) => {
        e.preventDefault();
        const dt = e.dataTransfer;
        const list = dt && dt.files ? Array.from(dt.files) : [];
        const input = document.getElementById('c-files');
        try { if (input && dt) input.files = dt.files; } catch (err) {}
        this.setState({ dragging: false, files: list.map((f) => f.name) });
      },
      clearFiles: () => {
        const input = document.getElementById('c-files');
        if (input) input.value = '';
        this.setState({ files: [] });
      },
      submit: (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const val = (n) => {
          const el = form.elements.namedItem(n);
          return el && typeof el.value === 'string' ? el.value.trim() : '';
        };
        const name = val('name');
        const email = val('email');
        const message = val('message');
        const nextErr = {};
        if (!name) nextErr.name = 'Please tell us your name.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextErr.email = 'Please enter a valid email address.';
        if (!message) nextErr.message = 'A line or two about the project helps us prepare.';
        if (Object.keys(nextErr).length) {
          this.setState({ errors: nextErr });
          return;
        }
        this.setState({ sent: true, sentName: name.split(/\s+/)[0], errors: {}, files: [] });
      },
      resetForm: () => this.setState({ sent: false, sentName: '', errors: {}, files: [] })
    });
  }
}

(function boot() {
  const root = document.getElementById('app');
  const comp = new Component(PROPS);
  let vals = {};
  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  const WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
  const BOOL_ATTRS = { disabled: true, hidden: true };

  function lookup(path, scope) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope || vals);
  }
  function fill(tpl) {
    return tpl.replace(HOLE, (_, p) => {
      const v = lookup(p);
      return v == null ? '' : String(v);
    });
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Lists rendered from data (the attached-files list)
  const forBlocks = Array.from(root.querySelectorAll('[data-for]')).map((el) => {
    const t = el.querySelector('template');
    const tpl = t ? t.innerHTML : '';
    if (t) t.remove();
    return { el, path: el.getAttribute('data-for'), as: el.getAttribute('data-as') || 'item', tpl, last: null };
  });

  // Attribute bindings, e.g. style="opacity: {{o0}}"
  const attrBindings = [];
  root.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((a) => {
      if (a.value.indexOf('{{') === -1) return;
      if (a.name.indexOf('data-on-') === 0 || a.name === 'data-if' || a.name === 'data-for') return;
      // data-bind-d="{{x}}" binds the "d" attribute (keeps SVG paths valid before the first render)
      const target = a.name.indexOf('data-bind-') === 0 ? a.name.slice('data-bind-'.length) : a.name;
      attrBindings.push({ el, name: target, tpl: a.value, last: undefined });
    });
  });

  // Text bindings, e.g. <span>{{slideNum}}</span>
  const textBindings = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (node.nodeValue.indexOf('{{') !== -1) textBindings.push({ node, tpl: node.nodeValue, last: undefined });
  }

  // Show/hide blocks
  const ifBlocks = Array.from(root.querySelectorAll('[data-if]')).map((el) => ({ el, path: el.getAttribute('data-if'), last: undefined }));

  function render() {
    vals = comp.renderVals() || {};

    attrBindings.forEach((b) => {
      const whole = b.tpl.match(WHOLE);
      if (BOOL_ATTRS[b.name] && whole) {
        const on = !!lookup(whole[1]);
        if (on !== b.last) {
          b.last = on;
          if (on) b.el.setAttribute(b.name, '');
          else b.el.removeAttribute(b.name);
        }
        return;
      }
      const v = fill(b.tpl);
      if (v !== b.last) {
        b.last = v;
        b.el.setAttribute(b.name, v);
      }
    });

    textBindings.forEach((b) => {
      const v = fill(b.tpl);
      if (v !== b.last) {
        b.last = v;
        b.node.nodeValue = v;
      }
    });

    ifBlocks.forEach((b) => {
      const on = !!lookup(b.path);
      if (on !== b.last) {
        b.last = on;
        b.el.style.display = on ? 'contents' : 'none';
      }
    });

    forBlocks.forEach((b) => {
      const list = lookup(b.path) || [];
      const html = list.map((item) => b.tpl.replace(HOLE, (_, p) => {
        const parts = p.trim().split('.');
        const v = parts[0] === b.as ? lookup(parts.slice(1).join('.'), item) : lookup(p);
        return v == null ? '' : escapeHtml(v);
      })).join('');
      if (html !== b.last) {
        b.last = html;
        b.el.innerHTML = html;
      }
    });
  }

  comp.__render = render;

  // Events: data-on-click="prevSlide" etc. call the matching handler
  root.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((a) => {
      if (a.name.indexOf('data-on-') !== 0) return;
      const type = a.name.slice('data-on-'.length);
      const path = a.value;
      el.addEventListener(type, (e) => {
        const fn = lookup(path);
        if (typeof fn === 'function') fn(e);
      });
    });
  });

  render();
  if (typeof comp.componentDidMount === 'function') comp.componentDidMount();
  window.addEventListener('pagehide', () => {
    if (typeof comp.componentWillUnmount === 'function') comp.componentWillUnmount();
  });
})();
