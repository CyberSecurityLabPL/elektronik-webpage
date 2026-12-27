import { UnifiedGroupPageSkeleton } from "@/components/skeletons"
import { UNIFIED_GROUP_SECTIONS } from "@/lib/sections"

export default function Loading() {
  return <UnifiedGroupPageSkeleton config={UNIFIED_GROUP_SECTIONS.podreczniki} />
}
