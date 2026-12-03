import Header from "@/components/Header"
import PageEnterAnimation from "@/components/PageEnterAnimation"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { getApprenticeships } from "@/lib/api"
import { formatDateMonth, formatDateYear } from "@/lib/utils"
import { cmsMetadata } from "@/lib/metadata"
import { notFound } from "next/navigation"

export const generateMetadata = () =>
  cmsMetadata(getApprenticeships, { title: "Elektronik - Praktyki zawodowe" })

export default async function Page() {
  const data = await getApprenticeships()

  if (!data) notFound()

  return (
    <div className="w-full">
      <Header
        title={data.heading ?? "Praktyki zawodowe"}
        subtitle={data.description}
      />
      <PageEnterAnimation className="flex w-full items-center justify-center">
        <div className="w-full pt-8 md:w-3/4 xl:w-1/2">
          <Table className="bg-background">
            <TableHeader className="text-xs md:text-base">
              <TableRow>
                <TableHead className="text-center font-bold">Klasa</TableHead>
                <TableHead className="text-center font-bold">
                  Specjalizacja
                </TableHead>
                <TableHead className="text-center font-bold">
                  Termin praktyk
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.apprenticeships?.map((row: any, index: number) => (
                <TableRow
                  key={row.class + index}
                  className="bg-background hover:bg-background-muted"
                >
                  <TableCell className="text-center">{row.class}</TableCell>
                  <TableCell className="text-center">
                    {row.specialization}
                  </TableCell>
                  <TableCell className="text-center">
                    {formatDateMonth(row.dateStart) +
                      " - " +
                      formatDateYear(row.dateEnd)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </PageEnterAnimation>
    </div>
  )
}
