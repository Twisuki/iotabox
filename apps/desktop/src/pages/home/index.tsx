import type { ReactNode } from "react"
import type { PageContext } from "@/runtime/page-context"
import { Icon } from "@iotabox/icons"
import { Empty, Flex, IconButton, Scroll, Text } from "@iotabox/ui"
import { useEffect, useRef, useState } from "react"
import { scheduleWidgetLayout, setWidgetHomeElement, setWidgetLayer } from "@/runtime/host"
import { Gallery } from "./components/gallery"
import { WidgetGrid } from "./components/widget-grid"
import styles from "./home.module.css"
import { useHome } from "./hooks/home"

export function HomePage({ page }: Readonly<{ page: PageContext }>): ReactNode {
  const home = useHome(page)
  const [gallery, setGallery] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    const layer = layerRef.current
    if (root === null || layer === null)
      return
    setWidgetLayer(layer)
    setWidgetHomeElement(root)
    return () => {
      setWidgetHomeElement(null)
      setWidgetLayer(null)
    }
  }, [])

  const openGallery = (): void => {
    setGallery(true)
    void home.loadCatalog()
  }

  return (
    <div ref={rootRef} className={styles.page}>
      <header className={styles.header}>
        <Text strong>主页</Text>
        <Flex align="center" gap={1}>
          {home.editing
            ? (
                <IconButton label="添加小组件" onClick={openGallery}>
                  <Icon name="action.plus" />
                </IconButton>
              )
            : null}
          <IconButton
            label={home.editing ? "完成编辑" : "编辑主页"}
            variant={home.editing ? "solid" : "ghost"}
            onClick={home.toggleEdit}
          >
            <Icon name={home.editing ? "action.check" : "action.pencil"} />
          </IconButton>
        </Flex>
      </header>

      <Scroll grow direction="both" className={styles.body} onScroll={scheduleWidgetLayout}>
        {home.error !== null
          ? (
              <Flex direction="column" align="center" justify="center" className={styles.empty}>
                <Empty title="主页加载失败" description={home.error} selectable />
              </Flex>
            )
          : home.placements.length === 0
            ? (
                <Flex direction="column" align="center" justify="center" className={styles.empty}>
                  <Empty title="主页还是空的" description="点右上角「编辑」添加小组件" />
                </Flex>
              )
            : <WidgetGrid state={home} />}
      </Scroll>

      <div ref={layerRef} className={styles.widgetLayer} aria-hidden="true" />

      <Gallery
        open={gallery}
        items={home.catalog}
        onAdd={home.add}
        onClose={() => setGallery(false)}
      />
    </div>
  )
}
