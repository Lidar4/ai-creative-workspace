# AI Creative Workspace — TODO

## Mobile-first chat experience
- [ ] Build a clean, modern, minimal CapCut-AI-chat-inspired interface with original app branding; avoid unnecessary dashboards, cards, or menus; make it usable on mobile and desktop.
- [ ] Provide New Chat, chat header, message area, user message bubble, clearly demo-labeled AI response, message input, send button, attachment button, selected file preview, remove attachment, Enter-to-send (when enabled), loading animation, and a polished empty-chat screen.
- [ ] Ensure the AI is not presented as a real AI result: this version uses a clearly identified demo response only and has no external AI API, key, backend, database server, video engine, login, or authentication.

## Sidebar and chat history
- [ ] Sidebar includes app name/logo, New Chat, Search Chat, Recent Chats/Chat History, Projects, Settings, and collapse/expand behavior.
- [ ] Chat history supports creating chats, renaming and deleting chats, reopening old chats, searching, and grouping by Today, Yesterday, and Previous Chats.
- [ ] Store chat history and required preferences in LocalStorage so data survives reload and reopening.

## Projects
- [ ] Projects support creating and naming a project, listing and opening projects, viewing project chat history, renaming, and deleting.
- [ ] Projects and their chat associations run as a LocalStorage-based demo system.

## Settings
- [ ] Provide General Settings, Light/Dark/System themes, language-selection preparation, chat preferences, and a working Enter-to-Send control.
- [ ] Provide working Clear Chat History and Clear Local Data actions, About App, and app version.
- [ ] Every setting shown must function; do not display a nonfunctional control as if it works.

## Mobile and Android
- [ ] Mobile-first responsive layout works on screens from 360px and desktop widths; includes a mobile sidebar drawer, touch-friendly controls, keyboard-aware input behavior, scrollable messages, and no important controls off-screen.
- [ ] Support Android back navigation as far as a web app can; provide a Capacitor Android configuration with app name, package ID, icon, version, build workflow, and only necessary permissions.
- [ ] Produce an installable APK if the available build environment permits it; otherwise clearly explain the build blocker and provide the configured cloud build path without fabricating a download link.

## Quality and delivery
- [ ] Verify New Chat, sending, history persistence, search, rename/delete, project actions, theme, attachment select/remove, mobile layout, and persistence after reload.
- [ ] Resolve actionable diagnostics, run the production build, and fix build errors.
- [ ] Do not delete unrelated existing files, expose secrets, or modify any other repository; update only `Lidar4/ai-creative-workspace` on `main` when authorized access works.
- [ ] Confirm any APK file, exact name, size, and installability before giving its download link; provide the repository link and report remaining limitations accurately.
