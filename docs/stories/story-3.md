# Story 3 — File and Image Attachments in Chat

Goal: Let authenticated users attach supported images and PDFs to chat prompts, store them in private Tigris object storage, and send them to vision/file-capable models as native AI SDK multimodal parts.

## Scope
- In:
  - Add S3 client setup for Tigris-backed chat attachments.
  - Add authenticated upload and attachment proxy API routes.
  - Support file picker, paste, and drag/drop uploads in the chat composer.
  - Persist attachment metadata with user messages and rehydrate image/file parts.
  - Render user attachment thumbnails above message text.
  - Disable attachments for models that lack `vision` or `file-input` capability tags.
- Out:
  - Public attachment URLs or public bucket ACLs.
  - Attachment deletion/garbage collection.
  - Upload progress bars beyond pending upload count.

## Deliverables
- Dependencies: `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`.
- New: `src/server/storage/s3.ts`, `src/routes/api/upload.ts`, `src/routes/api/attachments.ts`, `src/features/chat/types/attachments.ts`.
- Updated: `src/features/chat/components/chat/chat-input.tsx`, `src/features/chat/components/chat/chat-view.tsx`, `src/features/chat/components/messages/chat-message-row/index.tsx`, `src/routes/chat.$id.tsx`, `src/routes/new.tsx`, `src/stores/app-store.ts`.
- Docs: this story file, `docs/stories/README.md`, `docs/PROGRESS.md`.

## Acceptance Criteria
- Authenticated users can attach `image/png`, `image/jpeg`, `image/webp`, `image/gif`, and `application/pdf` files up to 10MB.
- Uploads are stored under `chat-attachments/<userId>/<uuid>.<ext>` in the configured Tigris bucket.
- The client receives only `{ key, mimeType, name }`; files are served through `/api/attachments?key=...`.
- The proxy route rejects keys outside the authenticated user's prefix.
- Image attachments become `{ type: 'image', image: '/api/attachments?...' }` parts and PDFs become `{ type: 'file', data: '/api/attachments?...', mimeType }` parts.
- Pending attachments preview in the composer, can be removed before sending, and clear after submit.
- Attachments selected from `/new` are carried into the first message after the conversation is created.
- Existing persisted user messages with attachments rehydrate and render thumbnails.
- Attachment controls are unavailable when the selected model lacks `vision` and `file-input` tags.

## Dev Log

| Date | Unit | Summary |
|---|---|---|
| 2026-06-07 | docs | Created story doc, story-index entry, and reset PROGRESS for chat attachments. |
| 2026-06-07 | upload/proxy | Added Tigris S3 storage helper plus authenticated upload and private attachment proxy routes. |
| 2026-06-07 | composer/rendering | Added attachment picker/paste/drag-drop UX, model gating, multimodal message parts, metadata persistence, and user-message attachment rendering. |
| 2026-06-07 | `/new` bug fix | Carried pending attachments from `/new` through the new-chat handoff so the first message is sent and persisted with its files. |
| 2026-06-07 | model data fix | Resolve attachment proxy URLs to base64 data URLs server-side before convertToModelMessages to fix Gemini inline_data decoding. |

## Issues
<!-- Cross-references to related issues (bugs, refactors, perf fixes) filed against this story. -->

| Issue | Title | Status | File |
|---|---|---|---|

---

## Story 3.1 — Tigris upload and private proxy routes
- Components
  - `package.json`, `bun.lock`
  - `src/server/storage/s3.ts`
  - `src/routes/api/upload.ts`
  - `src/routes/api/attachments.ts`
- Behavior
  - Configure a cached Tigris S3 client from environment variables.
  - Upload validated files to a user-scoped `chat-attachments/` key.
  - Stream private objects back only to the owning authenticated user.

Sub-tasks
- [x] Add S3 dependencies with Bun.
- [x] Create the shared S3 storage helper.
- [x] Add the authenticated upload route with MIME/size validation.
- [x] Add the authenticated attachment proxy route with key-prefix authorization.

Test Plan
- `bun run lint` clean.
- `bun run build` clean.
- Manual/API smoke test upload and proxy with local auth bypass if feasible.

---

## Story 3.2 — Composer attachment UX
- Components
  - `src/features/chat/components/chat/chat-input.tsx`
  - `src/features/chat/types/attachments.ts`
- Behavior
  - Add file picker, paste, drag/drop, pending upload count, preview strip, removal, and model-capability gating.

Sub-tasks
- [x] Add shared attachment type.
- [x] Wire attachment button, hidden input, paste handling, and drag/drop handling.
- [x] Render pending attachment previews and upload placeholder.
- [x] Disable the attachment button for non-vision/file-input models.

Test Plan
- Manual: attach a supported image via picker, paste, and drag/drop.
- Manual: remove an attachment before sending.
- Manual: select a non-capable model and confirm attachments are disabled.

---

## Story 3.3 — Multimodal message persistence and rendering
- Components
  - `src/features/chat/components/chat/chat-view.tsx`
  - `src/routes/chat.$id.tsx`
  - `src/routes/new.tsx`
  - `src/stores/app-store.ts`
  - `src/features/chat/components/messages/chat-message-row/index.tsx`
- Behavior
  - Convert pending attachment metadata into AI SDK image/file parts.
  - Persist attachment metadata in `metaJson`.
  - Rehydrate persisted attachments into UI message parts.
  - Render thumbnails/file tiles above user message text.

Sub-tasks
- [x] Add pending attachment state and pass props to `ChatInput`.
- [x] Send and persist multimodal user messages, including first messages from `/new`.
- [x] Rehydrate persisted attachment metadata into message parts.
- [x] Render image/file parts in user messages.

Test Plan
- Manual: send an image/PDF prompt and confirm the user bubble shows attachments.
- Manual: refresh the chat and confirm attachments rehydrate.

---

## Story 3.4 — Verification and Regression Checks
- Components
  - `src/**`
- Behavior
  - Validate functional scenarios and ensure no regressions.

Sub-tasks
- [x] Run `bun run lint`.
- [x] Run `bun run build`.
- [x] Run `bun run test` if applicable; current repo has no test files, so Vitest exits with "No test files found."

Test Plan
- Existing lint/build/test commands.

---

## Definition of Done
- Acceptance criteria met.
- Dev Log updated for each unit of work.
- Progress updated in `docs/PROGRESS.md`.

## References
- User request in Devin session: https://app.devin.ai/sessions/80c039d19d0d4083a33f03b3e8158249

