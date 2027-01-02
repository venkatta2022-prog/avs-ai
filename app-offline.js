const STORAGE_KEY = 'avs-ai-offline-conversations-v2';
const SETTINGS_KEY = 'avs-ai-offline-settings-v1';
const MAX_HISTORY = 60;

const landing = document.querySelector('#landing');
const chatLayout = document.querySelector('#chat-layout');
const messagesEl = document.querySelector('#messages');
const welcomeState = document.querySelector('#welcome-state');
const input = document.querySelector('#message-input');
const sendButton = document.querySelector('#send-button');
const historyList = document.querySelector('#history-list');
const sidebar = document.querySelector('#sidebar');
const toast = document.querySelector('#toast');
const voiceStatus = document.querySelector('#voice-status');
const dialog = document.querySelector('#confirm-dialog');
const settingsDialog = document.querySelector('#settings-dialog');
const aboutDialog = document.querySelector('#about-dialog');

let conversations = loadConversations();
let activeId = null;
let sending = false;
let recognition = null;
let toastTimer;
let pendingDialogAction = null;
let settings = loadSettings();

function loadConversations() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter((chat) =>
      chat && typeof chat.id === 'string' && typeof chat.title === 'string' &&
      Array.isArray(chat.messages) && chat.messages.every((message) =>
        message && ['user', 'assistant'].includes(message.role) && typeof message.content === 'string'
      )
    ).slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

function loadSettings() {
  try {
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    return {
      theme: ['dark', 'light', 'system'].includes(stored.theme) ? stored.theme : 'dark',
      speakReplies: stored.speakReplies === true
    };
  } catch {
    return { theme: 'dark', speakReplies: false };
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    showToast('Could not save settings on this device.');
  }
}

function applyTheme() {
  const dark = settings.theme === 'dark' ||
    (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

function saveConversations() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations.slice(0, MAX_HISTORY)));
    return true;
  } catch {
    showToast('Could not save chat history on this device. Check available storage.');
    return false;
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 3200);
}

function newId() {
  return globalThis.crypto?.randomUUID?.() || `chat-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function createConversation() {
  const chat = { id: newId(), title: 'New conversation', messages: [], updatedAt: Date.now() };
  conversations.unshift(chat);
  conversations = conversations.slice(0, MAX_HISTORY);
  activeId = chat.id;
  saveConversations();
  renderHistory();
  renderConversation();
  input.focus();
  sidebar.classList.remove('open');
  return chat;
}

function activeConversation() {
  return conversations.find((chat) => chat.id === activeId);
}

function openChat() {
  landing.classList.add('hidden');
  chatLayout.classList.remove('hidden');
  if (!activeConversation()) {
    if (conversations[0]) activeId = conversations[0].id;
    else createConversation();
  }
  renderHistory();
  renderConversation();
  input.focus();
}

function renderHistory() {
  historyList.replaceChildren();
  document.querySelector('#chat-count').textContent = String(conversations.length);
  if (!conversations.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-history';
    empty.textContent = 'Your conversations will appear here.';
    historyList.append(empty);
    return;
  }
  for (const chat of conversations) {
    const row = document.createElement('div');
    row.className = `history-row${chat.id === activeId ? ' active' : ''}`;
    const button = document.createElement('button');
    button.className = 'history-item';
    button.type = 'button';
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.5-3A7.5 7.5 0 1 1 20 11.5Z');
    icon.append(path);
    const label = document.createElement('span');
    label.textContent = chat.title || 'New conversation';
    button.append(icon, label);
    button.addEventListener('click', () => {
      activeId = chat.id;
      renderHistory();
      renderConversation();
      sidebar.classList.remove('open');
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'history-delete';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Delete ${chat.title}`);
    remove.title = 'Delete conversation';
    remove.addEventListener('click', () => deleteConversation(chat.id));
    row.append(button, remove);
    historyList.append(row);
  }
}

function renderConversation() {
  const chat = activeConversation();
  document.querySelector('#conversation-title').textContent = chat?.title || 'New conversation';
  messagesEl.replaceChildren();
  welcomeState.classList.toggle('hidden', Boolean(chat?.messages.length));
  for (const message of chat?.messages || []) renderMessage(message);
  scrollToBottom();
}

function renderMessage(message) {
  const article = document.createElement('article');
  article.className = `message ${message.role}`;
  const avatar = document.createElement('span');
  avatar.className = 'message-avatar';
  avatar.textContent = message.role === 'assistant' ? 'AV' : 'Y';
  const content = document.createElement('div');
  content.className = 'message-body';
  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';
  bubble.textContent = message.content;
  content.append(bubble);
  const actions = document.createElement('div');
  actions.className = 'message-actions';
  if (message.role === 'assistant') {
    const copy = document.createElement('button');
    copy.className = 'copy-button';
    copy.type = 'button';
    copy.setAttribute('aria-label', 'Copy response');
    copy.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg><span>Copy</span>';
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(message.content);
        copy.querySelector('span').textContent = 'Copied';
        setTimeout(() => { if (copy.isConnected) copy.querySelector('span').textContent = 'Copy'; }, 1400);
      } catch {
        showToast('Clipboard access is unavailable in this browser.');
      }
    });
    actions.append(copy);
  }
  if (actions.childElementCount) content.append(actions);
  article.append(avatar, content);
  messagesEl.append(article);
}

function scrollToBottom() {
  const scroll = document.querySelector('#messages-scroll');
  requestAnimationFrame(() => { scroll.scrollTop = scroll.scrollHeight; });
}

function titleFromMessage(message) {
  const words = message.trim().split(/\s+/);
  return words.length > 7 ? `${words.slice(0, 7).join(' ')}…` : message.trim();
}

function addMessage(role, content) {
  const chat = activeConversation();
  if (!chat) return;
  const message = { role, content };
  chat.messages.push(message);
  chat.updatedAt = Date.now();
  if (role === 'user' && chat.messages.filter((item) => item.role === 'user').length === 1 && chat.title === 'New conversation') {
    chat.title = titleFromMessage(content);
  }
  conversations.sort((a, b) => b.updatedAt - a.updatedAt);
  saveConversations();
  renderHistory();
  document.querySelector('#conversation-title').textContent = chat.title;
  welcomeState.classList.add('hidden');
  renderMessage(message);
  scrollToBottom();
}

function showTyping() {
  const article = document.createElement('article');
  article.className = 'message assistant';
  article.id = 'typing-indicator';
  const avatar = document.createElement('span');
  avatar.className = 'message-avatar';
  avatar.textContent = 'AV';
  const dots = document.createElement('div');
  dots.className = 'message-bubble typing-dots';
  dots.setAttribute('aria-label', 'AV’S AI is thinking');
  dots.innerHTML = '<i></i><i></i><i></i>';
  article.append(avatar, dots);
  messagesEl.append(article);
  scrollToBottom();
}

function setBusy(value) {
  sending = value;
  sendButton.disabled = value || !input.value.trim();
  input.disabled = value;
  document.querySelector('#voice-input').disabled = value;
}

async function sendMessage(text = input.value) {
  const content = text.trim();
  if (!content || sending) return;
  if (!activeConversation()) createConversation();
  input.value = '';
  input.style.height = 'auto';
  setBusy(true);
  addMessage('user', content);
  showTyping();
  try {
    await new Promise((resolve) => setTimeout(resolve, 320));
    const response = window.OfflineAssistant.reply(content);
    document.querySelector('#typing-indicator')?.remove();
    addMessage('assistant', response);
    if (settings.speakReplies && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(response));
    }
  } catch (error) {
    document.querySelector('#typing-indicator')?.remove();
    showToast(`Offline assistant error: ${error.message}`);
  } finally {
    setBusy(false);
    input.focus();
    scrollToBottom();
  }
}

function renameConversation(id) {
  const chat = conversations.find((entry) => entry.id === id);
  if (!chat) return;
  const title = window.prompt('Name this conversation', chat.title);
  if (title === null) return;
  const cleanTitle = title.trim().slice(0, 80);
  if (!cleanTitle) {
    showToast('Conversation name cannot be empty.');
    return;
  }
  chat.title = cleanTitle;
  saveConversations();
  renderHistory();
  document.querySelector('#conversation-title').textContent = cleanTitle;
}

function deleteConversation(id) {
  conversations = conversations.filter((chat) => chat.id !== id);
  if (activeId === id) activeId = conversations[0]?.id || null;
  saveConversations();
  renderHistory();
  renderConversation();
  showToast('Conversation deleted.');
}

function clearHistory() {
  conversations = [];
  activeId = null;
  saveConversations();
  renderHistory();
  renderConversation();
  showToast('Your saved conversation history was cleared.');
}

function updateNetworkStatus() {
  const status = document.querySelector('#offline-status');
  const label = status.querySelector('span');
  const offline = !navigator.onLine;
  status.classList.toggle('unavailable', offline);
  status.classList.toggle('ready', !offline);
  label.textContent = offline ? 'DEVICE OFFLINE · LOCAL MODE' : 'OFFLINE-READY · LOCAL MODE';
}

function updateVoiceSetting() {
  settings.speakReplies = document.querySelector('#speech-toggle').checked;
  saveSettings();
  if (!settings.speakReplies && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  syncVoiceButton();
}

function syncVoiceButton() {
  const button = document.querySelector('#voice-output');
  button.classList.toggle('active', settings.speakReplies);
  button.setAttribute('aria-label', settings.speakReplies ? 'Turn voice responses off' : 'Turn voice responses on');
  button.title = settings.speakReplies ? 'Voice responses on' : 'Voice responses off';
}

function initVoiceInput() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    showToast('Speech recognition is not supported by this browser. You can still type offline.');
    return;
  }
  if (!recognition) {
    recognition = new Recognition();
    recognition.lang = navigator.language || 'en-US';
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onstart = () => {
      voiceStatus.textContent = 'Listening… speech recognition is provided by your browser.';
      voiceStatus.classList.remove('hidden');
      document.querySelector('#voice-input').classList.add('active');
    };
    recognition.onresult = (event) => {
      input.value = `${input.value}${input.value ? ' ' : ''}${event.results[0][0].transcript}`;
      input.dispatchEvent(new Event('input'));
      input.focus();
    };
    recognition.onerror = (event) => {
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        showToast(`Speech recognition unavailable (${event.error}). Some browsers require internet for this feature.`);
      }
    };
    recognition.onend = () => {
      voiceStatus.classList.add('hidden');
      document.querySelector('#voice-input').classList.remove('active');
    };
  }
  try { recognition.start(); }
  catch { showToast('Voice input is already listening.'); }
}

document.querySelector('#start-chat').addEventListener('click', openChat);
document.querySelector('#new-chat').addEventListener('click', createConversation);
document.querySelector('#back-home').addEventListener('click', () => {
  chatLayout.classList.add('hidden');
  landing.classList.remove('hidden');
  sidebar.classList.remove('open');
});
document.querySelector('#mobile-menu').addEventListener('click', () => sidebar.classList.toggle('open'));
document.querySelector('#close-sidebar').addEventListener('click', () => sidebar.classList.remove('open'));
document.querySelector('#chat-form').addEventListener('submit', (event) => {
  event.preventDefault();
  sendMessage();
});
input.addEventListener('input', () => {
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 180)}px`;
  sendButton.disabled = sending || !input.value.trim();
});
input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});
document.querySelectorAll('.suggestion').forEach((button) => {
  button.addEventListener('click', () => sendMessage(button.dataset.prompt));
});
document.querySelector('#rename-chat').addEventListener('click', () => renameConversation(activeId));
document.querySelector('#delete-chat').addEventListener('click', () => {
  const chat = activeConversation();
  if (!chat) return;
  pendingDialogAction = 'delete';
  document.querySelector('#dialog-title').textContent = 'Delete this conversation?';
  document.querySelector('#dialog-copy').textContent = 'This conversation will be removed from the history saved on this device.';
  document.querySelector('.danger-button').textContent = 'Delete conversation';
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else if (window.confirm('Delete this conversation?')) deleteConversation(chat.id);
});
document.querySelector('#clear-history').addEventListener('click', () => {
  pendingDialogAction = 'clear';
  document.querySelector('#dialog-title').textContent = 'Clear all conversations?';
  document.querySelector('#dialog-copy').textContent = 'This will remove the history saved on this device.';
  document.querySelector('.danger-button').textContent = 'Clear history';
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else if (window.confirm('Clear all conversations saved on this device?')) clearHistory();
});
dialog.addEventListener('close', () => {
  if (dialog.returnValue === 'confirm' && pendingDialogAction === 'clear') clearHistory();
  if (dialog.returnValue === 'confirm' && pendingDialogAction === 'delete') {
    const chat = activeConversation();
    if (chat) deleteConversation(chat.id);
  }
  pendingDialogAction = null;
});
document.querySelector('#voice-input').addEventListener('click', initVoiceInput);
document.querySelector('#open-settings').addEventListener('click', () => settingsDialog.showModal());
document.querySelector('#open-settings-top').addEventListener('click', () => settingsDialog.showModal());
document.querySelector('#open-about').addEventListener('click', () => aboutDialog.showModal());
document.querySelector('#settings-about').addEventListener('click', () => {
  settingsDialog.close();
  aboutDialog.showModal();
});
document.querySelector('#theme-select').addEventListener('change', (event) => {
  settings.theme = event.target.value;
  saveSettings();
  applyTheme();
});
document.querySelector('#speech-toggle').addEventListener('change', updateVoiceSetting);
document.querySelector('#voice-output').addEventListener('click', () => {
  const checkbox = document.querySelector('#speech-toggle');
  if (!checkbox.checked && !('speechSynthesis' in window)) {
    showToast('Speech synthesis is not supported by this browser.');
    return;
  }
  checkbox.checked = !checkbox.checked;
  updateVoiceSetting();
  syncVoiceButton();
});
window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);
window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
  if (settings.theme === 'system') applyTheme();
});
document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (chatLayout.classList.contains('hidden')) openChat();
    else createConversation();
  }
  if (event.key === 'Escape') sidebar.classList.remove('open');
});

applyTheme();
document.querySelector('#theme-select').value = settings.theme;
document.querySelector('#speech-toggle').checked = settings.speakReplies;
syncVoiceButton();
renderHistory();
updateNetworkStatus();
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      showToast('Offline installation is unavailable in this browser. Use HTTPS or localhost.');
    });
  });
}
