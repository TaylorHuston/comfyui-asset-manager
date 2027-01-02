import {
  HeadContent,
  Link,
  Scripts,
  createRootRoute,
  useRouter,
} from '@tanstack/react-router'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import { AppShell, WorkspaceSidebarProvider } from '@/components/AppShell'
import { ThemeProvider } from '@/components/theme-provider'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { TooltipProvider } from '@/components/ui/tooltip'
import appCss from '../index.css?url'

/** Apply stored theme, accent, and sidebar style before hydration. */
const THEME_INIT_SCRIPT = `(function(){try{var s=window.localStorage;var raw=s.getItem('theme');var mode=raw==='auto'?'system':(raw==='light'||raw==='dark'||raw==='system')?raw:'system';var dark=window.matchMedia('(prefers-color-scheme: dark)').matches;var resolved=mode==='system'?(dark?'dark':'light'):mode;var root=document.documentElement;root.classList.remove('light','dark');root.classList.add(resolved);root.style.colorScheme=resolved;var accent=s.getItem('theme-accent');if(accent&&accent!=='blue'){root.dataset.accent=accent}else{delete root.dataset.accent}if(s.getItem('theme-sidebar-style')==='accent'){root.dataset.sidebarStyle='accent'}else{delete root.dataset.sidebarStyle}if(s.getItem('theme-sidebar-active-bar')==='off'){root.dataset.sidebarActiveBar='off'}else{delete root.dataset.sidebarActiveBar}}catch(e){}})();`

function WorkspaceNotFound() {
  return (
    <AppShell>
      <div className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center p-6">
        <Empty className="w-full">
          <EmptyHeader>
            <EmptyTitle>Page not found</EmptyTitle>
            <EmptyDescription>
              This route is not part of the ComfyUI Asset Manager workspace.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link to="/build-prompt" className={buttonVariants()}>
              Open Builder
            </Link>
          </EmptyContent>
        </Empty>
      </div>
    </AppShell>
  )
}

function WorkspaceError({ error, reset }: ErrorComponentProps) {
  const router = useRouter()
  const message =
    error instanceof Error ? error.message : 'Unable to load workspace data.'

  return (
    <AppShell>
      <div className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center p-6">
        <Empty className="w-full">
          <EmptyHeader>
            <EmptyTitle>Unable to load workspace</EmptyTitle>
            <EmptyDescription>{message}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              onClick={() => {
                reset()
                void router.invalidate()
              }}
            >
              Try again
            </Button>
            <Link
              to="/test-comfy"
              className={buttonVariants({ variant: 'outline' })}
            >
              Open Diagnostics
            </Link>
          </EmptyContent>
        </Empty>
      </div>
    </AppShell>
  )
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'ComfyUI Asset Manager',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  errorComponent: WorkspaceError,
  notFoundComponent: WorkspaceNotFound,
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <HeadContent />
      </head>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <ThemeProvider defaultTheme="system">
          <TooltipProvider>
            <WorkspaceSidebarProvider>{children}</WorkspaceSidebarProvider>
          </TooltipProvider>
        </ThemeProvider>
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
