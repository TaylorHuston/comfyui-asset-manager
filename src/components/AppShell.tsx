import { createContext, useContext, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { ActivityIcon, PaletteIcon, SlidersHorizontalIcon } from 'lucide-react'

import { AppearanceDialog } from '@/components/AppearanceDialog'
import { BrandMark } from '@/components/navigation/brand-mark'
import { WorkspaceFrame } from '@/components/navigation/workspace-frame'
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'

const destinations = [
  {
    href: '/build-prompt',
    label: 'Builder',
    icon: SlidersHorizontalIcon,
  },
  {
    href: '/test-comfy',
    label: 'Diagnostics',
    icon: ActivityIcon,
  },
] as const

type WorkspaceSidebarState = {
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
}

const WorkspaceSidebarContext = createContext<WorkspaceSidebarState | null>(null)

export function WorkspaceSidebarProvider({
  children,
}: {
  children: ReactNode
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  return (
    <WorkspaceSidebarContext.Provider value={{ sidebarOpen, setSidebarOpen }}>
      {children}
    </WorkspaceSidebarContext.Provider>
  )
}

export function AppShell({
  fillViewport = false,
  sidebarSummary,
  children,
}: {
  fillViewport?: boolean
  sidebarSummary?: ReactNode
  children: ReactNode
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const normalized = pathname.replace(/\/+$/, '') || '/build-prompt'
  const [appearanceOpen, setAppearanceOpen] = useState(false)
  const appearanceTriggerRef = useRef<HTMLButtonElement>(null)
  const sharedSidebar = useContext(WorkspaceSidebarContext)

  return (
    <>
      <WorkspaceFrame
        mainScroll={fillViewport ? 'fill' : 'scroll'}
        closeMobileOnChange={pathname}
        sidebarOpen={sharedSidebar?.sidebarOpen}
        onSidebarOpenChange={sharedSidebar?.setSidebarOpen}
        sidebarLabel="Workspace sidebar"
        sidebarTriggerLabel="Sidebar"
        sidebarHeader={
          <BrandMark
            mark="CA"
            name="ComfyUI Asset Manager"
            link={
              <Link
                to="/build-prompt"
                aria-label="ComfyUI Asset Manager home"
              />
            }
          />
        }
        sidebar={
          <>
            <SidebarContent className="min-w-0 flex-1 gap-4 px-3 py-4">
              <nav aria-label="Workspace navigation">
                <SidebarGroup className="p-0">
                  <SidebarGroupLabel className="px-2">
                    Workspace
                  </SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {destinations.map((item) => {
                        const Icon = item.icon
                        const active = normalized === item.href
                        return (
                          <SidebarMenuItem key={item.href}>
                            <SidebarMenuButton
                              isActive={active}
                              render={
                                <Link
                                  to={item.href}
                                  aria-current={active ? 'page' : undefined}
                                />
                              }
                            >
                              <Icon aria-hidden="true" />
                              <span>{item.label}</span>
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        )
                      })}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </nav>

              {sidebarSummary && (
                <div className="grid gap-2 border-t border-sidebar-divider pt-4">
                  {sidebarSummary}
                </div>
              )}
            </SidebarContent>

            <SidebarFooter className="border-t border-sidebar-divider p-3">
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    ref={appearanceTriggerRef}
                    type="button"
                    aria-label="Appearance"
                    onClick={() => setAppearanceOpen(true)}
                  >
                    <PaletteIcon aria-hidden="true" />
                    <span>Appearance</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarFooter>
          </>
        }
      >
        {children}
      </WorkspaceFrame>

      <AppearanceDialog
        open={appearanceOpen}
        onOpenChange={setAppearanceOpen}
        returnFocus={appearanceTriggerRef}
      />
    </>
  )
}
