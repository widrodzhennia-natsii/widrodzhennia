import React from 'react';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  clearModalStackForTests,
  getModalStackDepth,
  isTopmostModal,
  registerModal,
  unregisterModal,
} from '../modalStackManager';
import { resolveModalMaxWidth, Modal } from '../../../components/ui/Modal';
import {
  clearViewDraft,
  loadViewDraft,
  saveViewDraft,
} from '../../storage/viewDraftPersistence';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k) => (store.has(k) ? store.get(k)! : null),
    key: (idx) => Array.from(store.keys())[idx] ?? null,
    removeItem: (k) => {
      store.delete(k);
    },
    setItem: (k, v) => {
      store.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return store;
}

describe('modalStackManager', () => {
  beforeEach(() => {
    clearModalStackForTests();
  });

  it('tracks nested modals so only the topmost responds to Escape', () => {
    registerModal('outer');
    registerModal('inner');

    expect(getModalStackDepth()).toBe(2);
    expect(isTopmostModal('outer')).toBe(false);
    expect(isTopmostModal('inner')).toBe(true);

    unregisterModal('inner');
    expect(getModalStackDepth()).toBe(1);
    expect(isTopmostModal('outer')).toBe(true);

    unregisterModal('outer');
    expect(getModalStackDepth()).toBe(0);
    expect(isTopmostModal('outer')).toBe(false);
  });

  it('promotes a re-registered modal to the top without duplicating entries', () => {
    registerModal('m1');
    registerModal('m2');
    registerModal('m1');

    expect(getModalStackDepth()).toBe(2);
    expect(isTopmostModal('m1')).toBe(true);
    expect(isTopmostModal('m2')).toBe(false);
  });
});

describe('Modal resolveModalMaxWidth and closed SSR safety', () => {
  it('supports extended Tailwind sizes and arbitrary pixel/rem widths', () => {
    expect(resolveModalMaxWidth('max-w-lg')).toBe('512px');
    expect(resolveModalMaxWidth('max-w-6xl')).toBe('1152px');
    expect(resolveModalMaxWidth('max-w-7xl')).toBe('1280px');
    expect(resolveModalMaxWidth('max-w-full')).toBe('100%');
    expect(resolveModalMaxWidth('max-w-[960px]')).toBe('960px');
    expect(resolveModalMaxWidth('max-w-[60rem]')).toBe('60rem');
    expect(resolveModalMaxWidth('unknown-class')).toBe('540px');
  });

  it('returns empty markup safely when closed in SSR environment', () => {
    const html = renderToStaticMarkup(
      React.createElement(Modal, {
        isOpen: false,
        onClose: vi.fn(),
        title: 'Тестова модалка',
        children: React.createElement('div', null, 'вміст'),
      })
    );
    expect(html).toBe('');
  });
});

describe('viewDraftPersistence', () => {
  beforeEach(() => {
    installMemoryLocalStorage();
  });

  it('saves, loads, and clears versioned drafts safely', () => {
    expect(saveViewDraft('test_draft_key', 1, { tab: 'diary', query: 'дроби' })).toBe(true);

    const loaded = loadViewDraft('test_draft_key', 1, { tab: 'schedule', query: '' });
    expect(loaded.value).toEqual({ tab: 'diary', query: 'дроби' });
    expect(typeof loaded.restoredAt).toBe('number');

    clearViewDraft('test_draft_key');
    const afterClear = loadViewDraft('test_draft_key', 1, { tab: 'schedule', query: '' });
    expect(afterClear.value).toEqual({ tab: 'schedule', query: '' });
    expect(afterClear.restoredAt).toBeNull();
  });

  it('ignores incompatible draft versions and corrupt JSON', () => {
    saveViewDraft('versioned_key', 1, { step: 3 });
    const wrongVer = loadViewDraft('versioned_key', 2, { step: 0 });
    expect(wrongVer.value).toEqual({ step: 0 });
    expect(wrongVer.restoredAt).toBeNull();

    localStorage.setItem('corrupt_key', '{not valid json');
    const corrupt = loadViewDraft('corrupt_key', 1, { ok: true });
    expect(corrupt.value).toEqual({ ok: true });
    expect(corrupt.restoredAt).toBeNull();
  });

  it('blocks sensitive keys (PIN / password / authorGate / secret) and oversized payloads', () => {
    expect(saveViewDraft('authorGate_pin_draft', 1, { pin: '1234' })).toBe(false);
    expect(saveViewDraft('user_secret_token', 1, { token: 'abc' })).toBe(false);
    expect(loadViewDraft('authorGate_pin_draft', 1, { pin: '' }).value).toEqual({ pin: '' });

    const huge = 'x'.repeat(140 * 1024);
    expect(saveViewDraft('huge_draft_key', 1, { text: huge })).toBe(false);
  });
});
