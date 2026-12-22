/**
 * Presentation-only DOM i18n engine.
 *
 * - Inactive in default Vietnamese ('vi') mode: zero DOM mutations, zero overhead.
 * - In English ('en') mode: translates rendered UI text nodes and presentation attributes
 *   ('placeholder', 'title', 'aria-label', 'alt') while storing original Vietnamese strings
 *   in a WeakMap so toggling back to 'vi' restores the exact original UI.
 * - Never adds, removes, or reorders DOM nodes, and never touches input/textarea values,
 *   React state, or API payloads.
 */

import { VI_TO_EN } from './dictionary';
import { buildPatternRules, type PatternRule } from './patterns';

export type DomLanguage = 'vi' | 'en';

const VN_CHAR =
  /[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬĐÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴ]/;

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT']);
const TRANSLATED_ATTRS = ['placeholder', 'title', 'aria-label', 'alt'] as const;

type Tracked = { original: string; translated: string };

const textStore = new WeakMap<Text, Tracked>();
const attrStore = new WeakMap<Element, Map<string, Tracked>>();
const patternRules: PatternRule[] = buildPatternRules(translateString);

let activeLang: DomLanguage = 'vi';
let observer: MutationObserver | null = null;
let translating = false;

/** Translate a single normalized Vietnamese UI string to English. */
export function translateString(raw: string): string {
  if (!raw || !VN_CHAR.test(raw)) return raw;
  const lead = raw.match(/^\s*/)?.[0] ?? '';
  const trail = raw.match(/\s*$/)?.[0] ?? '';
  const core = raw.replace(/\s+/g, ' ').trim();
  if (!core) return raw;

  const translated = translateCore(core);
  if (translated === core) return raw;
  return `${lead}${translated}${trail}`;
}

function translateCore(core: string): string {
  const direct = VI_TO_EN[core];
  if (direct !== undefined) return direct;

  // Try without trailing colon / punctuation (e.g., "Khách hàng:" -> "Customer:")
  const punct = core.match(/^(.+?)([:;.…!?]+)$/);
  if (punct) {
    const base = VI_TO_EN[punct[1]!];
    if (base !== undefined) return `${base}${punct[2]}`;
  }

  for (const [regex, replacer] of patternRules) {
    if (regex.test(core)) {
      const result = core.replace(regex, (...args) => replacer(...(args as string[])));
      if (result !== core) return result;
    }
  }

  // Compound labels joined by ' · ' (e.g., "Mức mua · 1.0.0", "A · B")
  if (core.includes(' · ')) {
    const parts = core.split(' · ');
    const mapped = parts.map((p) => (VN_CHAR.test(p) ? translateCore(p.trim()) : p));
    const joined = mapped.join(' · ');
    if (joined !== core) return joined;
  }

  // Key: Value inline labels (e.g., "Mô hình: XGBoost", "Trạng thái: Đang hoạt động")
  const colonIdx = core.indexOf(': ');
  if (colonIdx > 0 && colonIdx < core.length - 2) {
    const left = core.slice(0, colonIdx);
    const right = core.slice(colonIdx + 2);
    const tLeft = VN_CHAR.test(left) ? translateCore(left) : left;
    const tRight = VN_CHAR.test(right) ? translateCore(right) : right;
    if (tLeft !== left || tRight !== right) return `${tLeft}: ${tRight}`;
  }

  return core;
}

function isIgnoredElement(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (cur.hasAttribute('data-i18n-ignore')) return true;
    cur = cur.parentElement;
  }
  return false;
}

function translateTextNode(node: Text) {
  const parent = node.parentElement;
  if (!parent || isIgnoredElement(parent)) return;
  const current = node.nodeValue ?? '';
  if (!current.trim()) return;

  const existing = textStore.get(node);
  if (existing && current === existing.translated) return;

  const source = existing && current === existing.original ? existing.original : current;
  if (!VN_CHAR.test(source)) {
    if (existing) textStore.delete(node);
    return;
  }
  const translated = translateString(source);
  if (translated !== source) {
    textStore.set(node, { original: source, translated });
    node.nodeValue = translated;
  }
}

function restoreTextNode(node: Text) {
  const existing = textStore.get(node);
  if (!existing) return;
  if (node.nodeValue === existing.translated) {
    node.nodeValue = existing.original;
  }
  textStore.delete(node);
}

function translateElementAttrs(el: Element) {
  if (el.closest('[data-i18n-ignore]')) return;
  if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'NOSCRIPT') return;
  for (const attr of TRANSLATED_ATTRS) {
    const current = el.getAttribute(attr);
    if (!current) continue;
    let map = attrStore.get(el);
    const existing = map?.get(attr);
    if (existing && current === existing.translated) continue;

    const source = existing && current === existing.original ? existing.original : current;
    if (!VN_CHAR.test(source)) {
      map?.delete(attr);
      continue;
    }
    const translated = translateString(source);
    if (translated !== source) {
      if (!map) {
        map = new Map();
        attrStore.set(el, map);
      }
      map.set(attr, { original: source, translated });
      el.setAttribute(attr, translated);
    }
  }
}

function restoreElementAttrs(el: Element) {
  const map = attrStore.get(el);
  if (!map) return;
  for (const [attr, existing] of map.entries()) {
    if (el.getAttribute(attr) === existing.translated) {
      el.setAttribute(attr, existing.original);
    }
  }
  attrStore.delete(el);
}

function walkSubtree(root: Node, mode: 'translate' | 'restore') {
  if (root.nodeType === Node.TEXT_NODE) {
    if (mode === 'translate') translateTextNode(root as Text);
    else restoreTextNode(root as Text);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;

  if (root.nodeType === Node.ELEMENT_NODE) {
    const el = root as Element;
    if (mode === 'translate') translateElementAttrs(el);
    else restoreElementAttrs(el);
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let cur: Node | null = walker.nextNode();
  while (cur) {
    if (cur.nodeType === Node.TEXT_NODE) {
      if (mode === 'translate') translateTextNode(cur as Text);
      else restoreTextNode(cur as Text);
    } else if (cur.nodeType === Node.ELEMENT_NODE) {
      if (mode === 'translate') translateElementAttrs(cur as Element);
      else restoreElementAttrs(cur as Element);
    }
    cur = walker.nextNode();
  }
}

function ensureObserver() {
  if (observer || typeof MutationObserver === 'undefined' || !document.body) return;
  observer = new MutationObserver((mutations) => {
    if (activeLang !== 'en' || translating) return;
    translating = true;
    try {
      for (const m of mutations) {
        if (m.type === 'characterData' && m.target.nodeType === Node.TEXT_NODE) {
          translateTextNode(m.target as Text);
        } else if (m.type === 'attributes' && m.target.nodeType === Node.ELEMENT_NODE) {
          translateElementAttrs(m.target as Element);
        } else if (m.type === 'childList') {
          m.addedNodes.forEach((node) => walkSubtree(node, 'translate'));
        }
      }
    } finally {
      translating = false;
    }
  });
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...TRANSLATED_ATTRS],
  });
}

function stopObserver() {
  observer?.disconnect();
  observer = null;
}

export function setDomLanguage(lang: DomLanguage) {
  activeLang = lang;
  if (typeof document === 'undefined') return;
  const run = () => {
    if (!document.body) return;
    translating = true;
    try {
      if (lang === 'en') {
        walkSubtree(document.body, 'translate');
        ensureObserver();
      } else {
        stopObserver();
        walkSubtree(document.body, 'restore');
      }
    } finally {
      translating = false;
    }
  };
  if (document.body) run();
  else window.addEventListener('DOMContentLoaded', run, { once: true });
}
