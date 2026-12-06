import { toast } from "@/components/ui/toast"

export interface Notifier {
  success: (message: string) => void
  error: (message: string) => void
  warning: (message: string) => void
  info: (message: string) => void
}

export const notify: Notifier = {
  success: (message) => {
    toast.add({ title: message, type: "success" })
  },
  error: (message) => {
    toast.add({ title: message, type: "error" })
  },
  warning: (message) => {
    toast.add({ title: message, type: "warning" })
  },
  info: (message) => {
    toast.add({ title: message, type: "info" })
  },
}
