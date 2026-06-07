# Progress

Current story: `docs/stories/story-3.md`

Current section: Story 3 — File and Image Attachments in Chat

Previous tasks (latest completed batch only):
- [x] Fixed attachment proxy URLs being sent as literal strings to model providers (Gemini base64 decoding error).
- [x] Added `resolveAttachmentUrls()` to fetch S3 bytes and convert to data: URLs before `convertToModelMessages`.
- [x] Fixed ESLint import order in `resolve-attachments.ts`.

Next tasks:
- [ ] Verify end-to-end attachment flow with Gemini model (vision response).
- [ ] Update PR with test results.

Notes:
- Branch: `feature/chat-attachments`
- Repo policy uses Bun for dependency changes even though the user request mentioned `pnpm install`.
