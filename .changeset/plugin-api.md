---
"@iotabox/types": minor
---

新增插件 API 类型: `net:http` / `net:ws` capability 与 `NetApi` (`ctx.net.http.fetch`, `ctx.net.ws.connect`); 实例端点通信的 `EndpointHandler`, `EndpointCallContext` 与 `EndpointApi`; 托管进程的 `SpawnOptions`, `ProcessExit` 与新的 `SpawnHandle` (流式 stdio, `exit`, `onExit`, `alive`).
