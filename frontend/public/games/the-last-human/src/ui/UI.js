// Lightweight DOM builder & shared UI helpers using generated procedural ICONS
import { ICONS } from '../art.js';
import { RES } from '../config.js';
import { S } from '../systems/Services.js';

export const uiRoot = () => document.getElementById('ui');

export function clearUI() {
  const root = uiRoot();
  if (root) root.innerHTML = '';
}

export function h(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  for (const ch of Array.isArray(children) ? children : [children]) {
    if (ch == null || ch === false) continue;
    el.appendChild(typeof ch === 'string' ? document.createTextNode(ch) : ch);
  }
  return el;
}

export function iconImg(key, cls = '') {
  const src = ICONS[key];
  if (!src) return h('span', { class: cls });
  return h('img', { src, class: cls, alt: '' });
}

export function costBadges(cost, resMgr) {
  const wrap = h('div', { class: 'cost' });
  const entries = Object.entries(cost || {});
  if (!entries.length) {
    wrap.appendChild(h('span', { text: 'FREE' }));
    return wrap;
  }
  for (const [k, amt] of entries) {
    const ok = !resMgr || resMgr.get(k) >= amt;
    wrap.appendChild(
      h('span', { class: ok ? '' : 'no', title: RES[k]?.name || k }, [
        iconImg('ic_' + k),
        `${amt}`,
      ])
    );
  }
  return wrap;
}

export function btn(label, onClick, cls = '') {
  return h('button', {
    class: `btn ${cls}`.trim(),
    onClick: (e) => {
      e.stopPropagation();
      S.sound.unlock();
      if (onClick) onClick(e);
    },
  }, label);
}
