import { Check, Languages, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";

import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { setLocale, useLocale } from "@/i18n";
import type { Locale } from "@/paraglide/runtime";

import { useTheme, type Theme } from "../providers/theme-provider";

const THEMES: { value: Theme; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

/** Locales configured in `project.inlang/settings.json`. */
const LOCALES: { code: Locale; label: string }[] = [
  { code: "en", label: "English" },
  { code: "zh", label: "中文（简体）" },
];

export function PreferencesMenuItems() {
  const { theme, setTheme } = useTheme();
  const locale = useLocale();

  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        {THEMES.map(({ value, label, icon: Icon }) => (
          <DropdownMenuItem key={value} onClick={() => setTheme(value)}>
            <Icon />
            {label}
            {theme === value && <Check className="ml-auto" />}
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
  );
}
