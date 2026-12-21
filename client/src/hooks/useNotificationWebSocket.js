import { useEffect, useRef, useCallback } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { fetchNotifications } from '../store/slices/notificationSlice';
import { fetchConversations, addMessage, removeMessage, setTyping, updateConversationLastMessage } from '../store/slices/chatSlice';
import { addToast } from '../components/Toast';
import { buildWsUrl } from '../utils/ws';

/**
 * Hook to connect to the notification WebSocket for real-time updates.
 * Automatically reconnects on disconnect and updates unread count.
 */
export const useNotificationWebSocket = () => {
  const dispatch = useDispatch();
  const { isAuthenticated, token } = useSelector((state) => state.auth);
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 10;
  const baseReconnectDelay = 1000; // 1 second

  const connect = useCallback(() => {
    if (!isAuthenticated || !token) return;

    const wsUrl = buildWsUrl('/ws/notifications/', token);

    try {
      wsRef.current = new WebSocket(wsUrl);

      wsRef.current.onopen = () => {
        console.log('[NotificationWS] Connected');
        reconnectAttempts.current = 0;
      };

      wsRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.type === 'notification') {
            const notification = data.notification;
            if (notification.verb === 'new_message') return;
            if (notification.verb === 'connection_request' || notification.verb === 'connection_accepted') {
              window.dispatchEvent(new CustomEvent('connection-state-changed', { detail: notification }));
            }
            // New notification received - add to store and increment unread count
            dispatch(fetchNotifications());
            // Also dispatch a custom action to update unread count immediately
            dispatch({ type: 'notification/incrementUnreadCount' });
            // Chat notifications are represented only by the Messages-tab unread dot.
            addToast(notification);
          } else if (data.type === 'unread_count') {
            // Unread count update from server
            dispatch({ type: 'notification/setUnreadCount', payload: data.count });
          }
        } catch (err) {
          console.error('[NotificationWS] Failed to parse message:', err);
        }
      };

      wsRef.current.onclose = (event) => {
        console.log('[NotificationWS] Disconnected:', event.code, event.reason);

        // Attempt reconnection with exponential backoff
        if (reconnectAttempts.current < maxReconnectAttempts) {
          const delay = Math.min(
            baseReconnectDelay * Math.pow(2, reconnectAttempts.current),
            30000 // Max 30 seconds
          );
          reconnectAttempts.current += 1;
          console.log(`[NotificationWS] Reconnecting in ${delay}ms (attempt ${reconnectAttempts.current})`);
          reconnectTimeoutRef.current = setTimeout(connect, delay);
        } else {
          console.error('[NotificationWS] Max reconnect attempts reached');
        }
      };

      wsRef.current.onerror = (error) => {
        console.error('[NotificationWS] Error:', error);
      };
    } catch (err) {
      console.error('[NotificationWS] Failed to create WebSocket:', err);
    }
  }, [dispatch, isAuthenticated, token]);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    if (wsRef.current) {
      // Detach handlers first so an intentional close never triggers a reconnect
      wsRef.current.onclose = null;
      wsRef.current.onerror = null;
      wsRef.current.close(1000, 'Component unmounted');
      wsRef.current = null;
    }
    reconnectAttempts.current = 0;
  }, []);

  // Connect/disconnect based on auth state
  useEffect(() => {
    if (isAuthenticated && token) {
      connect();
      dispatch(fetchConversations()).then((result) => {
        if (fetchConversations.fulfilled.match(result)) {
          const conversations = result.payload.results || result.payload;
          const unread = conversations.reduce((sum, conversation) => sum + (conversation.unread_count || 0), 0);
          dispatch({ type: 'notification/setMessageUnreadCount', payload: unread });
        }
      });
    } else {
      disconnect();
    }

    return () => {
      disconnect();
    };
  }, [isAuthenticated, token, connect, disconnect]);

  // Expose methods for manual control
  return {
    connect,
    disconnect,
    isConnected: wsRef.current?.readyState === WebSocket.OPEN,
  };
};

// The currently open chat socket, so any component can send events (typing, etc.)
let chatSocket = null;
export const sendChatEvent = (payload) => {
  if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
    chatSocket.send(JSON.stringify(payload));
    return true;
  }
  return false;
};

/**
 * Hook to listen for real-time chat events via WebSocket.
 * Keeps the chat slice in sync (new messages, deletions, typing, read receipts).
 */
export const useChatWebSocket = () => {
  const dispatch = useDispatch();
  const store = useStore();
  const { isAuthenticated, token, user } = useSelector((state) => state.auth);
  const userIdRef = useRef(user?.id);
  const typingTimers = useRef({}); // `${conversationId}:${userId}` -> timeout id
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 10;
  const baseReconnectDelay = 1000;

  useEffect(() => {
    userIdRef.current = user?.id;
  }, [user?.id]);

  const connect = useCallback(() => {
    if (!isAuthenticated || !token) return;

    try {
      const ws = new WebSocket(buildWsUrl('/ws/chat/', token));
      wsRef.current = ws;
      chatSocket = ws;

      ws.onopen = () => {
        console.log('[ChatWS] Connected');
        reconnectAttempts.current = 0;
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const openId = store.getState().chat.conversation?.id;

          if (data.type === 'message') {
            const msg = data.message;
            const fromMe = msg.sender_id === userIdRef.current;
            if (!fromMe) {
              // They sent the message, so they are no longer typing
              clearTimeout(typingTimers.current[`${msg.conversation_id}:${msg.sender_id}`]);
              dispatch(setTyping({ conversationId: msg.conversation_id, userId: msg.sender_id, isTyping: false }));
            }
            // Only the open conversation keeps its messages in the store
            if (msg.conversation_id === openId) {
              dispatch(addMessage(msg));
            }
            dispatch(updateConversationLastMessage(msg));
            if (!fromMe) {
              if (msg.conversation_id !== openId) {
                dispatch(fetchConversations()).then((result) => {
                  if (fetchConversations.fulfilled.match(result)) {
                    const conversations = result.payload.results || result.payload;
                    const unread = conversations.reduce((sum, conversation) => sum + (conversation.unread_count || 0), 0);
                    dispatch({ type: 'notification/setMessageUnreadCount', payload: unread });
                  }
                });
              } else {
                dispatch(fetchConversations());
              }
            }
          } else if (data.type === 'message_deleted') {
            dispatch(removeMessage({ conversationId: data.conversation_id, messageId: data.message_id }));
            dispatch(fetchConversations());
          } else if (data.type === 'typing_start' || data.type === 'typing_stop') {
            const key = `${data.conversation_id}:${data.user_id}`;
            const isTyping = data.type === 'typing_start';
            clearTimeout(typingTimers.current[key]);
            dispatch(setTyping({ conversationId: data.conversation_id, userId: data.user_id, isTyping }));
            if (isTyping) {
              // Safety net: if their "stop" never arrives (closed tab, lost connection), clear it
              typingTimers.current[key] = setTimeout(() => {
                dispatch(setTyping({ conversationId: data.conversation_id, userId: data.user_id, isTyping: false }));
              }, 6000);
            }
          }
        } catch (err) {
          console.error('[ChatWS] Failed to handle message:', err);
        }
      };

      ws.onclose = (event) => {
        if (wsRef.current === ws) wsRef.current = null;
        if (chatSocket === ws) chatSocket = null;
        console.log('[ChatWS] Disconnected:', event.code, event.reason);
        if (reconnectAttempts.current < maxReconnectAttempts) {
          const delay = Math.min(baseReconnectDelay * Math.pow(2, reconnectAttempts.current), 30000);
          reconnectAttempts.current += 1;
          console.log(`[ChatWS] Reconnecting in ${delay}ms (attempt ${reconnectAttempts.current})`);
          reconnectTimeoutRef.current = setTimeout(connect, delay);
        }
      };

      ws.onerror = (error) => {
        console.error('[ChatWS] Error:', error);
      };
    } catch (err) {
      console.error('[ChatWS] Failed to create WebSocket:', err);
    }
  }, [dispatch, store, isAuthenticated, token]);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    if (wsRef.current) {
      // Detach handlers first so an intentional close never schedules a reconnect
      wsRef.current.onclose = null;
      wsRef.current.onerror = null;
      if (chatSocket === wsRef.current) chatSocket = null;
      wsRef.current.close(1000, 'Component unmounted');
      wsRef.current = null;
    }
    reconnectAttempts.current = 0;
  }, []);

  useEffect(() => {
    if (isAuthenticated && token) {
      connect();
    } else {
      disconnect();
    }
    return () => {
      Object.values(typingTimers.current).forEach(clearTimeout);
      typingTimers.current = {};
      disconnect();
    };
  }, [isAuthenticated, token, connect, disconnect]);

  return {
    connect,
    disconnect,
    isConnected: wsRef.current?.readyState === WebSocket.OPEN,
  };
};