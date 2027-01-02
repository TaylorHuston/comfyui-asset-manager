import { createContext, useContext, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { ActivityIcon, PaletteIcon, SlidersHorizontalIcon } from 'lucide-react'

import { AppearanceDialog } from '@/components/AppearanceDialog'
import { AppFrame } from '@/components/navigation/app-frame'
import { BrandMark } from '@/components/navigation/brand-mark'
import { TopNav } from '@/components/navigation/top-nav'
import { WorkspaceFrame } from '@/components/navigation/workspace-frame'
import { Button } from '@/components/ui/button'
import {
  SidebarContent,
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

  const currentSection = destinations.find((item) => item.href === normalized)

  return (
    <>
      <AppFrame
        topNav={
          <TopNav
            brand={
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
            label="Workspace navigation"
            destinations={destinations.map((item) => ({
              href: item.href,
              label: item.label,
              icon: item.icon,
              current: item.href === normalized ? 'page' : undefined,
              link: <Link to={item.href} />,
            }))}
            actions={
              <Button
                ref={appearanceTriggerRef}
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Appearance"
                onClick={() => setAppearanceOpen(true)}
              >
                <PaletteIcon data-icon="inline-start" aria-hidden="true" />
                <span className="hidden sm:inline">Appearance</span>
              </Button>
            }
          />
        }
      >
        <WorkspaceFrame
          mainScroll={fillViewport ? 'fill' : 'scroll'}
          closeMobileOnChange={pathname}
          sidebarOpen={sharedSidebar?.sidebarOpen}
          onSidebarOpenChange={sharedSidebar?.setSidebarOpen}
          sidebarLabel="Workspace sidebar"
          sidebarTriggerLabel="Sidebar"
          sidebarHeader={
            <div>
              <p className="text-xs text-muted-foreground">Anima workspace</p>
              <p className="mt-1 text-sm font-semibold">
                {currentSection?.label ?? 'Workspace'}
              </p>
            </div>
          }
          sidebar={
            <SidebarContent className="min-w-0 gap-4 px-3 py-4">
              <nav aria-label="Primary views">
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
          }
        >
          {children}
        </WorkspaceFrame>
      </AppFrame>

      <AppearanceDialog
        open={appearanceOpen}
        onOpenChange={setAppearanceOpen}
        returnFocus={appearanceTriggerRef}
      />
    </>
  )
}
