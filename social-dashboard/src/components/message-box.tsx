import dayjs from "dayjs"
import { Bell, Trash2 } from "lucide-react"
import React from "react"

import { useMessage } from "@/app/providers/message-provider"
import { m } from "@/i18n"
import type { Message } from "@/interface/Message"

import { Badge } from "./ui/badge"
import { Button } from "./ui/button"
import { Popover, PopoverContent, PopoverTrigger, PopoverTitle } from "./ui/popover"

const renderMessageLabel = (message: Message) => {
  if (message.kind === "analytics") {
    const formattedTime = dayjs(message.completedAt).format("YYYY-MM-DD HH:mm:ss")
    return (
      <div style={{ width: "300px" }}>
        <div>
          <strong>{m.msg_box_analytics_room_label({ roomId: message.roomId })}</strong>
        </div>
        <div>{m.msg_box_analytics_period_label({ periodType: message.periodType })}</div>
        <div>{m.msg_box_analytics_start_date_label({ startDate: message.startDate })}</div>
        <div>{m.msg_box_analytics_end_date_label({ endDate: message.endDate })}</div>
        <div>
          {m.msg_box_analytics_frequencies_count_label({
            frequenciesCount: message.frequenciesCount,
          })}
        </div>
        <div>{m.msg_box_analytics_time_label({ time: formattedTime })}</div>
      </div>
    )
  }

  if (message.kind === "danmaku") {
    const formattedTime = dayjs(message.timestamp).format("YYYY-MM-DD HH:mm:ss")
    return (
      <div>
        <div>
          <strong>{m.msg_box_danmaku_user_label({ userName: message.userName })}</strong>
        </div>
        <div>{m.msg_box_danmaku_content_label({ content: message.content })}</div>
        <div>{m.msg_box_danmaku_time_label({ time: formattedTime })}</div>
      </div>
    )
  }

  const formattedTime = dayjs(message.timestamp).format("YYYY-MM-DD HH:mm:ss")
  return (
    <div>
      <div>
        <strong>{message.title}</strong>
      </div>
      <div>{message.message}</div>
      <div>{m.msg_box_default_time_label({ time: formattedTime })}</div>
    </div>
  )
}

const MessageBox: React.FC = () => {
  const { messages, unreadCount, markAsRead, clearAll } = useMessage()

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={`通知, ${unreadCount} 条未读`}
          />
        }
      >
        <Bell />
        {unreadCount > 0 && (
          <Badge className="absolute -top-1 -right-1 px-1 text-[10px]">{unreadCount}</Badge>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
        <PopoverTitle>通知</PopoverTitle>
        <div className="max-h-96 space-y-1 overflow-y-auto">
          {messages.length ? (
            messages.map((message) => (
              <button
                key={message.id}
                type="button"
                className="w-full rounded-md p-2 text-left text-sm hover:bg-muted"
                onClick={() => markAsRead(message.id)}
              >
                {renderMessageLabel(message)}
              </button>
            ))
          ) : (
            <p className="p-3 text-sm text-muted-foreground">{m.msg_box_no_notifications()}</p>
          )}
        </div>
        <Button variant="destructive" onClick={clearAll}>
          <Trash2 />
          {m.msg_box_clear_all()}
        </Button>
      </PopoverContent>
    </Popover>
  )
}

export { MessageBox }

export default MessageBox
