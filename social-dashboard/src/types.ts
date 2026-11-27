import type { ReactNode } from "react";

type RouteGroup = "main" | "secondary" | "footer" | null;

export interface RouteConfig {
  path: string;
  element: ReactNode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: RouteGroup;
  children?: Omit<RouteConfig, "children" | "group">[];
  order?: number;
}

export type MessageType = "info" | "success" | "error" | "warning";

export interface Message {
  type: MessageType;
  text: string;
}
