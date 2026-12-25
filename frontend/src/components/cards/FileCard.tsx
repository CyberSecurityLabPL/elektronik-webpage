import { Button } from "@/components/ui/button"
import { getStrapiAssetUrl } from "@/lib/strapi-assets"
import { formatDateDots } from "@/lib/utils"
import { Download, LucideProps } from "lucide-react"
import Link from "next/link"
import { FileIcon, IconColors } from "../Icon"
import { Csv, Default, Docx, Pdf } from "../icons"

interface FileCardProps {
  name?: string | null
  /** Strapi upload url (`/uploads/...`). */
  url: string
  /** Extension including the dot, e.g. `.pdf`. */
  fileType?: string
  date?: string | null
}

/** A downloadable file (documents, curricula, …). */
export default function FileCard({ name, date, url, fileType }: FileCardProps) {
  const { icon, color } = getFileProps(fileType)

  return (
    <div className="xs:rounded-2xl flex items-center justify-between gap-4 rounded-lg border-background-accent bg-background p-4 shadow-[0px_4px_15px] shadow-slate-400/25 hc:border hc:shadow-none">
      <div className="flex min-w-0 items-center gap-4">
        <FileIcon icon={icon} color={color} />
        <div className="flex min-w-0 flex-col">
          <span className="xs:text-lg text-pretty text-base lg:text-xl">
            {name}
          </span>
          {date && (
            <span className="xs:text-base text-sm font-medium text-zinc-400">
              {formatDateDots(date)}
            </span>
          )}
        </div>
      </div>
      <Button variant="ghost" size="icon" className="shrink-0" asChild>
        <Link
          href={getStrapiAssetUrl(url)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Pobierz: ${name}`}
        >
          <Download className="h-5 w-5" />
        </Link>
      </Button>
    </div>
  )
}

function getFileProps(type = ""): {
  color: IconColors
  icon: React.FC<LucideProps>
} {
  switch (type.toLowerCase()) {
    case ".pdf":
      return { color: "red", icon: Pdf }
    case ".docx":
    case ".doc":
      return { color: "blue", icon: Docx }
    case ".csv":
      return { color: "green", icon: Csv }
    default:
      return { color: "slate", icon: Default }
  }
}
