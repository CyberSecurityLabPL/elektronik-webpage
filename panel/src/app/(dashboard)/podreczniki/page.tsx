import { UnifiedGroupEditor } from "@/components/editors/UnifiedGroupEditor"
import { UNIFIED_GROUP_SECTIONS } from "@/lib/sections"

export default function PodrecznikiPage() {
  return <UnifiedGroupEditor config={UNIFIED_GROUP_SECTIONS.podreczniki} />
}
