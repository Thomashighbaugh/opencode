---
name: operating-essentials
description: Always-on digest of the shell, file-edit, and output rules that were moved to on-demand rules.
---

# Operating essentials (always on)

Full detail in `rules/shell_strategy.md`, `rules/file-operations.md`,
`rules/output-compression.md`, `rules/efficiency-first.md`. Load them when the work
is intensive enough to need the tables. These hold on every turn:

**Shell is non-interactive.** No TTY. `vim`, `vi`, `nano`, `less`, `more`, `man`,
`git commit` without `-m`, `git add -p`, `git rebase -i`, bare `python`/`node` REPLs,
and `bash -i` all hang. Always pass the non-interactive flag: `npm i -y`,
`apt-get install -y`, `rm -f`, `cp -f`, `unzip -o`, `git merge --no-edit`,
`git --no-pager log`, `ssh -o BatchMode=yes`. When a command has no such flag, pipe
`yes |` or a heredoc, or wrap in `timeout`.

**Edit files with tools, not shell one-liners.** Use `edit`/`write`, or
`regex-edit`/`json-edit`/`yaml-edit`/`conf-edit`/`multi-edit`. Never `sed -i`, never
`python3 -c` or `node -e` to rewrite a file. Never create a standalone script at a
project root or any top-level directory — tools go in `.opencode/tools/`, skill
scripts in `skills/<name>/scripts/`, commands in `.opencode/commands/`.

**HTTP goes through `ax`.** Not `curl`. `ax URL --body` for JSON, `ax URL --md` for a
page, `ax URL --outline` then `--locate`. A throwaway parser costs two round-trips and
re-parses what `ax` already structured.

**Output shape.** Verdict first. Table for comparison, bullets for lists, prose only
when reasoning cannot compress. Never drop a verdict, a disagreement, exact error text
with `file:line`, or a security warning. No preamble, no closer, no "anything else?".

**Efficiency.** Batch independent tool calls into one message. Check context, cache,
and local vector recall before a hosted lookup. Never re-read a file already read this
session. Never dispatch N subagents serially. This never caps output code or text the
user asked for.
