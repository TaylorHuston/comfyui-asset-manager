import type { ComponentProps, ReactElement, ReactNode } from "react"
import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"

import { cn } from "@/lib/utils"

export function BrandEmblem({
  mark,
  size = "default",
  className,
}: {
  mark: ReactNode
  size?: "sm" | "default"
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      data-slot="brand-emblem"
      className={cn(
        "grid shrink-0 place-items-center rounded-md bg-sidebar-primary text-xs font-semibold text-sidebar-primary-foreground",
        size === "sm" ? "size-7" : "size-8",
        className
      )}
    >
      {mark}
    </span>
  )
}

export function BrandMark({
  mark,
  name,
  subtitle,
  href,
  link,
  size = "sm",
  className,
}: {
  mark: ReactNode
  name: string
  subtitle?: string
  href?: string
  link?: ReactElement<ComponentProps<"a">>
  size?: "sm" | "default"
  className?: string
}) {
  const interactive = Boolean(link || href)
  const content = (
    <>
      <BrandEmblem mark={mark} size={size} />
      <span className="grid min-w-0 text-left leading-tight">
        <span className="truncate text-sm font-semibold tracking-tight text-foreground">
          {name}
        </span>
        {subtitle && (
          <span className="truncate text-xs text-muted-foreground">
            {subtitle}
          </span>
        )}
      </span>
    </>
  )

  return useRender({
    defaultTagName: interactive ? "a" : "div",
    render: link,
    props: mergeProps<"a">(
      {
        href: interactive ? href : undefined,
        className: cn(
          "inline-flex min-w-0 max-w-full items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring",
          interactive && "hover:opacity-90",
          className
        ),
        children: content,
      },
      {}
    ),
    state: {
      slot: "brand-mark",
    },
  })
}
