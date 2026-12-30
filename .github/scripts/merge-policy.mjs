import { readFileSync } from "node:fs"

const STATUS_CONTEXT = "merge-policy"
const REVIEW_CHECK = "pullfrog-approval"
const AUTO_MERGE_TYPES = ["Bug", "Task"]
const AUTO_MERGE_SIZE = "size:small"
const SIZE_PREFIX = "size:"
const NEEDS_HUMAN = "needs-human"
const WRITE_PERMISSIONS = ["admin", "write"]
const MAX_DESCRIPTION = 140

export const parseCodeowners = (text) => {
  const patterns = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split(/\s+/)[0])
  const unsupported = patterns.find((pattern) => /[*?[\]!]/.test(pattern))
  if (unsupported) throw new Error(`Nepodprt vzorec v CODEOWNERS: ${unsupported}`)
  return patterns
}

const matches = (file, pattern) => {
  const path = `/${file}`
  if (pattern.endsWith("/")) {
    return pattern.startsWith("/") ? path.startsWith(pattern) : path.includes(`/${pattern}`)
  }
  return pattern.startsWith("/") ? path === pattern : path.endsWith(`/${pattern}`)
}

export const findSensitiveFiles = (files, patterns) =>
  files.filter((file) => patterns.some((pattern) => matches(file, pattern)))

const issueReasons = (issue) => {
  const reasons = []
  if (!AUTO_MERGE_TYPES.includes(issue.type)) reasons.push(`#${issue.number} tip ${issue.type ?? "ni določen"}`)
  const sizes = issue.labels.filter((label) => label.startsWith(SIZE_PREFIX))
  if (sizes.length !== 1 || sizes[0] !== AUTO_MERGE_SIZE) {
    reasons.push(`#${issue.number} ${sizes.join("+") || "brez velikosti"}`)
  }
  if (issue.labels.includes(NEEDS_HUMAN)) reasons.push(`#${issue.number} ${NEEDS_HUMAN}`)
  return reasons
}

export const humanReasons = ({ labels, issues, sensitiveFiles, removedFromQueue }) => [
  ...(labels.includes(NEEDS_HUMAN) ? [NEEDS_HUMAN] : []),
  ...(issues.length === 0 ? ["PR ni povezan z issuejem"] : issues.flatMap(issueReasons)),
  ...(sensitiveFiles.length > 0 ? [`občutljive datoteke (${sensitiveFiles.length})`] : []),
  ...(removedFromQueue ? ["PR je izpadel iz Merge Queue"] : []),
]

const result = (state, description, autoMerge = false) => ({
  state,
  description: description.slice(0, MAX_DESCRIPTION),
  autoMerge,
})

export const decide = (pr) => {
  if (pr.changesRequested) return result("failure", "Človek je zahteval popravke")
  if (pr.trustedHumanAuthor) return result("success", "PR človeka: združi ga človek")
  if (pr.draft) return result("pending", "PR je osnutek")
  if (pr.humanApproved) return result("success", "Človek je potrdil zadnjo različico")

  const reasons = humanReasons(pr)
  if (reasons.length > 0) return result("pending", `Čaka človeka: ${reasons.join(", ")}`)
  if (pr.review === "success") return result("success", "Pregled brez težav, samodejna združitev", true)
  if (pr.review === "failure") return result("failure", "Pregled agenta je našel težave")
  return result("pending", "Čaka na pregled agenta")
}

export const summarizeReviews = (reviews, headSha) => {
  const latest = new Map()
  for (const review of reviews) {
    if (["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(review.state)) latest.set(review.login, review)
  }
  const current = [...latest.values()]
  return {
    humanApproved: current.some((review) => review.state === "APPROVED" && review.sha === headSha),
    changesRequested: current.some((review) => review.state === "CHANGES_REQUESTED"),
  }
}

export const prNumberFromQueueRef = (ref) => {
  const match = /\/pr-(\d+)-[0-9a-f]+$/.exec(ref)
  if (!match) throw new Error(`Neznana oblika veje v vrsti: ${ref}`)
  return Number(match[1])
}

const createCollector = ({ github, repo, patterns }) => {
  const permissions = new Map()

  const canWrite = async (user) => {
    if (user?.type !== "User") return false
    if (!permissions.has(user.login)) {
      const { data } = await github.rest.repos.getCollaboratorPermissionLevel({ ...repo, username: user.login })
      permissions.set(user.login, WRITE_PERMISSIONS.includes(data.permission))
    }
    return permissions.get(user.login)
  }

  const linkedPullRequest = async (number) => {
    const { repository } = await github.graphql(
      `query ($owner: String!, $repo: String!, $number: Int!) {
        repository(owner: $owner, name: $repo) {
          pullRequest(number: $number) {
            isInMergeQueue
            timelineItems(itemTypes: [REMOVED_FROM_MERGE_QUEUE_EVENT], first: 1) { nodes { __typename } }
            closingIssuesReferences(first: 20) { nodes { number repository { nameWithOwner } } }
          }
        }
      }`,
      { ...repo, number },
    )
    return repository.pullRequest
  }

  const loadIssue = async ({ number, repository }) => {
    const [owner, name] = repository.nameWithOwner.split("/")
    const { data } = await github.rest.issues.get({ owner, repo: name, issue_number: number })
    return { number, type: data.type?.name ?? null, labels: data.labels.map((label) => label.name) }
  }

  const loadReview = async (sha) => {
    const { data } = await github.rest.checks.listForRef({ ...repo, ref: sha, check_name: REVIEW_CHECK })
    const run = data.check_runs.find((check) => check.app?.slug !== "github-actions")
    return run?.status === "completed" ? run.conclusion : null
  }

  const loadHumanReviews = async (number) => {
    const reviews = await github.paginate(github.rest.pulls.listReviews, { ...repo, pull_number: number, per_page: 100 })
    const trusted = []
    for (const review of reviews) {
      if (await canWrite(review.user)) {
        trusted.push({ login: review.user.login, state: review.state, sha: review.commit_id })
      }
    }
    return trusted
  }

  return async (number) => {
    const { data: pr } = await github.rest.pulls.get({ ...repo, pull_number: number })
    const files = await github.paginate(github.rest.pulls.listFiles, { ...repo, pull_number: number, per_page: 100 })
    const linked = await linkedPullRequest(number)
    const paths = files.flatMap((file) => [file.filename, file.previous_filename].filter(Boolean))
    return {
      number,
      sha: pr.head.sha,
      nodeId: pr.node_id,
      inQueue: linked.isInMergeQueue,
      autoMergeEnabled: Boolean(pr.auto_merge),
      removedFromQueue: linked.timelineItems.nodes.length > 0,
      draft: pr.draft,
      labels: pr.labels.map((label) => label.name),
      trustedHumanAuthor: await canWrite(pr.user),
      issues: await Promise.all(linked.closingIssuesReferences.nodes.map(loadIssue)),
      sensitiveFiles: findSensitiveFiles(paths, patterns),
      review: await loadReview(pr.head.sha),
      ...summarizeReviews(await loadHumanReviews(number), pr.head.sha),
    }
  }
}

export const run = async ({ github, context, core, codeownersPath }) => {
  const repo = context.repo
  const patterns = parseCodeowners(readFileSync(codeownersPath, "utf8"))
  const collect = createCollector({ github, repo, patterns })
  const target_url = `${context.serverUrl}/${repo.owner}/${repo.repo}/actions/runs/${context.runId}`

  const publish = async (sha, state, description) => {
    await github.rest.repos.createCommitStatus({
      ...repo,
      sha,
      state,
      description,
      context: STATUS_CONTEXT,
      target_url,
    })
  }

  if (context.eventName === "merge_group") {
    const group = context.payload.merge_group
    const decision = decide(await collect(prNumberFromQueueRef(group.head_ref)))
    await publish(group.head_sha, decision.state === "success" ? "success" : "failure", decision.description)
    return
  }

  const open = await github.paginate(github.rest.pulls.list, { ...repo, state: "open", base: "main", per_page: 100 })
  const toMerge = []
  const toDequeue = []
  for (const { number } of open) {
    const pr = await collect(number)
    const decision = decide(pr)
    await publish(pr.sha, decision.state, decision.description)
    core.info(`#${number} ${pr.sha.slice(0, 7)}: ${decision.state} – ${decision.description}`)
    if (decision.autoMerge && !pr.inQueue && !pr.autoMergeEnabled) toMerge.push(`${number} ${pr.sha}`)
    if (decision.state !== "success" && pr.inQueue) toDequeue.push(pr.nodeId)
  }
  core.setOutput("to_merge", toMerge.join("\n"))
  core.setOutput("to_dequeue", toDequeue.join("\n"))
}
