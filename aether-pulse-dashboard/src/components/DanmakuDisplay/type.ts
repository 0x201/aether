import type { Danmaku } from "@/types/danmaku"

export interface DanmakuDisplayProps {
  danmakuList: Danmaku[]
  autoScroll?: boolean
}
