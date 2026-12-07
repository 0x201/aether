import { ArrowUpRight } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"

import { Button } from "@/components/ui/button"

export default function NotFound() {
  const navigate = useNavigate()

  return (
    <section className="page">
      <div className="grid min-h-120 items-center gap-8 rounded-2xl border bg-card p-6 md:grid-cols-2 md:p-12">
        <div
          aria-hidden="true"
          className="font-mono text-[clamp(5rem,15vw,16rem)] leading-none font-semibold tracking-tighter text-muted-foreground/20"
        >
          404
        </div>
        <div className="min-w-0 space-y-5">
          <p className="font-mono text-xs tracking-widest text-muted-foreground">
            WORKSPACE / NOT FOUND
          </p>
          <h1 className="page-heading">抱歉，您访问的页面不存在</h1>
          <p className="text-sm leading-6 text-muted-foreground">
            页面可能已移动，您可以返回工作台，或从下方继续访问常用功能。
          </p>
          <Button onClick={() => navigate("/")}>返回首页</Button>
          <div className="grid gap-3 border-t pt-5 sm:grid-cols-2">
            {[
              { label: "数据概览", path: "/dashboard" },
              { label: "弹幕管理", path: "/management" },
            ].map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className="flex items-center justify-between rounded-lg border p-3 text-sm transition-colors hover:bg-muted"
              >
                {item.label}
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
