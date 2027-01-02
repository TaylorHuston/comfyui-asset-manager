import { cloneElement, isValidElement } from "react"
import type { ReactElement, ReactNode } from "react"
import { MenuIcon } from "lucide-react"

import {
  DestinationMenuItems
  
} from "@/components/navigation/destination-menu"
import type {Destination} from "@/components/navigation/destination-menu";
import { Button, buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

export function TopNav({
  brand,
  destinations,
  label,
  actions,
  className,
}: {
  brand?: ReactNode
  destinations: readonly Destination[]
  label: string
  actions?: ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex min-w-0 flex-1 items-center gap-3", className)}>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              className="lg:hidden"
              aria-label={label}
            />
          }
        >
          <MenuIcon aria-hidden="true" data-icon="inline-start" />
          Menu
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-44">
          <DestinationMenuItems destinations={destinations} />
        </DropdownMenuContent>
      </DropdownMenu>

      {brand && <div className="flex min-w-0 items-center">{brand}</div>}

      <nav
        aria-label={label}
        className="hidden min-w-0 flex-1 flex-wrap items-center gap-1 lg:flex"
      >
        {destinations.map(({ href, label: itemLabel, current, link }) => {
          const linkClassName = buttonVariants({
            variant: current ? "secondary" : "ghost",
          })
          if (isValidElement<{ className?: string }>(link)) {
            const element = link as ReactElement<{
              className?: string
              "aria-current"?: Destination["current"]
              children?: ReactNode
            }>
            return cloneElement(
              element,
              {
                key: href,
                className: cn(linkClassName, element.props.className),
                "aria-current": current,
              },
              itemLabel
            )
          }
          return (
            <a
              key={href}
              href={href}
              aria-current={current}
              className={linkClassName}
            >
              {itemLabel}
            </a>
          )
        })}
      </nav>

      {actions && (
        <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>
      )}
    </div>
  )
}
