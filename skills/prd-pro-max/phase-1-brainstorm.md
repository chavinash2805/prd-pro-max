# Phase 1 — Frame the problem, then research, then options

Goal: a problem statement richer than the ticket's, agreed with the user **before** any code is read; then what the product does today; then **several** ways to solve it, grounded in what the code showed. No requirements, no screens.

Two gates: the user agrees the problem (1a), then picks directions (1b).

**Fast track:** the agent frames the problem alone from the ticket (no question round), then runs 1b and picks its own recommendation — no gates (SKILL.md § Fast track).

## 1a. Frame the problem — with the user, no code yet

Reading code first anchors the problem to what the code makes easy. Frame it from the user's side first; the code checks it after.

1. **Start from the ticket** (and any doc, comment or note the user gave): the stated problem, who raised it, the proposed solution, and the epic or initiative it sits under (the outcome it serves). Separate the problem from the proposal — a ticket that names a fix usually under-states the problem. A ticket that starts from a capability ("use an LLM for X") or from parity ("another module has it") still needs a problem behind it.
2. **Brainstorm the problem with the user.** Act as a sparring partner: ask, don't lecture. Ask the question most likely to kill the ticket first ("is this a top-three pain for them, or nice to have?"). Get the user's account before offering any reframe. Cover, in one or two question rounds (up to four questions each; use the agent's structured-question tool where it has one) plus free discussion:
   - **Who** hits it — the role, how often, in what part of their day (an analyst working a review queue, an admin once a quarter) — and **how many** people, teams or accounts.
   - **The moment** — what they are trying to do when it goes wrong, and what they do instead today (a workaround, ask an engineer, give up). Ask for **the last time it happened** ("walk me through the last time…"), not what usually happens; that real case becomes the §2 example. Also ask **what was better about the old way**, if anything — it feeds §5 "Stays the same".
   - **The whole task** — walk it step by step from trigger to done, inside and outside the product (a spreadsheet, a query, a message to an engineer, someone else's approval). Mark the **handoffs**, the **waits** and where people **give up**; the real cost often sits outside the screen the ticket names.
   - **Past attempts** — what was tried before (an earlier ticket, a workaround, a feature that was meant to fix it) and why it did not stick.
   - **The cost** — time lost, wrong decisions, incidents, support load, business impact. **Fluff test:** an answer counts only with a date, a number or a specific event behind it. If the user has none, write "no instance" and move on — it never blocks the gate. The test applies to every line here, not only cost: "next quarter we plan to…" is not a why-now.
   - **Why now** — what changed (new use case, scale, a customer, an incident), and **what happens if nothing is done for 90 days**.
   - **Edges of the problem** — related pains that are or aren't part of it; symptoms vs the cause. When the ticket bundles several pains, pick the one whose fix makes most of the others easier; a second stays only if it is clearly sequenced behind the first. To get from symptom to cause, ask "why?" until the answer is something the product does; when the answer is a person ("the admin set it wrong") ask why the product let it happen, and when it is outside ("the provider was down") ask how the product behaves when that happens.
   - **Evidence the user can point to** — who else has seen it (support, the eng lead, ops) and where it is written down (tickets, chat threads). 1b reads those sources.
   Offer your own reframes ("is the real problem X rather than Y?") once the facts are in, phrased as claims the user can reject — the point is a sharper problem than the one the ticket states. Never ask hypotheticals ("would you use X?") — ask about what already happened.
3. **Write `notes.md` § Problem**: one-sentence problem statement, then who / moment / cost / why now as one line each, then:
   - **Solution-free check** — read the statement with the ticket's fix removed. If it no longer makes sense, it was the fix in disguise; rewrite it as the need ("reviewers cannot see why a decision was made", not "add a trace panel"). Optionally add the job form, kept in notes only: "When [situation], [role] wants to [progress], so they can [outcome]."
   - **Severity** — one label: *hair-on-fire* (people spend time or money on a workaround now), *significant*, *nice-to-have* (felt only when prompted), or *non-problem*.
   - **Evidence level** — the strongest evidence so far: *PM view* → *the requester said* → *a dated instance* → *a count* (tickets, support cases) → *production data*. A problem resting on the first two is a hypothesis; 1b tries to raise it.
   - **Hypotheses to check in code** (what we believe the product does today that causes this), each with a **kill condition** — the evidence that would prove it wrong, which 1b looks for.
   - **Top risks** — up to three questions that, if the answer is wrong, sink the change, each as "If [belief] is wrong, [consequence]". Phase 4 answers them from the prototype.
4. **Gate:** show the problem statement, the severity and evidence level, the hypotheses and the top risks; the user agrees or edits. A *non-problem* is said out loud with a recommendation not to build (non-negotiable 2); a *nice-to-have* with weak evidence gets a recommendation to defer. `status.md` → `phase: 1b — research + options`.

## 1b. Research, then options grounded in the code

### Research the current behaviour
Follow SKILL.md § Code research: record the branch and commit, follow the repo's own research order, check any index's age against HEAD, then read the files it points to. Trace "how are A and B connected" questions end to end. Start `notes.md` § Code with a header (branch, commit, date checked), then flags + defaults and code locations as `file:line`; every later claim about today's product cites it. Check for in-flight branches or tickets that change the same screens (a redesign behind a flag, an open pull request) and list them with their status — a PRD written against the old design is wasted.

### Gather the evidence that already exists
The user is the only person in the session, so the record stands in for the users. Search, read-only, and put counts and links in `notes.md` § Code:
- **Tickets** — bugs and stories on the same surface or term, open and closed, including rejected ones and fixes that shipped but did not help (the tracker search the agent has). A past attempt that failed reframes the problem.
- **Earlier PRDs** — folders under `$PRD_DRAFTS` (and the archive) on the same surface; their decisions are settled unless the user reopens them.
- **Support** — support tickets and the chat threads the user named: count instances, note the words people use.
- **Production data** — read-only usage where a tool the agent has reaches it (analytics, logs, entity counts): how many accounts, entities or runs are affected. Only what you actually queried; never an estimate.
Then raise or lower the § Problem evidence level, and name the count ("12 support tickets in 90 days", "3 of 41 accounts"). When nothing is found, say so — "no instance" is a result.

### Check the problem against the code
- Mark each hypothesis **confirmed / partly / wrong**, in product language. Look for its kill condition first — evidence against a belief is the cheaper find. Where it helps, compare accounts or entities that hit the problem with ones that do not; the difference points at the cause.
- **The feature may already exist.** Before taking "the product cannot do X" as given, check that it really cannot — a capability that exists but is hard to find is a findability problem with a much smaller fix.
- Look upstream of the named screen: the pain often starts earlier, at the event, the alert or the notification that sent the user there.
- Pin the precise defect the code shows (e.g. "the knowledge base is rendered once before the agent loop and reused unchanged across every turn"). If the agreed problem was a symptom, or the code shows a bigger or different problem, **say so and propose the revised statement** — the user agrees it before options.

### Find the nearest existing feature
Before inventing a mechanic (how input arrives, how output is exposed, how versions are picked, what is allowed inside what), find where the product already does something like it — a capability, UX pattern, config surface or term. That analogue is the default option. Skipping this step is the usual reason a proposal needs several user corrections later: the product already had the behaviour, under another name.

### Brainstorm options with what the code showed
Three to five genuinely different options, always including:
- the ticket's proposed solution, as written (even when the code confirms it works),
- the nearest-existing-feature option,
- at least one smaller-scope option (what is the least that removes the pinned problem? a config-only or no-code change counts),
- **do nothing** — keep today's workaround. It is the baseline the others must beat; drop it only if the severity is hair-on-fire.

Consider too, and include when it is a real candidate:
- **Remove the need** — a change that makes the problem impossible instead of handling it: derive the value instead of asking for it, simplify the feature that causes the patch-ticket, take a step away. A ticket that adds a setting to fix another setting is the usual sign.
- **Human first** — a person does it by hand, or approves each automated result, before the product automates it. Common for AI-driven work.
- **Outside pattern** — how another product in the same category solves it, when no precedent in this product fits.
- **Bigger** — the option that removes the whole class of problem, when the smaller ones only patch it.

For each option: one-line idea · how it behaves for the user · what it reuses · rough size (S/M/L, which services or apps) · **rules out** — at least three significant things this option means we will not do (fewer means it is not a distinct option; merge or drop it; the list later seeds §4 Non-goals) · **risks**: value (will they use it), usability (can they), feasibility (backward compatibility, provider/protocol limits), viability (compliance, audit, approvals), dependency (other teams, in-flight tickets) · **riskiest assumption** — the one belief that, if false, kills this option · **ongoing cost** — support and docs it adds, and run cost where it calls an LLM or a paid provider per request · **switching cost** — what users and existing configs must do to move, and how much better than the workaround it must be to be worth that · what it leaves unsolved. If the ticket's proposal is wrong or trapped, say so plainly in its row and why.

### Write and stop at the gate
Add to `notes.md` § Options: hypotheses with their verdicts, the current behaviour in product language (a few bullets), the analogue, the options table, and your recommendation in one or two lines. Keep § Problem + § Options under ~1.5 pages; the file is never pushed.

Show the user the options table (compact) and ask which directions to take forward — the options as choices, multi-select allowed. Write the choice into `status.md` (`phase: 2 — iterate solutions`, `approved: …`). Do not start phase 2 in the same turn as the question.
