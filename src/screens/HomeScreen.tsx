import React, {useCallback, useEffect} from 'react';
import {View, StyleSheet, FlatList, RefreshControl} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Appbar, Card, Icon, Text, Button, useTheme} from 'react-native-paper';
import RNHapticFeedback from 'react-native-haptic-feedback';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useAppStore} from '../store/useAppStore';
import {SmsForwarder, SmsEventEmitter} from '../native/SmsForwarderModule';
import {timeAgo, truncate} from '../utils/formatters';
import {StatusBadge} from '../components/StatusBadge';
import {LogItem} from '../components/LogItem';
import {UpdateBanner} from '../components/UpdateBanner';
import type {RootStackParamList} from '../navigation/AppNavigator';

type HomeScreenProps = NativeStackScreenProps<RootStackParamList, 'Home'>;

export function HomeScreen({navigation}: HomeScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {
    isRunning,
    setIsRunning,
    config,
    setConfig,
    deliveryLog,
    setDeliveryLog,
    pendingCount,
    setPendingCount,
    lastHeartbeat,
    setLastHeartbeat,
    batteryLevel,
    setBatteryLevel,
    setAvailableUpdate,
    setUpdateDismissed,
  } = useAppStore();

  const [refreshing, setRefreshing] = React.useState(false);

  const onNavigateToSettings = useCallback(
    () => navigation.navigate('Settings'),
    [navigation],
  );

  const loadData = useCallback(async () => {
    try {
      const [running, cfg, log, pending, heartbeat, battery] =
        await Promise.all([
          SmsForwarder.isServiceRunning(),
          SmsForwarder.getConfig(),
          SmsForwarder.getDeliveryLog(),
          SmsForwarder.getPendingCount(),
          SmsForwarder.getLastHeartbeat(),
          SmsForwarder.getBatteryLevel(),
        ]);

      setIsRunning(running);
      setConfig(cfg);
      setDeliveryLog(log);
      setPendingCount(pending);
      setLastHeartbeat(heartbeat);
      setBatteryLevel(battery);
    } catch (_e) {
      // Handle silently — data will load on next refresh
    }
  }, [
    setIsRunning,
    setConfig,
    setDeliveryLog,
    setPendingCount,
    setLastHeartbeat,
    setBatteryLevel,
  ]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 15_000);
    const sub = SmsEventEmitter.addListener('onSmsReceived', () => loadData());
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [loadData]);

  // Non-blocking update check once on app launch
  useEffect(() => {
    let cancelled = false;
    SmsForwarder.checkForUpdate()
      .then(info => {
        if (!cancelled && info?.updateAvailable) {
          setAvailableUpdate(info);
          setUpdateDismissed(false);
        }
      })
      .catch(() => {
        // Silently ignore network errors on background launch check
      });
    return () => {
      cancelled = true;
    };
  }, [setAvailableUpdate, setUpdateDismissed]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const toggleService = useCallback(async () => {
    RNHapticFeedback.trigger('impactMedium');
    try {
      if (isRunning) {
        await SmsForwarder.stopService();
        await SmsForwarder.cancelHeartbeat();
        setIsRunning(false);
      } else {
        await SmsForwarder.startService();
        await SmsForwarder.scheduleHeartbeat();
        setIsRunning(true);
      }
    } catch (_e) {
      // Will retry on next toggle
    }
  }, [isRunning, setIsRunning]);

  const lastSms =
    deliveryLog.length > 0
      ? `${truncate(deliveryLog[0].sender, 12)} · ${timeAgo(deliveryLog[0].loggedAt)}`
      : 'None yet';

  return (
    <View
      style={[styles.container, {backgroundColor: theme.colors.background}]}>
      <Appbar.Header mode="small" elevated={false}>
        <Appbar.Content title="SMS Forwarder" titleStyle={styles.appbarTitle} />
        <Appbar.Action
          icon="cog-outline"
          onPress={onNavigateToSettings}
          testID="settings-button"
          accessibilityLabel="Settings"
        />
      </Appbar.Header>

      <FlatList
        data={deliveryLog.slice(0, 20)}
        keyExtractor={(_, index) => index.toString()}
        renderItem={({item}) => (
          <View style={styles.adaptiveColumn}>
            <LogItem entry={item} />
          </View>
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
          />
        }
        contentContainerStyle={[
          styles.listContent,
          {
            paddingBottom: 32 + insets.bottom,
            paddingLeft: 16 + insets.left,
            paddingRight: 16 + insets.right,
          },
        ]}
        ListHeaderComponent={
          <View style={styles.adaptiveColumn}>
            <UpdateBanner />
            <Card mode="elevated" style={styles.heroCard}>
              <Card.Content style={styles.heroContent}>
                <StatusBadge isRunning={isRunning} />
                {config?.toEmail ? (
                  <Text
                    variant="bodyMedium"
                    style={[
                      styles.heroEmail,
                      {color: theme.colors.onSurfaceVariant},
                    ]}>
                    Forwarding to {config.toEmail}
                  </Text>
                ) : (
                  <Text
                    variant="bodyMedium"
                    style={[
                      styles.heroEmail,
                      {color: theme.colors.onSurfaceVariant},
                    ]}>
                    Not configured yet
                  </Text>
                )}
                <Button
                  mode="contained"
                  icon={isRunning ? 'pause' : 'play'}
                  onPress={toggleService}
                  testID="toggle-button"
                  style={styles.toggleButton}
                  contentStyle={styles.toggleButtonContent}
                  labelStyle={styles.toggleButtonLabel}>
                  {isRunning ? 'Pause Forwarding' : 'Start Forwarding'}
                </Button>
              </Card.Content>
            </Card>

            <View style={styles.statsRow}>
              <StatCard label="Last SMS" value={lastSms} icon="email-outline" />
              <StatCard
                label="Heartbeat"
                value={lastHeartbeat ? timeAgo(lastHeartbeat) : 'Never'}
                icon="heart-pulse"
              />
            </View>
            <View style={styles.statsRow}>
              <StatCard
                label="Battery"
                value={`${batteryLevel}%`}
                icon="battery"
              />
              <StatCard
                label="Queued"
                value={String(pendingCount)}
                icon="tray-full"
              />
            </View>

            <Text
              variant="titleMedium"
              style={[
                styles.sectionTitle,
                {color: theme.colors.onBackground},
              ]}>
              Recent Activity
            </Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.adaptiveColumn}>
            <Text
              style={[
                styles.emptyText,
                {color: theme.colors.onSurfaceVariant},
              ]}>
              No activity yet
            </Text>
          </View>
        }
      />
    </View>
  );
}

interface StatCardProps {
  label: string;
  value: string;
  icon: string;
}

function StatCard({label, value, icon}: StatCardProps) {
  const theme = useTheme();
  return (
    <Card
      mode="contained"
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${label}: ${value}`}
      style={[
        styles.statCard,
        {backgroundColor: theme.colors.surfaceVariant},
      ]}>
      <Card.Content style={styles.statCardContent}>
        <View style={styles.statHeader}>
          <Icon source={icon} size={16} color={theme.colors.primary} />
          <Text
            variant="labelSmall"
            numberOfLines={1}
            style={[
              styles.statLabel,
              {color: theme.colors.onSurfaceVariant},
            ]}>
            {label.toUpperCase()}
          </Text>
        </View>
        <Text
          variant="titleMedium"
          numberOfLines={2}
          ellipsizeMode="tail"
          style={[styles.statValue, {color: theme.colors.onSurface}]}>
          {value}
        </Text>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  appbarTitle: {fontWeight: '700'},
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  adaptiveColumn: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  heroCard: {
    marginTop: 8,
    marginBottom: 16,
    borderRadius: 24,
  },
  heroContent: {
    paddingVertical: 20,
    gap: 12,
  },
  heroEmail: {
    marginTop: 4,
  },
  toggleButton: {
    marginTop: 8,
    borderRadius: 999,
  },
  toggleButtonContent: {
    minHeight: 48,
    paddingVertical: 6,
  },
  toggleButtonLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
    borderRadius: 18,
  },
  statCardContent: {
    paddingVertical: 14,
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  statLabel: {
    fontWeight: '700',
    letterSpacing: 0.6,
    flexShrink: 1,
  },
  statValue: {
    fontWeight: '600',
  },
  sectionTitle: {
    marginTop: 8,
    marginBottom: 12,
    fontWeight: '600',
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 24,
  },
});
