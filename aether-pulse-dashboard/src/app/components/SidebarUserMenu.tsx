import { ChevronsUpDown, ExternalLink, LogOut, Settings, User } from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"
import { getBaseUrl } from "@/lib/api"

import { PreferencesMenuItems } from "./PreferencesMenuItems"

/**
 * Local, read-only stand-in for the signed-in user: the backend has no
 * authentication yet, so Profile / Sign out are marked as placeholders.
 * Swap this constant for the real session when auth lands.
 */
const CURRENT_USER = {
  name: "Guest User",
  email: "guest@localhost",
  initials: "GU",
}

/** Footer user entry: identity plus account / preferences / API actions. */
export function SidebarUserMenu() {
  const { state, isMobile } = useSidebar()
  const collapsed = state === "collapsed" && !isMobile
  const apiDocsUrl = `${getBaseUrl().replace(/\/$/, "")}/scalar`

  return (
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <SidebarMenuButton
              size="lg"
              tooltip={CURRENT_USER.name}
              className="h-12 gap-2.5 px-2 group-data-[collapsible=icon]:justify-center data-popup-open:bg-sidebar-accent"
            />
          }
        >
          <Avatar size="sm">
            <AvatarFallback className="bg-brand-ink/10 text-[10px] font-semibold text-brand-ink">
              {CURRENT_USER.initials}
            </AvatarFallback>
          </Avatar>
          <span className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-medium">{CURRENT_USER.name}</span>
            <span className="truncate text-[10px] text-muted-foreground">{CURRENT_USER.email}</span>
          </span>
          <ChevronsUpDown className="ml-auto size-3.5 text-muted-foreground group-data-[collapsible=icon]:hidden" />
        </DropdownMenuTrigger>

        <DropdownMenuContent
          className="w-60"
          side={collapsed ? "right" : "top"}
          align={collapsed ? "center" : "start"}
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel className="flex flex-col gap-0.5 px-1.5 py-1.5">
              <span className="text-sm font-medium text-foreground">{CURRENT_USER.name}</span>
              <span className="truncate text-xs font-normal text-muted-foreground">
                {CURRENT_USER.email}
              </span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuItem disabled>
              <User />
              Profile
              <DropdownMenuShortcut>soon</DropdownMenuShortcut>
            </DropdownMenuItem>

            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <Settings />
                Preferences
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-56">
                <PreferencesMenuItems />
              </DropdownMenuSubContent>
            </DropdownMenuSub>

            <DropdownMenuItem render={<a href={apiDocsUrl} target="_blank" rel="noreferrer" />}>
              <ExternalLink />
              API reference
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuItem disabled>
              <LogOut />
              Sign out
              <DropdownMenuShortcut>soon</DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  )
}
