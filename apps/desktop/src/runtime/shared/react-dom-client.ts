// 不要改成 export *: react-dom/client 是 CJS, blob 载入的插件绕过 Vite 的具名导入重写.
// 显式列出 createRoot 与 hydrateRoot, 插件产物里的具名导入才能解析.
export { createRoot, hydrateRoot, version } from "react-dom/client"
