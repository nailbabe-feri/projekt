import { describe, it, expect } from "vitest"
import { currentSalonDateTime, formatSlot, sortSlots, validateSlotForm } from "./slots"

describe("formatSlot", () => {
  it.each([
    ["2027-01-15T09:00:00.000Z", "15. 1. 2027", "10:00"],
    ["2027-07-15T08:00:00+00:00", "15. 7. 2027", "10:00"],
    ["2027-01-15T23:30:00Z", "16. 1. 2027", "00:30"],
  ])("formats %s in Slovenian time", (startTime, date, time) => {
    const text = formatSlot(startTime).replace(/\s/g, " ")

    expect(text).toContain(date)
    expect(text).toContain(time)
  })
})

describe("currentSalonDateTime", () => {
  it.each([
    ["2027-01-15T23:05:00Z", { date: "2027-01-16", time: "00:05" }],
    ["2027-07-15T08:00:00Z", { date: "2027-07-15", time: "10:00" }],
  ])("converts %s to the Slovenian date and time", (now, expected) => {
    expect(currentSalonDateTime(new Date(now))).toEqual(expected)
  })
})

describe("sortSlots", () => {
  it("sorts slots by start time without changing the original list", () => {
    const slots = [
      { id: "b", start_time: "2027-01-15T10:00:00.000Z" },
      { id: "a", start_time: "2027-01-15T09:00:00+00:00" },
    ]

    expect(sortSlots(slots).map((slot) => slot.id)).toEqual(["a", "b"])
    expect(slots.map((slot) => slot.id)).toEqual(["b", "a"])
  })
})

describe("validateSlotForm", () => {
  const now = new Date("2027-01-15T09:00:00Z")

  it.each([
    { date: "2027-01-15", time: "10:01" },
    { date: "2027-01-16", time: "08:00" },
  ])("returns the payload for the future slot %o", (values) => {
    expect(validateSlotForm(values, now)).toEqual({ errors: {}, payload: values })
  })

  it("reports a missing date and time at once", () => {
    const result = validateSlotForm({ date: "", time: "" }, now)

    expect(result.payload).toBeUndefined()
    expect(result.errors).toEqual({ date: "Izberite datum.", time: "Vnesite uro." })
  })

  it("rejects a past date", () => {
    const result = validateSlotForm({ date: "2027-01-14", time: "12:00" }, now)

    expect(result).toEqual({ errors: { date: "Termin mora biti v prihodnosti." } })
  })

  it("rejects the current time today", () => {
    const result = validateSlotForm({ date: "2027-01-15", time: "10:00" }, now)

    expect(result).toEqual({ errors: { time: "Termin mora biti v prihodnosti." } })
  })
})
