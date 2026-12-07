# Newelle-WebUI

This is a vibe-coded WebUI for Newelle. This is used to show the capabilities and to test the `gui-api` interface.
**Note**: This project should be considered as an unofficial extension of Newelle

### Screenshots
<img width="1769" height="987" alt="image" src="https://github.com/user-attachments/assets/d92b028c-f981-4804-80dd-2a5d78588c03" />
<img width="1769" height="987" alt="image" src="https://github.com/user-attachments/assets/9ce888f1-004a-4d1a-ad89-9aeb7364d227" />

### Features
- [x] Basic chat management
- [x] LLM Settings
- [x] Basic Tools settings
- [ ] Tools widgets
- [x] Tools interactions
- [x] Prompt editing
- [x] Speech To Text
- [x] Text To speech
- [x] TTS Settings
- [x] Profile Switching
- [x] Workspaces with separate chats, profiles, main paths, and modes
- [ ] Image/Vision support
- [ ] Kowledge settings
- [ ] Interface settings
- [ ] Some more advanced LLM settings  

### Workspaces

Use the sidebar workspace selector to switch, create, or edit workspaces. Chat
menus include **Move to Workspace**, which transfers the chat and its branches.
Deleting a workspace preserves its chats and folders in Default. Draft text and
attachments are kept per chat during the browser session.

**Hide workspace selector** is available under Settings > Interface. Workspace
management remains available there while the sidebar selector is hidden.
Main paths refer to directories on the Newelle server, not the browser machine.
Workspace avatars set in the desktop editor are displayed when they are images.

Workspaces use the GUI API's `/api/workspaces` endpoints. Switching affects all
clients connected to the same Newelle instance, including the desktop and
Telegram. Finish or stop active work before switching. Desktop and other-client
workspace changes are picked up automatically while the WebUI is idle.
