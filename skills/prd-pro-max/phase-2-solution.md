# Phase 2 — Iterate on the solution

Goal: turn the chosen direction(s) into a solution with every product decision made. Output is `notes.md` § Solution — decisions, not prose. Still no PRD text and no screens.

**Fast track:** no questions and no gate — decide with the recommended default, mark it `(auto)`, and go on (SKILL.md § Fast track).

## 1. Go deeper on the chosen direction
- Does it solve the pinned problem or only a symptom? Does it fit the architecture or fight it?
- Where does the change land, and what else depends on it: find the callers and dependents of each landing file (the repo's index if it has a fresh one, else search), then read the lines that matter. Note interactions with other features and in-flight tickets.
- Edge cases, provider/protocol constraints, backward compatibility, existing data and migrations.
- **Rabbit-hole sweep** — check each pattern, and mitigate it with a decision or cut it to a §4 Non-goal. If one can be neither, the solution is not ready.
  - *Permissions* — who sees or edits what across accounts, roles and approval steps.
  - *Data migration* — what happens to existing records, configs and saved work.
  - *Edge-case explosion* — 10,000 rows, very long values. Set a limit and state it.
  - *Integration dependency* — another team, a provider, an in-flight ticket.
  - *Performance cliff* — what gets slow at production scale.
  - *Dependency down* — what a request, run or screen does when an LLM, a provider, an external endpoint or another service is down or slow: what it returns, what the user sees, whether anything retries.
  - *Two places, one truth* — if the same thing can be set or edited from more than one place (a list and its own page, the UI and an API), which one wins, and does each show the other's change.
  - *Borrowed name* — a reused product term carries what users already expect of it (versioning, testing, approval, activation). Provide each, or name it a §4 Non-goal.
  - *Data that may not exist* — the fields, events or history the feature reads: do they exist, how often are they filled, at what volume.
  - *The other role* — when the change creates work for someone else (an approver, an account owner), how they learn of it and where it opens for them.
  - *Full adoption* — if everyone uses it as hoped, what floods: a review queue, run volume, LLM spend.
  - *Self-check:* "just", "simply" or "obviously" in your own reasoning marks a step you have not looked at.
- **What it retires** — list the existing path, setting, screen or flag this change makes redundant. Each is kept on purpose, retired with notice (§12), or a follow-up. Ask; never assume unused means unneeded.
- **Ask less** — for every field the user must fill, check whether the product can derive it, detect it or carry it from earlier. A field that can be derived is not asked.
- **Complete or out** — a requirement that cannot ship with its full state set and copy is cut to a §4 Non-goal, not shipped half-built.
- **Blast radius** — count the existing entities the change touches (records, configs, accounts), from the code or the data where you can. Anything that removes access is non-destructive: read-only, never deleted.
- **Anxiety and habit** — a new path is adopted only when its pull beats the user's habit and their fear. Ask what the user fears when they change something live (breaking what runs, losing a draft), and which old path they will keep using. The answers feed §5 "Stays the same" and §12.
- **Toggle audit** — every new setting, option or per-account switch must survive these questions. Would fewer than 5% change it? Is there one best answer? Is it a vocal minority asking? Does it add downstream complexity? Would removing it break a real use case? Drop or default what fails. A feature whose main job is to configure another feature, or a design with more than two new preferences, is a warning sign.
- **Assumptions** — list what must be true for the solution to work, each as a statement that could be true or false. Prompt yourself with "for this to work, what must be true about what users want / can do / what we can build / what compliance allows?", and name the assumptions everyone takes for granted. Rate each on importance and on evidence, using the evidence levels from phase 1 § Problem. *High importance, low evidence*: settle with the user now, or carry to §11 as Assumptions or Unverified. *High importance, good evidence*: keep as a known risk with a safeguard in the design or §12. Drop the rest.
- When two directions were picked, compare them on these points and recommend one. For each pair of decisions, check whether one makes the other harder, and resolve any that do now.

If the deeper look shows the direction is wrong or incomplete, stop and tell the user with a corrected alternative before going on.

## 2. Resolve every open question now
Anything undecided is a question **for the user now** — a question parked in a PRD is a requirement nobody wrote, and whoever hits it in the sprint invents the answer.
- **List the frontier first.** Before round 1, write every open question you can see into `notes.md` § Solution › Open, numbered. Each round moves answered ones to a decision and adds the questions the answers unblock.
- For a new screen or flow, the branches to walk: entry point · fields and their order · defaults · locked vs editable · validation and errors (where can a constraint, such as a disabled action or a limited picker, replace an error message?) · destructive actions (where can undo replace a confirmation dialog?) · empty and loading states · test or preview step · what happens after save or go-live · edit rules once live · security choices · copy and help text.
- **Every question carries your recommended answer**, worded so "yes" accepts it (the first option, marked recommended). A bare question makes the user design from scratch; a recommendation gives them something to react to.
- **Ask in dependency order.** Do not ask a downstream question until the upstream one is settled — "where does it live" before "what does its header hold". Batch into rounds of up to four only questions that are independent of each other. Ask only what changes the document: a choice between behaviours, a threshold, a scope boundary, who a surface is for.
- Settle from the code what the code can settle; take sensible defaults and say so in one line.
- **Spend the rounds on one-way doors.** A decision that is hard to reverse later (a stored shape, an external contract, a name users learn, a default that existing configs inherit) gets the user's attention; an easily reversed one takes the recommended default and a line in § Solution.
- **A feature idea added mid-round** — ask what drives it and when they last needed it. Tied to a real case that the pinned problem covers → it becomes a decision. Otherwise → a §4 Non-goal with a follow-up.
- Iterate: a user answer often opens the next question. Keep going until nothing material is open.
- **Unverified** (could not confirm in code) is different: it is a fact about the research and goes to PRD §11 as "to confirm".
- Exception: the user explicitly wants open questions on the ticket (review forum, RFC) → they go to §11 with an owner.

## 3. Write § Solution and stop at the gate
`notes.md` § Solution, short:
- **Solution** — 3–6 lines in product language.
- **Decisions** — numbered `D1, D2…`, one line each: the decision, the default or threshold, and a one-clause why. An ID is never reused; a changed decision keeps its line, marked `Superseded by Dn`, and the new one says what changed and why. IDs live in `notes.md` only — `PRD.md` states the settled fact and never cites them.
- **Skipped** — options rejected or deferred, each with why and when to revisit (an owner or follow-up ticket when it is real work, which also becomes a §4 Non-goal).
- **Open** — the frontier; empty at the gate unless the user asked for open questions.
- **Edge cases** — the behaviour for each.
- **Assumptions** — the high-importance, low-evidence ones still standing after step 1.
- **To confirm** — unverified facts.
- **Red team** — findings from the pass below, each with what changed or why not.

**Red-team pass before the gate.** Attack the solution as hard as you would a rival's plan, from three seats: the *eng lead* (what is missing to build it, what breaks), the *daily user* named in phase 1 (what slows them down, what they fear), and the *tester* who signs it off (what cannot be checked as written). Fix what they find, or record why not. Fast track runs it too.

Add any new code locations to `notes.md` § Code. Show the user a compact summary and ask to approve the solution. On approval, update `status.md` (`phase: 3 — baseline requirements`).

If the solution is too big for one ticket (it will not fit a Jira description — see phase 3 budget), say it is two tickets **here**, before any drafting. Split so each ticket ships value on its own, and the first carries the riskiest assumption — never split by layer (a backend ticket and a frontend ticket).
