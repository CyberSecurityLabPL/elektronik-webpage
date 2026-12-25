/**
 * Class names come from the timetable as e.g. "4Ta 4Technik informatyk" –
 * the year is repeated in the 2nd word, drop it: "4Ta Technik informatyk".
 */
export function formatClassName(name: string) {
  if (!/^\d[A-Z][a-z]/.test(name)) return name

  return name
    .split(" ")
    .map((word, index) => (index === 1 ? word.replace(/^\d/, "") : word))
    .join(" ")
}
