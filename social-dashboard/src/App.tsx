import { QueryClientProvider } from "@tanstack/react-query"
import React from "react"
import { RouterProvider } from "react-router-dom"

import { router } from "@/app/routes/app-routes"

import "./App.css"
import { TooltipProvider } from "./components/ui/tooltip"
import { MessageProvider } from "./contexts/MessageContext"
import { ThemeProvider } from "./contexts/ThemeProvider"
import { queryClient } from "./lib/query-client"

function AppContent() {
  return (
    <TooltipProvider>
      <MessageProvider>
        <RouterProvider router={router} />
      </MessageProvider>
    </TooltipProvider>
  )
}

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AppContent />
      </QueryClientProvider>
    </ThemeProvider>
  )
}

export default App
