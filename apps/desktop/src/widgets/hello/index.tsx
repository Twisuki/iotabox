import type { ReactNode } from "react"
import { Flex, Text } from "@iotabox/ui"
import styles from "./hello.module.css"

/** 内置小组件的参考实现: 不接实例, 直接用宿主组件渲染 */
export function HelloWidget(): ReactNode {
  return (
    <Flex justify="center" align="center" className={styles.hello}>
      <Text strong size="lg">Hello World</Text>
    </Flex>
  )
}
