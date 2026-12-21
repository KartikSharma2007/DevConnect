import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchNotifications } from '../store/slices/notificationSlice';
import { fetchConversations } from '../store/slices/chatSlice';
import { addToast } from '../components/Toast';

const NotificationWebSocketContext = createContext(null);

/**
 * Provider for the notification WebSocket connection.
 * Ensures only one WebSocket connection is created per session.
 */
export const NotificationWebSocketProvider = ({ children }) => {
  const dispatch = useDispatch();
  const { isAuthenticated, token } = useSelector((state) => state.auth);
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 10;
  const baseReconnectDelay = 1000;
  const [isConnected, setIsConnected] = useState(false);

  const connect = useCallback(() => {
    if (!isAuthenticated || !token) return;

    // Use relative URL - Vite proxies /ws to backend
    const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/notifications/`;

    try {
      wsRef.current = new WebSocket(wsUrl);

      wsRef.current.onopen = () => {
        console.log('[NotificationWS] Connected');
        reconnectAttempts.current = 0;
        setIsConnected(true);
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
        setIsConnected(false);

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
      wsRef.current.close(1000, 'Provider unmounted');
      wsRef.current = null;
    }
    reconnectAttempts.current = 0;
    setIsConnected(false);
  }, []);

  // Connect/disconnect based on auth state
  useEffect(() => {
    if (isAuthenticated && token) {
      connect();
    } else {
      disconnect();
    }

    return () => {
      disconnect();
    };
  }, [isAuthenticated, token, connect, disconnect]);

  return (
    <NotificationWebSocketContext.Provider value={{ isConnected }}>
      {children}
    </NotificationWebSocketContext.Provider>
  );
};

/**
 * Hook to access the notification WebSocket connection status.
 */
export const useNotificationWebSocketContext = () => {
  const context = useContext(NotificationWebSocketContext);
  if (!context) {
    throw new Error('useNotificationWebSocketContext must be used within a NotificationWebSocketProvider');
  }
  return context;
};

export default NotificationWebSocketContext;