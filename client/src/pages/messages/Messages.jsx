import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useMatch, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, Plus, MessageSquare } from 'lucide-react';
import { fetchConversations } from '../../store/slices/chatSlice';
import { useChatWebSocket } from '../../hooks/useNotificationWebSocket';
import { setMessageUnreadCount } from '../../store/slices/notificationSlice';
import Conversation, { ChatBackdrop } from './Conversation';

const fullName = (u) =>
  [u?.first_name, u?.last_name].filter(Boolean).join(' ') || u?.username || 'User';

const avatarFor = (p) =>
  p?.avatar ||
  `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName(p?.user))}&background=6366f1&color=fff&size=128`;

// The list API returns `last_message`; a freshly-created conversation returns full `messages`.
// Support both so the preview is always right.
const getLastMessage = (conversation) => {
  if (conversation.last_message) {
    return {
      content: conversation.last_message.content,
      timestamp: conversation.last_message.timestamp,
      senderId: conversation.last_message.sender_id,
    };
  }
  const msgs = conversation.messages;
  if (msgs && msgs.length > 0) {
    const m = msgs[msgs.length - 1];
    return { content: m.content, timestamp: m.timestamp, senderId: m.sender?.id };
  }
  return null;
};

const formatListTime = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const diffDays = Math.floor((now - d) / 86400000);
  if (diffDays < 7) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
};

const Messages = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const match = useMatch('/messages/:conversationId');
  const activeId = match?.params?.conversationId ? Number(match.params.conversationId) : null;

  const { conversations, conversation: openConversation } = useSelector((state) => state.chat);
  const { user } = useSelector((state) => state.auth);
  const [search, setSearch] = useState('');

  // Initialize chat WebSocket for real-time updates
  useChatWebSocket();

  // Reset message unread count when Messages page opens
  useEffect(() => {
    dispatch(setMessageUnreadCount(0));
  }, [dispatch]);

  // Load the list and keep it fresh (fallback polling)
  useEffect(() => {
    dispatch(fetchConversations());
    const interval = setInterval(() => dispatch(fetchConversations()), 30000); // Reduced to 30s since WebSocket handles real-time
    return () => clearInterval(interval);
  }, [dispatch]);

  const filtered = useMemo(() => {
    let list = Array.isArray(conversations) ? conversations : [];
    // A chat you just opened (no messages yet) should still appear in the list
    if (activeId && !list.some((c) => c.id === activeId) && openConversation?.id === activeId) {
      list = [openConversation, ...list];
    }
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((c) => {
      const other = (c.participants || []).find((p) => p.user?.id !== user?.id);
      const last = getLastMessage(c);
      return (
        fullName(other?.user).toLowerCase().includes(q) ||
        (other?.user?.username || '').toLowerCase().includes(q) ||
        (last?.content || '').toLowerCase().includes(q)
      );
    });
  }, [conversations, openConversation, activeId, search, user]);

  return (
    <div className="relative flex h-full min-h-[480px] overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-lg2">
      {/* Conversation list */}
      <aside
        className={`${
          activeId ? 'hidden lg:flex' : 'flex'
        } w-full shrink-0 flex-col border-r border-slate-200/70 bg-white lg:w-[380px]`}
      >
        <div className="relative shrink-0 overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900 to-[#06424b] px-5 pb-5 pt-6 text-white">
          <div
            aria-hidden
            className="absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_85%)]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.07) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />
          <div className="orb -left-8 -top-12 h-36 w-36 bg-brand" />
          <div className="orb -bottom-16 right-0 h-40 w-40 bg-indigo-500" style={{ animationDelay: '-5s' }} />

          <div className="relative z-10 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">Messages</h1>
              <p className="text-xs text-slate-300">
                {filtered.length} conversation{filtered.length === 1 ? '' : 's'}
              </p>
            </div>
            <Link
              to="/developers"
              title="Find developers to message"
              aria-label="Find developers to message"
              className="btn-3d flex h-11 w-11 items-center justify-center rounded-full"
            >
              <Plus size={20} />
            </Link>
          </div>

          <div className="relative z-10 mt-5">
            <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations..."
              className="w-full rounded-full border border-white/15 bg-white/10 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-400 backdrop-blur-md transition focus:border-cyan-300/60 focus:bg-white/15 focus:outline-none focus:ring-4 focus:ring-cyan-400/20"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-3">
          {filtered.length > 0 ? (
            filtered.map((conversation) => (
              <ConversationRow
                key={conversation.id}
                conversation={conversation}
                currentUser={user}
                active={conversation.id === activeId}
                onClick={() => navigate(`/messages/${conversation.id}`)}
              />
            ))
          ) : (
            <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
              <h3 className="font-semibold text-slate-700">
                {search ? 'No matches' : 'No conversations yet'}
              </h3>
              <p className="text-sm text-slate-400">
                {search ? 'Try a different name' : 'Find a developer and say hi'}
              </p>
              {!search && (
                <Link to="/developers" className="btn-3d mt-1 rounded-full px-5 py-2 text-sm font-semibold">
                  Find developers
                </Link>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Chat pane */}
      <section className={`${activeId ? 'flex' : 'hidden lg:flex'} relative min-w-0 flex-1`}>
        {activeId ? (
          <Conversation
            key={activeId}
            conversationId={activeId}
            onBack={() => navigate('/messages')}
          />
        ) : (
          <div className="relative flex flex-1 items-center justify-center overflow-hidden">
            <ChatBackdrop />
            <div className="relative z-10 flex flex-col items-center gap-2 px-6 text-center">
              <div className="cube-scene mb-12">
                <div className="cube cube-light" style={{ '--s': '88px' }}>
                  {['Hi', '</>', '💬', '{ }', '✨', 'DC'].map((t) => (
                    <div key={t} className="cube-face">{t}</div>
                  ))}
                </div>
              </div>
              <MessageSquare size={22} className="text-brand/60" />
              <h3 className="text-lg font-semibold text-slate-700">Select a conversation to start chatting</h3>
              <p className="max-w-sm text-sm text-slate-400">
                Pick someone from the list, or find a developer and send the first message.
              </p>
              <Link to="/developers" className="btn-solid mt-3 rounded-full px-6 py-2.5 text-sm font-semibold">
                Find developers
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

const ConversationRow = ({ conversation, currentUser, active, onClick }) => {
  const other = (conversation.participants || []).find((p) => p.user?.id !== currentUser?.id);
  const last = getLastMessage(conversation);
  const unread = conversation.unread_count || 0;
  const mine = last && last.senderId === currentUser?.id;
  const typingIds = useSelector((state) => state.chat.typingUsers[conversation.id]);
  const typing = Boolean(other?.user?.id && typingIds?.includes(other.user.id));

  return (
    <motion.button
      layout="position"
      type="button"
      onClick={onClick}
      whileHover={{ x: 3 }}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      className={`group relative flex w-full items-center gap-3 rounded-2xl px-3.5 py-3.5 text-left transition-colors ${
        active ? 'bg-gradient-to-r from-brand-light to-indigo-50/60' : 'hover:bg-slate-50'
      }`}
    >
      {active && (
        <span className="absolute left-0 top-1/2 h-7 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-brand to-indigo-500" />
      )}

      <div className={`avatar-ring shrink-0 ${active ? 'is-active' : ''}`}>
        <img src={avatarFor(other)} alt="" className="h-12 w-12 rounded-full object-cover" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h4 className={`truncate text-sm ${unread > 0 ? 'font-extrabold' : 'font-semibold'} text-slate-900`}>
            {fullName(other?.user)}
          </h4>
          <div className="flex items-center gap-1.5 shrink-0">
            <time className={`text-[0.7rem] ${unread > 0 ? 'font-semibold text-brand' : 'text-slate-400'}`}>
              {formatListTime(last?.timestamp)}
            </time>
            {unread > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-pink-500 px-1.5 text-[0.65rem] font-bold text-white ring-2 ring-white">
                {unread}
              </span>
            )}
          </div>
        </div>
        {typing ? (
          <p className="truncate text-sm font-semibold text-brand">typing...</p>
        ) : last ? (
          <p className={`truncate text-sm ${unread > 0 ? 'font-medium text-slate-700' : 'text-slate-500'}`}>
            {mine ? <span className="text-slate-400">You: </span> : null}
            {last.content}
          </p>
        ) : (
          <p className="truncate text-sm italic text-slate-400">No messages yet</p>
        )}
      </div>
    </motion.button>
  );
};

export default Messages;