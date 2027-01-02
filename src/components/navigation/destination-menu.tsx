import type { ComponentProps, ReactElement, ReactNode } from "react"
import { ChevronsUpDownIcon  } from "lucide-react"
import type {LucideIcon} from "lucide-react";

import { BrandEmblem } from "@/components/navigation/brand-mark"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

export type Destination = {
  href: string
  label: string
  icon?: LucideIcon
  current?: "page" | "location"
  link?: ReactElement<ComponentProps<"a">>
}

export function DestinationMenuItems({
  destinations,
  label = "Go to",
}: {
  destinations: readonly Destination[]
  label?: string
}) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{label}</DropdownMenuLabel>
      {destinations.map(({ href, label, current, link }) => (
        <DropdownMenuItem
          key={href}
          aria-current={current}
          render={link ?? <a href={href} />}
        >
          {label}
        </DropdownMenuItem>
      ))}
    </DropdownMenuGroup>
  )
}

export function DestinationMenu({
  destinations,
  name,
  currentLabel,
  mark,
  label,
}: {
  destinations: readonly Destination[]
  name: string
  currentLabel: string
  mark: ReactNode
  label: string
}) {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<SidebarMenuButton size="lg" aria-label={label} />}
          >
            <BrandEmblem mark={mark} />
            <span className="grid min-w-0 flex-1 text-left">
              <span className="truncate font-medium">{name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {currentLabel}
              </span>
            </span>
            <ChevronsUpDownIcon
              aria-hidden="true"
              className="ml-auto shrink-0"
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            sideOffset={4}
            className="min-w-44"
          >
            <DestinationMenuItems destinations={destinations} />
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
