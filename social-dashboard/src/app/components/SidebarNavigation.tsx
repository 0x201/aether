import { Link, NavLink, useLocation } from "react-router-dom";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

import { routes } from "../routes/route-config";
import { AppLogo } from "./AppLogo";
import { SidebarSettingsMenu } from "./SidebarSettingsMenu";
import { SidebarUserMenu } from "./SidebarUserMenu";

export function SidebarNavigation() {
  const location = useLocation();
  const { setOpenMobile } = useSidebar();
  const visibleRoutes = routes.filter((route) => !route.hidden);
  const groups = Array.from(new Set(visibleRoutes.map((route) => route.group)));

  const isActive = (path: string) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="h-14 justify-center px-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="Lore"
              render={<Link to="/" />}
              className="h-14 gap-2.5 px-2 [&>svg]:size-8!"
            >
              <AppLogo className="shrink-0" />
              <span className="grid min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate font-serif text-lg font-semibold tracking-[0.03em] text-brand-ink">
                  Lore
                </span>
                <span className="truncate text-[10px] text-brand-muted">
                  Every answer, sourced.
                </span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="px-1 py-2 group-data-[collapsible=icon]:px-0">
        {groups.map((group) => (
          <SidebarGroup key={group} className="py-1.5">
            <SidebarGroupLabel className="h-7 px-2 text-[10px] font-semibold uppercase text-sidebar-foreground/42">
              {group}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {visibleRoutes
                  .filter((route) => route.group === group)
                  .map((route) => (
                    <SidebarMenuItem key={route.path}>
                      <SidebarMenuButton
                        isActive={isActive(route.path)}
                        render={
                          <NavLink to={route.path} end={route.path === "/"} title={route.label}>
                            <route.icon className="size-4 shrink-0" />
                            <span>{route.label}</span>
                          </NavLink>
                        }
                        tooltip={route.label}
                        onClick={() => setOpenMobile(false)}
                        className="h-9 rounded-md px-2.5 data-active:bg-sidebar-primary/14 data-active:text-sidebar-primary"
                      />
                    </SidebarMenuItem>
                  ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="gap-1 border-t border-sidebar-border px-2 py-2">
        <SidebarMenu className="gap-1">
          <SidebarSettingsMenu />
          <SidebarUserMenu />
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
