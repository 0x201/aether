import { Check, Languages, Monitor, Moon, Sun, type LucideIcon } from "lucide-react"

import { useTheme } from "@/app/providers/theme-provider"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { setLocale, useLocale } from "@/i18n"
import type { Locale } from "@/paraglide/runtime"
import type { ThemeMode } from "@/themes"

const THEMES: { value: ThemeMode; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "auto", label: "System", icon: Monitor },
]

/** Locales configured in `project.inlang/settings.json`. */
const LOCALES: { code: Locale; label: string }[] = [
  { code: "en", label: "English" },
  { code: "zh", label: "中文（简体）" },
]

export function PreferencesMenuItems() {
  const { themeMode, setThemeMode } = useTheme()
  const locale = useLocale()

  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        {THEMES.map(({ value, label, icon: Icon }) => (
          <DropdownMenuItem key={value} onClick={() => setThemeMode(value)}>
            <Icon />
            {label}
            {themeMode === value && <Check className="ml-auto" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>

      <DropdownMenuSeparator />

      <DropdownMenuGroup>
        <DropdownMenuLabel>Language</DropdownMenuLabel>
        {LOCALES.map(({ code, label }) => (
          <DropdownMenuItem key={code} onClick={() => setLocale(code)}>
            <Languages />
            {label}
            {locale === code && <Check className="ml-auto" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>
    </>
  )
}
