'use strict';

/*
 * 深色模式通过 CDP 模拟系统偏好实现：
 * Emulation.setEmulatedMedia({ features: [{ name: 'prefers-color-scheme', value }] })
 * 页面自身的 matchMedia / @media (prefers-color-scheme) 会按真实流程响应，不碰任何样式。
 */

const STATE_KEY = 'tabThemes';
const CYCLE = ['system', 'light', 'dark'];
const states = new Map(); // tabId -> 'light' | 'dark'；'system' 即不存在于表中

restore();

async function restore() {
  const stored = (await chrome.storage.session.get({ [STATE_KEY]: {} }))[STATE_KEY] || {};
  let changed = false;
  for (const [tabIdText, theme] of Object.entries(stored)) {
    const tabId = Number(tabIdText);
    try {
      await apply(tabId, theme);
      states.set(tabId, theme);
    } catch (e) {
      changed = true;
    }
  }
  if (changed) persist();
}

function persist() {
  const obj = {};
  for (const [tabId, theme] of states) obj[tabId] = theme;
  return chrome.storage.session.set({ [STATE_KEY]: obj });
}

const ATTACH_ERROR = '无法接管该标签页：可能 DevTools 或其它调试器已附着。';

async function attach(tabId) {
  try {
    await chrome.debugger.attach({ tabId }, '1.3');
  } catch (e) {
    // 同一扩展重复 attach 也报 "Another debugger is already attached"，不能据此判定失败；
    // 真正的占用会在下面的 sendCommand 上暴露。
    if (!/already attached/i.test(String(e && e.message))) throw new Error(ATTACH_ERROR);
  }
}

async function detach(tabId) {
  try {
    await chrome.debugger.detach({ tabId });
  } catch (e) {
    /* 未附着，忽略 */
  }
}

async function apply(tabId, theme) {
  if (theme === 'system') {
    await detach(tabId);
    return;
  }
  if (!states.has(tabId)) await attach(tabId);
  try {
    await chrome.debugger.sendCommand({ tabId }, 'Emulation.setEmulatedMedia', {
      media: '',
      features: [{ name: 'prefers-color-scheme', value: theme }]
    });
  } catch (e) {
    states.delete(tabId);
    await persist();
    throw new Error(ATTACH_ERROR);
  }
}

async function setTheme(tabId, theme) {
  if (!CYCLE.includes(theme)) theme = 'system';
  if (theme === 'system') {
    states.delete(tabId);
    await persist();
    await detach(tabId);
  } else {
    await apply(tabId, theme);
    states.set(tabId, theme);
    await persist();
  }
  return theme;
}

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg || typeof msg.type !== 'string' || msg.type.indexOf('gdt:theme:') !== 0) return;
  const tabId = sender.tab && sender.tab.id;
  if (tabId == null) {
    sendResponse({ theme: 'system' });
    return;
  }
  (async function () {
    try {
      if (msg.type === 'gdt:theme:get') {
        sendResponse({ theme: states.get(tabId) || 'system' });
      } else if (msg.type === 'gdt:theme:set') {
        sendResponse({ theme: await setTheme(tabId, msg.theme) });
      }
    } catch (e) {
      sendResponse({ error: String((e && e.message) || e) });
    }
  })();
  return true;
});

chrome.debugger.onDetach.addListener(function (source) {
  const tabId = source.tabId;
  if (tabId == null || !states.has(tabId)) return;
  states.delete(tabId);
  persist();
  chrome.tabs.sendMessage(tabId, { type: 'gdt:theme:changed', theme: 'system' }).catch(function () {});
});

chrome.tabs.onRemoved.addListener(function (tabId) {
  if (states.delete(tabId)) persist();
});