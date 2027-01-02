import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cva  } from "class-variance-authority"
import type {VariantProps} from "class-variance-authority";
import { cn } from "cn"

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      orientation={orientation}
      data-orientation={orientation}
      className={cn(
        "group/tabs flex gap-2 data-horizontal:flex-col",
        className
      )}
      {...props}
    />
  )
}

const tabsListVariants = cva(
  "group/tabs-list inline-flex w-fit items-center justify-center rounded-lg p-[3px] text-muted-foreground group-data-horizontal/tabs:h-8 group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col data-[variant=line]:rounded-none",
  {
    variants: {
      variant: {
        default: "bg-muted",
        line: "gap-1 bg-transparent",
        attached:
          "h-full items-stretch gap-0 rounded-none bg-transparent p-0 group-data-horizontal/tabs:h-full",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function TabsList({
  className,
  variant = "default",
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-1.5 py-0.5 text-sm font-medium whitespace-nowrap text-foreground/60 transition-colors outline-none group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start hover:text-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 has-data-[icon=inline-end]:pr-1 has-data-[icon=inline-start]:pl-1 aria-disabled:pointer-events-none aria-disabled:opacity-50 dark:text-muted-foreground dark:hover:text-foreground group-data-[variant=default]/tabs-list:data-active:shadow-sm group-data-[variant=line]/tabs-list:data-active:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        "group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:data-active:bg-transparent dark:group-data-[variant=line]/tabs-list:data-active:border-transparent dark:group-data-[variant=line]/tabs-list:data-active:bg-transparent",
        "data-active:bg-background data-active:text-foreground dark:data-active:border-input dark:data-active:bg-input/30 dark:data-active:text-foreground",
        "group-data-[variant=attached]/tabs-list:-ml-px group-data-[variant=attached]/tabs-list:first:ml-0 group-data-[variant=attached]/tabs-list:h-full group-data-[variant=attached]/tabs-list:flex-none group-data-[variant=attached]/tabs-list:shrink-0 group-data-[variant=attached]/tabs-list:cursor-pointer group-data-[variant=attached]/tabs-list:rounded-none group-data-[variant=attached]/tabs-list:border-0 group-data-[variant=attached]/tabs-list:border-r group-data-[variant=attached]/tabs-list:border-r-sidebar-divider/60 group-data-[variant=attached]/tabs-list:bg-transparent group-data-[variant=attached]/tabs-list:px-4 group-data-[variant=attached]/tabs-list:py-0 group-data-[variant=attached]/tabs-list:text-xs group-data-[variant=attached]/tabs-list:font-medium group-data-[variant=attached]/tabs-list:text-muted-foreground group-data-[variant=attached]/tabs-list:select-none group-data-[variant=attached]/tabs-list:hover:text-foreground group-data-[variant=attached]/tabs-list:focus-visible:z-20 group-data-[variant=attached]/tabs-list:data-active:z-10 group-data-[variant=attached]/tabs-list:data-active:border-l group-data-[variant=attached]/tabs-list:first:data-active:border-l-0 group-data-[variant=attached]/tabs-list:data-active:border-x-sidebar-divider group-data-[variant=attached]/tabs-list:data-active:bg-background group-data-[variant=attached]/tabs-list:data-active:font-semibold group-data-[variant=attached]/tabs-list:data-active:text-foreground group-data-[variant=attached]/tabs-list:data-active:hover:bg-background dark:group-data-[variant=attached]/tabs-list:data-active:border-x-sidebar-divider dark:group-data-[variant=attached]/tabs-list:data-active:bg-background group-data-[variant=attached]/tabs-list:[&_svg:not([class*='size-'])]:size-3.5",
        "after:absolute after:bg-foreground after:opacity-0 after:transition-opacity group-data-horizontal/tabs:after:inset-x-0 group-data-horizontal/tabs:after:bottom-0 group-data-horizontal/tabs:after:h-0.5 group-data-vertical/tabs:after:inset-y-0 group-data-vertical/tabs:after:-right-1 group-data-vertical/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-active:after:opacity-100",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("flex-1 text-sm outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
