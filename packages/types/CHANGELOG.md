# @iotabox/types

## 0.7.0

### Minor Changes

- 058b856: HostSettings 增加 startup.page 启动页设置
- 14856dc: toast API 收紧为纯文本: `ctx.toast(text: string): Promise<void>`, 移除 ToastOptions / ToastHandle 与级别 / 超时 / 手动关闭, NotifyOptions 独立

## 0.6.0

### Minor Changes

- 2f9f01d: `PluginDefinition` 新增 `icon` 组件字段与 `IconComponent` 类型, 用于插件自带图标并覆盖清单 `icon` 名称.

## 0.5.0

### Minor Changes

- 0185b14: 新增插件 API 类型: `net:http` / `net:ws` capability 与 `NetApi` (`ctx.net.http.fetch`, `ctx.net.ws.connect`); 实例端点通信的 `EndpointHandler`, `EndpointCallContext` 与 `EndpointApi`; 托管进程的 `SpawnOptions`, `ProcessExit` 与新的 `SpawnHandle` (流式 stdio, `exit`, `onExit`, `alive`).

## 0.4.0

### Minor Changes

- 31585ee: `WidgetPlacement` 新增可选 `title` 字段, 供小组件通过 `ctx.ui.setTitle` 设置摆放标题.

## 0.3.0

### Minor Changes

- 7dbc16d: 新增 `Widget` 组件组 (`Widget` / `WidgetHeader` / `WidgetActions` / `WidgetContent`); 小组件尺寸改为 12 栅格跨度 `WidgetSpan`, 支持 `min` / `max` 与 `chrome`, 视图签名 `WidgetViewComponent` 增加 `size`.

## 0.2.0

### Minor Changes

- 02d290f: 颜色与间距 token 改为中性槽加色相槽, 组件 API 拆分 `variant` 与 `color`, 新增运行时主色生成
- 1dcd7a2: 新增键盘快捷键设置 `settings.keyboard` 与默认值 `DEFAULT_KEYBOARD`, 包含重开标签, 重启标签与全屏
- 12e4812: 新增任务通道: `ctx.task` 创建可带进度的常驻任务, `self.stop` 支持实例自我终止, 组件库新增 `Progress`

## 0.1.1

### Patch Changes

- 9de3174: 发布流程改用 GitHub Actions 与 npm trusted publishing.

## 0.1.0

### Minor Changes

- 6c367e6: 首次发布: context 类型与 capability 常量, 图标子集, UI 组件库.
