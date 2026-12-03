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
import { ChevronDown, ExternalLink } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { forwardRef, useEffect, useEffectEvent, useState } from "react"
import { Badge } from "./ui/badge"
import { Button } from "./ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover"

export function Navigation({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)

  const closePopover = useEffectEvent(() => {
    setIsOpen(false)
  })

  useEffect(() => {
    closePopover()
  }, [pathname])

  const visibleGroups = groups.slice(0, MAX_VISIBLE_GROUPS)
  const moreGroups = groups.slice(MAX_VISIBLE_GROUPS)

  return (
    <NavigationMenu>
      <NavigationMenuList>
        {visibleGroups.map((group) => (
          <NavigationMenuItem key={group.name}>
            <NavigationMenuTrigger
              onMouseEnter={() => setIsOpen(false)}
              className="rounded-xl bg-transparent text-lg transition-[font-size] hover:bg-transparent group-data-[smaller=true]:text-base hc:text-white hover:hc:bg-white/10 hover:hc:text-white"
            >
              {group.name}
            </NavigationMenuTrigger>
            <NavigationMenuContent className="overflow-hidden">
              <ul className="z-99999! relative grid max-h-[452px] w-[400px] gap-3 overflow-y-auto bg-background p-4 md:w-[500px] md:grid-cols-2 lg:w-[800px]">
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
            <Popover open={isOpen} onOpenChange={setIsOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  className="text-lg hover:bg-accent/50 group-data-[smaller=true]:text-base hc:text-white hover:hc:bg-white/10 hover:hc:text-white"
                >
                  Więcej
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-208 absolute -right-32 z-10 flex rounded-3xl bg-background py-6">
                <ul className="mx-auto flex h-full w-full flex-wrap gap-8">
                  {moreGroups.map((group) => (
                    <li key={group.name}>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="ghost"
                            className="text-lg font-medium text-foreground"
                          >
                            {group.name}
                            <ChevronDown className="ml-2" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="space-y-4 rounded-3xl bg-background">
                          {group.links.map((link) => (
                            <Link
                              key={link.href}
                              className="flex items-center justify-between gap-4 rounded-xl p-2 text-lg font-medium text-foreground hover:bg-background-muted hover:text-accent-foreground"
                              href={link.href}
                              {...externalProps(link.isExternal)}
                            >
                              {link.name}
                              {link.isExternal && (
                                <ExternalLink className="min-h-6 min-w-6 text-muted-foreground" />
                              )}
                            </Link>
                          ))}
                        </PopoverContent>
                      </Popover>
                    </li>
                  ))}
                </ul>
              </PopoverContent>
            </Popover>
          </NavigationMenuItem>
        )}
      </NavigationMenuList>
    </NavigationMenu>
  )
}

const MAX_VISIBLE_GROUPS = 5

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
