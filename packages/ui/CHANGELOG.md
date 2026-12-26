# @iotabox/ui

## 0.6.3

### Patch Changes

- Updated dependencies [058b856]
- Updated dependencies [14856dc]
  - @iotabox/types@0.7.0

## 0.6.2

### Patch Changes

- 1c324b8: `Popover` 与 `Dialog` 协作: 模态框内的弹层 (如 `Select` 下拉) 层级改到模态框之上, 不再被遮罩挡住; `Popover` 定位改用 `offsetWidth` / `offsetHeight`, 展开动画的 `scale(0.98)` 不再让首次定位偏小、滚动时再回正导致面板跳动; `Popover` 展开时监听 `window` 的 `blur`, 点进沙箱 iframe 也能收起面板; `Dialog` 的焦点初始化与 Esc 监听拆开, 父组件重渲染不再把焦点从输入框抢回面板.

## 0.6.1

### Patch Changes

- Updated dependencies [2f9f01d]
  - @iotabox/types@0.6.0

## 0.6.0

### Minor Changes

- fd11148: `Text` `Heading` `Empty` `ListItem` 支持 `selectable` 放行文本选中, `Dialog` 支持 `selectableTitle`; 新增坐标锚定的 `ContextMenu` 组件.

## 0.5.1

### Patch Changes

- Updated dependencies [0185b14]
  - @iotabox/types@0.5.0

## 0.5.0

### Minor Changes

- ec08574: 扩展 `Scroll` 组件: `axis` 改为 `direction` (vertical / horizontal / both), 新增独立的 `scrollbar` (auto / none / vertical / horizontal / both) 控制自动显隐且支持拖拽的自定义滚动条, 并支持 `maxWidth`、`onScroll` 与 `ref`; `Popover`、`Panel`、`Dialog` 内部滚动改用 `Scroll` (Dialog 增加限高与内容区滚动).

### Patch Changes

- a2c11c5: 修复嵌套 Popover 的层级: 弹层 z-index 随嵌套深度递增, 子级弹层不再被外层弹层遮挡.
- Updated dependencies [31585ee]
  - @iotabox/types@0.4.0

## 0.4.0

### Minor Changes

- 7dbc16d: 新增 `Widget` 组件组 (`Widget` / `WidgetHeader` / `WidgetActions` / `WidgetContent`); 小组件尺寸改为 12 栅格跨度 `WidgetSpan`, 支持 `min` / `max` 与 `chrome`, 视图签名 `WidgetViewComponent` 增加 `size`.

### Patch Changes

- Updated dependencies [7dbc16d]
  - @iotabox/types@0.3.0

## 0.3.0

### Minor Changes

- 86cba39: `Select` 改为自绘 listbox, 不再弹原生下拉层; `Popover` 新增 `fill` 让触发器撑满父级.

## 0.2.0

### Minor Changes

- 02d290f: 颜色与间距 token 改为中性槽加色相槽, 组件 API 拆分 `variant` 与 `color`, 新增运行时主色生成
- 12e4812: 新增任务通道: `ctx.task` 创建可带进度的常驻任务, `self.stop` 支持实例自我终止, 组件库新增 `Progress`

### Patch Changes

- Updated dependencies [02d290f]
- Updated dependencies [1dcd7a2]
- Updated dependencies [12e4812]
  - @iotabox/types@0.2.0

## 0.1.1

### Patch Changes

- 9de3174: 发布流程改用 GitHub Actions 与 npm trusted publishing.
- Updated dependencies [9de3174]
  - @iotabox/types@0.1.1

## 0.1.0

### Minor Changes

- 6c367e6: 首次发布: context 类型与 capability 常量, 图标子集, UI 组件库.

### Patch Changes

- Updated dependencies [6c367e6]
  - @iotabox/types@0.1.0
