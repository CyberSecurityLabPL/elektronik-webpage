"use client"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordionMobile"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import type { NavLink, SiteNavigation } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { ExternalLink, Menu } from "lucide-react"
import Link from "next/link"
import { ReactNode } from "react"
import { Button } from "./ui/button"

export default function MobileNavigation({
  groups,
  timetable,
  gradebook,
}: Pick<SiteNavigation, "groups" | "timetable" | "gradebook">) {
  return (
    <Drawer>
      <DrawerTrigger asChild>
        <button
          type="button"
          aria-label="Otwórz menu"
          className="rounded-xl p-1 transition-transform active:scale-75"
        >
          <Menu className="h-8 w-8" />
        </button>
      </DrawerTrigger>
      <DrawerContent className="drawer-content z-101 h-[85%] bg-slate-100 hc:border-none hc:bg-background-muted">
        <DrawerTitle className="sr-only">Menu</DrawerTitle>
        <div className="scroll-overflow flex h-full w-full flex-col items-center gap-2 overflow-x-hidden overflow-y-scroll rounded-3xl p-4">
          {groups.map((group) => (
            <LinkPanel key={group.name} title={group.name}>
              {group.links.map((link) => (
                <LinkItem key={link.href} link={link} />
              ))}
            </LinkPanel>
          ))}
        </div>
        <DrawerFooter className="flex items-center justify-center gap-2 text-lg shadow-[0_-12px_40px] shadow-slate-100 hc:shadow-none">
          <DrawerClose asChild>
            <Button
              variant="secondary"
              asChild
              className="w-full rounded-xl bg-white text-2xl font-semibold text-foreground"
            >
              <Link href={timetable.link} className="py-6" prefetch={false}>
                {timetable.title}
              </Link>
            </Button>
          </DrawerClose>
          <DrawerClose asChild>
            <Button
              asChild
              className="w-full rounded-xl text-2xl font-semibold"
            >
              <Link
                href={gradebook.link}
                className="py-6"
                {...(gradebook.isExternal && {
                  target: "_blank",
                  rel: "noopener noreferrer",
                })}
              >
                {gradebook.title}
              </Link>
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

function LinkPanel({
  title,
  children,
  className,
}: {
  children?: ReactNode
  title: string
  className?: string
}) {
  return (
    <Accordion
      type="single"
      collapsible
      className="flex w-full flex-col gap-4 rounded-3xl bg-background px-4 py-2 active:bg-white/60 active:hc:bg-background-accent"
    >
      <AccordionItem value={title}>
        <AccordionTrigger
          className={cn(
            "flex w-full items-center justify-between py-2 text-2xl font-semibold [&[data-state=open]>svg]:rotate-180",
            className
          )}
        >
          <span className="w-2/3 truncate text-left">{title}</span>
        </AccordionTrigger>
        <AccordionContent className="flex flex-col gap-2 pb-2 pt-4">
          {children}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}

function LinkItem({ link }: { link: NavLink }) {
  return (
    <DrawerClose asChild>
      <Link
        className="hc:bg-background-muted! flex items-center justify-between gap-2 rounded-3xl bg-accent/50 px-4 py-2 text-left text-lg font-medium text-slate-600 active:bg-slate-100 hc:text-muted-foreground active:hc:bg-background-accent md:text-center"
        href={link.href}
        {...(link.isExternal && {
          target: "_blank",
          rel: "noopener noreferrer",
        })}
      >
        {link.name}
        <div className="flex gap-4">
          {link.isFeatured && (
            <div className="rounded-3xl border border-primary/90 bg-primary/80 px-2 text-[10px] text-white hc:text-black">
              Nowe
            </div>
          )}
          {link.isExternal && (
            <ExternalLink className="h-6 w-6 text-foreground" />
          )}
        </div>
      </Link>
    </DrawerClose>
  )
}
