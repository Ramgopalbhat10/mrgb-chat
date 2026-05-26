# Story 2 — Mermaid Diagram Rendering in Chat View

Goal: Render fenced ```` ```mermaid ```` code blocks as live SVG diagrams across all chat-facing markdown surfaces so users see diagrams instead of raw Mermaid source, without losing the source from the message context.

## Scope
- In:
  - Add `@streamdown/mermaid` plugin and register it on every chat-facing `<Streamdown>` render.
  - Centralize Streamdown plugin wiring in a single shared module so future plugins (math, cjk, …) drop in at one location.
  - Apply the change to the main chat view, the shared conversation page, the shared single-response page, and the reasoning trace sheet.
  - Use the dark Mermaid theme to match the chat UI.
- Out:
  - Persisting rendered SVG to storage; raw Mermaid source remains the canonical form.
  - Custom Mermaid error UI (default Streamdown error surface is fine for v1).
  - Adding `math` / `cjk` Streamdown plugins (deferred).
  - Changes to message persistence, share API responses, or the copy/download flow.

## Deliverables
- New: `src/features/chat/components/messages/utils/streamdown-plugins.ts`.
- Updated: `src/features/chat/components/messages/chat-message-row/index.tsx`, `src/features/chat/components/messages/reasoning-trace-sheet/index.tsx`, `src/routes/share.$id.tsx`, `src/routes/s/$id.tsx`.
- Dependency: `@streamdown/mermaid@^1.0.2` (pulls `mermaid@^11.12.2`) added via `bun add`.
- Docs: this story file, `docs/stories/README.md` index row, `docs/PROGRESS.md` reset.

## Acceptance Criteria
- A completed assistant message that contains a ```` ```mermaid ```` block renders the diagram as inline SVG with Streamdown's controls toolbar (download / copy / fullscreen / pan-zoom), not as raw Mermaid text.
- During streaming, the partial block stays as a code block until the closing fence arrives; once complete it swaps to the rendered diagram without errors.
- Clicking the message **Copy** action still copies the raw markdown including the original ```` ```mermaid ```` fence; **Download** produces a `.md` file with the same raw Mermaid source.
- Refreshing the chat rehydrates the message and re-renders the diagram from the same stored Mermaid source (no SVG cached server-side).
- `/share/:id` and `/s/:id` pages render Mermaid blocks as diagrams.
- Reasoning steps that emit Mermaid render diagrams inside the reasoning trace sheet.
- Existing markdown rendering (code highlighting via Shiki, GFM tables, etc.) is unchanged.

## Dev Log

| Date | Unit | Summary |
|---|---|---|
| 2026-05-26 | docs | Created story doc, story-index entry, and reset PROGRESS for Mermaid chat rendering. |
| 2026-05-26 | feat | Added `@streamdown/mermaid@1.0.2`; introduced shared `chatStreamdownPlugins` (dark theme via `createMermaidPlugin`); wired it into chat-message-row, share.$id, s/$id, and reasoning-trace-sheet so Mermaid blocks render as SVG. |

## Issues
<!-- Cross-references to related issues (bugs, refactors, perf fixes) filed against this story. -->

| Issue | Title | Status | File |
|---|---|---|---|

---

## Story 2.1 — Shared plugin registry + dependency
- Components
  - `package.json`, `bun.lock`
  - `src/features/chat/components/messages/utils/streamdown-plugins.ts`
- Behavior
  - Install `@streamdown/mermaid` so the `mermaid` plugin is available at runtime.
  - Export a single `chatStreamdownPlugins` constant that bundles `code` + dark-themed `mermaid` so every chat-facing `<Streamdown>` uses the same plugin set.

Sub-tasks
- [x] `bun add @streamdown/mermaid`; record the resolved version.
- [x] Create `streamdown-plugins.ts` exporting `chatStreamdownPlugins` with `createMermaidPlugin({ config: { theme: 'dark' } })`.

Test Plan
- `bun run lint` clean.
- Module type-checks against `streamdown`'s `PluginConfig`.

---

## Story 2.2 — Wire plugin into all Streamdown call-sites
- Components
  - `src/features/chat/components/messages/chat-message-row/index.tsx`
  - `src/features/chat/components/messages/reasoning-trace-sheet/index.tsx`
  - `src/routes/share.$id.tsx`
  - `src/routes/s/$id.tsx`
- Behavior
  - Replace ad-hoc `plugins={{ code }}` (or missing `plugins`) with `plugins={chatStreamdownPlugins}` so Mermaid renders consistently across the main chat, reasoning sheet, shared conversation, and shared single-message routes.

Sub-tasks
- [x] Update `chat-message-row/index.tsx` Streamdown call.
- [x] Update `reasoning-trace-sheet/index.tsx` Streamdown call.
- [x] Update `share.$id.tsx` Streamdown call.
- [x] Update `s/$id.tsx` Streamdown call.

Test Plan
- Manual: prompt the assistant for a Mermaid diagram, confirm visual SVG render and that Copy/Download preserve the raw source.
- Manual: open `/share/:id` and `/s/:id` for a conversation containing a Mermaid block; both render the diagram.
- Manual: trigger reasoning trace with a Mermaid block; reasoning sheet renders the diagram.

---

## Story 2.3 — Verification and Regression Checks
- Components
  - `src/**`
- Behavior
  - Validate functional scenarios and ensure no regressions in existing markdown rendering.

Sub-tasks
- [x] Run `bun run lint`.
- [x] Run `bun run build`.
- [ ] Run `bun run test` if it applies to touched modules.

Test Plan
- Smoke test the chat view with non-Mermaid messages (plain text, fenced code, GFM tables) to confirm no regression.
- Confirm `data-streamdown="code-block"` collapsible behavior still works for non-Mermaid code blocks.

---

## Definition of Done
- Acceptance criteria met.
- Dev Log updated for each unit of work.
- Progress updated in `docs/PROGRESS.md`.

## References
- Streamdown plugin API: `node_modules/streamdown/dist/index.d.ts` (`PluginConfig`, `DiagramPlugin`).
- `@streamdown/mermaid` source: `node_modules/@streamdown/mermaid/dist/index.js`.
