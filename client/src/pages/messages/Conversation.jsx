import { useState, useEffect, useRef, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { ArrowLeft, Send, Check, CheckCheck, Smile, X, Copy, Trash2 } from 'lucide-react';
import {
  fetchMessages,
  fetchConversationById,
  sendMessage,
  markMessageAsRead,
  deleteMessage,
  fetchConversations,
} from '../../store/slices/chatSlice.js';
import { addToast } from '../../components/Toast';
import { sendChatEvent } from '../../hooks/useNotificationWebSocket';

const fullName = (u) =>
  [u?.first_name, u?.last_name].filter(Boolean).join(' ') || u?.username || 'User';

const avatarFor = (p) =>
  p?.avatar ||
  `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName(p?.user))}&background=6366f1&color=fff&size=96`;

const formatTime = (ts) =>
  new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

// Check if message is a single emoji (WhatsApp-style large emoji)
const isSingleEmoji = (text) => {
  if (!text) return false;
  const trimmed = text.trim();
  // Match single emoji (including skin tone modifiers, ZWJ sequences, etc.)
  const emojiRegex = /^[\p{Emoji_Presentation}\p{Extended_Pictographic}][️⃣\u{1F3FB}-\u{1F3FF}\u{200D}\p{Emoji_Presentation}\p{Extended_Pictographic}]*$/u;
  return emojiRegex.test(trimmed);
};

const dayLabel = (ts) => {
  const d = new Date(ts);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
};

/* Decorative background for the chat area (used by Conversation + empty state) */
export const ChatBackdrop = () => (
  <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
    <div className="absolute inset-0 bg-gradient-to-br from-[#f3fbfc] via-white to-[#f1f0ff]" />
    <div className="dot-pattern absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_85%)]" />
    <div className="orb -right-10 -top-16 h-56 w-56 bg-cyan-300/60" />
    <div className="orb -bottom-20 -left-10 h-64 w-64 bg-indigo-300/50" style={{ animationDelay: '-5s' }} />
    <div className="orb right-1/4 bottom-1/4 h-32 w-32 bg-brand/25" style={{ animationDelay: '-8s' }} />
  </div>
);

const Conversation = ({ conversationId: idProp, onBack }) => {
  const dispatch = useDispatch();
  const conversationId = Number(idProp);
  const { messages, conversation, error, typingUsers } = useSelector((state) => state.chat);
  const { user } = useSelector((state) => state.auth);

  const [messageContent, setMessageContent] = useState('');
  const [sending, setSending] = useState(false);
  const [ready, setReady] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [contextMenu, setContextMenu] = useState({ visible: false, messageId: null, anchorRef: null });
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);
  const markedRef = useRef(new Set());
  const firstScrollRef = useRef(true);
  const typingActiveRef = useRef(false);
  const typingStopTimerRef = useRef(null);
  const typingLastSentRef = useRef(0);

  // --- "typing..." events sent to the other person (WhatsApp style) ---
  const stopTypingNow = () => {
    clearTimeout(typingStopTimerRef.current);
    typingStopTimerRef.current = null;
    if (typingActiveRef.current) {
      sendChatEvent({ type: 'typing_stop', conversation_id: conversationId });
      typingActiveRef.current = false;
    }
  };

  const notifyTyping = () => {
    const now = Date.now();
    // Send on the first keystroke, then re-send every ~2.5s so the other side keeps showing "typing"
    if (!typingActiveRef.current || now - typingLastSentRef.current > 2500) {
      sendChatEvent({ type: 'typing_start', conversation_id: conversationId });
      typingActiveRef.current = true;
      typingLastSentRef.current = now;
    }
    clearTimeout(typingStopTimerRef.current);
    typingStopTimerRef.current = setTimeout(stopTypingNow, 3000); // pause in typing -> stop
  };

  const handleComposerChange = (value) => {
    setMessageContent(value);
    if (value.trim()) notifyTyping();
    else stopTypingNow();
  };

  // Leaving the chat (or switching conversation) must clear our typing state
  useEffect(() => {
    return () => {
      clearTimeout(typingStopTimerRef.current);
      if (typingActiveRef.current) {
        sendChatEvent({ type: 'typing_stop', conversation_id: conversationId });
        typingActiveRef.current = false;
      }
    };
  }, [conversationId]);
  const emojiPickerRef = useRef(null);
  const emojiButtonRef = useRef(null);

  // Close context menu on click outside or scroll.
  // Clicks *inside* the menu must not close it on mousedown, otherwise the menu
  // unmounts before the button's click fires and Copy / Delete do nothing.
  useEffect(() => {
    const closeMenu = () => setContextMenu({ visible: false, messageId: null, anchorRef: null });
    const handleMouseDown = (e) => {
      if (e.target.closest?.('[data-chat-context-menu]')) return;
      closeMenu();
    };
    const handleScroll = (e) => {
      if (e.target?.closest?.('[data-chat-context-menu]')) return;
      closeMenu();
    };
    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, []);

  const handleContextMenu = (e, messageId) => {
    e.preventDefault();
    const target = e.currentTarget;
    setContextMenu({ visible: true, messageId, anchorRef: target });
  };

  const handleCopyMessage = async (content) => {
    setContextMenu({ visible: false, messageId: null, anchorRef: null });
    const fallbackCopy = () => {
      const textarea = document.createElement('textarea');
      textarea.value = content;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    };
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(content);
      } else if (!fallbackCopy()) {
        throw new Error('copy failed');
      }
      addToast({ verb: 'system', description: 'Message copied' });
    } catch {
      if (fallbackCopy()) {
        addToast({ verb: 'system', description: 'Message copied' });
      } else {
        addToast({ verb: 'system', description: 'Could not copy message' });
      }
    }
  };

  const handleDeleteMessage = async (messageId) => {
    setContextMenu({ visible: false, messageId: null, anchorRef: null });
    const message = (messages || []).find((m) => m.id === messageId);
    if (!message || message.sender?.id !== user?.id) return;

    const result = await dispatch(deleteMessage({ conversationId, messageId }));
    if (deleteMessage.fulfilled.match(result)) {
      dispatch(fetchConversations()); // refresh last-message preview in the list
      addToast({ verb: 'system', description: 'Message deleted' });
    } else {
      const detail = result.payload?.error || result.payload?.detail;
      addToast({ verb: 'system', description: detail || 'Failed to delete message' });
    }
  };

  // Memoize emoji list to prevent re-creation on every render
  const emojiList = useMemo(() => [
    '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇',
    '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚',
    '😋', '😛', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🤩', '🥳',
    '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '☹️', '😣', '😖',
    '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬', '🤯',
    '😳', '🥵', '🥶', '😱', '😨', '😰', '😥', '😓', '🤗', '🤔',
    '🤭', '🤫', '🤥', '😶', '😐', '😑', '😬', '🙄', '😯', '😦',
    '😧', '😮', '😲', '😴', '🤤', '😪', '😵', '🤐', '🥴', '🤢',
    '🤮', '🤧', '😷', '🤒', '🤕', '🤑', '🤠', '😈', '👿', '👹',
    '👺', '🤡', '💩', '👻', '💀', '☠️', '👽', '👾', '🤖', '🎃',
    '😺', '😸', '😹', '😻', '😼', '😽', '🙀', '😿', '😾', '🙌',
    '👏', '👍', '👎', '👊', '✊', '🤛', '🤜', '🤞', '✌️', '🤟',
    '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '👋', '🤚', '🖐️',
    '✋', '🖖', '👌', '🤌', '🤏', '✍️', '🙏', '💅', '🤳', '💪',
    '🦾', '🦿', '🦵', '🦶', '👂', '🦻', '👃', '🧠', '🫀', '🫁',
    '🦷', '🦴', '👀', '👁️', '👅', '👄', '🫦', '💋', '🩸', '💊',
    '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔',
    '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️',
    '✝️', '☪️', '🕉️', '☸️', '✡️', '🔯', '🕎', '☯️', '☦️', '🛐',
    '⛎', '♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐',
    '♑', '♒', '♓', '⛵', '✈️', '🚀', '🛸', '🚁', '🛩️', '💺',
    '🛰️', '🌍', '🌎', '🌏', '🌐', '🗺️', '🗾', '🧭', '🏔️', '⛰️',
    '🌋', '🗻', '🏕️', '🏖️', '🏜️', '🏝️', '🏞️', '🏟️', '🏛️', '🏗️',
    '🧱', '🪨', '🪵', '🛖', '🏠', '🏡', '🏘️', '🏚️', '🏗️', '🏭',
    '🏢', '🏬', '🏣', '🏤', '🏥', '🏦', '🏨', '🏩', '🏪', '🏫',
    '🏰', '🏯', '🏰', '⛪', '🕌', '🛕', '🕍', '⛩️', '🕋', '⛲',
    '⛱️', '🏖️', '🏝️', '🏜️', '🌋', '🗻', '🏔️', '⛰️', '🏕️', '🏝️'
  ], []);

  // Click outside to close emoji picker
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target)) {
        if (emojiButtonRef.current && !emojiButtonRef.current.contains(event.target)) {
          setShowEmojiPicker(false);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Check if other user is typing
  const otherUserId = conversation?.participants?.find(p => p.user?.id !== user?.id)?.user?.id;
  const isOtherTyping = otherUserId && typingUsers[conversationId]?.includes(otherUserId);

  // Load this conversation once, then poll for new messages
  useEffect(() => {
    dispatch(fetchConversationById(conversationId));
    dispatch(fetchMessages(conversationId)).then(() => setReady(true));

    const interval = setInterval(() => {
      dispatch(fetchMessages(conversationId));
    }, 4000);
    return () => clearInterval(interval);
  }, [dispatch, conversationId]);

  // Mark incoming messages as read (once each)
  useEffect(() => {
    if (!ready || !user) return;
    (messages || []).forEach((m) => {
      if (m.sender?.id !== user.id && !m.is_read && !markedRef.current.has(m.id)) {
        markedRef.current.add(m.id);
        dispatch(markMessageAsRead(m.id));
      }
    });
  }, [messages, ready, user, dispatch]);

  // Scroll to the newest message (only when a message is added, so polling doesn't yank the scroll position)
  const messageCount = messages?.length || 0;
  useEffect(() => {
    if (!ready) return;
    bottomRef.current?.scrollIntoView({ behavior: firstScrollRef.current ? 'auto' : 'smooth' });
    firstScrollRef.current = false;
  }, [messageCount, ready]);

  // Scroll the typing bubble into view when it appears
  useEffect(() => {
    if (ready && isOtherTyping) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOtherTyping, ready]);

  // Auto-grow textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [messageContent]);

  const handleSendMessage = async (e) => {
    e?.preventDefault();
    const content = messageContent.trim();
    if (!content || sending) return;

    stopTypingNow();
    setSending(true);
    const result = await dispatch(sendMessage({ conversationId, content }));
    setSending(false);

    if (sendMessage.fulfilled.match(result)) {
      setMessageContent('');
      textareaRef.current?.focus();
    }
  };

  // Enter sends, Shift+Enter adds a new line
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage(e);
    }
  };

  const isCurrent = conversation && conversation.id === conversationId;
  const other = isCurrent
    ? (conversation.participants || []).find((p) => p.user?.id !== user?.id)
    : null;

  const list = ready ? messages || [] : [];

  return (
    <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
      <ChatBackdrop />

      {/* Header */}
      <div className="relative z-10 flex items-center gap-3 border-b border-slate-200/70 bg-white/70 px-4 py-4 backdrop-blur-xl sm:px-8">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to conversations"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 lg:hidden"
          >
            <ArrowLeft size={18} />
          </button>
        )}
        {other ? (
          <Link to={`/developers/${other.user?.username}`} className="group flex min-w-0 items-center gap-3">
            <div className="avatar-ring is-active shrink-0">
              <img src={avatarFor(other)} alt="" className="h-12 w-12 rounded-full object-cover" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-900 transition-colors group-hover:text-brand">
                {fullName(other.user)}
              </h2>
              <p className="truncate text-xs text-slate-400">
                @{other.user?.username}
                {other.role ? ` · ${other.role}` : ''}
              </p>
            </div>
          </Link>
        ) : (
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 animate-pulse rounded-full bg-slate-200" />
            <div className="space-y-1.5">
              <div className="h-3 w-28 animate-pulse rounded bg-slate-200" />
              <div className="h-2.5 w-16 animate-pulse rounded bg-slate-100" />
            </div>
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-6 [perspective:1000px] sm:px-8">
        {!ready ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">Loading messages...</div>
        ) : list.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="cube-scene mb-10">
              <div className="cube cube-light" style={{ '--s': '56px' }}>
                {['Hi', '👋', 'Hey', '✨', '💬', 'Yo'].map((t) => (
                  <div key={t} className="cube-face">{t}</div>
                ))}
              </div>
            </div>
            <h3 className="font-semibold text-slate-700">Say hello{other ? ` to ${other.user?.first_name || other.user?.username}` : ''}</h3>
            <p className="mt-1 text-sm text-slate-400">Your messages will show up here</p>
          </div>
        ) : (
          <div className="mx-auto flex max-w-5xl flex-col gap-1.5">
            {list.map((message, i) => {
              const prev = list[i - 1];
              const next = list[i + 1];
              const mine = message.sender?.id === user?.id;
              const newDay = !prev || new Date(prev.timestamp).toDateString() !== new Date(message.timestamp).toDateString();
              const groupedWithPrev = prev && !newDay && prev.sender?.id === message.sender?.id;
              const lastInGroup = !next || next.sender?.id !== message.sender?.id;

              return (
                <div key={message.id}>
                  {newDay && (
                    <div className="my-4 flex justify-center">
                      <span className="rounded-full bg-white/80 px-3 py-1 text-[0.7rem] font-semibold uppercase tracking-wide text-slate-400 shadow-sm backdrop-blur">
                        {dayLabel(message.timestamp)}
                      </span>
                    </div>
                  )}
                  <MessageBubble
                    message={message}
                    mine={mine}
                    tight={groupedWithPrev}
                    showTail={lastInGroup}
                    onContextMenu={handleContextMenu}
                    onCopy={handleCopyMessage}
                    onDelete={handleDeleteMessage}
                  />
                </div>
              );
            })}
          </div>
        )}
        {ready && isOtherTyping && (
          <div className="mx-auto mt-2 flex max-w-5xl justify-start" aria-live="polite" aria-label="typing">
            <div className="bubble-in from-them flex items-center gap-1.5 rounded-[18px] rounded-bl-[5px] border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm">
              {[0, 0.18, 0.36].map((d) => (
                <span
                  key={d}
                  className="h-2 w-2 animate-bounce rounded-full bg-slate-400"
                  style={{ animationDelay: `${d}s`, animationDuration: '1.1s' }}
                />
              ))}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="relative z-10 border-t border-red-100 bg-red-50/90 px-5 py-2 text-sm text-red-600">
          Message could not be sent. Please try again.
        </div>
      )}

      {/* Composer */}
      <form onSubmit={handleSendMessage} className="chat-composer relative z-10 border-t border-slate-200/70 bg-white/70 p-3 backdrop-blur-xl sm:px-8 sm:py-4">
        <div className="chat-composer-inner relative mx-auto flex max-w-5xl items-end gap-3">
          <div className="chat-composer-controls relative flex min-w-0 flex-1 items-end gap-2">
            <div className="chat-composer-field-wrapper relative min-w-0 flex-1">
              <div className="chat-composer-field flex items-end gap-2 rounded-3xl border border-slate-200 bg-white px-4 py-1.5 shadow-sm transition-all focus-within:border-brand focus-within:shadow-[0_0_0_4px_rgba(8,166,184,0.12)]">
                <button
                  ref={emojiButtonRef}
                  type="button"
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  aria-label="Open emoji picker"
                  className="chat-emoji-toggle mb-2.5 shrink-0 p-1 text-slate-400 hover:text-brand transition-colors rounded-lg hover:bg-slate-100"
                >
                  <Smile size={22} />
                </button>
                <textarea
                  ref={textareaRef}
                  id="message-input"
                  placeholder="Type a message..."
                  value={messageContent}
                  onChange={(e) => handleComposerChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  className="chat-message-input max-h-32 min-h-[40px] min-w-0 flex-1 resize-none bg-transparent py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none pr-4"
                />
              </div>

              {/* Emoji Picker - CSS animated for performance */}
              {showEmojiPicker && (
                <div
                  className="emoji-picker absolute bottom-full left-4 right-4 mb-2 rounded-2xl border border-slate-200 bg-white shadow-lg2 overflow-hidden"
                  ref={emojiPickerRef}
                  role="dialog"
                  aria-label="Emoji picker"
                >
                  {/* Header with close button */}
                  <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100 bg-slate-50">
                    <span className="text-xs font-medium text-slate-500">Emojis</span>
                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker(false)}
                      aria-label="Close emoji picker"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1 max-h-56 p-3 overflow-y-auto" role="listbox" aria-label="Emoji picker">
                    {emojiList.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          handleComposerChange(messageContent + emoji);
                          textareaRef.current?.focus();
                          // WhatsApp-like: keep picker open after selecting emoji
                          // User can click outside or press close button to dismiss
                        }}
                        role="option"
                        className="flex h-9 w-9 items-center justify-center text-xl rounded-lg hover:bg-slate-100 active:bg-slate-200 transition-colors"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={sending || !messageContent.trim()}
              aria-label="Send message"
              className="chat-send-button flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-white transition-all duration-200 hover:bg-brand-dark hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <Send size={18} className="-ml-0.5 mt-0.5" />
            </button>
          </div>
        </div>
      </form>
      {/* Context Menu */}
      {contextMenu.visible && contextMenu.messageId && contextMenu.anchorRef && (() => {
        const rect = contextMenu.anchorRef.getBoundingClientRect();
        const menuWidth = 150;
        const viewportWidth = window.innerWidth;
        const left = rect.right + menuWidth > viewportWidth
          ? rect.left - menuWidth - 8  // Show on left side for right-aligned messages
          : rect.right + 8;           // Show on right side for left-aligned messages
        const top = rect.top - 35;    // Center vertically
        const message = list.find(m => m.id === contextMenu.messageId);
        const isOwnMessage = message?.sender?.id === user?.id;
        return (
          <div
            data-chat-context-menu
            className="context-menu fixed z-50 rounded-lg border border-slate-200 bg-white shadow-lg2 min-w-[140px] overflow-hidden"
            style={{ left, top }}
            role="menu"
          >
            <button
              type="button"
              onClick={() => handleCopyMessage(message?.content || '')}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 transition-colors"
              role="menuitem"
            >
              <Copy size={14} /> Copy
            </button>
            {isOwnMessage && (
              <>
                <div className="border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => handleDeleteMessage(contextMenu.messageId)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                  role="menuitem"
                >
                  <Trash2 size={14} /> Delete
                </button>
              </>
            )}
          </div>
        );
      })()}
    </div>
  );
};

const MessageBubble = ({ message, mine, tight, showTail, onContextMenu, onCopy: _onCopy, onDelete: _onDelete }) => {
  const singleEmoji = isSingleEmoji(message.content);

  if (singleEmoji) {
    // WhatsApp-style large emoji without bubble - time/tick below emoji
    return (
      <div className={`flex ${mine ? 'justify-end' : 'justify-start'} ${tight ? '' : 'mt-2'}`}>
        <div
          onContextMenu={(e) => onContextMenu(e, message.id)}
          className={`bubble-in ${mine ? 'from-me' : 'from-them'} flex flex-col items-center min-w-[48px] max-w-[85%] sm:max-w-[70%] ${
            mine ? '' : ''
          }`}
        >
          <span className="text-[40px] leading-none select-none" aria-label={message.content}>
            {message.content}
          </span>
          <span className="inline-flex select-none items-center gap-1 text-[0.6rem] leading-none mt-1.5 text-slate-600">
            <time className={mine ? 'text-slate-500' : ''}>{formatTime(message.timestamp)}</time>
            {mine && (() => {
              const tickClass = singleEmoji
                ? (message.is_read ? 'text-green-600' : 'text-slate-500')
                : (message.is_read ? 'text-green-300' : 'text-white/75');
              return (
                <span className={tickClass}>
                  {message.is_read ? <CheckCheck size={11} /> : <Check size={11} />}
                </span>
              );
            })()}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'} ${tight ? '' : 'mt-2'}`}>
      <div
        onContextMenu={(e) => onContextMenu(e, message.id)}
        className={`bubble-in ${mine ? 'from-me' : 'from-them'} flow-root max-w-[85%] rounded-[18px] px-3.5 pb-1.5 pt-2 text-[15px] leading-snug shadow-sm sm:max-w-[70%] relative ${
          mine
            ? `bg-gradient-to-br from-[#19c6d9] via-brand to-brand-dark text-white ${showTail ? 'rounded-br-[5px]' : ''}`
            : `border border-slate-200/80 bg-white text-slate-800 ${showTail ? 'rounded-bl-[5px]' : ''}`
        }`}
      >
        <span className="whitespace-pre-wrap break-words">{message.content}</span>
        {/* time sits on the last line of the text, like WhatsApp / iMessage */}
        <span className="float-right ml-3 mt-2 inline-flex select-none items-center gap-1 text-[0.65rem] leading-none text-slate-600">
          <time className={mine ? 'text-slate-500' : ''}>{formatTime(message.timestamp)}</time>
          {mine && (() => {
            const tickClass = singleEmoji
              ? (message.is_read ? 'text-green-600' : 'text-slate-500')
              : (message.is_read ? 'text-green-300' : 'text-white/75');
            return (
              <span className={tickClass}>
                {message.is_read ? <CheckCheck size={13} /> : <Check size={13} />}
              </span>
            );
          })()}
        </span>
      </div>
    </div>
  );
};

export default Conversation;