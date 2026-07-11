/**
 * Test setup file for Vitest 4.x + happy-dom.
 * happy-dom provides localStorage, so we only override for missing globals.
 */

import '@testing-library/jest-dom';

// Only mock localStorage if not provided by the environment
if (typeof globalThis.localStorage === 'undefined') {
  const localStorageMock = (() => {
    let store = {};
    return {
      getItem: (key) => store[key] ?? null,
      setItem: (key, value) => { store[key] = String(value); },
      removeItem: (key) => { delete store[key]; },
      clear: () => { store = {}; },
      get length() { return Object.keys(store).length; },
      key: (i) => Object.keys(store)[i] ?? null,
    };
  })();
  globalThis.localStorage = localStorageMock;
}

// Mock window.location if needed
if (typeof globalThis.window?.location === 'undefined') {
  delete globalThis.window.location;
  globalThis.window.location = { href: '', origin: 'http://localhost', assign: () => {}, replace: () => {} };
}

// Mock window.matchMedia if needed
if (typeof globalThis.window?.matchMedia !== 'function') {
  Object.defineProperty(globalThis.window, 'matchMedia', {
    writable: true,
    value: (query) => ({
      matches: false, media: query, onchange: null,
      addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

// Mock ResizeObserver if needed
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
}

// Suppress console.error for expected test errors
const originalError = console.error;
beforeAll(() => {
  console.error = (...args) => {
    if (typeof args[0] === 'string' && (
      args[0].includes('Warning: ReactDOM.render') ||
      args[0].includes('act(') ||
      args[0].includes('Not implemented')
    )) return;
    originalError.call(console, ...args);
  };
});
afterAll(() => { console.error = originalError; });