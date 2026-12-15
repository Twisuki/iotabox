import { useEffect, useState } from "react"
import { dateKey } from "../lib/model"

/** 本地日期 YYYY-MM-DD, 每分钟刷新一次 */
export function useToday(): string {
  const [today, setToday] = useState(() => dateKey(new Date()))

  useEffect(() => {
    const timer = setInterval(() => {
      const next = dateKey(new Date())
      setToday(current => current === next
        ? current
        : next)
    }, 60_000)

    return () => {
      clearInterval(timer)
    }
  }, [])

  return today
}
