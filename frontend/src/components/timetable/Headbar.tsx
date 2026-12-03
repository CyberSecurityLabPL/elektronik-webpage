import { getLuckyNumber } from "@/lib/api"
import { uppercaseLastCharacters } from "@/lib/utils"

const Headbar = async ({ name: timetableName }: { name: string }) => {
  const luckyNumber = await getLuckyNumber()

  return (
    <div className="flex min-h-24 w-full flex-col items-center justify-center bg-primary">
      {luckyNumber?.value != null && (
        <div className="right-4 mb-1 flex items-center justify-center gap-2 lg:absolute">
          <p className="text-xl font-normal text-background">
            Szczęśliwy numerek:
          </p>
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-background text-foreground">
            {luckyNumber.value}
          </span>
        </div>
      )}
      <h1 className="text-xl text-secondary hc:text-black md:text-3xl">
        {timetableName?.endsWith(" i")
          ? uppercaseLastCharacters(timetableName, 1)
          : timetableName?.endsWith(" ii")
            ? uppercaseLastCharacters(timetableName, 2)
            : timetableName}
      </h1>
    </div>
  )
}

export default Headbar
