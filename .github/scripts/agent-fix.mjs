const AGENT_LOGIN = "pullfrog[bot]"
const AGENT_WORKFLOW = "pullfrog.yml"
const REVIEW_CHECK = "pullfrog-approval"
const CI_CHECKS = ["lint", "build", "test", "mcp-server", "e2e", "megalinter"]
const NEEDS_HUMAN = "needs-human"
const COMMENT_AUTHOR = "github-actions[bot]"
const ACTIVE_RUN_STATES = ["queued", "in_progress", "waiting", "pending", "requested"]
export const MAX_ATTEMPTS = 2

const marker = (sha) => `<!-- agent-fix sha=${sha} -->`

export const parseAttempts = (comments) =>
  comments
    .filter((comment) => comment.login === COMMENT_AUTHOR)
    .map((comment) => /<!-- agent-fix sha=([0-9a-f]+) -->/.exec(comment.body)?.[1])
    .filter(Boolean)

export const summarizeChecks = (checkRuns) => {
  const ci = CI_CHECKS.map((name) =>
    checkRuns.find((check) => check.name === name && check.app?.slug === "github-actions"),
  )
  const review = checkRuns.find((check) => check.name === REVIEW_CHECK && check.app?.slug !== "github-actions")
  const failed = [...ci, review].filter((check) => ["failure", "timed_out"].includes(check?.conclusion))
  return {
    ciFinished: ci.every((check) => check?.status === "completed"),
    failed: failed.map((check) => check.name),
  }
}

export const nextAction = ({ sha, labels, ciFinished, failed, attempts }) => {
  if (labels.includes(NEEDS_HUMAN) || !ciFinished || failed.length === 0) return { type: "none" }
  if (attempts.includes(sha)) return { type: "handover", reason: "agent v zadnjem poskusu ni oddal nove različice" }
  if (attempts.length >= MAX_ATTEMPTS) return { type: "handover", reason: `porabljena sta oba poskusa (${MAX_ATTEMPTS})` }
  return { type: "fix", attempt: attempts.length + 1 }
}

export const buildPrompt = ({ number, branch, attempt, failed }) =>
  [
    `Popravi obstoječi pull request #${number} na veji ${branch}. To je poskus ${attempt} od ${MAX_ATTEMPTS}.`,
    `Neuspešne preverbe na zadnjem commitu: ${failed.join(", ")}.`,
    "Upoštevaj razdelek »Avtonomni način« v AGENTS.md.",
    "1. Preberi dnevnike neuspešnih preverb in vse nerazrešene niti pregleda na tem PR.",
    "2. Popravi samo ugotovljene težave. Testov in pravil linterja ne slabi in ne izklapljaj.",
    "3. Poženi ustrezne ukaze iz razdelka »Pravilo pred oddajo spremembe«.",
    `4. Commit pushaj na isto vejo ${branch}. Ne odpiraj novega PR.`,
    "5. V nitih, ki si jih popravil, odgovori s kratko razlago in jih označi kot razrešene.",
    "Če težave ne moreš odpraviti, ničesar ne pushaj in v komentarju na PR napiši, kaj mora odločiti človek.",
    "--opus",
  ].join("\n")

export const run = async ({ github, context, core }) => {
  const repo = context.repo

  const { data: agentRuns } = await github.rest.actions.listWorkflowRuns({
    ...repo,
    workflow_id: AGENT_WORKFLOW,
    per_page: 50,
  })
  if (agentRuns.workflow_runs.some((agentRun) => ACTIVE_RUN_STATES.includes(agentRun.status))) {
    core.info("Pullfrog še dela, ponovno preverjanje bo ob koncu njegovega zagona.")
    return
  }

  const open = await github.paginate(github.rest.pulls.list, { ...repo, state: "open", base: "main", per_page: 100 })
  const agentPulls = open.filter(
    (pr) => pr.user.login === AGENT_LOGIN && pr.head.repo?.full_name === `${repo.owner}/${repo.repo}`,
  )

  for (const pr of agentPulls) {
    const sha = pr.head.sha
    const checkRuns = await github.paginate(github.rest.checks.listForRef, { ...repo, ref: sha, per_page: 100 })
    const comments = await github.paginate(github.rest.issues.listComments, {
      ...repo,
      issue_number: pr.number,
      per_page: 100,
    })
    const { ciFinished, failed } = summarizeChecks(checkRuns)
    const action = nextAction({
      sha,
      labels: pr.labels.map((label) => label.name),
      ciFinished,
      failed,
      attempts: parseAttempts(comments.map(({ user, body }) => ({ login: user?.login, body: body ?? "" }))),
    })
    core.info(`#${pr.number} ${sha.slice(0, 7)}: ${action.type}`)
    if (action.type === "none") continue

    const body =
      action.type === "fix"
        ? `${marker(sha)}\n🔧 **Samodejni popravek, poskus ${action.attempt}/${MAX_ATTEMPTS}.** Neuspešno: ${failed.join(", ")}.`
        : `🛑 **Agent se je ustavil:** ${action.reason}. Neuspešno: ${failed.join(", ")}. Delo prevzame človek (\`${NEEDS_HUMAN}\`).`
    await github.rest.issues.createComment({ ...repo, issue_number: pr.number, body })

    core.setOutput("action", action.type)
    core.setOutput("number", pr.number)
    if (action.type === "fix") {
      core.setOutput("name", `Popravek PR #${pr.number} (${action.attempt}/${MAX_ATTEMPTS})`)
      core.setOutput("prompt", buildPrompt({ number: pr.number, branch: pr.head.ref, attempt: action.attempt, failed }))
    }
    return
  }
}
