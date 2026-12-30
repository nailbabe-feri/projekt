import type { CreateSlotPayload, ServiceSlot } from "./api"

const SALON_TIME_ZONE = "Europe/Ljubljana"

const slotFormatter = new Intl.DateTimeFormat("sl-SI", {
  timeZone: SALON_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
})

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: SALON_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

export interface SlotFormValues {
  date: string
  time: string
}

export type SlotFormErrors = Partial<Record<keyof SlotFormValues, string>>

export function formatSlot(startTime: string) {
  return slotFormatter.format(new Date(startTime))
}

export function currentSalonDateTime(now = new Date()): SlotFormValues {
  const parts = Object.fromEntries(dateTimeFormatter.formatToParts(now).map(({ type, value }) => [type, value]))
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}

export function sortSlots(slots: ServiceSlot[]) {
  return [...slots].sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time))
}

export function validateSlotForm(
  values: SlotFormValues,
  now = new Date()
): { errors: SlotFormErrors; payload?: CreateSlotPayload } {
  const { date, time } = values
  const errors: SlotFormErrors = {}
  if (!date) errors.date = "Izberite datum."
  if (!time) errors.time = "Vnesite uro."
  if (Object.keys(errors).length) return { errors }

  const current = currentSalonDateTime(now)
  if (date < current.date) return { errors: { date: "Termin mora biti v prihodnosti." } }
  if (date === current.date && time <= current.time) {
    return { errors: { time: "Termin mora biti v prihodnosti." } }
  }

  return { errors, payload: { date, time } }
}
