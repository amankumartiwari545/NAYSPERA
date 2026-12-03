import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase, supabaseConfigWarning } from '../lib/supabase';

const PAGE_SIZE = 500;
const NEON_BLUE = '#00a8ff';

async function fetchNotifications(userId) {
  const notifications = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from('notifications')
      .select(
        'id, actor_id, type, message, is_read, created_at, actor:profiles!actor_id(id, username, full_name, avatar_url, is_verified)',
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) {
      throw error;
    }

    notifications.push(...data);
    if (data.length < PAGE_SIZE) {
      return notifications;
    }
    offset += PAGE_SIZE;
  }
}

function groupByActor(notifications) {
  const groups = new Map();

  notifications.forEach((notification) => {
    const key = notification.actor_id || notification.id;
    const group = groups.get(key);

    if (group) {
      if (!notification.is_read) {
        group.unreadCount += 1;
      }
    } else {
      groups.set(key, {
        id: key,
        actor: Array.isArray(notification.actor)
          ? notification.actor[0]
          : notification.actor,
        latest: notification,
        unreadCount: notification.is_read ? 0 : 1,
      });
    }
  });

  return Array.from(groups.values());
}

function getDisplayName(actor) {
  return actor?.full_name?.trim() || actor?.username?.trim() || 'NAYSPERA';
}

function getInitials(name) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  return initials || 'N';
}

function getPreview(notification) {
  if (notification.message?.trim()) {
    return notification.message.trim();
  }

  const type = notification.type?.trim() || 'notification';
  return type.charAt(0).toUpperCase() + type.slice(1);
}

function formatTimestamp(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return 'Yesterday';
  }

  const withinWeek = now.getTime() - date.getTime() < 7 * 24 * 60 * 60 * 1000;
  return withinWeek
    ? date.toLocaleDateString([], { weekday: 'short' })
    : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function Avatar({ actor, name }) {
  const [failedAvatarUrl, setFailedAvatarUrl] = useState('');
  const avatarUrl = actor?.avatar_url?.trim();
  const isPlaceholderUrl = avatarUrl?.split('?')[0] === 'https://supabase.co';
  const showImage = Boolean(avatarUrl) && !isPlaceholderUrl && avatarUrl !== failedAvatarUrl;

  return (
    <View style={styles.avatarRing}>
      {showImage ? (
        <Image
          accessibilityLabel={`${name}'s profile photo`}
          onError={() => setFailedAvatarUrl(avatarUrl)}
          resizeMode="cover"
          source={{ uri: avatarUrl }}
          style={styles.avatarImage}
        />
      ) : (
        <Text style={styles.avatarInitials}>{getInitials(name)}</Text>
      )}
    </View>
  );
}

function NotificationRow({ group }) {
  const name = getDisplayName(group.actor);
  const unread = group.unreadCount > 0;
  const count = group.unreadCount > 99 ? '99+' : String(group.unreadCount);

  return (
    <View style={[styles.card, unread && styles.unreadCard]}>
      <Avatar actor={group.actor} name={name} />
      <View style={styles.messageContent}>
        <View style={styles.nameLine}>
          <Text numberOfLines={1} style={styles.senderName}>
            {name}
          </Text>
          {group.actor?.is_verified ? (
            <View style={styles.verifiedBadge}>
              <Text style={styles.verifiedCheck}>✓</Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={2} style={styles.preview}>
          {getPreview(group.latest)}
        </Text>
      </View>
      <View style={styles.trailingContent}>
        <Text numberOfLines={1} style={styles.timestamp}>
          {formatTimestamp(group.latest.created_at)}
        </Text>
        {unread ? (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadCount}>{count}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function EmptyState({ onRetry, hasError, loading = false }) {
  return (
    <View style={styles.emptyState}>
      <View style={styles.emptyIcon}>
        <Text style={styles.emptyIconText}>N</Text>
      </View>
      <Text style={styles.emptyTitle}>
        {hasError ? 'Notifications unavailable' : 'No notifications yet'}
      </Text>
      <Text style={styles.emptyDescription}>
        {hasError
          ? 'We could not load your notifications. Check your connection and try again.'
          : 'When something happens, you’ll see it here.'}
      </Text>
      {hasError ? (
        <Pressable
          accessibilityRole="button"
          disabled={loading}
          onPress={onRetry}
          style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
        >
          {loading ? (
            <ActivityIndicator color={NEON_BLUE} size="small" />
          ) : (
            <Text style={styles.retryText}>Try again</Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

export default function NotificationsScreen({ user, onLogout }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [realtimeError, setRealtimeError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const requestId = useRef(0);

  const loadNotifications = useCallback(
    async (mode = 'silent') => {
      const currentRequest = ++requestId.current;
      if (mode === 'refresh') {
        setRefreshing(true);
      }
      setErrorMessage('');

      try {
        if (!supabase) {
          throw new Error(supabaseConfigWarning || 'Supabase is unavailable.');
        }
        const result = await fetchNotifications(user.id);
        if (currentRequest === requestId.current) {
          setNotifications(result);
        }
      } catch (error) {
        console.warn('Unable to load Supabase notifications.', error);
        if (currentRequest === requestId.current) {
          setErrorMessage(error?.message || 'Unable to load notifications.');
        }
      } finally {
        if (currentRequest === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [user.id],
  );

  useEffect(() => {
    let active = true;
    const currentRequest = ++requestId.current;
    const loadInitialNotifications = async () => {
      try {
        if (!supabase) {
          throw new Error(supabaseConfigWarning || 'Supabase is unavailable.');
        }
        const result = await fetchNotifications(user.id);
        if (active && currentRequest === requestId.current) {
          setNotifications(result);
        }
      } catch (error) {
        console.warn('Unable to load Supabase notifications.', error);
        if (active && currentRequest === requestId.current) {
          setErrorMessage(error?.message || 'Unable to load notifications.');
        }
      } finally {
        if (active && currentRequest === requestId.current) {
          setLoading(false);
        }
      }
    };

    void loadInitialNotifications();
    return () => {
      active = false;
      requestId.current += 1;
    };
  }, [user.id]);

  useEffect(() => {
    if (!supabase) {
      return undefined;
    }

    let active = true;
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          if (active) {
            void loadNotifications();
          }
        },
      )
      .subscribe((status, error) => {
        if (!active) {
          return;
        }
        if (status === 'SUBSCRIBED') {
          setRealtimeError('');
          void loadNotifications();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('Supabase notification realtime connection failed.', error);
          setRealtimeError('Live updates are unavailable. Pull down to refresh.');
        }
      });

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [loadNotifications, user.id]);

  const groups = useMemo(() => groupByActor(notifications), [notifications]);
  const unreadTotal = useMemo(
    () => notifications.reduce((total, item) => total + (item.is_read ? 0 : 1), 0),
    [notifications],
  );

  const handleLogout = async () => {
    setLoggingOut(true);
    setLogoutError('');
    try {
      setLogoutError(await onLogout());
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'right', 'bottom', 'left']} style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>YOUR SPACE · YOUR SIGNAL</Text>
          <Text style={styles.title}>Notifications</Text>
          <Text style={styles.subtitle}>
            {unreadTotal > 0 ? `${unreadTotal} unread` : 'You’re all caught up'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={loggingOut}
          onPress={handleLogout}
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && !loggingOut && styles.pressed,
            loggingOut && styles.disabled,
          ]}
        >
          {loggingOut ? (
            <ActivityIndicator color={NEON_BLUE} size="small" />
          ) : (
            <Text style={styles.logoutText}>Log out</Text>
          )}
        </Pressable>
      </View>

      {logoutError ? <Text style={styles.logoutError}>{logoutError}</Text> : null}
      {errorMessage && notifications.length > 0 ? (
        <Text style={styles.errorNotice}>{errorMessage}</Text>
      ) : null}
      {realtimeError ? <Text style={styles.realtimeNotice}>{realtimeError}</Text> : null}

      {loading && notifications.length === 0 ? (
        <View style={styles.loadingState}>
          <ActivityIndicator color={NEON_BLUE} size="large" />
          <Text style={styles.loadingText}>Loading notifications…</Text>
        </View>
      ) : errorMessage && notifications.length === 0 ? (
        <EmptyState
          hasError
          loading={refreshing}
          onRetry={() => void loadNotifications('refresh')}
        />
      ) : (
        <FlatList
          contentContainerStyle={[
            styles.listContent,
            groups.length === 0 && styles.emptyListContent,
          ]}
          data={groups}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            <EmptyState onRetry={() => void loadNotifications('refresh')} />
          }
          refreshControl={
            <RefreshControl
              colors={[NEON_BLUE]}
              onRefresh={() => void loadNotifications('refresh')}
              progressBackgroundColor="#071321"
              refreshing={refreshing}
              tintColor={NEON_BLUE}
            />
          }
          renderItem={({ item }) => <NotificationRow group={item} />}
          showsVerticalScrollIndicator={false}
          style={styles.list}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#030812',
  },
  header: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 22,
  },
  heading: {
    flex: 1,
    paddingRight: 12,
  },
  eyebrow: {
    color: '#4d91c1',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 2,
  },
  title: {
    marginTop: 7,
    color: '#edf7ff',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: 5,
    color: '#7891a8',
    fontSize: 12,
    fontWeight: '500',
  },
  logoutButton: {
    minWidth: 66,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 11,
    borderWidth: 1,
    borderColor: 'rgba(0, 168, 255, 0.3)',
    borderRadius: 12,
    backgroundColor: 'rgba(0, 168, 255, 0.07)',
  },
  logoutText: {
    color: '#81d3ff',
    fontSize: 12,
    fontWeight: '700',
  },
  logoutError: {
    marginHorizontal: 20,
    marginBottom: 10,
    color: '#ffb9ab',
    fontSize: 12,
    textAlign: 'center',
  },
  realtimeNotice: {
    marginHorizontal: 20,
    marginBottom: 10,
    color: '#ffcd80',
    fontSize: 12,
    textAlign: 'center',
  },
  errorNotice: {
    marginHorizontal: 20,
    marginBottom: 10,
    color: '#ffb9ab',
    fontSize: 12,
    textAlign: 'center',
  },
  list: {
    flex: 1,
    width: '100%',
  },
  listContent: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingTop: 2,
    paddingBottom: 24,
  },
  emptyListContent: {
    flexGrow: 1,
  },
  card: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 9,
    paddingHorizontal: 11,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: 'rgba(65, 112, 145, 0.14)',
    borderRadius: 19,
    backgroundColor: '#060f1b',
  },
  unreadCard: {
    borderColor: 'rgba(0, 168, 255, 0.78)',
    backgroundColor: '#071524',
    shadowColor: NEON_BLUE,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.24,
    shadowRadius: 12,
    elevation: 4,
  },
  avatarRing: {
    width: 52,
    height: 52,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 168, 255, 0.9)',
    borderRadius: 26,
    backgroundColor: '#0a1a2b',
    shadowColor: NEON_BLUE,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 8,
    elevation: 3,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 26,
  },
  avatarInitials: {
    color: '#8cdbff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  messageContent: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    marginLeft: 12,
    marginRight: 6,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  senderName: {
    flexShrink: 1,
    color: '#f0f7ff',
    fontSize: 14,
    fontWeight: '700',
  },
  verifiedBadge: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 5,
    borderRadius: 7,
    backgroundColor: NEON_BLUE,
  },
  verifiedCheck: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
    lineHeight: 12,
  },
  preview: {
    marginTop: 5,
    color: '#91a8bd',
    fontSize: 12,
    lineHeight: 17,
  },
  trailingContent: {
    width: 58,
    flexShrink: 0,
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    paddingVertical: 2,
  },
  timestamp: {
    maxWidth: '100%',
    color: '#8ba3bb',
    fontSize: 10,
    fontWeight: '500',
    textAlign: 'right',
  },
  unreadBadge: {
    minWidth: 21,
    height: 21,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    borderRadius: 11,
    backgroundColor: NEON_BLUE,
    shadowColor: NEON_BLUE,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 7,
    elevation: 3,
  },
  unreadCount: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 40,
  },
  loadingText: {
    marginTop: 14,
    color: '#829bb0',
    fontSize: 13,
  },
  emptyState: {
    flexGrow: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    paddingVertical: 44,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    borderWidth: 1,
    borderColor: 'rgba(0, 168, 255, 0.48)',
    borderRadius: 29,
    backgroundColor: 'rgba(0, 168, 255, 0.08)',
    shadowColor: NEON_BLUE,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 13,
    elevation: 3,
  },
  emptyIconText: {
    color: '#75d1ff',
    fontSize: 24,
    fontWeight: '800',
  },
  emptyTitle: {
    color: '#ecf6ff',
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyDescription: {
    maxWidth: 270,
    marginTop: 8,
    color: '#8096aa',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 40,
    justifyContent: 'center',
    marginTop: 18,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: 'rgba(0, 168, 255, 0.55)',
    borderRadius: 12,
    backgroundColor: 'rgba(0, 168, 255, 0.08)',
  },
  retryText: {
    color: '#8fdbff',
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.55,
  },
});
