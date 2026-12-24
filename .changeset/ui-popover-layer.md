---
"@iotabox/ui": patch
---

`Popover` 与 `Dialog` 协作: 模态框内的弹层 (如 `Select` 下拉) 层级改到模态框之上, 不再被遮罩挡住; `Popover` 定位改用 `offsetWidth` / `offsetHeight`, 展开动画的 `scale(0.98)` 不再让首次定位偏小、滚动时再回正导致面板跳动; `Popover` 展开时监听 `window` 的 `blur`, 点进沙箱 iframe 也能收起面板; `Dialog` 的焦点初始化与 Esc 监听拆开, 父组件重渲染不再把焦点从输入框抢回面板.