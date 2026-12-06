import {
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
    },
    {
      title: "弹幕管理",
      description: "提供丰富功能的弹幕管理表格，可以查看、编辑和删除已捕获的弹幕数据",
      icon: <Lightbulb className="feature-icon" />,
    },
    {
      title: "数据统计分析",
      description: "统计弹幕总数、唯一用户数、最活跃用户、时段分布等",
      icon: <BarChart3 className="feature-icon" />,
    },
    {
      title: "词频分析",
      description: "分析弹幕中的高频词汇，支持自动生成词频统计和词云图",
      icon: <CloudDownload className="feature-icon" />,
    },
    {
      title: "可视化图表",
      description: "生成弹幕时间分布、最活跃用户Top20、词频Top20等",
      icon: <ChartColumn className="feature-icon" />,
    },
    {
      title: "定时任务捕获",
      description: "支持配置定时任务，按计划自动捕获指定房间的弹幕数据",
      icon: <Code className="feature-icon" />,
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
      <section className="grid items-center gap-6 rounded-xl border bg-card p-6 lg:grid-cols-2 lg:p-8">
        <div className="space-y-5">
          <p className="text-xs font-semibold tracking-[0.2em] text-primary">
            SOCIAL / LIVE / INSIGHTS
          </p>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">斗鱼弹幕分析系统</h1>
          <p className="max-w-lg leading-7 text-muted-foreground">
            实时捕获、分析并可视化斗鱼直播弹幕，面向数据运营、内容分析与研究人员。
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/realtime-danmaku" className={buttonVariants({ size: "lg" })}>
              查看实时弹幕
            </Link>
            <Link to="/dashboard" className={buttonVariants({ variant: "outline", size: "lg" })}>
              浏览数据仪表板
            </Link>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {features.map((item) => (
            <Card key={item.title}>
              <CardHeader>
                <div className="text-primary [&_svg]:size-5">{item.icon}</div>
                <CardTitle>{item.title}</CardTitle>
                <CardDescription>{item.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      {[
        { title: "系统能力", items: projectCapabilities },
        { title: "技术架构", items: techStack },
      ].map((section) => (
        <section key={section.title} className="space-y-4">
          <h2 className="page-heading">{section.title}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
  )
}
