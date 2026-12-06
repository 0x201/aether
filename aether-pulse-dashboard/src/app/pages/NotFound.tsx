import { useNavigate } from "react-router-dom"

import { Button } from "@/components/ui/button"

export default function NotFound() {
  const navigate = useNavigate()

  return (
    <section className="page flex min-h-80 flex-col items-center justify-center">
      <p className="text-6xl font-light text-primary">404</p>
      <h1 className="page-heading">抱歉，您访问的页面不存在</h1>
      <Button onClick={() => navigate("/")}>返回首页</Button>
    </section>
  )
}
