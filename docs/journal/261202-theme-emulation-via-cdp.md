# 2026-12-02 深色模式验证改为 CDP 模拟系统偏好

## 背景

Gromit DevTools 原本通过写 `data-theme`、加 `theme-*` 类名、设置 `color-scheme`、注入 `filter: invert()` 来切深色。这绕开了被测页面自己的主题代码，验证不到真实路径。

nothing-live 的 v2 页面由 `src/_layouts/default/theme.hbs` 决定主题：`matchMedia('(prefers-color-scheme: dark)')` + `@media (prefers-color-scheme: dark)`，并跟随系统切换。旧版页面（路径不含 `/v2/`）才用 `?theme` / `sessionStorage`。

## 决策

用 CDP 模拟系统偏好，不碰样式：

- `chrome.debugger.attach({tabId}, '1.3')`
- `Emulation.setEmulatedMedia({ media: '', features: [{ name: 'prefers-color-scheme', value: 'light|dark' }] })`

代价：manifest 需 `debugger` 权限，模拟期间标签页出现「已开始调试此浏览器」提示条；页面已开 DevTools 时无法接管。切回「系统」执行 `chrome.debugger.detach`。

## 改动

- 新增 `src/background.js`：按 tab 维护模拟状态（`chrome.storage.session`），处理 content 的 `gdt:theme:get/set` 消息；`onDetach` / `tabs.onRemoved` 清理。
- `src/content.js`：删除全部样式注入与持久化逻辑；控件主题按钮改为 系统→浅色→深色 循环，显示当前态。
- `src/defaults.js`、`src/options.js`、`src/options.html`：移除 9 项主题配置（`themeMode`/`themeTarget`/`themeAttr`/`themeDarkValue`/`themeLightValue`/`themeClassPrefix`/`themeStorage`/`themeStorageKey`/`themeUrlParam`）。
- `manifest.json`：加 `debugger` 权限与 service worker，版本 0.3.0。

## 深色失效的根因（已修）

同一扩展对同一 tab 第二次 `chrome.debugger.attach` 抛：

```
Another debugger is already attached to the tab with id: N.
```

Chrome 不区分「自己已附着」和「外部占用」。原实现把 `/Another debugger/` 当致命冲突直接报错，控件显示「失效」。

循环是 系统→浅色→深色：第一次点只到浅色，第二次点必失败，所以深色永远到不了。

修复（`src/background.js`）：

- `attach()` 对 `already attached` 一律放行，真实占用交给 `sendCommand` 判定（`background.js:38`）。
- `apply()` 已知附着时跳过 attach；`sendCommand` 失败才报错并清状态（`background.js:56`）。

## 验证

环境：Chrome 158 已移除 `--load-extension`，改用 Playwright 缓存里的 Chrome for Testing 156；通过 `--remote-debugging-pipe` 驱动，无需开放端口。本机 HTTP server 启动被权限策略拦截，改用 `file://` 测试页。

实测结果：

- 修复前：c1 浅色成功；c2 `dark:false`、控件「失效」、`无法接管该标签页`。
- 修复后：c1 `dark:false`、c2 `dark:true`、c3 回到系统（`tabThemes` 清空，自动 detach）。
- CDP 模拟本身正常：测试页 `@media (prefers-color-scheme: dark)` 与 `matchMedia` 均随切换，`background-color` 在 `rgb(255,255,255)` / `rgb(0,0,0)` 间变化。

## 遗留

- 真实 nothing-live 页面未做端到端验证：本机 8081 是 Dependency-Track、5173 是 Pass IELTS，dev server 未运行。
- 旧版页面（非 v2）主题来自 `?theme` / `sessionStorage`，不受系统模拟影响；如需验证另加模式。
- 首次绘制（换页白闪）场景无法用此方式验证：content 在 `document_idle` 才注入，模拟发生在页面加载之后；需要预附着（导航前 attach）才能覆盖。
- 扩展更新后需在 `chrome://extensions` 重载，并刷新已打开页面，旧 content script 不会自动换代码。