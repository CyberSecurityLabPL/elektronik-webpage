import { Skeleton } from "@/components/ui/skeleton"

/** Proportions similar to real photos, so the layout barely changes. */
const RATIOS = [1.78, 1.33, 1.78, 1.33, 1.33, 1.78, 1.78, 0.75, 1.78, 1.33]

export default function Loading() {
  return (
    <div className="flex w-full flex-col items-center" aria-hidden>
      <div className="my-8 flex w-full flex-col items-center gap-4">
        <Skeleton className="h-12 w-56 lg:h-16 lg:w-72" />
        <Skeleton className="h-6 w-64" />
      </div>
      <div className="flex w-full flex-wrap gap-2 px-2 pb-16 pt-4 [--row-height:100px] sm:[--row-height:180px] md:px-0 lg:gap-3 lg:[--row-height:240px]">
        {RATIOS.map((ratio, index) => (
          <Skeleton
            key={index}
            className="max-w-full rounded-lg"
            style={{
              aspectRatio: ratio,
              flexGrow: ratio,
              flexBasis: `calc(var(--row-height) * ${ratio})`,
            }}
          />
        ))}
      </div>
    </div>
  )
}
