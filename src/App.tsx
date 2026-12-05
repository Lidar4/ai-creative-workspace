import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent, ReactNode } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  ArrowLeft, ArrowUp, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, FileText, Folder, FolderPlus, Image, Menu, MessageSquare, MoreHorizontal,
  Moon, Paperclip, Plus, Search, Settings as SettingsIcon, ShieldCheck, Sparkles, Sun,
  Trash2, Video, X,
} from 'lucide-react';

type Theme = 'light' | 'dark' | 'system';
type Attachment = { name: string; type: string; size: number };
type Message = { id: string; role: 'user' | 'assistant'; content: string; createdAt: number; attachments?: Attachment[]; isDemo?: boolean };
type Chat = { id: string; title: string; createdAt: number; updatedAt: number; messages: Message[]; projectId: string | null };
type Project = { id: string; name: string; createdAt: number };
type Workspace = { chats: Chat[]; projects: Project[]; theme: Theme; enterToSend: boolean; language: string };
type Upload = { id: string; file: File; url: string };

const STORAGE_KEY = 'creative-workspace.v1';
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const freshWorkspace = (): Workspace => ({ chats: [], projects: [], theme: 'system', enterToSend: true, language: 'English' });
function readWorkspace(): Workspace {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return freshWorkspace();
    const parsed = JSON.parse(saved) as Partial<Workspace>;
    return { ...freshWorkspace(), ...parsed, chats: Array.isArray(parsed.chats) ? parsed.chats : [], projects: Array.isArray(parsed.projects) ? parsed.projects : [] };
  } catch { return freshWorkspace(); }
}
function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function dayStart(time: number) { const date = new Date(time); date.setHours(0, 0, 0, 0); return date.getTime(); }
function ChatIcon({ size = 17 }: { size?: number }) { return <MessageSquare size={size} strokeWidth={1.75} />; }

export default function App() {
  const [workspace, setWorkspace] = useState<Workspace>(readWorkspace);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [typingChatId, setTypingChatId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [confirmClear, setConfirmClear] = useState<'history' | 'all' | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace)); }, [workspace]);
  useEffect(() => {
    const apply = () => {
      const isDark = workspace.theme === 'dark' || (workspace.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#191918' : '#faf9f6');
    };
    apply();
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [workspace.theme]);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 2500);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  useLayoutEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [activeChatId, workspace.chats, typingChatId]);

  useEffect(() => {
    const closeTopLayer = () => {
      if (drawerOpen) { setDrawerOpen(false); return true; }
      if (settingsOpen) { setSettingsOpen(false); return true; }
      if (confirmClear) { setConfirmClear(null); return true; }
      if (activeChatId) { setActiveChatId(null); setTypingChatId(null); return true; }
      return false;
    };
    const onKey = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') closeTopLayer(); };
    window.addEventListener('keydown', onKey);
    let listener: { remove: () => Promise<void> } | undefined;
    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.addListener('backButton', () => {
        if (!closeTopLayer()) void CapacitorApp.exitApp();
      }).then((handle) => { listener = handle; });
    } else {
      const onPop = () => closeTopLayer();
      window.addEventListener('popstate', onPop);
      return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('popstate', onPop); };
    }
    return () => { window.removeEventListener('keydown', onKey); void listener?.remove(); };
  }, [activeChatId, drawerOpen, settingsOpen, confirmClear]);

  const activeChat = workspace.chats.find((chat) => chat.id === activeChatId) ?? null;
  const activeProject = workspace.projects.find((project) => project.id === activeProjectId) ?? null;
  const visibleChats = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return [...workspace.chats]
      .filter((chat) => !activeProjectId || chat.projectId === activeProjectId)
      .filter((chat) => !needle || `${chat.title} ${chat.messages.map((message) => message.content).join(' ')}`.toLocaleLowerCase().includes(needle))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [workspace.chats, activeProjectId, query]);
  const groupedChats = useMemo(() => {
    const today = dayStart(Date.now());
    const yesterday = today - 86_400_000;
    return {
      today: visibleChats.filter((chat) => dayStart(chat.updatedAt) === today),
      yesterday: visibleChats.filter((chat) => dayStart(chat.updatedAt) === yesterday),
      previous: visibleChats.filter((chat) => dayStart(chat.updatedAt) < yesterday),
    };
  }, [visibleChats]);

  function createNewChat() {
    setActiveChatId(null); setTypingChatId(null); setDraft(''); setActiveProjectId(activeProjectId); setDrawerOpen(false); setSettingsOpen(false);
    window.setTimeout(() => textarea.current?.focus(), 100);
  }
  function openChat(id: string) { setActiveChatId(id); setDrawerOpen(false); setSettingsOpen(false); }
  function changeTheme(theme: Theme) { setWorkspace((current) => ({ ...current, theme })); }
  function createProject() {
    const name = window.prompt('Name your project');
    if (!name?.trim()) return;
    const project = { id: newId(), name: name.trim().slice(0, 48), createdAt: Date.now() };
    setWorkspace((current) => ({ ...current, projects: [project, ...current.projects] }));
    setActiveProjectId(project.id); setActiveChatId(null); setDrawerOpen(false);
  }
  function renameProject(project: Project) {
    const name = window.prompt('Rename project', project.name);
    if (!name?.trim()) return;
    setWorkspace((current) => ({ ...current, projects: current.projects.map((item) => item.id === project.id ? { ...item, name: name.trim().slice(0, 48) } : item) }));
  }
  function deleteProject(project: Project) {
    if (!window.confirm(`Delete “${project.name}”? Its chats will remain in your history.`)) return;
    setWorkspace((current) => ({ ...current, projects: current.projects.filter((item) => item.id !== project.id), chats: current.chats.map((chat) => chat.projectId === project.id ? { ...chat, projectId: null } : chat) }));
    if (activeProjectId === project.id) setActiveProjectId(null);
    setNotice('Project deleted. Its chats are still in your history.');
  }
  function renameChat(chat: Chat) {
    const title = window.prompt('Rename chat', chat.title);
    if (!title?.trim()) return;
    setWorkspace((current) => ({ ...current, chats: current.chats.map((item) => item.id === chat.id ? { ...item, title: title.trim().slice(0, 64) } : item) }));
  }
  function deleteChat(chat: Chat) {
    if (!window.confirm(`Delete “${chat.title}”? This cannot be undone.`)) return;
    setWorkspace((current) => ({ ...current, chats: current.chats.filter((item) => item.id !== chat.id) }));
    if (activeChatId === chat.id) setActiveChatId(null);
    setNotice('Chat deleted.');
  }
  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    const accepted = selected.filter((file) => file.type.startsWith('image/') || file.type.startsWith('video/') || file.type === 'application/pdf' || file.type.startsWith('text/') || file.type.includes('document') || file.type.includes('word'));
    if (accepted.length !== selected.length) setNotice('Please choose an image, video, PDF, or text/document file.');
    setUploads((current) => [...current, ...accepted.map((file) => ({ id: newId(), file, url: URL.createObjectURL(file) }))]);
    event.target.value = '';
  }
  function removeUpload(upload: Upload) {
    URL.revokeObjectURL(upload.url);
    setUploads((current) => current.filter((item) => item.id !== upload.id));
  }
  function makeDemoReply(text: string) {
    const lower = text.toLowerCase();
    if (lower.includes('story') || lower.includes('idea')) return 'Here’s a small creative starting point: keep one clear feeling at the center, then build the scene, color, and rhythm around it. This is a sample workspace reply—not an AI-generated result.';
    if (lower.includes('image') || lower.includes('visual') || lower.includes('design')) return 'A direction to explore: choose one strong focal point, keep the palette restrained, and let one unexpected detail make the composition memorable. This is a sample workspace reply—not an AI-generated result.';
    if (lower.includes('video') || lower.includes('edit')) return 'A simple edit outline: open with the most expressive moment, use two or three purposeful cuts, and leave a little breathing room at the end. This is a sample workspace reply—not an AI-generated result.';
    return 'Your idea is saved in this local demo workspace. Try turning it into a short brief with a goal, a mood, and one next step. This is a sample response only; no AI service is connected.';
  }
  function sendMessage(value = draft) {
    const content = value.trim();
    if (!content && uploads.length === 0) return;
    const time = Date.now();
    const targetChatId = activeChat?.id ?? newId();
    const message: Message = {
      id: newId(), role: 'user', content, createdAt: time,
      attachments: uploads.map(({ file }) => ({ name: file.name, type: file.type, size: file.size })),
    };
    const isNew = !activeChat;
    setWorkspace((current) => {
      const exists = current.chats.some((chat) => chat.id === targetChatId);
      const chats = exists
        ? current.chats.map((chat) => chat.id === targetChatId ? { ...chat, title: chat.messages.every((item) => item.role !== 'user') && content ? content.slice(0, 38) : chat.title, updatedAt: time, messages: [...chat.messages, message] } : chat)
        : [{ id: targetChatId, title: content ? content.slice(0, 38) : 'Untitled chat', createdAt: time, updatedAt: time, messages: [message], projectId: activeProjectId }, ...current.chats];
      return { ...current, chats };
    });
    if (isNew) setActiveChatId(targetChatId);
    uploads.forEach((upload) => URL.revokeObjectURL(upload.url));
    setUploads([]); setDraft(''); setTypingChatId(targetChatId);
    if (textarea.current) textarea.current.style.height = 'auto';
    window.setTimeout(() => {
      const reply: Message = { id: newId(), role: 'assistant', content: makeDemoReply(content), createdAt: Date.now(), isDemo: true };
      setWorkspace((current) => ({ ...current, chats: current.chats.map((chat) => chat.id === targetChatId ? { ...chat, updatedAt: reply.createdAt, messages: [...chat.messages, reply] } : chat) }));
      setTypingChatId((current) => current === targetChatId ? null : current);
    }, 650);
  }
  function handleComposerKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && workspace.enterToSend) { event.preventDefault(); sendMessage(); }
  }
  function clearData(kind: 'history' | 'all') {
    if (kind === 'history') {
      setWorkspace((current) => ({ ...current, chats: [] })); setActiveChatId(null); setActiveProjectId(null); setTypingChatId(null); setNotice('Chat history cleared.');
    } else {
      const clean = freshWorkspace(); setWorkspace(clean); setActiveChatId(null); setActiveProjectId(null); setTypingChatId(null); setNotice('All local workspace data cleared.');
    }
    setConfirmClear(null);
  }

  const renderChatGroup = (title: string, items: Chat[]) => items.length > 0 && <section className="history-group" key={title}>
    <div className="group-label">{title}</div>
    {items.map((chat) => <div className={`history-item ${activeChatId === chat.id ? 'selected' : ''}`} key={chat.id}>
      <button className="history-open" onClick={() => openChat(chat.id)} title={chat.title}><ChatIcon size={15} /><span>{chat.title}</span></button>
      <div className="history-actions"><button aria-label={`Rename ${chat.title}`} title="Rename chat" onClick={() => renameChat(chat)}><MoreHorizontal size={16} /></button><button aria-label={`Delete ${chat.title}`} title="Delete chat" onClick={() => deleteChat(chat)}><Trash2 size={14} /></button></div>
    </div>)}
  </section>;

  const sidebar = <aside className={`sidebar ${collapsed ? 'is-collapsed' : ''} ${drawerOpen ? 'drawer-open' : ''}`}>
    <div className="brand-row">
      <button className="brand-mark" aria-label="Creative Workspace home" onClick={() => { setActiveProjectId(null); createNewChat(); }}><Sparkles size={19} strokeWidth={2.2} /></button>
      {!collapsed && <><div className="brand-copy"><span className="brand-name">studio<span className="brand-dot">.</span></span><span className="brand-caption">CREATIVE WORKSPACE</span></div><button className="icon-button sidebar-collapse" title="Collapse sidebar" aria-label="Collapse sidebar" onClick={() => setCollapsed(true)}><ChevronLeft size={17} /></button></>}
      {collapsed && <button className="collapsed-expand" title="Expand sidebar" aria-label="Expand sidebar" onClick={() => setCollapsed(false)}><ChevronRight size={16} /></button>}
    </div>
    <div className="sidebar-main">
      <button className="new-chat-button" onClick={createNewChat} title="New chat"><Plus size={17} /><span>New chat</span><kbd>⌘ K</kbd></button>
      {!collapsed && <>
        <button className={`side-link search-trigger ${searchOpen ? 'side-link-active' : ''}`} onClick={() => { setSearchOpen((open) => !open); setQuery(''); }}><Search size={16} /><span>Search chats</span></button>
        {searchOpen && <div className="search-box"><Search size={15} /><input autoFocus placeholder="Search your chats" value={query} onChange={(event) => setQuery(event.target.value)} /><button aria-label="Close search" onClick={() => { setSearchOpen(false); setQuery(''); }}><X size={15} /></button></div>}
        <div className="side-section-heading"><span>CHAT HISTORY</span><span className="count-pill">{workspace.chats.length}</span></div>
        <div className="project-heading"><span>PROJECTS</span><button title="New project" aria-label="New project" onClick={createProject}><Plus size={16} /></button></div>
        <div className="project-list">
          {workspace.projects.map((project) => <div className={`project-row ${activeProjectId === project.id ? 'selected' : ''}`} key={project.id}>
            <button className="project-open" onClick={() => { setActiveProjectId(project.id); setActiveChatId(null); setDrawerOpen(false); }}><Folder size={15} /><span>{project.name}</span><small>{workspace.chats.filter((chat) => chat.projectId === project.id).length}</small></button>
            <div className="project-actions"><button aria-label={`Rename ${project.name}`} title="Rename project" onClick={() => renameProject(project)}><MoreHorizontal size={15} /></button><button aria-label={`Delete ${project.name}`} title="Delete project" onClick={() => deleteProject(project)}><Trash2 size={14} /></button></div>
          </div>)}
          {workspace.projects.length === 0 && <button className="project-empty" onClick={createProject}><FolderPlus size={15} /><span>Create a project</span></button>}
        </div>
        <div className="side-section-heading history-heading"><span>{activeProject ? activeProject.name.toUpperCase() : 'RECENT CHATS'}</span><span className="history-sort"><ChevronDown size={12} /></span></div>
        <div className="history-list">
          {visibleChats.length === 0 ? <div className="history-empty">{query ? 'No matches found.' : activeProject ? 'Chats for this project will appear here.' : 'Your conversations will appear here.'}</div> : <>
            {renderChatGroup('Today', groupedChats.today)}{renderChatGroup('Yesterday', groupedChats.yesterday)}{renderChatGroup('Previous chats', groupedChats.previous)}
          </>}
        </div>
      </>}
    </div>
    <div className="sidebar-bottom">
      {!collapsed && <div className="local-note"><ShieldCheck size={14} /><span>Your chats stay on this device.</span></div>}
      <button className="side-link settings-link" onClick={() => { setSettingsOpen(true); setDrawerOpen(false); }}><SettingsIcon size={17} /><span>{collapsed ? '' : 'Settings'}</span></button>
    </div>
  </aside>;

  const currentTitle = activeChat?.title ?? (activeProject ? activeProject.name : 'A space for what’s next');

  return <div className="app-shell">
    {drawerOpen && <button className="drawer-scrim" aria-label="Close navigation" onClick={() => setDrawerOpen(false)} />}
    {sidebar}
    <main className="main-column">
      <header className="topbar">
        <div className="topbar-left">
          <button className="icon-button mobile-menu" aria-label="Open menu" onClick={() => setDrawerOpen(true)}><Menu size={20} /></button>
          <button className="icon-button back-home" aria-label="Back to workspace" onClick={() => { setActiveChatId(null); setActiveProjectId(null); }}><ArrowLeft size={17} /></button>
          <div className="topbar-title"><span className="topbar-kicker">{activeChat ? 'YOUR WORKSPACE' : activeProject ? 'PROJECT' : 'YOUR CREATIVE SPACE'}</span><strong>{currentTitle}</strong></div>
        </div>
        <div className="topbar-right">
          <span className="local-badge"><span /> LOCAL DEMO</span>
          {activeChat && <button className="icon-button top-action" aria-label="Rename chat" title="Rename chat" onClick={() => renameChat(activeChat)}><MoreHorizontal size={19} /></button>}
          <button className="new-chat-top" onClick={createNewChat}><Plus size={16} /><span>New chat</span></button>
        </div>
      </header>
      <section className="chat-stage">
        {!activeChat ? <div className="welcome-view">
          <div className="welcome-inner">
            <h1>{activeProject ? `What are we making in ${activeProject.name}?` : 'What would you like to create?'}</h1>
            <p className="welcome-description">Start with a thought, a question, or a rough idea.</p>
            <div className="prompt-suggestions" aria-label="Creative prompt starters">
              <button onClick={() => { setDraft('Help me brainstorm ideas for '); textarea.current?.focus(); }}><Sparkles size={15} /><span>Brainstorm</span></button>
              <button onClick={() => { setDraft('Help me write '); textarea.current?.focus(); }}><FileText size={15} /><span>Write something</span></button>
              <button onClick={() => { setDraft('Suggest a visual concept for '); textarea.current?.focus(); }}><Image size={15} /><span>Visual concept</span></button>
              <button onClick={() => { setDraft('Outline a short video idea about '); textarea.current?.focus(); }}><Video size={15} /><span>Video outline</span></button>
            </div>
            <div className="demo-disclaimer">Demo workspace · No AI or media generation is connected</div>
          </div>
        </div> : <div className="conversation-scroll">
          <div className="conversation-inner">
            <div className="conversation-date"><span />{new Date(activeChat.createdAt).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}<span /></div>
            {activeChat.messages.map((message) => <article className={`message-row ${message.role}`} key={message.id}>
              {message.role === 'assistant' && <div className="assistant-mark"><Sparkles size={14} /></div>}
              <div className="message-content">
                {message.role === 'assistant' && <div className="message-meta"><span className="assistant-name">Studio</span>{message.isDemo && <span className="demo-tag"><span /> DEMO RESPONSE</span>}</div>}
                {message.content && <div className={message.role === 'user' ? 'user-bubble' : 'assistant-bubble'}>{message.content}</div>}
                {!!message.attachments?.length && <div className="sent-attachments">{message.attachments.map((file) => <div className="sent-file" key={`${message.id}-${file.name}`}>
                  {file.type.startsWith('image/') ? <Image size={16} /> : file.type.startsWith('video/') ? <Video size={16} /> : <FileText size={16} />}
                  <span>{file.name}</span><small>{formatBytes(file.size)}</small>
                </div>)}</div>}
                <time>{new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
              </div>
            </article>)}
            {typingChatId === activeChat.id && <div className="typing-row"><div className="assistant-mark"><Sparkles size={14} /></div><div className="typing-bubble"><i /><i /><i /><span>Preparing demo response</span></div></div>}
            <div ref={endRef} />
          </div>
        </div>}
      </section>
      <footer className="composer-area">
        <div className="composer-wrap">
          {uploads.length > 0 && <div className="attachment-previews">{uploads.map((upload) => {
            const image = upload.file.type.startsWith('image/');
            const video = upload.file.type.startsWith('video/');
            return <div className="attachment-preview" key={upload.id}>
              {image ? <img src={upload.url} alt={upload.file.name} /> : <div className="file-preview-icon">{video ? <Video size={18} /> : <FileText size={18} />}</div>}
              <div className="attachment-info"><span>{upload.file.name}</span><small>{formatBytes(upload.file.size)}</small></div>
              <button aria-label={`Remove ${upload.file.name}`} title="Remove attachment" onClick={() => removeUpload(upload)}><X size={15} /></button>
            </div>;
          })}</div>}
          <div className="composer-box">
            <textarea ref={textarea} value={draft} onChange={(event) => { setDraft(event.target.value); event.target.style.height = 'auto'; event.target.style.height = `${Math.min(event.target.scrollHeight, 152)}px`; }} onKeyDown={handleComposerKey} placeholder="Bring a thought, a question, a maybe…" rows={1} aria-label="Message" />
            <div className="composer-toolbar">
              <div className="composer-tools">
                <input ref={fileInput} type="file" accept="image/*,video/*,.pdf,.txt,.md,.doc,.docx" multiple hidden onChange={onFileChange} />
                <button className="attach-button" title="Attach image, video, or document" aria-label="Attach image, video, or document" onClick={() => fileInput.current?.click()}><Paperclip size={17} /><span>Add to your canvas</span></button>
                <span className="tool-divider" />
                <span className="composer-local"><ShieldCheck size={13} /> Saved locally</span>
              </div>
              <div className="composer-send-side"><span className="enter-hint">{workspace.enterToSend ? '↵ to send' : 'Shift + ↵ for a new line'}</span><button className="send-button" aria-label="Send message" title="Send message" disabled={!draft.trim() && uploads.length === 0} onClick={() => sendMessage()}><ArrowUp size={18} /></button></div>
            </div>
          </div>
          <p className="composer-footnote">Studio is a local demo. Replies are examples, not generated by AI.</p>
        </div>
      </footer>
    </main>

    {settingsOpen && <Modal onClose={() => setSettingsOpen(false)} title="Settings" subtitle="Make this space feel like yours.">
      <div className="settings-content">
        <section className="setting-section"><h3>Appearance</h3><div className="setting-row"><div><strong>Theme</strong><small>Choose how Studio looks on this device.</small></div><div className="theme-options">
          {(['light', 'dark', 'system'] as Theme[]).map((theme) => <button key={theme} className={workspace.theme === theme ? 'chosen' : ''} onClick={() => changeTheme(theme)} aria-pressed={workspace.theme === theme}>{theme === 'light' ? <Sun size={14} /> : theme === 'dark' ? <Moon size={14} /> : <SettingsIcon size={14} />}{theme[0].toUpperCase() + theme.slice(1)}</button>)}
        </div></div></section>
        <section className="setting-section"><h3>Chat preferences</h3><div className="setting-row"><div><strong>Enter to send</strong><small>Use Enter to send; Shift + Enter adds a new line.</small></div><button className={`toggle ${workspace.enterToSend ? 'on' : ''}`} role="switch" aria-checked={workspace.enterToSend} aria-label="Enter to send" onClick={() => setWorkspace((current) => ({ ...current, enterToSend: !current.enterToSend }))}><span /></button></div></section>
        <section className="setting-section"><h3>Language</h3><div className="setting-row"><div><strong>Display language</strong><small>Preference saved locally. More interface languages are coming.</small></div><label className="language-select"><select value={workspace.language} onChange={(event) => setWorkspace((current) => ({ ...current, language: event.target.value }))} aria-label="Display language"><option>English</option><option>বাংলা</option></select><ChevronDown size={14} /></label></div></section>
        <section className="setting-section privacy-section"><h3>Data & privacy</h3><div className="setting-row"><div><strong>Clear chat history</strong><small>Remove all saved conversations. Projects stay.</small></div><button className="subtle-danger" onClick={() => setConfirmClear('history')}><Trash2 size={14} />Clear history</button></div><div className="setting-row"><div><strong>Clear all local data</strong><small>Remove conversations, projects, and preferences.</small></div><button className="subtle-danger" onClick={() => setConfirmClear('all')}><Trash2 size={14} />Clear data</button></div></section>
        <section className="about-box"><div className="about-logo"><Sparkles size={18} /></div><div><strong>Studio <span>v1.0.0</span></strong><p>A small, calm space for big ideas.</p><small>Local demo · No account · No AI connected</small></div><CircleHelp size={17} /></section>
      </div>
    </Modal>}
    {confirmClear && <Modal onClose={() => setConfirmClear(null)} title={confirmClear === 'all' ? 'Clear all local data?' : 'Clear chat history?'} subtitle={confirmClear === 'all' ? 'This removes projects, conversations, and saved preferences from this device.' : 'This removes all conversations from this device. Projects will stay.'}>
      <div className="confirm-actions"><button className="cancel-button" onClick={() => setConfirmClear(null)}>Keep my data</button><button className="danger-button" onClick={() => clearData(confirmClear)}><Trash2 size={15} />{confirmClear === 'all' ? 'Clear all data' : 'Clear history'}</button></div>
    </Modal>}
    {notice && <div className="toast" role="status"><Check size={15} />{notice}</div>}
  </div>;
}

function Modal({ children, onClose, title, subtitle }: { children: ReactNode; onClose: () => void; title: string; subtitle: string }) {
  return <div className="modal-scrim" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="settings-modal" role="dialog" aria-modal="true" aria-label={title}>
    <header className="modal-header"><div><span className="modal-kicker">STUDIO PREFERENCES</span><h2>{title}</h2><p>{subtitle}</p></div><button className="icon-button" aria-label="Close settings" onClick={onClose}><X size={18} /></button></header>
    {children}
  </section></div>;
}
