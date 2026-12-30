import type { ReactNode } from "react"
import type { SalonService } from "../lib/api"
import { formatServiceDuration, formatServicePrice } from "../lib/services"
import { SlotList } from "./slot-list"

interface ServiceListProps {
  services: SalonService[]
  renderSlots?: (service: SalonService) => ReactNode
}

export function ServiceList({
  services,
  renderSlots = (service) => <SlotList slots={service.slots ?? []} />,
}: ServiceListProps) {
  return (
    <ul className="divide-y">
      {services.map((service) => (
        <li key={service.id} className="space-y-3 py-3 first:pt-0 last:pb-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-medium break-words">{service.name}</p>
              <p className="text-sm text-muted-foreground">
                {service.category_name} · {formatServiceDuration(service.duration_minutes)}
              </p>
            </div>
            <p className="shrink-0 font-semibold whitespace-nowrap">{formatServicePrice(service.price)}</p>
          </div>
          {renderSlots(service)}
        </li>
      ))}
    </ul>
  )
}
