import Link from "next/link"
import type {
  TimetableEntry,
  TimetableRef,
  TimetableType,
} from "@/lib/timetable"

const MAX_LINK_LENGTH = 12

const isTimetableId = (id: string) => /^[sno]\d+$/.test(id)

/** Name of the class with its group, e.g. `2Ta-1/2`. */
function classRef(entry: TimetableEntry): TimetableRef {
  const { id, shortname, group } = entry.class
  return { id, shortname: group ? `${shortname}-${group}` : shortname }
}

/**
 * The two references shown next to the subject. They depend on whose
 * timetable is displayed – a class sees teachers and rooms, a teacher sees
 * classes and rooms, a room sees teachers and classes.
 */
export function lessonRefs(
  entry: TimetableEntry,
  type: TimetableType
): [TimetableRef, TimetableRef] {
  switch (type) {
    case "teacher":
      return [classRef(entry), entry.classroom]
    case "classroom":
      return [entry.teacher, classRef(entry)]
    default:
      return [entry.teacher, entry.classroom]
  }
}

/** Group of the class is only relevant on a class timetable (`j.angielski 1/2`). */
export function subjectName(entry: TimetableEntry, type: TimetableType) {
  const name = entry.subject.name
  const group = type === "class" ? entry.class.group : null
  return group && !name.includes(group) ? `${name} ${group}` : name
}

/** One lesson inside a desktop table cell. */
export function Lesson({
  entry,
  type,
}: {
  entry: TimetableEntry
  type: TimetableType
}) {
  const [first, second] = lessonRefs(entry, type)

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-1.5">
      <span>{subjectName(entry, type)}</span>
      <span className="inline-flex gap-1.5 whitespace-nowrap">
        <TimetableLink item={first} />
        <TimetableLink item={second} />
      </span>
    </div>
  )
}

/** Link to another timetable; plain text when the API doesn't know its id. */
export function TimetableLink({ item }: { item: TimetableRef }) {
  const name = item.shortname ?? ""
  const label =
    name.length > MAX_LINK_LENGTH ? `${name.slice(0, MAX_LINK_LENGTH)}…` : name
  const title = label === name ? undefined : name

  if (!isTimetableId(item.id)) {
    return (
      <span className="text-xs text-muted-foreground" title={title}>
        {label}
      </span>
    )
  }

  return (
    <Link
      href={`/plan2?id=${item.id}`}
      title={title}
      className="text-left text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-primary md:font-normal md:text-primary-foreground"
    >
      {label}
    </Link>
  )
}
