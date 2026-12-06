import { Settings } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";

import { PreferencesMenuItems } from "./PreferencesMenuItems";

export function SidebarSettingsMenu() {
  const { state, isMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;

  return (
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <SidebarMenuButton
              tooltip="Settings"
              className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
            />
          }
        >
          <Settings />
          <span>Settings</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="w-56"
          side={collapsed ? "right" : "top"}
          align={collapsed ? "center" : "start"}
        >
          <PreferencesMenuItems />
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
}
