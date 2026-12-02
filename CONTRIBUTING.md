# 参与贡献

欢迎提交 Issue 和 PR。这个仓库很小，没有复杂流程，但请先读完这一页。

> 文件名按 GitHub 约定使用 `CONTRIBUTING.md`（`CONTRIBUTION.md` 不会被 GitHub 自动识别为贡献指南）。

## 适合贡献什么

- 新站点的预设（语言列表、参数名、Cookie 名等），或对现有预设的修正
- 兼容性问题：某个站点上控件不显示、语言切换后不生效、主题模拟失效
- 纯前端的小改进：交互、文案、可访问性

不适合的方向：引入构建步骤、框架、依赖或打包工具。仓库刻意保持「无构建、原生 JS、直接加载」的形态。

## 本地开发

1. Fork 并 clone 仓库。
2. Chrome 打开 `chrome://extensions`，开启「开发者模式」。
3. 「加载已解压的扩展程序」选择仓库根目录（有 `manifest.json` 的那层）。
4. 改完源码，在扩展卡片上点刷新按钮；改 `content_scripts` 后需要刷新目标页面。
5. 调试：扩展的 background/popup/options 可在 `chrome://extensions` 里点「检查视图」；内容脚本直接在页面 DevTools 里看。

没有依赖安装、没有测试套件、没有 lint 强制检查。至少要在 Chrome 里手动走一遍改动路径。

## 代码约定

- 纯 JavaScript，不引入框架、构建工具或第三方库。
- 新增文件放在 `src/` 下，保持现有命名（`popup.*` / `options.*` / `content.js` / `background.js` / `defaults.js`）。
- 新增权限需要同时改 `manifest.json` 并在 PR 里说明理由；`debugger` 这类敏感权限要特别谨慎。
- 配置默认值集中在 `src/defaults.js`，不要在多个文件里重复硬编码。
- 注释只写「为什么」，不写「做了什么」；对外行为、限制、副作用必须写清楚。
- 不顺手重构无关代码，一个 PR 只解决一件事。

## 提交 PR

1. 从 `main` 切分支：`feat/xxx`、`fix/xxx`、`docs/xxx`。
2. 本地自测，包含受影响站点的真实页面。
3. 写清改动内容、验证方式；涉及界面改动的附截图或录屏。
4. 关联对应 Issue（如有）。
5. 保持提交信息简洁，用中文或英文均可，格式建议 `feat: ...` / `fix: ...` / `docs: ...`。

PR 描述按 [.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md) 填写。

## 发布

发版由维护者操作，PR 不需要改 `manifest.json` 的 `version`。发版流程见 [README](README.md#开发与发版)。