# Gromit DevTools

前端开发用 Chrome 扩展，解决两件小事：

1. **多语言切换** — 在指定站点上按 URL 查询参数（`?lang=en`）或 Cookie 快速切换语言，省得手动拼链接。
2. **深浅色验证** — 用 CDP 模拟系统偏好 `prefers-color-scheme`，走页面自己的主题逻辑，不改任何样式。

> 个人项目，不对稳定性负责，也不保证兼容所有站点。

## 安装（给不懂技术的朋友）

1. 打开 [Releases](https://github.com/grantyang-ai/chrome-extension-gromit-devtools/releases)，下载最新的 `gromit-devtools-v*.zip`。
2. 解压到一个固定目录（之后不要删，删掉扩展就失效了）。
3. Chrome 地址栏输入 `chrome://extensions`，回车。
4. 打开右上角的 **开发者模式**。
5. 点击 **加载已解压的扩展程序**，选择刚才解压出来的文件夹（里面有 `manifest.json` 的那一层）。
6. 地址栏右边出现拼图图标 → 把它固定到工具栏。

Edge 同理，地址是 `edge://extensions`。

## 使用

### 先配置站点

点击扩展图标 → **打开设置**，填写：

| 配置 | 说明 |
| --- | --- |
| 生效域名 | 每行一个，如 `example.com` 或 `*.example.org`；也接受完整 URL。留空则所有站点都不显示控件。 |
| 语言列表 | 每行 `code:名称`，如 `en:English`。`code` 会原样写进 URL/Cookie。 |
| 参数名 / Cookie 名 | 默认 `lang`。 |
| 方式 | URL 查询参数或 Cookie。 |

设置页有「填入 nothing-account / nothing-live 预设」按钮。

### 页面上的控件

被域名规则覆盖的页面右上角会出现一个小工具条：

- **语言下拉框** — 选择后写入参数并刷新。
- **主题按钮** — 点击在 `系统 → 浅色 → 深色` 之间循环，当前状态显示在按钮旁。

也可以用弹窗里的按钮快速把当前站点加入/移出生效域名。

## 深浅色模拟的原理与限制

- 通过 `chrome.debugger` 调用 `Emulation.setEmulatedMedia` 设置 `prefers-color-scheme=light|dark`，页面自身的 `matchMedia` 和 `@media` 会按真实流程响应。
- 模拟期间标签页顶部会显示「已开始调试此浏览器」；切回「系统」即断开。
- 该页已经打开了 DevTools 时扩展无法接管，主题按钮会短暂显示「失效」。
- 只对跟随系统偏好的页面有效；主题来自 `?theme` 或 `sessionStorage` 的旧页面不受影响。
- 需要 `debugger` 权限，这是 Chrome 的强制要求。

## 开发与发版

仓库无构建步骤，改完源码直接在 `chrome://extensions` 点扩展的刷新按钮即可。

发版：

```bash
# 先同步 manifest.json 的 version
git tag v0.3.0
git push github.nothing.tech v0.3.0
```

`.github/workflows/release.yml` 会：

1. 校验 tag 与 `manifest.json` 的 `version` 一致；
2. 打包 `gromit-devtools-v<version>.zip`（只含 `manifest.json` 和 `src/`）；
3. 创建 GitHub Release 并附上 zip。

也可在 Actions 页手动 `workflow_dispatch`，只产出构建产物，不发 Release。

## 参与贡献

欢迎提 Issue 和 PR，先读 [CONTRIBUTING.md](CONTRIBUTING.md)。

## License

MIT，见 [LICENSE](LICENSE)。