import * as React from "react"
import { createServiceSlot, deleteServiceSlot, type SalonService, type ServiceSlot } from "../lib/api"
import {
  currentSalonDateTime,
  sortSlots,
  validateSlotForm,
  type SlotFormErrors,
  type SlotFormValues,
} from "../lib/slots"
import { SlotList } from "./slot-list"
import { Button } from "./ui/button"
import { Field, FieldError, FieldLabel } from "./ui/field"
import { Input } from "./ui/input"

const EMPTY_FORM: SlotFormValues = { date: "", time: "" }

interface SlotManagerProps {
  service: SalonService
  accessToken: string
  onChange: (serviceId: string, slots: ServiceSlot[]) => void
}

export function SlotManager({ service, accessToken, onChange }: SlotManagerProps) {
  const [values, setValues] = React.useState<SlotFormValues>(EMPTY_FORM)
  const [errors, setErrors] = React.useState<SlotFormErrors>({})
  const [requestError, setRequestError] = React.useState<string | null>(null)
  const [isPending, setIsPending] = React.useState(false)
  const slots = service.slots ?? []
  const dateId = `slot-date-${service.id}`
  const timeId = `slot-time-${service.id}`

  function updateField(field: keyof SlotFormValues) {
    return (event: React.ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target
      setValues((current) => ({ ...current, [field]: value }))
    }
  }

  async function runRequest(request: () => Promise<void>, fallbackMessage: string) {
    setRequestError(null)
    setIsPending(true)
    try {
      await request()
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : fallbackMessage)
    } finally {
      setIsPending(false)
    }
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setRequestError(null)
    const { errors: formErrors, payload } = validateSlotForm(values)
    setErrors(formErrors)
    if (!payload) return

    await runRequest(async () => {
      const { slot } = await createServiceSlot(service.id, payload, accessToken)
      onChange(service.id, sortSlots([...slots, slot]))
      setValues(EMPTY_FORM)
    }, "Termina ni bilo mogoče dodati.")
  }

  function handleRemove(slot: ServiceSlot) {
    return runRequest(async () => {
      await deleteServiceSlot(service.id, slot.id, accessToken)
      onChange(
        service.id,
        slots.filter(({ id }) => id !== slot.id)
      )
    }, "Termina ni bilo mogoče odstraniti.")
  }

  return (
    <div className="space-y-3">
      <SlotList slots={slots} onRemove={handleRemove} isRemoveDisabled={isPending} />

      <form
        onSubmit={handleSubmit}
        noValidate
        aria-label={`Nov termin: ${service.name}`}
        className="flex flex-wrap items-start gap-3"
      >
        <Field data-invalid={Boolean(errors.date)} className="w-40">
          <FieldLabel htmlFor={dateId}>Datum</FieldLabel>
          <Input
            id={dateId}
            name="date"
            type="date"
            min={currentSalonDateTime().date}
            value={values.date}
            onChange={updateField("date")}
            aria-invalid={Boolean(errors.date)}
          />
          {errors.date && <FieldError>{errors.date}</FieldError>}
        </Field>

        <Field data-invalid={Boolean(errors.time)} className="w-auto">
          <FieldLabel htmlFor={timeId}>Ura</FieldLabel>
          <div className="flex gap-3">
            <Input
              id={timeId}
              name="time"
              type="time"
              value={values.time}
              onChange={updateField("time")}
              aria-invalid={Boolean(errors.time)}
              className="w-28"
            />
            <Button type="submit" variant="outline" disabled={isPending} className="text-foreground">
              Dodaj termin
            </Button>
          </div>
          {errors.time && <FieldError>{errors.time}</FieldError>}
        </Field>
      </form>

      {requestError && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {requestError}
        </p>
      )}
    </div>
  )
}
