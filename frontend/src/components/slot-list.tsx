import { X } from "lucide-react"
import type { ServiceSlot } from "../lib/api"
import { formatSlot } from "../lib/slots"
import { Button } from "./ui/button"

interface SlotListProps {
  slots: ServiceSlot[]
  onRemove?: (slot: ServiceSlot) => void
  isRemoveDisabled?: boolean
}

export function SlotList({ slots, onRemove, isRemoveDisabled }: SlotListProps) {
  if (!slots.length) return <p className="text-sm text-muted-foreground">Ni prostih terminov</p>

  return (
    <ul aria-label="Prosti termini" className="flex flex-wrap gap-2">
      {slots.map((slot) => {
        const label = formatSlot(slot.start_time)
        return (
          <li key={slot.id} className="flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-sm">
            {label}
            {onRemove && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Odstrani termin ${label}`}
                disabled={isRemoveDisabled}
                onClick={() => onRemove(slot)}
                className="text-muted-foreground hover:text-destructive"
              >
                <X aria-hidden="true" />
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
