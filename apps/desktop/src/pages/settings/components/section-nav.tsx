import type { ReactNode } from "react"
import type { Section } from "../sections"
import { cx } from "@iotabox/ui"
import { sectionMeta, SECTIONS } from "../sections"
import styles from "../settings.module.css"

export function SectionNav({ active, onChange }: Readonly<{
  active: Section
  onChange: (section: Section) => void
}>): ReactNode {
  return (
    <nav className={styles.nav} aria-label="设置栏目">
      {SECTIONS.map(section => (
        <button
          key={section}
          type="button"
          className={cx(styles.tab, section === active && styles.tabActive)}
          aria-current={section === active
            ? "page"
            : undefined}
          onClick={() => onChange(section)}
        >
          {sectionMeta(section).label}
        </button>
      ))}
    </nav>
  )
}
