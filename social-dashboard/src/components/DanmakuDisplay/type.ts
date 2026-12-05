import type { Danmaku } from "@/interface/danmaku/type"

export interface DanmakuDisplayProps {
  danmakuList: Danmaku[]
  autoScroll?: boolean
}
