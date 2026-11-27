export const STATUS_CONFIG: Record<string, { color: string; text: string }> = {
  Running: { color: "blue", text: "运行中" },
  Completed: { color: "green", text: "已完成" },
  Cancelled: { color: "orange", text: "已取消" },
  Failed: { color: "orange", text: "已失败" },
  Terminated: { color: "red", text: "已终止" },
};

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
];
