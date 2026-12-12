// 不要改成 export *: react/jsx-runtime 是 CJS, blob 载入的插件绕过 Vite 的具名导入重写.
// 显式列出 jsx 与 jsxs, 插件产物里的 import { jsx } 才能解析.
export { Fragment, jsx, jsxs } from "react/jsx-runtime"
