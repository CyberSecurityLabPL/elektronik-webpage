import { cn, getToday, isWeekendDay } from "@/lib/utils"
import { formatClassName } from "./format"
import { Lesson } from "./Lesson"
import MobileTimetable, { type TimetableDay } from "./MobileTimetable"
import type { TimetableData } from "@/lib/timetable"

const DAY_NAMES = ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek"]
const DAY_SHORT_NAMES = ["pn.", "wt.", "śr.", "czw.", "pt."]

/**
 * Monday – Friday of the current school week (the next one on weekends),
 * as `dd.MM`, together with the index of today.
 */
function getSchoolWeek() {
  const today = getToday()
  const date = new Date(`${today}T00:00:00Z`)
  const weekday = (date.getUTCDay() + 6) % 7 // 0 = Monday

  const monday = new Date(date)
  monday.setUTCDate(date.getUTCDate() - weekday + (isWeekendDay(today) ? 7 : 0))

  const dates = DAY_NAMES.map((_, index) => {
    const day = new Date(monday)
    day.setUTCDate(monday.getUTCDate() + index)
    return day.toISOString().slice(8, 10) + "." + day.toISOString().slice(5, 7)
  })

  return { dates, todayIndex: isWeekendDay(today) ? 0 : weekday }
}

/**
 * The full week as a table on larger screens and one day at a time on
 * phones. Both are rendered on the server and switched with CSS, so there
 * is no loading spinner or layout jump after hydration.
 */
export default function Timetable({ data }: { data: TimetableData }) {
  const days = Object.values(data.lessons).slice(0, DAY_NAMES.length)
  const { dates, todayIndex } = getSchoolWeek()

  const mobileDays: TimetableDay[] = days.map((slots, index) => ({
    name: DAY_NAMES[index],
    shortName: DAY_SHORT_NAMES[index],
    date: dates[index],
    slots,
  }))

  return (
    <>
      <div className="hidden w-full max-w-full overflow-x-auto p-2 md:block">
        <table className="mx-auto table-fixed border-collapse overflow-hidden rounded-xl text-sm shadow-xl">
          <caption className="sr-only">
            Plan lekcji: {formatClassName(data.name)}
          </caption>
          <thead>
            <tr className="h-11 bg-primary text-xl font-bold text-white hc:text-black">
              <th scope="col" className="w-11">
                <span className="sr-only">Numer lekcji</span>#
              </th>
              <th scope="col" className="w-[150px]">
                Godz
              </th>
              {DAY_NAMES.map((day) => (
                <th key={day} scope="col" className="w-[200px]">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.hours.map((hour, hourIndex) => (
              <tr
                key={hour}
                className="hover:bg-muted/50 hover:hc:bg-accent/20"
              >
                <th
                  scope="row"
                  className="bg-primary text-xl font-normal text-white hc:text-black"
                >
                  {hourIndex}
                </th>
                <td className="outline-solid h-11 text-center font-bold tracking-wider outline-1 outline-secondary">
                  {hour}
                </td>
                {days.map((slots, dayIndex) => {
                  const slot = slots[hourIndex]

                  return (
                    <td
                      key={dayIndex}
                      className={cn(
                        "outline-solid h-11 px-1 py-0.5 text-center text-xs outline-1 outline-secondary",
                        slot?.isDouble && "text-[.85em]"
                      )}
                    >
                      {slot &&
                        !slot.isEmpty &&
                        slot.classes.map((entry, index) => (
                          <Lesson key={index} entry={entry} type={data.type} />
                        ))}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="w-full md:hidden">
        <MobileTimetable
          days={mobileDays}
          hours={data.hours}
          type={data.type}
          initialDay={todayIndex}
        />
      </div>
    </>
  )
}
