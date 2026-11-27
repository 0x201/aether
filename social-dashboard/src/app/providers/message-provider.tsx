import { CheckCircle, AlertCircle, Info } from "lucide-react"
/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useCallback, type ReactNode, useRef } from "react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { m } from "@/i18n"
import type { Message, MessageType } from "@/types"

interface MessageContextValue {
  showMessage: (type: MessageType, text: string) => void
  showSuccess: (text: string) => void
  showError: (text: string) => void
  showWarning: (text: string) => void
  showInfo: (text: string) => void
  clearMessage: () => void
}

const MessageContext = createContext<MessageContextValue | undefined>(undefined)

export function MessageProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null)
  const timerRef = useRef<number | null>(null)

  const showMessage = useCallback((type: MessageType, text: string, timeout: number = 5000) => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setMessage({ type, text })
    if (timeout > 0) {
      timerRef.current = window.setTimeout(() => {
        setMessage(null)
        timerRef.current = null
      }, timeout)
    }
  }, [])

  const showSuccess = useCallback(
    (text: string, timeout?: number) => showMessage("success", text, timeout),
    [showMessage],
  )
  const showError = useCallback(
    (text: string, timeout?: number) => showMessage("error", text, timeout),
    [showMessage],
  )
  const showWarning = useCallback(
    (text: string, timeout?: number) => showMessage("warning", text, timeout),
    [showMessage],
  )
  const showInfo = useCallback(
    (text: string, timeout?: number) => showMessage("info", text, timeout),
    [showMessage],
  )

  const clearMessage = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setMessage(null)
  }, [])

  const getAlertIcon = (type: MessageType) => {
    switch (type) {
      case "success":
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case "error":
        return <AlertCircle className="h-4 w-4" />
      case "warning":
        return <AlertCircle className="h-4 w-4" />
      default:
        return <Info className="h-4 w-4" />
    }
  }

  const getAlertVariant = (type: MessageType): "default" | "destructive" => {
    return type === "error" ? "destructive" : "default"
  }

  const alertTitleMap: Record<MessageType, string> = {
    success: m["common.success"](),
    error: m["common.error"](),
    warning: m["common.warning"](),
    info: m["common.info"](),
  }

  return (
    <MessageContext.Provider
      value={{
        showMessage,
        showSuccess,
        showError,
        showWarning,
        showInfo,
        clearMessage,
      }}
    >
      {children}
      {message && (
        <div className="fixed top-4 left-1/2 z-50 w-full max-w-md -translate-x-1/2 px-4">
          <Alert variant={getAlertVariant(message.type)}>
            {getAlertIcon(message.type)}
            <AlertTitle>{alertTitleMap[message.type]}</AlertTitle>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        </div>
      )}
    </MessageContext.Provider>
  )
}

export function useMessage() {
  const context = useContext(MessageContext)
  if (!context) {
    throw new Error("useMessage must be used within a MessageProvider")
  }
  return context
}
