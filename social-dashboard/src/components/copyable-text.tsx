import type { ReactNode, CSSProperties } from "react"

import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { m } from "@/i18n"
import { notify } from "@/lib/notify"

export interface CopyableTextProps {
  text: string
  children?: ReactNode
  style?: CSSProperties
  tooltip?: string
}

export function CopyableText({ text, children, style, tooltip }: CopyableTextProps) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      notify.success(m.copyable_text_success())
    } catch (error) {
      console.error(m.copyable_text_failure(), error)
      notify.error(m.copyable_text_failure())
    }
  }

  const content = (
    <Button
      type="button"
      variant="ghost"
      className="copyable-text block h-auto max-w-80 truncate rounded border-0 p-0 text-left font-normal select-text hover:bg-transparent hover:text-primary"
      style={style}
      aria-label={`复制 ${text}`}
      onClick={(event) => {
        event.stopPropagation()
        void copy()
      }}
      onCopy={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void copy()
      }}
    >
      {children ?? text}
    </Button>
  )

  return tooltip ? (
    <Tooltip>
      <TooltipTrigger render={content} />
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  ) : (
    content
  )
}

export default CopyableText
