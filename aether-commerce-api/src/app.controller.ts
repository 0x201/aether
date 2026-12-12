import { Controller, Get } from "@nestjs/common"

import { AllowAnonymous } from "./auth/auth.guard.js"
@Controller()
export class AppController {
  @AllowAnonymous()
  @Get("/health")
  health(): string {
    return "Healthy"
  }
}
