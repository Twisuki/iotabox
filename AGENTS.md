# iotabox

只描述架构约定, 其余规范沿用全局 `AGENTS.md`.

## 架构

- 公共契约: `packages/types` `ui` `icons` 对外发布; `plugins/*` 内置插件只依赖它们与 `react`.
- 宿主内部: `packages/{bridge,core,context,plugin,plugin-build,pi-extension}` 与 `apps/desktop/src/runtime`, 插件不得引用.
- 应用内共享: `src/components` 只放应用壳 (顶栏 / 标签栏 / 通知 / 弹窗 / 错误边界); 单页使用的组件留在 `src/pages/<name>/`.
- 页面是目录: `index.tsx` + 同目录组件, 组件名不重复页面名; 文件超过 8 个时再建 `components/`.
- 包按域拆文件, `src/index.ts` 只做 re-export, 对外导出路径不变; 插件入口固定 `src/index.tsx`, 只做组装, 其余放 `sections/` `components/` `lib/` `hooks/`.
- 命名: 小写连字符; 业务域由目录表达 (`store/auth.ts`), 不在文件名里复述; 样式与组件同目录.
- 长度: 文件 120 行 (上限 300), 函数 40 行 (上限 60), 目录 8 个文件 (上限 12); 超过上限当场处理, 拆不动时在文件头用一行注释说明.
