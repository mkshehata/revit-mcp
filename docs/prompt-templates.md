# Prompt templates for Claude Code

Small prompts work fine for small things. They fall apart on "fix a feature" / "add a
feature", because Claude then has to guess three things you already know: **where** the
code lives, **what** the finished behaviour looks like, and **when** it's done.

These templates make you state exactly those three things and nothing else. They are
deliberately short — six lines, not a spec document.

- [The core template](#the-core-template) — one shape, works for both cases
- [Add a feature](#add-a-feature)
- [Fix a feature](#fix-a-feature)
- [Small prompts (no template)](#small-prompts-no-template)
- [Slash commands](#slash-commands)
- [The five lines that do the work](#the-five-lines-that-do-the-work)
- [Anti-patterns](#anti-patterns)

## The core template

```
GOAL:    <one sentence, observable outcome>
WHERE:   <file / dir / entry point — your best guess is fine>
NOW:     <what happens today>
WANT:    <what should happen instead, concretely>
LIMITS:  <what not to touch, patterns to follow>
DONE:    <the command or check that proves it works>
```

Fill what you know, delete what you don't. A half-filled template beats a paragraph of
prose. If you genuinely can't fill `WHERE`, say so — `WHERE: unknown, find it` is a real
instruction and Claude will search first instead of guessing.

## Add a feature

```
GOAL:    Add <feature> to <app X>.
WHERE:   <module/dir where it belongs>. Mirror <existing similar thing> as the pattern.
WANT:    <trigger> → <result>. Edge cases: <case A>, <case B>.
LIMITS:  No new dependencies. Don't refactor <area>. Keep the public API unchanged.
DONE:    <build/test command> passes, and <manual check>.
```

Worked example against this repo:

```
GOAL:    Add a `get_active_view_name` tool to the MCP server.
WHERE:   server/src/tools/ — mirror the existing get_current_view_info tool end to end
         (tool schema, plugin command, commandset handler, registration).
WANT:    Tool takes no args, returns the active view's name and view type as JSON.
         If no document is open, return a clear error instead of throwing.
LIMITS:  No new dependencies. Don't change the WebSocket message envelope.
DONE:    `npm run build` in server/ succeeds and the tool appears in the tool list.
```

The `WHERE ... mirror <existing thing>` line is the single highest-value sentence in the
whole template. It turns "invent an approach" into "copy a known-good one", which is
both faster and far more likely to match how your codebase actually does things.

## Fix a feature

```
GOAL:    Fix <feature> in <app X>.
NOW:     <exact broken behaviour>. Repro: <steps or command>. <error text if any>.
WANT:    <expected behaviour>.
WHERE:   <file:line or "find it">
LIMITS:  Smallest fix that holds. Don't restructure surrounding code.
DONE:    Repro above now <expected>, and <test command> still passes.
```

Worked example:

```
GOAL:    Fix the WebSocket reconnect in the Revit plugin.
NOW:     After Revit sleeps and wakes, the plugin stays disconnected until Revit
         restarts. Log shows "socket closed" once and then nothing.
WANT:    Reconnect automatically with backoff, log each attempt.
WHERE:   plugin/ — the socket service, find it.
LIMITS:  Smallest fix that holds. Don't touch command dispatch.
DONE:    Kill the server mid-session, restart it, next tool call succeeds.
```

Paste the real error text verbatim rather than describing it. A stack trace is worth
more than three sentences of paraphrase, and costs you nothing to include.

## Small prompts (no template)

Keep using one-liners for anything mechanical — but attach the anchor:

| Instead of | Say |
| --- | --- |
| `fix the typo` | `fix the typo in README.md quick start` |
| `add a test` | `add a test for X next to the existing Y test` |
| `this is broken` | `<paste error>. repro: <command>` |
| `make it faster` | `<command> takes 8s, profile it and fix the hot path` |

The pattern is the same as the template, compressed: a **location** and a **check**. If a
one-liner has both, it doesn't need to grow into a template.

## Slash commands

You can apply these templates automatically so the prompt you type stays a one-liner:

```
/feature add a get_active_view_name tool
/fix websocket doesn't reconnect after Revit sleeps
```

Each command tells Claude to restate the filled-in template first and ask about anything
material that's missing, then implement — template-quality scoping from a one-line
prompt.

`.claude/` is gitignored in this repo, so create the two files yourself. Put them in
`.claude/commands/` for this project only, or in `~/.claude/commands/` to get them in
every project.

<details>
<summary><code>.claude/commands/feature.md</code></summary>

````markdown
---
description: Add a feature using the scoped feature template
---

Add this feature: $ARGUMENTS

Before writing any code, fill in this template from the request plus what you find in
the codebase, and show it to me:

```
GOAL:    <one sentence, observable outcome>
WHERE:   <files/dirs to change> — mirror <closest existing feature> as the pattern
WANT:    <trigger> → <result>; edge cases: <...>
LIMITS:  no new dependencies, no refactors outside the listed files
DONE:    <build/test command> passes and <manual check>
```

Rules:

- Search the codebase for the closest existing feature and follow it end to end. Do not
  invent a new pattern when one already exists.
- If a field is genuinely ambiguous and the two readings lead to materially different
  work, ask me — one question, with options. Otherwise pick the obvious answer, state
  the assumption in the template, and keep going.
- One feature. If the request implies several, implement the first and list the rest.
- Then implement it and run the `DONE:` check. Report what the check actually printed.
````

</details>

<details>
<summary><code>.claude/commands/fix.md</code></summary>

````markdown
---
description: Fix a bug using the scoped fix template
---

Fix this: $ARGUMENTS

Before changing any code, fill in this template and show it to me:

```
GOAL:    fix <feature>
NOW:     <exact broken behaviour>; repro: <steps/command>; error: <verbatim>
WANT:    <expected behaviour>
WHERE:   <file:line of the actual cause>
LIMITS:  smallest fix that holds; no restructuring of surrounding code
DONE:    repro now <expected> and <test command> still passes
```

Rules:

- Find the root cause before proposing a fix. If you can't reproduce it, say so and tell
  me what you'd need — don't fix speculatively.
- `WHERE:` must be the cause, not the symptom. If the symptom surfaces somewhere other
  than the cause, name both.
- Smallest fix that actually holds. Note any adjacent problems you spot instead of
  fixing them.
- Then apply the fix and run the `DONE:` check. Report the real output, including
  failures.
````

</details>

## The five lines that do the work

Ranked by how much they change the result:

1. **`DONE:`** — a runnable check turns "I think this is right" into "I verified it".
   Without it, Claude decides for itself when to stop, and it usually stops early.
2. **`WHERE ... mirror <X>`** — pins the approach to an existing pattern in your code.
3. **`NOW:` with the literal error** — one paste replaces a round trip of questions.
4. **`LIMITS:`** — the main defence against a two-file change becoming a twelve-file one.
5. **`WANT:` edge cases** — decide them up front or they get decided for you.

## Anti-patterns

- **"Improve/clean up/optimise X"** — no acceptance criteria, so the change has no
  natural size. Name the specific outcome you want instead.
- **Stacking three features in one prompt** — one feature per prompt. Land it, then the
  next. Review surface stays small and a bad step is one `git revert`.
- **Describing an error instead of pasting it** — always paste.
- **Prescribing the implementation you assume is needed** — state the outcome and the
  constraints; leave the how open unless you have a real reason to pin it.
- **Re-explaining context already in the session** — within one conversation Claude has
  it. Repetition just crowds the actual request.
```

