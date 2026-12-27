import { UnifiedListPageSkeleton } from "@/components/skeletons"
import { UNIFIED_FLAT_SECTIONS } from "@/lib/sections"

export default function Loading() {
  return <UnifiedListPageSkeleton config={UNIFIED_FLAT_SECTIONS["rada-rodzicow"]} />
}
