import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Separator } from "./ui/separator"
import { ReactNode } from "react"
import type { StringItem } from "@/lib/strapi-types"
import { formatDateYear } from "@/lib/utils"

export default function JobDialog({
  company,
  jobName,
  date,
  tasks,
  reqs,
  children,
}: {
  company?: string | null
  jobName?: string | null
  date?: string | null
  tasks?: StringItem[]
  reqs?: StringItem[]
  children?: ReactNode
}) {
  return (
    <Dialog>
      {/* A real button, so the card can be opened with the keyboard. */}
      <DialogTrigger className="flex w-full justify-center rounded-3xl text-left focus-visible:outline-2 focus-visible:outline-primary">
        {children}
      </DialogTrigger>
      <DialogContent className="w-full">
        <DialogHeader className="wrap-break-word box-border w-fit whitespace-pre-wrap">
          <DialogTitle className="wrap-break-word box-border w-11/12 whitespace-pre-wrap text-left">
            {[company, jobName].filter(Boolean).join(" - ")}
          </DialogTitle>
          <DialogDescription className="text-left">
            {formatDateYear(date)}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-start">
          <div className="p-1">
            <div className="text-sm font-semibold">Zadania</div>
            <ul className="list-disc">
              {tasks?.map((task) => (
                <li className="my-1 ml-4 text-xs font-light" key={task.id}>
                  {task.value}
                </li>
              ))}
            </ul>
          </div>
          <Separator className="my-4" />
          <div className="p-1">
            <div className="text-sm font-semibold">Wymagania</div>
            <ul className="list-disc">
              {reqs?.map((req) => (
                <li className="my-1 ml-4 text-xs font-light" key={req.id}>
                  {req.value}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
