/**
 * ShuttersAccordion - A minimal, accessible accordion component
 * @license MIT
 */
const _instances = new WeakMap();
let _panelId = 0;

export class ShuttersAccordion {
  /**
   * @param {Object} opts
   * @param {string|Element|NodeList|Array} opts.container - Container(s) or selector
   * @param {number} opts.animationDuration - Duration in ms (default: CSS 300)
   * @param {string} opts.animationEasing - CSS easing for open and close (omit to keep the CSS curves)
   * @param {Array|string} opts.defaultOpen - 'first', 'all', 'none', or index array
   * @param {boolean} [single] - Internal: this call owns one container
   */
  constructor(opts = {}, single = false) {
    this.options = {
      container: '.shutters-accordion',
      animationDuration: 300,
      animationEasing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      defaultOpen: 'none',
      ...opts
    };
    this._durationOverride = Object.prototype.hasOwnProperty.call(opts, 'animationDuration')
      && Number.isFinite(opts.animationDuration);
    this._easingOverride = Object.prototype.hasOwnProperty.call(opts, 'animationEasing');
    this._closeEasing = this._easingOverride
      ? opts.animationEasing
      : 'cubic-bezier(0.4, 0, 0.2, 1)';
    this._handlers = [];
    this._subscriptions = [];
    this._members = null;
    this.containers = this._resolve(this.options.container);

    if (!this.containers.length) {
      throw new Error(`Shutters: no containers found for "${this.options.container}"`);
    }

    for (const el of this.containers) {
      if (_instances.has(el)) throw new Error('Shutters: container already initialized');
    }

    if (!single && this.containers.length > 1) {
      this._members = this.containers.map((el) => new ShuttersAccordion({ ...opts, container: el }, true));
      return;
    }

    this._init();
    this._engage();
    for (const el of this.containers) _instances.set(el, this);
  }

  /** Resolve container option to an array of elements */
  _resolve(c) {
    if (typeof c === 'string') return [...document.querySelectorAll(c)];
    if (c instanceof NodeList || Array.isArray(c)) return [...c];
    return [c];
  }

  /** Run a method on each per-container instance. True when this object is a group. */
  _delegate(method, args) {
    if (!this._members) return false;
    for (const member of this._members) member[method](...args);
    return true;
  }

  /** Headers that belong directly to this container */
  _headers(container) {
    return [...container.querySelectorAll(':scope > .shutters-item > .shutters-header')];
  }

  /** Header inside this container, ignoring nested accordions */
  _ownedHeader(container, target) {
    const header = target?.closest?.('.shutters-header');
    if (!header || header.closest('.shutters-item')?.parentElement !== container) return null;
    return header;
  }

  /** Write timing overrides. Defaults stay in CSS. */
  _applyTiming() {
    const dur = `${this.options.animationDuration / 1000}s`;
    for (const el of this.containers) {
      if (this._durationOverride) el.style.setProperty('--shutters-animation-duration', dur);
      if (this._easingOverride) {
        el.style.setProperty('--shutters-animation-easing', this.options.animationEasing);
        el.style.setProperty('--shutters-animation-easing-close', this._closeEasing);
      }
    }
  }

  /** ARIA, icon hiding, and inert for one header */
  _bindHeader(header) {
    header.setAttribute('role', 'button');
    header.setAttribute('tabindex', '0');
    const item = header.closest('.shutters-item');
    const content = item?.querySelector(':scope > .shutters-content');
    if (content && !content.id) {
      content.id = `sp-${++_panelId}`;
      content.dataset.shuttersId = '1';
    }
    if (content) header.setAttribute('aria-controls', content.id);
    const icon = header.querySelector(':scope > .shutters-icon');
    if (icon) icon.setAttribute('aria-hidden', 'true');
    const open = !!item?.classList.contains('opened');
    header.setAttribute('aria-expanded', open ? 'true' : 'false');
    this._setInert(content, open);
  }

  /** Closed panels leave the tab order and the accessibility tree */
  _setInert(content, isOpen) {
    if (!content) return;
    if (isOpen) content.removeAttribute('inert');
    else content.setAttribute('inert', '');
  }

  /** Set up ARIA and attach delegated listeners */
  _init() {
    for (const container of this.containers) {
      for (const header of this._headers(container)) this._bindHeader(header);

      const onClick = (e) => {
        const header = this._ownedHeader(container, e.target);
        if (header) this._toggle(header, container);
      };

      const onKey = (e) => {
        const header = this._ownedHeader(container, e.target);
        if (!header) return;
        const headers = this._headers(container);
        const i = headers.indexOf(header);
        if (i === -1) return;

        switch (e.key) {
          case 'Enter':
          case ' ':
            e.preventDefault();
            this._toggle(header, container);
            break;
          case 'ArrowDown':
            e.preventDefault();
            headers[(i + 1) % headers.length]?.focus();
            break;
          case 'ArrowUp':
            e.preventDefault();
            headers[(i - 1 + headers.length) % headers.length]?.focus();
            break;
          case 'Home':
            e.preventDefault();
            headers[0]?.focus();
            break;
          case 'End':
            e.preventDefault();
            headers[headers.length - 1]?.focus();
            break;
        }
      };

      container.addEventListener('click', onClick);
      container.addEventListener('keydown', onKey);
      this._handlers.push({ container, onClick, onKey });
    }
  }

  /**
   * Show every panel until JS runs, then snap to the real state with no animation.
   * Content stays readable if the script never loads.
   */
  _engage() {
    for (const el of this.containers) {
      el.style.setProperty('--shutters-animation-duration', '0s');
      el.classList.add('shutters-ready');
    }
    this.containers[0]?.getBoundingClientRect();
    this._applyDefaultOpen();
    this.containers[0]?.getBoundingClientRect();
    for (const el of this.containers) el.style.removeProperty('--shutters-animation-duration');
    this._applyTiming();
  }

  /** Open default items after initialization */
  _applyDefaultOpen() {
    const { defaultOpen } = this.options;
    if (defaultOpen === 'none' || defaultOpen == null) return;
    if (defaultOpen === 'first') { this.open(0); return; }
    if (defaultOpen === 'all') { this.openAll(); return; }
    if (!Array.isArray(defaultOpen)) return;

    for (const container of this.containers) {
      const total = this._headers(container).length;
      const indexes = defaultOpen.filter((i) => i >= 0 && i < total);
      if (!indexes.length) continue;
      if (container.classList.contains('shutters-autoclose')) {
        this._openHeader(container, indexes[indexes.length - 1]);
      } else {
        for (const i of indexes) this._openHeader(container, i);
      }
    }
  }

  /** Toggle a specific header within its container */
  _toggle(header, container) {
    const item = header.closest('.shutters-item');
    if (!item) return;
    const opening = !item.classList.contains('opened');
    if (opening) this._closeOthers(header, container);
    this._setState(item, header, opening);
    this._emit(container, opening ? 'shutters:open' : 'shutters:close', header, item);
  }

  /** In auto-close containers, close every item except the current one */
  _closeOthers(currentHeader, container) {
    if (!container.classList.contains('shutters-autoclose')) return;
    for (const header of this._headers(container)) {
      if (header === currentHeader) continue;
      const item = header.closest('.shutters-item');
      if (item?.classList.contains('opened')) {
        this._setState(item, header, false);
        this._emit(container, 'shutters:close', header, item);
      }
    }
  }

  /** Apply open/closed state to an item */
  _setState(item, header, isOpen) {
    item.classList.toggle('opened', isOpen);
    header.setAttribute('aria-expanded', String(isOpen));
    this._setInert(item.querySelector(':scope > .shutters-content'), isOpen);
  }

  /** Dispatch a custom event on a container */
  _emit(container, type, header, item) {
    container.dispatchEvent(new CustomEvent(type, {
      bubbles: true,
      detail: { header, item }
    }));
  }

  /** Locate an item by index inside this container */
  _byIndex(index) {
    const container = this.containers[0];
    if (!container) return null;
    const header = this._headers(container)[index];
    if (!header) return null;
    return { item: header.closest('.shutters-item'), header, container };
  }

  /** Open one local index without going through the public early-return twice */
  _openHeader(container, index) {
    const header = this._headers(container)[index];
    const item = header?.closest('.shutters-item');
    if (!item || item.classList.contains('opened')) return;
    this._closeOthers(header, container);
    this._setState(item, header, true);
    this._emit(container, 'shutters:open', header, item);
  }

  /* ---- public API ---- */

  /** Re-read headers so panels added after init get ARIA, inert, and keyboard */
  refresh() {
    if (this._delegate('refresh', [])) return this;
    for (const container of this.containers) {
      for (const header of this._headers(container)) this._bindHeader(header);
    }
    return this;
  }

  /** Open an item by index. A group runs this inside each container. */
  open(index) {
    if (this._delegate('open', [index])) return;
    const r = this._byIndex(index);
    if (!r?.item || r.item.classList.contains('opened')) return;
    this._closeOthers(r.header, r.container);
    this._setState(r.item, r.header, true);
    this._emit(r.container, 'shutters:open', r.header, r.item);
  }

  /** Close an item by index. A group runs this inside each container. */
  close(index) {
    if (this._delegate('close', [index])) return;
    const r = this._byIndex(index);
    if (!r?.item || !r.item.classList.contains('opened')) return;
    this._setState(r.item, r.header, false);
    this._emit(r.container, 'shutters:close', r.header, r.item);
  }

  /** Toggle an item by index */
  toggle(index) {
    if (this._delegate('toggle', [index])) return;
    const r = this._byIndex(index);
    if (!r) return;
    r.item.classList.contains('opened') ? this.close(index) : this.open(index);
  }

  /** Return whether a panel is open by index */
  isOpen(index) {
    if (this._members) return this._members.some((member) => member.isOpen(index));
    const r = this._byIndex(index);
    return !!r?.item.classList.contains('opened');
  }

  /** Open every item. Explicit, so auto-close does not collapse them again. */
  openAll() {
    if (this._delegate('openAll', [])) return;
    for (const container of this.containers) {
      for (const header of this._headers(container)) {
        const item = header.closest('.shutters-item');
        if (!item || item.classList.contains('opened')) continue;
        this._setState(item, header, true);
        this._emit(container, 'shutters:open', header, item);
      }
    }
  }

  /** Close every item in all containers */
  closeAll() {
    if (this._delegate('closeAll', [])) return;
    for (const container of this.containers) {
      const headers = this._headers(container);
      for (let i = 0; i < headers.length; i++) this.close(i);
    }
  }

  /** Subscribe to accordion events ('shutters:open' | 'shutters:close') */
  on(event, callback) {
    if (this._delegate('on', [event, callback])) return this;
    for (const container of this.containers) {
      container.addEventListener(event, callback);
      this._subscriptions.push({ container, event, callback });
    }
    return this;
  }

  /** Unsubscribe from accordion events */
  off(event, callback) {
    if (this._delegate('off', [event, callback])) return this;
    for (const container of this.containers) container.removeEventListener(event, callback);
    this._subscriptions = this._subscriptions.filter((s) => s.event !== event || s.callback !== callback);
    return this;
  }

  /** Tear down listeners, ARIA added by init, and timing overrides */
  destroy() {
    if (this._members) {
      for (const member of this._members) member.destroy();
      this._members = null;
      this.containers = [];
      return;
    }

    for (const { container, event, callback } of this._subscriptions) {
      container.removeEventListener(event, callback);
    }
    this._subscriptions = [];

    for (const { container, onClick, onKey } of this._handlers) {
      container.removeEventListener('click', onClick);
      container.removeEventListener('keydown', onKey);
      container.style.removeProperty('--shutters-animation-duration');
      container.style.removeProperty('--shutters-animation-easing');
      container.style.removeProperty('--shutters-animation-easing-close');
      container.classList.remove('shutters-ready');
      for (const header of this._headers(container)) {
        header.removeAttribute('role');
        header.removeAttribute('tabindex');
        header.removeAttribute('aria-expanded');
        header.removeAttribute('aria-controls');
        header.querySelector(':scope > .shutters-icon')?.removeAttribute('aria-hidden');
        const content = header.closest('.shutters-item')?.querySelector(':scope > .shutters-content');
        if (!content) continue;
        content.removeAttribute('inert');
        if (content.dataset.shuttersId) {
          content.removeAttribute('id');
          delete content.dataset.shuttersId;
        }
      }
      _instances.delete(container);
    }
    this._handlers = [];
    this.containers = [];
  }
}
