import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"
import {
  decide,
  findSensitiveFiles,
  humanReasons,
  parseCodeowners,
  prNumberFromQueueRef,
  summarizeReviews,
} from "./merge-policy.mjs"

const issue = (overrides = {}) => ({ number: 16, type: "Task", labels: ["size:small"], ...overrides })

const agentPr = (overrides = {}) => ({
  labels: [],
  issues: [issue()],
  sensitiveFiles: [],
  removedFromQueue: false,
  review: "success",
  draft: false,
  trustedHumanAuthor: false,
  humanApproved: false,
  changesRequested: false,
  ...overrides,
})

describe("decide", () => {
  for (const type of ["Bug", "Task"]) {
    it(`samodejno združi ${type} z oznako size:small po uspešnem pregledu`, () => {
      const decision = decide(agentPr({ issues: [issue({ type })] }))
      assert.equal(decision.state, "success")
      assert.equal(decision.autoMerge, true)
    })
  }

  const requiresHuman = {
    "tip Feature": { issues: [issue({ type: "Feature" })] },
    "issue brez tipa": { issues: [issue({ type: null })] },
    "oznaka size:large": { issues: [issue({ labels: ["size:large"] })] },
    "issue brez velikosti": { issues: [issue({ labels: [] })] },
    "obe velikosti hkrati": { issues: [issue({ labels: ["size:small", "size:large"] })] },
    "drugi povezani issue je velik": { issues: [issue(), issue({ number: 20, labels: ["size:large"] })] },
    "PR brez issueja": { issues: [] },
    "needs-human na PR": { labels: ["needs-human"] },
    "needs-human na issueju": { issues: [issue({ labels: ["size:small", "needs-human"] })] },
    "PR je izpadel iz vrste": { removedFromQueue: true },
    "občutljiva datoteka": { sensitiveFiles: [".github/workflows/ci-cd.yml"] },
  }
  for (const [name, overrides] of Object.entries(requiresHuman)) {
    it(`čaka človeka: ${name}`, () => {
      const decision = decide(agentPr(overrides))
      assert.equal(decision.state, "pending")
      assert.equal(decision.autoMerge, false)
    })

    it(`človeška potrditev sprosti združitev brez samodejnega vnosa v vrsto: ${name}`, () => {
      const decision = decide(agentPr({ ...overrides, humanApproved: true }))
      assert.equal(decision.state, "success")
      assert.equal(decision.autoMerge, false)
    })
  }

  it("blokira, ko pregled najde težave", () => {
    assert.equal(decide(agentPr({ review: "failure" })).state, "failure")
  })

  for (const review of [null, "neutral", "cancelled"]) {
    it(`pregled ${review} ne šteje kot potrditev`, () => {
      assert.equal(decide(agentPr({ review })).state, "pending")
    })
  }

  it("človekova zahteva po popravkih ima prednost pred uspešnim pregledom", () => {
    assert.equal(decide(agentPr({ changesRequested: true, humanApproved: true })).state, "failure")
  })

  it("osnutka ne združi", () => {
    assert.equal(decide(agentPr({ draft: true })).state, "pending")
  })

  it("PR zaupanja vrednega človeka nikoli ne gre samodejno v vrsto", () => {
    const decision = decide(agentPr({ trustedHumanAuthor: true, issues: [] }))
    assert.equal(decision.state, "success")
    assert.equal(decision.autoMerge, false)
  })

  it("opis ne preseže omejitve GitHuba", () => {
    const issues = Array.from({ length: 20 }, (_, number) => issue({ number, type: null, labels: [] }))
    assert.ok(humanReasons(agentPr({ issues })).join(", ").length > 140)
    assert.ok(decide(agentPr({ issues })).description.length <= 140)
  })
})

describe("summarizeReviews", () => {
  it("potrditev starejšega commita ne velja", () => {
    assert.equal(summarizeReviews([{ login: "a", state: "APPROVED", sha: "old" }], "new").humanApproved, false)
  })

  it("potrditev zadnjega commita velja tudi po kasnejšem komentarju", () => {
    const reviews = [
      { login: "a", state: "APPROVED", sha: "new" },
      { login: "a", state: "COMMENTED", sha: "new" },
    ]
    assert.equal(summarizeReviews(reviews, "new").humanApproved, true)
  })

  it("kasnejša potrditev istega človeka prekliče zahtevo po popravkih", () => {
    const reviews = [
      { login: "a", state: "CHANGES_REQUESTED", sha: "old" },
      { login: "a", state: "APPROVED", sha: "new" },
    ]
    assert.deepEqual(summarizeReviews(reviews, "new"), { humanApproved: true, changesRequested: false })
  })
})

describe("CODEOWNERS", () => {
  const patterns = parseCodeowners(readFileSync(new URL("../CODEOWNERS", import.meta.url), "utf8"))

  for (const file of [
    ".github/workflows/ci-cd.yml",
    ".github/CODEOWNERS",
    ".claude/skills/feature-spec/SKILL.md",
    "AGENTS.md",
    ".mcp.json",
    "backend/db/migrations/009_create_slot.sql",
    "backend/package.json",
    "frontend/package-lock.json",
    "backend/Dockerfile",
    "frontend/.env.example",
    "backend/eslint.config.js",
    "e2e/.oxlintrc.json",
    "backend/src/controllers/user.controller.js",
    "backend/src/routes/salon.routes.js",
    "frontend/src/context/AuthContext.tsx",
    "frontend/src/auth/ProtectedRoute.tsx",
    "frontend/vite.config.ts",
    "frontend/src/components/ui/button.tsx",
  ]) {
    it(`občutljiva: ${file}`, () => assert.deepEqual(findSensitiveFiles([file], patterns), [file]))
  }

  for (const file of [
    "docs/03-podatkovni-model.md",
    "frontend/src/pages/(auth)/invite.tsx",
    "backend/src/controllers/salon.controller.js",
  ]) {
    it(`ni občutljiva: ${file}`, () => assert.deepEqual(findSensitiveFiles([file], patterns), []))
  }

  it("zavrne vzorec, ki ga pravilo ne podpira", () => {
    assert.throws(() => parseCodeowners("*.js @owner"), /Nepodprt vzorec/)
  })
})

describe("prNumberFromQueueRef", () => {
  it("prebere številko PR iz začasne veje vrste", () => {
    assert.equal(prNumberFromQueueRef("refs/heads/gh-readonly-queue/main/pr-23-6b91417abc"), 23)
  })

  it("zavrne neznano obliko", () => {
    assert.throws(() => prNumberFromQueueRef("refs/heads/main"), /Neznana oblika/)
  })
})
