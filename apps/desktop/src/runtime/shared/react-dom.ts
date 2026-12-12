// 不要改成 export *: react-dom 是 CJS, blob 载入的插件绕过 Vite 的具名导入重写.
// 具名导出必须在这里显式列出, Vite 会把它们转成对 default 属性的访问.
export {
  browser,
  createPortal,
  flushSync,
  preconnect,
  prefetchDNS,
  preinit,
  preinitModule,
  preload,
  preloadModule,
  requestFormReset,
  unstable_batchedUpdates,
  useFormState,
  useFormStatus,
  version,
} from "react-dom"
export { default } from "react-dom"
