export type ThemeMode = "light" | "dark" | "auto"

export const getSystemTheme = (): "light" | "dark" =>
  window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
