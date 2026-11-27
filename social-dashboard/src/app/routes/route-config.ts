import {
  Activity,
  BarChart3,
  FileQuestionMark,
  FolderOpen,
  House,
  MessageSquare,
  ServerCrash,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { lazy, type ComponentType } from "react";

export interface AppRoute {
  key: string;
  label: string;
  group: string;
  icon: LucideIcon;
  path: string;
  description?: string;
  component?: ComponentType;
  hidden?: boolean;
  children?: AppRoute[];
  defaultChild?: string;
}

export const routes: AppRoute[] = [
  {
    key: "home",
    label: "Home",
    group: "Workspace",
    icon: House,
    path: "/",
    description: "Overview of every workspace and the end-to-end pipeline behind an answer.",
    component: lazy(() => import("@/app/pages/HomePage")),
  },
  {
    key: "chat",
    label: "Chat",
    group: "Workspace",
    icon: MessageSquare,
    path: "/chat",
    description:
      "Ask questions against the indexed corpus and inspect the sources behind each answer.",
    component: lazy(() =>
      import("@/features/chat").then((module) => ({
        default: module.ChatPage,
      })),
    ),
  },
  {
    key: "evaluation",
    label: "Evaluation",
    group: "Analytics",
    icon: BarChart3,
    path: "/evaluation",
    description: "Compare retrieval quality across index versions and run a direct search test.",
    component: lazy(() =>
      import("@/features/eval").then((module) => ({
        default: module.EvaluationDashboard,
      })),
    ),
  },
  {
    key: "ingestion",
    label: "Ingestion",
    group: "Data Operations",
    icon: FolderOpen,
    path: "/ingestion",
    description: "Scan the document root, parse files and track which chunks are embedded.",
    component: lazy(() =>
      import("@/features/ingestion").then((module) => ({
        default: module.IngestionPage,
      })),
    ),
  },
  {
    key: "governance",
    label: "Governance",
    group: "Data Operations",
    icon: ShieldCheck,
    path: "/governance",
    description: "Validate every indexed document against quality rules and review rejections.",
    component: lazy(() =>
      import("@/features/governance").then((module) => ({
        default: module.GovernancePage,
      })),
    ),
  },
  {
    key: "tasks",
    label: "Tasks",
    group: "Data Operations",
    icon: Activity,
    path: "/tasks",
    description: "Follow ingestion, re-index and governance jobs with live progress and failures.",
    component: lazy(() =>
      import("@/features/tasks").then((module) => ({
        default: module.TasksPage,
      })),
    ),
  },
  // Error routes: rendered by the router, never listed in the sidebar.
  {
    key: "server-error",
    label: "Server error",
    group: "System",
    icon: ServerCrash,
    path: "/500",
    hidden: true,
    component: lazy(() => import("@/app/pages/ServerErrorPage")),
  },
  {
    key: "not-found",
    label: "Not found",
    group: "System",
    icon: FileQuestionMark,
    path: "*",
    hidden: true,
    component: lazy(() => import("@/app/pages/NotFoundPage")),
  },
];
