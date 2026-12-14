import type { ReactNode } from "react"
import type { PageContext } from "@/runtime/page-context"
import { Button, Empty, Flex, Text } from "@iotabox/ui"
import { useState } from "react"
import { Gallery } from "./components/gallery"
import { WidgetGrid } from "./components/widget-grid"
import styles from "./home.module.css"
import { useHome } from "./hooks/home"

export function HomePage({ page }: Readonly<{ page: PageContext }>): ReactNode {
  const home = useHome(page)
  const [gallery, setGallery] = useState(false)

  const openGallery = (): void => {
    setGallery(true)
    void home.loadCatalog()
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Text strong>主页</Text>
        <Flex align="center" gap={2}>
          {home.editing
            ? <Button size="sm" onClick={openGallery}>添加小组件</Button>
            : null}
          <Button size="sm" variant="outline" onClick={home.toggleEdit}>
            {home.editing ? "完成" : "编辑"}
          </Button>
        </Flex>
      </header>

      <div className={styles.body}>
        {home.error !== null
          ? (
              <Flex direction="column" align="center" justify="center" className={styles.empty}>
                <Empty title="主页加载失败" description={home.error} />
              </Flex>
            )
          : home.placements.length === 0
            ? (
                <Flex direction="column" align="center" justify="center" className={styles.empty}>
                  <Empty title="主页还是空的" description="点右上角「编辑」添加小组件" />
                </Flex>
              )
            : <WidgetGrid state={home} />}
      </div>

      <Gallery
        open={gallery}
        items={home.catalog}
        onAdd={home.add}
        onClose={() => setGallery(false)}
      />
    </div>
  )
}
