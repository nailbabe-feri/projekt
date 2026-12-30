import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { MAX_ATTEMPTS, buildPrompt, nextAction, parseAttempts, summarizeChecks } from "./agent-fix.mjs"

const CI = ["lint", "build", "test", "mcp-server", "e2e", "megalinter"]
const ciRuns = (overrides = {}) =>
  CI.map((name) => ({
    name,
    status: "completed",
    conclusion: "success",
    app: { slug: "github-actions" },
    ...overrides[name],
  }))
const state = (overrides = {}) => ({
  sha: "c3",
  labels: [],
  ciFinished: true,
  failed: ["test"],
  attempts: [],
  ...overrides,
})

describe("nextAction", () => {
  it("dovoli natanko dva poskusa, nato preda človeku", () => {
    assert.equal(MAX_ATTEMPTS, 2)
    assert.deepEqual(nextAction(state()), { type: "fix", attempt: 1 })
    assert.deepEqual(nextAction(state({ attempts: ["a1"] })), { type: "fix", attempt: 2 })
    assert.equal(nextAction(state({ attempts: ["a1", "b2"] })).type, "handover")
  })

  it("preda človeku, če agent po poskusu ni oddal nove različice", () => {
    assert.equal(nextAction(state({ attempts: ["c3"] })).type, "handover")
  })

  it("ne naredi ničesar, ko ni napak, CI še teče ali je delo že prevzel človek", () => {
    assert.equal(nextAction(state({ failed: [] })).type, "none")
    assert.equal(nextAction(state({ ciFinished: false })).type, "none")
    assert.equal(nextAction(state({ labels: ["needs-human"] })).type, "none")
  })
})

describe("summarizeChecks", () => {
  it("združi padle preverbe CI in pregled", () => {
    const review = { name: "pullfrog-approval", status: "completed", conclusion: "failure", app: { slug: "pullfrog" } }
    const checks = [...ciRuns({ test: { conclusion: "failure" } }), review]
    assert.deepEqual(summarizeChecks(checks), { ciFinished: true, failed: ["test", "pullfrog-approval"] })
  })

  it("CI ni končan, če preverba še teče ali manjka", () => {
    assert.equal(summarizeChecks(ciRuns({ e2e: { status: "in_progress", conclusion: null } })).ciFinished, false)
    assert.equal(summarizeChecks(ciRuns().slice(1)).ciFinished, false)
  })
})

describe("parseAttempts", () => {
  it("šteje samo oznake, ki jih je zapisal workflow", () => {
    const body = "<!-- agent-fix sha=abc123 -->\nposkus"
    const comments = [
      { login: "github-actions[bot]", body },
      { login: "nekdo", body },
      { login: "github-actions[bot]", body: "drug komentar" },
    ]
    assert.deepEqual(parseAttempts(comments), ["abc123"])
  })
})

describe("buildPrompt", () => {
  it("navede PR, vejo, poskus in padle preverbe", () => {
    const prompt = buildPrompt({ number: 23, branch: "fix/sidebar", attempt: 1, failed: ["lint", "e2e"] })
    assert.ok(prompt.startsWith("@pullfrog "))
    for (const part of ["#23", "fix/sidebar", "1 od 2", "lint, e2e"]) assert.ok(prompt.includes(part))
  })
})
