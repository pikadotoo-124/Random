/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DomElementLike {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
}

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);

/**
 * Pure predicate identifying DOM elements where user text typing is active
 * (text inputs, textareas, contentEditable regions). Works safely in both Browser & Node tests.
 */
export function isDomTextInputElement(el: DomElementLike | null | undefined): boolean {
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'TEXTAREA') return true;
  if (tag === 'INPUT') {
    const rawType = typeof el.getAttribute === 'function' ? el.getAttribute('type') : null;
    const normType = (rawType || 'text').trim().toLowerCase();
    return !NON_TEXT_INPUT_TYPES.has(normType);
  }
  return false;
}

export function isDomTextInputFocused(): boolean {
  if (typeof document === 'undefined') return false;
  return isDomTextInputElement(document.activeElement as DomElementLike | null);
}
