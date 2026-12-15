import type { ReactNode } from "react"
import type { BuiltinWidgetProps } from ".."
import { useEffect, useState } from "react"
import styles from "./clock.module.css"

const TICKS = Array.from({ length: 12 }, (_, index) => index * 30)

function pad(value: number): string {
  return value.toString().padStart(2, "0")
}

function useNow(): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date())
    }, 250)

    return () => {
      clearInterval(timer)
    }
  }, [])

  return now
}

function Digital({ now, seconds }: Readonly<{ now: Date, seconds: boolean }>): ReactNode {
  return (
    <div className={styles.digital}>
      <span className={styles.time}>
        {pad(now.getHours())}
        :
        {pad(now.getMinutes())}
      </span>
      {seconds
        ? <span className={styles.seconds}>{pad(now.getSeconds())}</span>
        : null}
    </div>
  )
}

function Analog({ now, seconds }: Readonly<{ now: Date, seconds: boolean }>): ReactNode {
  const sec = now.getSeconds()
  const min = now.getMinutes()
  const hour = now.getHours()
  const hourAngle = ((hour % 12) + min / 60) * 30
  const minuteAngle = (min + sec / 60) * 6
  const secondAngle = sec * 6

  return (
    <svg className={styles.analog} viewBox="0 0 100 100" aria-hidden="true">
      <circle className={styles.face} cx="50" cy="50" r="46" />
      {TICKS.map(angle => (
        <line
          key={angle}
          className={styles.tick}
          x1="50"
          y1="6"
          x2="50"
          y2="11"
          transform={`rotate(${angle} 50 50)`}
        />
      ))}
      <line className={styles.hour} x1="50" y1="52" x2="50" y2="28" transform={`rotate(${hourAngle} 50 50)`} />
      <line className={styles.minute} x1="50" y1="54" x2="50" y2="16" transform={`rotate(${minuteAngle} 50 50)`} />
      {seconds
        ? <line className={styles.second} x1="50" y1="58" x2="50" y2="12" transform={`rotate(${secondAngle} 50 50)`} />
        : null}
      <circle className={styles.pin} cx="50" cy="50" r="2.4" />
    </svg>
  )
}

/** 内置时钟: 表面 (数字 / 指针) 与秒 (显示 / 隐藏) 两组模式 */
export function ClockWidget({ modes }: Readonly<BuiltinWidgetProps>): ReactNode {
  const now = useNow()
  const seconds = modes.seconds !== "hide"

  return (
    <div className={styles.clock}>
      {modes.face === "analog"
        ? <Analog now={now} seconds={seconds} />
        : <Digital now={now} seconds={seconds} />}
    </div>
  )
}
