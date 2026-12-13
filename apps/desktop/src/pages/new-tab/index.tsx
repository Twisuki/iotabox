import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { Empty, Flex } from "@iotabox/ui"
import styles from "./new-tab.module.css"

export function NewTabPage(): ReactNode {
  return (
    <Flex direction="column" justify="center" align="center" className={styles.page}>
      <Empty
        icon={<Icon name="plugin.puzzle" />}
        title="新标签页"
        description="从顶栏的插件列表打开一个插件"
      />
    </Flex>
  )
}
