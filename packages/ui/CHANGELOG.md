# @iotabox/ui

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
