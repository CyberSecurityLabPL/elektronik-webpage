"use client"

import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"
import type { NavGroup, NavLink } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { ExternalLink } from "lucide-react"
import Link from "next/link"
import { forwardRef, useRef } from "react"
import { Badge } from "./ui/badge"

const MAX_VISIBLE_GROUPS = 5

export function Navigation({ groups }: { groups: NavGroup[] }) {
  const visibleGroups = groups.slice(0, MAX_VISIBLE_GROUPS)
  const moreGroups = groups.slice(MAX_VISIBLE_GROUPS)

  return (
    <NavigationMenu delayDuration={100}>
      <NavigationMenuList>
        {visibleGroups.map((group) => (
          <NavigationMenuItem key={group.name}>
            <MenuTrigger>{group.name}</MenuTrigger>
            <NavigationMenuContent className="overflow-hidden">
              <ul className={cn(PANEL_CLASS, "grid grid-cols-2 gap-x-3")}>
                {group.links.map((link) =>
                  link.href === "/aktualnosci" ? (
                    <NewsItem key={link.href} link={link} />
                  ) : (
                    <ListItem
                      key={link.href}
                      title={link.name}
                      href={link.href}
                      isExternal={link.isExternal}
                      isFeatured={link.isFeatured}
                    >
                      {link.description}
                    </ListItem>
                  )
                )}
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>
        ))}
        {moreGroups.length > 0 && (
          <NavigationMenuItem>
            <MenuTrigger>Więcej</MenuTrigger>
            <NavigationMenuContent className="overflow-hidden">
              <MoreGroups groups={moreGroups} />
            </NavigationMenuContent>
          </NavigationMenuItem>
        )}
      </NavigationMenuList>
    </NavigationMenu>
  )
}

/** Every panel has the same width, so it never jumps away from the cursor. */
const PANEL_CLASS =
  "max-h-[calc(100vh-11rem)] w-[800px] overflow-y-auto bg-background p-4"

/**
 * Menus open on hover, so by the time a visitor clicks the name the panel is
 * usually already open. Radix would toggle it closed; with a mouse the click
 * keeps it open instead, and the panel closes when the cursor leaves, on Esc
 * or on a click outside. Touch and keyboard still toggle.
 */
function MenuTrigger({ children }: { children: string }) {
  const pointerType = useRef<string>(undefined)

  return (
    <NavigationMenuTrigger
      onPointerDown={(event) => {
        pointerType.current = event.pointerType
      }}
      onClick={(event) => {
        // `detail` is 0 for clicks triggered with Enter or Space.
        const isMouse = event.detail > 0 && pointerType.current === "mouse"
        if (isMouse && event.currentTarget.dataset.state === "open") {
          event.preventDefault()
        }
      }}
      className="rounded-xl bg-transparent text-lg transition-[font-size] hover:bg-transparent group-data-[smaller=true]:text-base hc:text-white hover:hc:bg-white/10 hover:hc:text-white"
    >
      {children}
    </NavigationMenuTrigger>
  )
}

/** Groups that don't fit in the bar, all of their links visible at once. */
function MoreGroups({ groups }: { groups: NavGroup[] }) {
  return (
    <ul className={cn(PANEL_CLASS, "columns-2 gap-3")}>
      {groups.map((group) => (
        <li key={group.name} className="mb-4 break-inside-avoid">
          <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {group.name}
          </p>
          <ul>
            {group.links.map((link) => (
              <li key={link.href}>
                <NavigationMenuLink asChild>
                  <Link
                    className="outline-hidden flex items-center justify-between gap-4 rounded-md px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-background-muted focus-visible:bg-background-muted"
                    href={link.href}
                    {...externalProps(link.isExternal)}
                  >
                    {link.name}
                    {link.isExternal && (
                      <ExternalLink className="h-5 w-5 shrink-0 text-muted-foreground" />
                    )}
                  </Link>
                </NavigationMenuLink>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}

const externalProps = (isExternal: boolean) =>
  isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {}

function NewsItem({ link }: { link: NavLink }) {
  return (
    <li className="col-span-2 rounded-lg transition-colors hover:bg-background-muted focus:bg-background-muted">
      <NavigationMenuLink asChild>
        <Link
          className="outline-hidden relative flex h-full select-none flex-col justify-start rounded-md no-underline"
          href={link.href}
        >
          <div className="p-2 text-3xl font-medium text-foreground">
            {link.name}
            <Badge className="absolute right-2 top-2 rounded-full bg-primary px-2 text-xs font-semibold text-white hc:text-black">
              Popularne
            </Badge>
          </div>
          <p className="p-2 pt-0 text-sm leading-tight text-muted-foreground">
            {link.description}
          </p>
        </Link>
      </NavigationMenuLink>
    </li>
  )
}

const ListItem = forwardRef<
  React.ElementRef<"a">,
  React.ComponentPropsWithoutRef<"a"> & {
    isFeatured?: boolean
    isExternal?: boolean
  }
>(
  (
    { className, title, children, href, isFeatured, isExternal, ...props },
    ref
  ) => {
    return (
      <li>
        <NavigationMenuLink asChild>
          <Link
            ref={ref}
            className={cn(
              "outline-hidden flex h-full select-none items-center justify-between gap-1 space-y-1 rounded-md p-3 leading-none no-underline transition-colors hover:bg-background-muted hover:text-accent-foreground focus:bg-background-muted focus:text-accent-foreground",
              className
            )}
            href={href!}
            {...externalProps(Boolean(isExternal))}
            {...props}
          >
            <div>
              <div className="flex w-full items-center gap-3 pb-2 text-sm font-medium leading-none text-foreground">
                {title}
                {isFeatured && (
                  <div className="rounded-3xl border border-primary/90 bg-primary/80 p-1 px-2 text-[12px] text-white">
                    Nowe
                  </div>
                )}
              </div>
              <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                {children}
              </p>
            </div>
            <div>
              {isExternal && (
                <ExternalLink className="h-6 w-6 text-muted-foreground" />
              )}
            </div>
          </Link>
        </NavigationMenuLink>
      </li>
    )
  }
)
ListItem.displayName = "ListItem"
