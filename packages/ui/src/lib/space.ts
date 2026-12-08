import styles from "./space.module.css"

export type Space = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

export const gapClass: Record<Space, string | undefined> = {
  1: styles.gap1,
  2: styles.gap2,
  3: styles.gap3,
  4: styles.gap4,
  5: styles.gap5,
  6: styles.gap6,
  7: styles.gap7,
  8: styles.gap8,
  9: styles.gap9,
}

export const paddingClass: Record<Space, string | undefined> = {
  1: styles.padding1,
  2: styles.padding2,
  3: styles.padding3,
  4: styles.padding4,
  5: styles.padding5,
  6: styles.padding6,
  7: styles.padding7,
  8: styles.padding8,
  9: styles.padding9,
}

export const marginClass: Record<Space, string | undefined> = {
  1: styles.margin1,
  2: styles.margin2,
  3: styles.margin3,
  4: styles.margin4,
  5: styles.margin5,
  6: styles.margin6,
  7: styles.margin7,
  8: styles.margin8,
  9: styles.margin9,
}
