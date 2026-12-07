import { cn } from "cn"
import {
  ArrowUpRight,
  Lightbulb,
  Code,
  Rocket,
  BarChart3,
  CloudDownload,
  ChartColumn,
  Database,
  Plug,
  Network,
  Radio,
  CalendarClock,
  ChartLine,
} from "lucide-react"
import { Link } from "react-router-dom"

import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function Home() {
  const features = [
    {
      title: "弹幕捕获",
      description: "实时捕获指定斗鱼房间的弹幕消息，基于WebSocket实现高并发捕获",
      icon: <Rocket className="feature-icon" />,
      href: "/capture",
    },
    {
      title: "弹幕管理",
      description: "提供丰富功能的弹幕管理表格，可以查看、编辑和删除已捕获的弹幕数据",
      icon: <Lightbulb className="feature-icon" />,
      href: "/management",
    },
    {
      title: "数据统计分析",
      description: "统计弹幕总数、唯一用户数、最活跃用户、时段分布等",
      icon: <BarChart3 className="feature-icon" />,
      href: "/dashboard",
    },
    {
      title: "词频分析",
      description: "分析弹幕中的高频词汇，支持自动生成词频统计和词云图",
      icon: <CloudDownload className="feature-icon" />,
      href: "/dashboard",
    },
    {
      title: "可视化图表",
      description: "生成弹幕时间分布、最活跃用户Top20、词频Top20等",
      icon: <ChartColumn className="feature-icon" />,
      href: "/dashboard",
    },
    {
      title: "定时任务捕获",
      description: "支持配置定时任务，按计划自动捕获指定房间的弹幕数据",
      icon: <Code className="feature-icon" />,
      href: "/capture",
    },
  ]

  const techStack = [
    {
      title: "后端技术栈",
      description: "Asp.NET Core Web API + EntityFrameworkCore + PostgreSQL + SignalR",
      icon: <Plug className="tech-icon" />,
    },
    {
      title: "前端技术栈",
      description: "React 19 + TypeScript + shadcn/ui + Tailwind CSS + Vite",
      icon: <Network className="tech-icon" />,
    },
    {
      title: "实时通信",
      description: "ASP.NET Core SignalR (WebSocket/Server-Sent Events)",
      icon: <Radio className="tech-icon" />,
    },
    {
      title: "数据处理",
      description: "FastAPI + APScheduler + Jieba3 (词频分析)",
      icon: <ChartLine className="tech-icon" />,
    },
    {
      title: "任务调度",
      description: "内存任务调度器 + 定时任务服务",
      icon: <CalendarClock className="tech-icon" />,
    },
    {
      title: "架构模式",
      description: "CQRS + DDD + 事件驱动架构",
      icon: <Database className="tech-icon" />,
    },
  ]

  const projectCapabilities = [
    {
      title: "高性能实时处理",
      description: "支持每秒数百条弹幕的实时捕获与推送",
      icon: <Rocket className="capability-icon" />,
    },
    {
      title: "灵活部署",
      description: "支持配置化部署与本地开发调试",
      icon: <Lightbulb className="capability-icon" />,
    },
    {
      title: "完整API",
      description: "提供 RESTful API 进行弹幕增删改查（CRUD）操作",
      icon: <Plug className="capability-icon" />,
    },
    {
      title: "实时推送",
      description: "使用 SignalR 实现实时弹幕推送",
      icon: <Radio className="capability-icon" />,
    },
    {
      title: "智能分析",
      description: "自动生成词云图和小时级分布图表",
      icon: <BarChart3 className="capability-icon" />,
    },
    {
      title: "响应式界面",
      description: "前端响应式界面支持弹幕展示与管理",
      icon: <ChartColumn className="capability-icon" />,
    },
    {
      title: "定时任务",
      description: "支持定时任务配置，可预设房间进行周期性捕获",
      icon: <CalendarClock className="capability-icon" />,
    },
    {
      title: "高并发架构",
      description: "多层架构设计，支持高并发和可扩展性",
      icon: <Network className="capability-icon" />,
    },
  ]

  return (
    <div className="page">
      <section
        aria-label="工作台入口"
        className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(20rem,1fr)]"
      >
        <div className="flex min-w-0 flex-col justify-between gap-8 rounded-2xl bg-primary p-6 text-primary-foreground md:p10">
          <div className="space-y-5">
            <p className="font-mono text-[0.65rem] font-medium tracking-[0.2em] opacity-65">
              SOCIAL / LIVE / INSIGHTS
            </p>
            <h1 className="text-3xl leading-tight font-semibold tracking-tight md:text-4xl 2xl:text-5xl">
              斗鱼弹幕分析系统
            </h1>
            <p className="max-w-prose leading-7 opacity-75">
              实时捕获、分析并可视化斗鱼直播弹幕，面向数据运营、内容分析与研究人员。
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/live-danmaku"
              className={buttonVariants({ variant: "secondary", size: "lg" })}
            >
              查看实时弹幕
              <ArrowUpRight aria-hidden="true" />
            </Link>
            <Link
              to="/dashboard"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "border-primary-foreground/25 bg-transparent text-inherit hover:bg-primary-foreground/10 hover:text-inherit",
              )}
            >
              浏览数据仪表板
            </Link>
          </div>
        </div>
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>快速开始</CardTitle>
            <CardDescription>从采集到分析，在同一个工作台完成。</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {[
              {
                title: "创建捕获任务",
                detail: "选择直播间，开始收集弹幕",
                href: "/capture",
                icon: Rocket,
              },
              {
                title: "检索弹幕数据",
                detail: "定位用户、内容与历史发言",
                href: "/management",
                icon: Database,
              },
              {
                title: "维护直播间",
                detail: "整理房间信息与数据来源",
                href: "/management/rooms",
                icon: Radio,
              },
            ].map((item) => (
              <Link
                key={item.title}
                to={item.href}
                className="group flex items-center gap-4 rounded-xl border bg-muted/20 p-4 transition-colors hover:bg-muted/60"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-card">
                  <item.icon aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>
                </div>
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </Link>
            ))}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="features-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="features-heading" className="text-lg font-semibold">
            探索工作空间
          </h2>
          <p className="text-xs text-muted-foreground">捕获 · 管理 · 分析</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 min-[2000px]:grid-cols-6">
          {features.map((item) => (
            <Link
              key={item.title}
              to={item.href}
              className="group min-w-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Card className="h-full transition-colors group-hover:bg-muted/40">
                <CardHeader>
                  <div className="mb-3 flex items-center justify-between text-primary [&_svg]:size-5">
                    {item.icon}
                    <ArrowUpRight aria-hidden="true" className="text-muted-foreground" />
                  </div>
                  <CardTitle>{item.title}</CardTitle>
                  <CardDescription>{item.description}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        {[
          { title: "系统能力", items: projectCapabilities },
          { title: "技术架构", items: techStack },
        ].map((section) => (
          <section key={section.title} className="space-y-4">
            <h2 className="text-lg font-semibold">{section.title}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {section.items.map((item) => (
                <Card key={item.title}>
                  <CardContent className="flex items-start gap-3">
                    <div className="text-primary [&_svg]:size-5">{item.icon}</div>
                    <div className="space-y-2">
                      <h3 className="font-medium">{item.title}</h3>
                      <p className="text-sm leading-6 text-muted-foreground">{item.description}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
