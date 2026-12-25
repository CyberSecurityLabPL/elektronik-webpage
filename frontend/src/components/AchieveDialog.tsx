import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { ReactNode } from "react"
import { Separator } from "./ui/separator"

export default function AchieveDialog({
  date,
  description,
  children,
  name,
}: {
  date?: string
  description?: string | null
  children?: ReactNode
  name?: string | null
}) {
  return (
    <Dialog>
      {/* A real button, so the card can be opened with the keyboard. */}
      <DialogTrigger className="flex w-full justify-center rounded-3xl text-left focus-visible:outline-2 focus-visible:outline-primary">
        {children}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="w-11/12 text-lg">{name}</DialogTitle>
          {date && <DialogDescription>{date}</DialogDescription>}
        </DialogHeader>
        <Separator />
        <div className="whitespace-pre-line text-sm font-medium">
          {description}
        </div>
      </DialogContent>
    </Dialog>
  )
}
