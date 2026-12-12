import { HttpErrorResponse } from "@angular/common/http"

export function getApiErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const body: unknown = error.error
    if (typeof body === "object" && body !== null && "message" in body) {
      if (typeof body.message === "string") return body.message
      if (Array.isArray(body.message) && body.message.every((item) => typeof item === "string")) {
        return body.message.join("; ")
      }
    }
  }
  return error instanceof Error ? error.message : "The request failed. Please try again."
}
