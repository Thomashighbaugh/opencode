import { HubSubcommandSpec } from "../../hub-data"

const spec: HubSubcommandSpec = {
  "label": "ingest",
  "description": "Ingest a source: file, directory or URL, or a YouTube transcript",
  "reminder": "Pick a source type.",
  "inline": true,
  "detailedDescription": "Ingest a source: file, directory or URL, or a YouTube transcript\n\nThis subcommand has modes. The user picks one with --mode <id>. When the payload has needsMode: true, ask the user which mode to run with the question tool, one option per entry in modes (label and description), then continue. Follow only the procedure in modeDetail. If modifiers are listed, offer them the same way and follow modifierDetails.\n\nModes:\n- file: Ingest a file, directory, or URL into durable context\n- youtube: Fetch a YouTube transcript with tgrab and file it in context",
  "modes": [
    {
      "id": "file",
      "label": "File, directory or URL",
      "description": "Ingest a file, directory, or URL into durable context",
      "detail": "Ingests external content (files, directories, URLs) and saves it as durable context. Process:\n\n1. Take the input: a file path, directory, or URL.\n2. Extract text content: for files, read directly; for directories, read all text files; for URLs, fetch with ax URL --md (or the web-to-markdown skill for JS-rendered pages).\n3. Clean and convert to markdown.\n4. If the input is a single external source, store it with hubDocs action \"ingest\" (collection = source domain, source_type: community). Multi-source synthesis stays as a research page under .opencode/context/research/{source-slug}/{timestamp}.md.\n5. **Wiki compliance**: update .opencode/context/index.md (catalog), append to .opencode/context/log.md, add YAML frontmatter to the new file, scan for cross-references to existing pages.\n6. **References sync**: ensure the project's opencode.jsonc has a `references` key with:\n   - A `context` entry pointing to `./.opencode/context` (local path reference) so the durable knowledge base is accessible to agents.\n   - For any GitHub repository mentioned in the ingested content (matching `github.com/owner/repo` pattern), add or update a `references` entry with `repository` set to `owner/repo` and a `description` explaining when to use it. See https://opencode.ai/docs/references/ for schema details.\n   - Only add repos that are substantive project references (not gists, not forks, not passing mentions). Deduplicate variant names to the primary repo.\n   - If `references` already exists, merge new entries without removing existing ones.\n\nUse when you have external documentation, papers, or reference material that should be part of the project's durable knowledge."
    },
    {
      "id": "youtube",
      "label": "YouTube transcript",
      "description": "Fetch a YouTube transcript with tgrab and file it in context",
      "detail": "Fetches the transcript of a YouTube video and files it as durable context.\n\n1. Take the video URL from the user. If none was given, ask for one — do not guess.\n2. Run `tgrab [--lang <code>] <url>` through bash. Output format is `# <title>` followed by `[M:SS] text` caption lines. Add `--lang` only when the user asked for a specific language or the default came back empty.\n3. Do not read the whole transcript back into context. Capture the title line and the line count, then write the output to a file with bash redirection.\n4. Slug: lowercase the title, collapse non-alphanumerics to hyphens, append the video id (the `v=` parameter or the youtu.be path segment). Keep it under 80 characters.\n5. Write `.opencode/context/research/youtube/<slug>.md` with frontmatter:\n\n```\n---\ntitle: \"<video title>\"\ntype: source-summary\ntags: [youtube, transcript, <topic tags>]\ncreated: <YYYY-MM-DD>\nupdated: <YYYY-MM-DD>\nsources: [\"<url>\"]\nstatus: active\n---\n```\n\n   Body: the URL, the channel/video id if visible, then the transcript verbatim under a `## Transcript` heading. Never summarise in place of the transcript — this file is the source of record; summaries belong in a separate page.\n6. Add it to the wiki: run `npx tsx skills/graph-context/scripts/regen-index.ts`. If the script is unavailable, append the row to `.opencode/context/index.md` by hand under Research.\n7. Report the file path and the line count. Mention the language chosen if `--lang` was used.\n\nIf tgrab fails (age-restricted, region-locked, no captions), say which failure it reported. Do not fabricate a transcript and do not substitute a summary for one.",
      "skill": "wiki"
    }
  ],
  "tools": [
    "bash",
    "read",
    "edit",
    "write"
  ],
  "rules": [
    "security",
    "context-strategy"
  ],
  "relatedSkills": [
    "document-processor",
    "web-to-markdown",
    "wiki"
  ],
  "warnings": [
    "Transcripts are long. Redirect tgrab output to the target file; do not echo it into the conversation.",
    "A summary is not a transcript. Keep the verbatim text in the source page."
  ]
}

export default spec
