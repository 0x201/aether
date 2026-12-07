export const STATUS_CONFIG: Record<string, { tone: string; text: string }> = {
  Running: { tone: "info", text: "运行中" },
  Completed: { tone: "success", text: "已完成" },
  Cancelled: { tone: "wanrning", text: "已取消" },
  Failed: { tone: "wanrning", text: "已失败" },
  Terminated: { tone: "destructive", text: "已终止" },
}

export const JOB_STATUS = [
  {
    value: "Running",
    label: "运行中",
  },
  {
    value: "Completed",
    label: "已完成",
  },
  {
    value: "Cancelled",
    label: "已取消",
  },
  {
    value: "Failed",
    label: "已失败",
  },
  {
    value: "Terminated",
    label: "已终止",
  },
]
