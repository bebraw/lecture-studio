# Lecture Studio

Self-study exports can publish reviewed slide collections and independent HTML demos as a static site. Start with `npm run export:study -- examples/self-study/course.json .local/self-study` and see the [scalableweb handover](docs/self-study-handover.md) for authoring, the bundle contract, and integration instructions.

For the current lecture workflow, use the [operator guide](docs/operator-guide.md) and [90-minute run of show](LECTURE-NARRATIVE.md). The guide takes precedence over the legacy manual preparation workflows below.

## Live broadcast and deployment

### Attendee slides and references

The audience footer and closing Questions slide link to **https://live.scalableweb.dev/slides**.
This reading copy stays available with Live off, includes linked references and diagrams,
and offers **Print / save as PDF**. It is also available locally at `/slides`.
Each build generates it from the versioned lecture export; deploy after final slide edits.
Speaker notes, private build instructions, live audience responses and generated app sessions
are excluded. It preserves prepared slide content, not a recording of the session.

### Private audience responses

The header's **Responses** menu reviews questions or a word collection,
independently of voting. Questions open with Live and stay available alongside
word clouds and demos. Students submit from a collapsible form below their
shared stage. Pending submissions remain private to the lecturer. Approving words allows their projection and inclusion as data in dependent build prompts; the lecturer must still explicitly start each build. Questions are projected only with **Discuss**.

- **Discuss** projects one selected question; **Back to slide** restores the
  previous projection and synchronized demo state. Use **Q&A desk** to shortlist
  questions and mark **Answered live**, **Reply later**, or **Dismissed**.
  Optional reply emails stay private; selected follow-ups can be downloaded as
  Markdown after Live ends, before the 24-hour expiry. **Done** dismisses words.
- For words, **Approve** admits individual responses to the cloud.
  **Show approved cloud** publishes a frozen snapshot of approved responses only.
  Repeated terms are combined case-insensitively; the 40 most frequent approved
  terms are shown with counts. New submissions require another review and show.
- **Close collection** stops submissions without removing responses.
  **Open new collection** starts a separate manual word collection; automatic slide clouds retain their own rounds, and the questions queue resumes independently. Live off
  also closes collection. No votes are affected.

Limits: 400 characters per question; 1–3 words / 32 characters per cloud idea, with one idea per line and up to five ideas in one submission;
20 seconds between submissions and five ideas per anonymous browser per collection;
120 submissions per minute per hashed network address; 500 ideas or questions total per collection.
Polls admit up to 300 new voter cookies per minute per hashed network and 1,000 voters per room/session; existing voters can still update their choice. Counts are informal participation signals, not verified one-person votes. Cookies and network limits deter casual flooding, not determined abuse. The
shared-network allowance accommodates a classroom behind one network.
No names or raw IP addresses are stored. Optional reply emails are stored privately with questions. The queue and hashed limiter data expire
after 24 hours; already projected snapshots remain until you change the stage.
Approved words in model conversations and generated artifacts have a separate lifecycle: the queue expiry does not delete them. Retention follows the configured model account and workspace; remove saved artifacts separately when appropriate.
Cloudflare's storage recovery window may retain recoverable data beyond deletion.

Run `npm run test:browser -- browser-tests/audience.spec.ts` for the audience acceptance tests.
They start disposable local Workers with generated credentials and random ports,
exercise real Durable Object storage, and never target the public lecture.
These tests also run in CI as part of `npm run check`.

Students join at **https://live.scalableweb.dev**. The projected stage keeps this
address in its footer on every slide, alongside attribution and build progress.
Use this origin for `LECTURE_POLL_ORIGIN` so the desk's links and polls match.
The custom domain is managed in the Cloudflare dashboard on the existing audience
Worker; the main scalableweb.dev site is unchanged.

The header's **Live** control is server-owned. Live off clears the public student
view to “Waiting for the lecturer”; browsing slides remains private. Live on
immediately broadcasts the selected slide. Live off automatically closes any open vote. If the audience service cannot confirm the update, the desk reports an
error rather than claiming the broadcast stopped. Reloading a desk does not
change Live state; restarting the local server starts with Live off.

Pushes to main run unit tests and focused presentation browser tests, then deploy
only the public audience Worker through GitHub Actions. The local studio, Obsidian
and Codex integrations remain local. Manual runs are also available in Actions.
The target is `lecture-votes-20260909-bfbeb2745cce` in account
`3118f9560af77a0819ba24e1a14bcc9e`. Deployment preserves the existing presenter
secret and room data; it never seeds, resets, or submits votes.

GitHub needs the repository secret `CLOUDFLARE_API_TOKEN`, scoped to this
Cloudflare account with Workers Scripts Write and Account Settings Read.
The current credential expires September 10, 2027; rotate it before then.
Do not put this token or the separate presenter token in the repository.

The sections below include historical prototype workflows; the Live control
above supersedes the old Prepare/Present switching behavior.

Present mode uses a single ordered lecture sequence: title, opening question, then the historical and future discussion slides. **Previous slide** and **Next slide** publish immediately and synchronize the related cue/material. Previous at the beginning shows the opening title. These controls never start a build. There is no separate Show current slide button or audience-slide dropdown. Prepare-mode plot browsing remains private.

## Curated projection cards

Present mode offers two predefined cards per cue, with no search field. Prepare mode retains search and shortcut configuration. Only sections named `Slide: Definition`, `Slide: Image`, or `Slide: Quote` are eligible in Explore. Use `Presenter cue` for private discussion guidance and `Source` for projected attribution. Definitions are paraphrases, not quotations; quotes must be exact and attributed.

The vault's `Lectures/Web Development 2026/Projection/` folder contains the initial definition/diagram pairs. Original research notes remain unchanged. Diagrams use Mermaid; remote raster images remain blocked by the existing image policy. Custom card mappings use a new browser storage key, preserving older shortcut settings without using them in Present.

A local rehearsal prototype for a discussional lecture: **one capability, three ages**.

The private desk brings together a seven-beat plot, read-only Obsidian material, a projection draft, and a local Codex connection. A separate stage window shows only material you explicitly publish and a generic build-status label.

The design is deliberately editorial: large serif headings, restrained color, simple mechanism graphics. The stage is not a mirror of the coding console.

## Start here

Requirements: Node.js 24+, an authenticated Codex CLI on PATH, and Obsidian with your existing local MCP endpoint available. Dependencies are already installed in this checkout.

Codex CLI **0.153.4** is confirmed working by the lecturer. This is a tested version, not a claimed minimum.

## Prepare and Present

For repository decks, choose **Edit local decks** on the private desk (or open
`/editor`). In desktop Chrome or Edge, **Open slides folder** lists the Markdown
files in that directory. Select a deck and slide, edit the title, Markdown,
Studio layout or private notes, then **Save** to the selected file. Edits remain
private and unsaved as you move between slides. If the file changed on disk,
download your copy before reopening. Browsers without the folder picker can
open a single file and download the edited Markdown.

Click a title, paragraph, heading or list in the slide itself to type in place.
Select body text for **Bold**, **Italic** or **Link**; standard bold, italic and
undo shortcuts work within the active block. The Markdown field shows the same
draft. Tables, image-only artwork, custom directives and other unsupported
blocks stay in Markdown. Saving edits one block at a time preserves the source
outside the blocks you changed.

The preview uses Studio's stage viewport for text and layouts; folder mode also
loads relative images. Use rehearsal for interactive demos and the publication
export for handout overrides. Marp decks and Markdown guides are editable in
their original formats; their preview is approximate. The editor does not
change the loaded presentation or publish anything.

Author the full lecture in Obsidian using the [Markdown + YAML authoring guide and complete type reference](docs/obsidian-authoring.md).
Self-contained HTML demos can sit beside the note and use `demo: ./example.html` on a material slide. See the [interactive demo guide](docs/interactive-demos.md) for synchronized lecturer controls, public audience mirroring, and a working Amdahl's law example. Deploy the updated audience Worker to enable the `web-demo-mirroring` capability.
The presentation menu offers **Edit in Obsidian**, **Reload from Obsidian**,
**Download editable Markdown**, and **Preview reading copy**. Existing JSON
notes still work. Local `/slides` renders the loaded snapshot; the deployed
reading copy uses the versioned export until the next deployment.

Present has one **On stage** panel reflecting published content, not the private draft. Blank state, prompts, graphics and audience counts follow the projection. For a live app it shows the selected URL instead of opening a second interactive app instance. The editable **Material draft · Private** preview is shown only in Prepare or Find something.

The desk opens in **Present**, remembering your choice per browser tab. Use **Prepare** for the full library, material editing, model selection, and saving/restoring drafts.

Present keeps the published title, selected private discussion cue, preview, brief, and build controls visible. **Previous cue / Next cue** browse without changing the stage; **Show this question** immediately publishes the selected question in one click. No separate drafting step is needed for cues, and no coding prompt is sent. Obsidian material can still be edited and published through **Find something…**.

**Find something…** temporarily reveals the library and draft editors. Press Escape or **Done** to return. Switching modes preserves your editors and ongoing Codex connection.

Both windows show observed activity and elapsed build time, not estimated percentages. The stage uses only allowlisted activity labels, never commands, paths, or approval text. Finished means the turn ended, not that the result has been certified. There is no verification checkbox. The optional change-summary reveal is not implemented.

```sh
cd "/Users/juhovepsalainen/Projects/lecture-studio"
npm start
```

Open the **Private desk** link printed by the server. Keep that link and window private. Use **Open projected stage** for the projector, ideally on a separate display rather than screen mirroring. The stable /desk and /stage URLs load their own role-specific authorization from the loopback server. Bookmark either URL; reloading after a server restart refreshes authorization.

The implementation checkout is a fresh sibling folder:

```text
../lecture-studio
```

It starts at [lecture-start-v10](https://github.com/bebraw/webdev-through-ages/tree/lecture-start-v10), commit `6a5dae4e7bf7b0b510c525a91497cd6620869bbc`, on branch `rehearsal-studio`. Dependencies are installed. No implementation turn has been sent, and no application has been deployed.

Optional settings are documented in [.env.example](.env.example). Create your own .env if needed; do not commit credentials. The default port is 4317. LECTURE_CODEX_BIN can select the installed Codex executable explicitly. No global Codex settings are modified.

## A ten-minute rehearsal

Use **New rehearsal** before students arrive to clone the pinned starter and install dependencies. Loading slides preserves that unused checkout, so **Live on** reuses it and connects Codex without another install. Otherwise, starting **Live on** for a newly loaded/restarted presentation prepares a fresh numbered app checkout from the pinned starter. It clears the prior builder session and preview records without deleting earlier checkouts. Setup failure preserves the current project and leaves the new lecture unstarted. Turning Live off and on during the same lecture retains that lecture’s project. Allow time for cloning and dependency installation before students arrive.

The opening QR slide links directly to `https://live.scalableweb.dev/`, followed by an isolated practice vote and moderated practice word cloud. Practice responses are not used in build prompts. **Following** beside the desk Live toggle and in the audience footer counts anonymous browsers with a heartbeat in the last 45 seconds, not people. Tabs share a short-lived cookie; hidden tabs expire and embedded debug previews are excluded. No IP address or identifying profile is stored for this count.

1. Open the desk and stage side by side. Move the stage to the projected display.
2. Open **Connections** in the header and connect Obsidian. Select a concept, then its **Stage block** or **Visual** section. Reading it does not project it. The header shows both service statuses; note exploration also connects Obsidian automatically.
3. Use the section in the draft. Edit it, then press **Show this to the room**. Try blanking and unblanking the stage.
4. Browse the discussion cues. This changes only the private selection. Use **Use cue’s build prompt** when you want its suggested build brief.
5. Open **Connections**, then **Connect Codex**. This starts the local bridge and reads the model list; it does not send a model prompt. The same panel holds Codex disconnect and the rehearsal workspace. Escape or clicking outside closes it.
6. Freestyle the opening brief with the audience. **Project brief** exposes the exact text you are discussing; **Send to Codex** separately starts implementation.
7. Keep talking while Codex works. Approvals and agent responses appear only on the private desk. Show and discuss the result without a separate verification checkbox.
8. When the agent has provided a preview URL, choose **Live app**, paste the URL, and publish. The wrapper does not start the app server automatically.

Start with the opening prompt, which asks for defaults and discussion without implementation. The later prompts are suggestions, not hidden context. Existing project instructions still apply.

## Resetting and starting fresh

In **Prepare**, the Rehearsal controls offer:

- **Reset lecture…** clears the unsaved draft, brief, projection, preview shortcuts and Codex conversation, returning to the opening. The current project files, Obsidian notes and saved material are retained.
- **New rehearsal…** creates a numbered folder under ignored `.local/rehearsals/`, clones `lecture-start-v10`, verifies its pinned commit, installs dependencies and selects the new checkout. Existing checkouts are never reset, cleaned or deleted. Failed setup leaves the active rehearsal unchanged and retains the attempted folder for inspection.

Both actions ask for confirmation. Fresh setup runs in the background; progress appears in Prepare. The latest successfully created checkout is remembered across server restarts. Dependency installation needs network access and a compatible Node/npm runtime. Saved draft restoration does not select an old project.

On macOS/Linux, disconnect/reset signals the process group launched by this studio, including preview children that remain in that group. Independently launched or daemonized servers cannot safely be identified and are not killed; stop those yourself. Windows cleanup stops the direct Codex child only. These process-group changes apply to sessions launched after restarting the updated studio.

Restart the studio once after installing this update to activate the new reset endpoints.

## Audience votes shape the prompt

In **Prepare → Audience vote**, define a question, 2–6 options (`id|label` per line), and a default. In Present, the same collapsible section offers **Open vote**, **Show vote on stage**, **Close vote**, and **Add result to prompt**. Open does not automatically project; adding does not automatically send. Counts refresh while the desk is connected. Close locks the room and captures an immutable aggregate revision.

The selected result and counts are inserted as labeled reference data into the editable prompt. Zero votes use the prepared default. Ties use the default if it is tied, otherwise the first tied option in prepared order. The rule is visible, not presented as audience consensus. No later refresh can modify the frozen receipt. Save draft/Restore draft also store the poll definition, but never its credentials.

### Public app setup required

This is an adapter to the existing lecture room API, not a second public voting service. Set `LECTURE_POLL_ORIGIN`, `LECTURE_POLL_ROOM` (default `webdev-2026`), and `LECTURE_POLL_TOKEN` in the studio launching environment; restart the studio. The token must match the public app's `PRESENTER_TOKEN`. It stays server-side and is stripped from the Codex child environment. The join URL is always the public app's `/rooms/{room}` URL, never a studio capability URL.

The public app must already expose:

- `GET /api/rooms/{room}`: `{status:"open"|"locked", revision, totalVotes, choices:[{id,label,votes}]}`.
- Authenticated `POST /presenter/rooms/{room}/open-session` with an `X-Lecture-Session` header, and `.../lock`, returning that same aggregate. A new session clears previous votes atomically on opening; retrying or reopening the same session preserves them.
- `GET /rooms/{room}`: the audience's native form, posting back to the room. Keep its existing same-origin checks, predefined-choice validation, and replaceable anonymous vote semantics.

Presentation polls are prepared from Obsidian on explicit load/reload; see
[PRESENTATIONS.md](PRESENTATIONS.md#prepare-polls-from-obsidian). Revised definitions
are rejected while a room is open or has votes. For the legacy default theme poll, seed the public app with exactly `editorial|Editorial`, `retro-web|Retro web`, and `playful|Playful` in a designated rehearsal room. **The pinned starter currently seeds seminar interests, not these themes.** Configure the app's choices first, or configure the studio to match its existing interests. The studio checks IDs and labels before opening or locking and refuses a mismatch. Opening an empty, locked room first initializes its server-defined options; existing options and votes are never overwritten. Loading/restarting a presentation, resetting the lecture, or restarting the server creates a fresh voting session.

During a presentation poll, the lecturer's private vote panel shows the total, per-option counts and percentages, and highlights changes as the three-second refresh receives them. The activity line records the latest change, including voters switching options without changing the total. These counts stay private until you choose **Project results**.

Reuse the audience join link/your existing QR. Closing the poll must succeed before a result can be used; failures display an error and retain last-known counts. Resetting the lecture is refused while a known vote is open. A studio restart does not close the public room. Cookie-based deduplication is a convenience, not strong identity or protection against determined multiple voting; retain the public app's anti-abuse controls.

Tests cover the full studio flow with a simulated room, including explicit projection, freezing, ties, defaults and mismatch refusal. A live public-room rehearsal remains necessary after configuration.

## Showing prompts

**Show prompt to the room** projects the editable prompt without sending it. **Send to Codex** remains separate. After a successful submission, **Show exact prompt sent** projects the stored submitted text, even if the next prompt has been edited. Prompt text is displayed literally, without Markdown interpretation. Failed submissions do not replace that snapshot.

**Back to material** restores the material from before the prompt/app detour. Projecting a prompt does not overwrite your unpublished material draft.

## Preview shortcuts

Local preview URLs in Codex's current response appear as a contextual shortcut on the private desk. Choose a URL when there are several, then **Open privately** or **Show on stage**. Detection does not fetch the URL or change the projection. **Back to material** restores the material that was on stage before the preview; unpublished draft edits stay intact.

Links are labeled as agent-supplied and not checked for availability. This first pass detects explicit localhost/127.0.0.1/IPv6-loopback URLs with ports, excluding studio-port aliases, API/debug paths, and links containing credentials, queries, or fragments. Public deployment URLs can still be entered manually through the Live app surface. Iframe availability and hot reload depend on the app's own development server.

## Obsidian workflow

### Explore this idea

Present includes contextual shortcuts and an inline full-text search under the stage panel. Shortcuts follow the selected discussion cue, not the current projection or build status. Opening suggestions include early web, client/server, HTTP and the prepared project. Some shortcuts open a specific note/section; others run a topic search.

Select a search result or shortcut to read privately, choose a section, then **Show this excerpt** to publish. Reading, searching, and changing cues never send content to Codex or automatically change the stage. Markdown is rendered with the same restrictions as the existing library; remote images remain disabled when publishing an excerpt.

In Prepare, expand **Customize shortcuts for this cue**. Each line is `Label | relative note path | optional section`; use `?server` in place of a path for a search shortcut. Up to six mappings per cue are stored in this browser's local storage, not in Obsidian or Git. Restore defaults removes the override for the selected cue.

Search indexes only the configured lecture folder, using four concurrent reads on the first search. It matches all query words across the note title, section title, and body, returning at most 20 sections. The index stays in server memory; reconnecting the library through **Connect Obsidian**, or restarting the studio, clears it. Unavailable notes are reported; no extra model call is used.

Restart the studio after this update to load the new search route and browser module.

The adapter reads only Markdown files under:

```text
Lectures
```

It reuses the `mcp_servers.obsidian` URL and bearer-token environment variable from the normal Codex configuration. The default endpoint is loopback port 27200. Keep Obsidian running. A terminal launching this app needs the configured token in its environment; the fact that an editor has the token does not necessarily mean a new terminal does.

Only list and read operations are exposed. There is no vault-write endpoint. Full notes stay on the desk. **Add selected excerpt** copies only the selected section into the editable brief, labeled as reference data. Review it before sending.

Mermaid diagrams render locally. Raw HTML is not executed. Remote HTTPS images are off unless explicitly enabled for a draft; enabling them contacts the image host. Obsidian wiki-links remain readable labels, but embedded local vault images/canvas files are not supported yet. Use the built-in graphics, Mermaid, or an explicitly allowed remote image for this first pass.

**Save draft** stores selected draft material and brief text in ignored `.local/session.json`. **Restore draft** restores only private state; it never changes the projection or starts a build. Raw agent output, access tokens, and the full vault are not saved there.

## Implementation boundary

The Node proxy starts `codex app-server` over local stdio. Codex uses its existing login and a remote model; this is not an offline LLM. Model choices come from the installed CLI. Lecture builds default to `gpt-5.6-luna` with low reasoning effort. Select another available model in Prepare to override it; unavailable Luna produces an explicit error rather than silently changing models.

Each connection starts a new conversation when the first brief is sent. Subsequent briefs share that conversation. A disconnect/reconnect does not resume it. Only one turn can run at a time. A timeout is not automatically retried.

The bridge requests workspace-write and routes on-request approvals to Codex’s automatic reviewer (approvalsReviewer: auto_review). Routine build permission requests no longer wait for presenter clicks; the reviewer can approve or deny them. This requires a CLI supporting automatic review (verified against 0.154.0). Restart the studio and reconnect Codex after changing this policy. It disables configured MCP connectors and plugins **for this child process**, and removes Obsidian token variables from its environment. Your normal project instructions and applicable Codex policies still apply. This is context minimization, **not** an OS-level guarantee that the vault is unreadable: Codex’s configured sandbox/read access and existing hooks still matter.

If Codex still forwards a command/file request to the desk, it supports approval once or decline. Structured questions support answers. Broad permission requests and unsupported request types are not granted. The wrapper does not weaken environment-level restrictions or automatically deploy.

The private desk uses a per-run capability token. The stage token can only read published state, not notes, briefs, or Codex controls. Exact Host/Origin checks, loopback binding, and no CORS help keep web pages from driving the local bridge. This is a single-presenter prototype, not a remotely hosted multi-user service. Do not tunnel or expose its port.

## Tests and verification

```sh
npm run check
```

This runs unit/integration tests plus a Chromium rehearsal. If the matching Playwright browser is unavailable on another machine, run `npx playwright install chromium` first.

Verified here:

- live scoped Obsidian listing and section retrieval;
- live Codex handshake and model listing, with no thread or turn created;
- mock-protocol turn creation, exact prompt handoff, approval handling, and one-active-turn behavior;
- browser selection → private draft → explicit projection, Mermaid rendering, blanking, and private approvals;
- stage-token restrictions, cross-origin rejection, note-path boundaries, and safe Markdown rendering.

**Not yet verified:** a real model-driven implementation through this wrapper, a deployed audience session, or long lecture-duration use. Those are the next rehearsal, not implied by a passing mock test.

Known first-pass limits: one presenter, one fixed rehearsal checkout, one active build, no thread resume/history UI, no embedded terminal/diff viewer, no completion sound, and no offline vault snapshot. Use **Inspect source** in the desk for read-only source inspection and explicit excerpt projection. Some sites disallow iframe embedding; **Open app separately** is the fallback. Long text can still make an overcrowded stage; select short sections.

## Reference implementation

The local companion architecture is informed by [Kirjolab at ac72a526](https://github.com/bebraw/kirjolab/tree/ac72a52670c537a4f468f994f4ed6ba855392733), especially its Codex backend and ADR-234. Its tool-free generation backend is not copied: this prototype needs implementation tools and interactive approvals, so it uses the [official Codex app-server protocol](https://learn.chatgpt.com/docs/app-server).

The local browser wrapper is intentionally independent of the audience app. Electron packaging can wait until rehearsal shows a reason for it.

Local bookmarks: http://127.0.0.1:4317/desk and http://127.0.0.1:4317/stage. The loopback-only server supplies role-specific authorization in each page; no URL token is needed. These pages are accessible to local users.

### Share a local build with the audience

With Live on, **Show on stage** starts an owned Cloudflare Quick Tunnel for the selected local app port. The audience page embeds the resulting HTTPS app; the local projector keeps the local URL. Opening a preview privately does not start a tunnel. Leaving the app for slides, turning Live off, resetting the lecture, or stopping the studio closes the tunnel. The app’s entire selected port is public while shared, including its form/API routes.

Install cloudflared (`brew install cloudflared` on macOS), or set LECTURE_CLOUDFLARED_BIN. A failed tunnel start is reported without replacing the projected slide. The studio’s own port cannot be tunneled. Students keep using https://live.scalableweb.dev; no audience Worker update is needed for this feature. Keep the app server and studio running. New tunnel hostnames may take time to appear in DNS; networks that block trycloudflare.com need an allowed network or a configured named tunnel.

Quick Tunnels are temporary demo infrastructure, with a 200 concurrent request limit and no Server-Sent Events support. Apps that prohibit iframe embedding can be opened through the separate app link. See [Cloudflare Quick Tunnels](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/).

## TypeScript development

All maintained runtime code, browser modules, tests, and tools use TypeScript.
Oxlint rejects explicit `any` throughout maintained code and `unknown` in
`shared/models.ts`, where domain contracts must name their supported fields.
Keep `unknown` for unvalidated JSON, external protocol results, and caught errors;
narrow it before use. Do not replace it with an assertion merely to satisfy lint.
Type-aware Oxlint also rejects floating/misused promises and unsafe assignments,
returns, arguments, member access and calls. The only known-safe promise call is
Node's `test` registration, whose lifecycle belongs to the test runner. DOM events,
timers and Node callbacks use `asyncHandler` when their caller cannot observe a
returned promise. Valibot validates JSON before it becomes application data.

Run `npm ci` and `npm ci --prefix audience` before development.
`npm run typecheck` generates Worker bindings and checks both runtime environments
with strict typing, checked array/dictionary lookups, exact optional properties,
unused-code checks, complete returns, and switch-fallthrough checks.
`npm run build` compiles browser entry points into ignored `.local/browser` assets.
`npm start` and the browser tests build those assets automatically. Run standalone
TypeScript tools with `node --import tsx path/to/tool.ts`.

The development baseline is Node 24 (`nvm use`). Newer Node releases are allowed;
CI uses the baseline in `.nvmrc`. Dependency versions are pinned in both lockfiles.

- `npm run quality:gate:fast`: formatting, strict types, unit/integration tests,
  and production dependency audits (high/critical advisories fail the gate).
- `npm run check`: the fast gate, a non-deploying Worker build, and all browser tests.
- `npm run hooks:install`: install the repository's pre-push hook, which runs the
  affected-file checks. Run this once in each checkout after installing dependencies.

Pull requests and branch pushes run the full check. The production workflow runs
that same check before deploying the audience Worker. Browser tests use isolated
local fixtures and do not submit votes to the public lecture.

Browser failures retain a Playwright trace and screenshots on the first failure;
no retry is required. Both CI workflows upload `browser-report` for 14 days,
including the HTML report, axe attachments and failure diagnostics. Open a local
report with `npx playwright show-report`, or inspect a downloaded trace with
`npx playwright show-trace path/to/trace.zip`. Browser tests use Playwright's
managed contexts so screenshots are captured before pages are closed.

Additional checks:

- `npm run test:a11y`: axe scans for automatically detectable WCAG A/AA issues
  through WCAG 2.2, plus keyboard navigation, menu focus restoration, and audience
  vote/feedback submission. These checks also run in the normal browser suite.
  Scan reports are attached to Playwright results. This covers the tested fixture
  states; it does not replace manual accessibility assessment of lecture content.

- `npm run lint`: type-aware Oxlint, enforced in the fast gate. Run `npm run typegen` first in a fresh checkout so Worker bindings are available.
- `npm run diagnostics:codebase`, `diagnostics:health`, `diagnostics:map`: advisory
  Fallow analysis; the map is written to `.fallow/codebase-map.html`.
- `npm run quality:architecture`: reject forbidden imports between runtime zones.
- `npm run test:coverage`: local-runtime branch coverage and reports in
  `reports/coverage/index.html`, enforced in the fast gate.
- `npm run mutation`: focused mutation analysis of voting, decisions and audience
  privacy; `npm run mutation:incremental` reuses prior results for explicit local runs.
  Reports are written to `reports/mutation/index.html`. Mutation testing runs locally
  and is outside CI and the pre-push gate: hosted runs exceeded the 20-minute job
  limit without producing a report. Use `npm run quality:gate:deep` to run the full
  checks followed by mutation testing locally.

TypeScript 7 remains the project compiler. The TypeScript 6 compatibility package
supplies the compiler API required by Stryker and its compile-error checker.

Changed-file checks: `npm run quality:affected` inspects unpushed commits and
working changes. The pre-push hook uses the actual ref updates from Git.
Documentation-only changes run formatting; source changes run strict typing,
lint, architecture, and coverage, plus browser/Worker checks where relevant.
Configuration changes, new branches, and unavailable remote history run
`npm run check`. Deletions and renames count as changes. CI always runs the full
baseline. Use `npm run quality:affected -- --dry-run` to inspect the plan.

Performance: `npm run lighthouse` records repeatable local audience/stage
measurements. See [the baseline and budgets](docs/performance.md).

Local GitHub Actions: `npm run ci:local` runs the existing check workflow in
Docker. See [setup and retry instructions](docs/local-ci.md).

Architecture: [runtime boundaries](ARCHITECTURE.md) and
[accepted decisions](docs/adrs/README.md) describe privacy, voting and build
behavior that refactoring must preserve.

### Side-by-side debugging

Open `/debug` on the local studio (by default `http://127.0.0.1:4317/debug`) to see the private desk, local stage, and deployed live audience page in three columns. Each pane has independent reload and open controls. Reloading a pane can discard unsaved input. Use a wide browser window; narrower windows scroll horizontally.

The debug page stays local and is excluded from audience deployment. The desk and stage allow same-origin embedding; the audience page permits localhost parents. After updating, restart the local studio and deploy the audience Worker so its embedding policy is current.

### Inspect application source during the lecture

Choose **Inspect source** in the desk toolbar. Select a file from the active app workspace; **Reload files** refreshes files changed by the builder. Browsing stays private.

Select up to 12 lines and review the excerpt. **Show on stage** shares those lines with Stage and Live when the lecture is live. **Return to slide** restores the prior projection; moving to another slide also ends the source detour. Changed files must be reloaded before sharing. Lines longer than 72 columns are rejected to keep projected code legible.

The viewer is read-only and omits hidden files, generated folders, common credential filenames, and symlinks. Text files are limited to 128 KiB. Review selected code before sharing; ordinary source files can still contain embedded sensitive values. No full source tree is sent to the audience.

For portable fixed-canvas slide PDFs, see [conference PDF exports](docs/conference-pdf.md). The A4 reading copy remains available separately.

For audience questions while presenting venue PDFs, see [hosted Q&A without Studio](docs/independent-qa.md).
