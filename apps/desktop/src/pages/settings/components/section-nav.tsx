import type { ReactNode } from "react"
import type { Section } from "../sections"
import { List, ListItem, Scroll } from "@iotabox/ui"
import { sectionMeta, SECTIONS } from "../sections"
import styles from "../settings.module.css"

export function SectionNav({ active, onChange }: Readonly<{
  active: Section
  onChange: (section: Section) => void
}>): ReactNode {
  return (
    <nav className={styles.nav}>
      <Scroll grow className={styles.navBody}>
        <List gap={1}>
          {SECTIONS.map(section => (
            <ListItem
              key={section}
              dense
              title={sectionMeta(section).label}
              selected={section === active}
              onClick={() => onChange(section)}
            />
          ))}
        </List>
      </Scroll>
    </nav>
  )
}
