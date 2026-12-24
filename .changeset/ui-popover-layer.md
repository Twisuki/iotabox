---
"@iotabox/ui": patch
---

`Popover` 与 `Dialog` 协作: 模态框内的弹层 (如 `Select` 下拉) 层级改到模态框之上, 不再被遮罩挡住; `Dialog` 的焦点初始化与 Esc 监听拆开, 父组件重渲染不再把焦点从输入框抢回面板.