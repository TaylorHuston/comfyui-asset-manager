import type { ComponentProps, ReactNode, Ref } from "react"
import { ChevronsUpDownIcon } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

export function ProfileMenu({
  name,
  subtitle,
  initials,
  image,
  compact = false,
  side = "bottom",
  align = "end",
  triggerRef,
  className,
  children,
}: {
  name: string
  subtitle?: string
  initials: string
  image?: string
  compact?: boolean
  side?: ComponentProps<typeof DropdownMenuContent>["side"]
  align?: ComponentProps<typeof DropdownMenuContent>["align"]
  triggerRef?: Ref<HTMLButtonElement>
  className?: string
  children: ReactNode
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            ref={triggerRef}
            variant="ghost"
            aria-label={`${name} profile`}
            className={cn(
              compact
                ? "h-8 gap-2 px-1.5 font-normal"
                : "h-auto w-full justify-start gap-2.5 px-2 py-1.5 text-left font-normal",
              className
            )}
          />
        }
      >
        <Avatar size={compact ? "sm" : "default"} aria-hidden="true">
          {image && <AvatarImage src={image} alt="" />}
          <AvatarFallback className="text-foreground">
            {initials}
          </AvatarFallback>
        </Avatar>
        {compact ? (
          <span className="hidden truncate text-xs font-medium sm:inline">
            {name}
          </span>
        ) : (
          <span className="grid min-w-0 flex-1 text-left">
            <span className="truncate text-xs font-medium">{name}</span>
            {subtitle && (
              <span className="truncate text-xs text-muted-foreground">
                {subtitle}
              </span>
            )}
          </span>
        )}
        <ChevronsUpDownIcon
          aria-hidden="true"
          className="ml-auto size-3.5 shrink-0 text-muted-foreground"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent side={side} align={align} className="min-w-44">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
