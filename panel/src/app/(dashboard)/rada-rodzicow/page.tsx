import { UnifiedPageListEditor } from "@/components/editors/UnifiedPageListEditor"
import { UNIFIED_FLAT_SECTIONS } from "@/lib/sections"

export default function RadaRodzicowPage() {
  return (
    <UnifiedPageListEditor config={UNIFIED_FLAT_SECTIONS["rada-rodzicow"]} />
  )
}
