import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AppState,
  FlatList,
  PermissionsAndroid,
  Platform,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Appbar, Button, Card, Icon, Text, useTheme} from 'react-native-paper';
import RNHapticFeedback from 'react-native-haptic-feedback';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useAppStore} from '../store/useAppStore';
import {
  SmsEventEmitter,
  SmsForwarder,
  type DeliveryLogEntry,
  type QuickTileRequestResult,
} from '../native/SmsForwarderModule';
import {countSentToday, getDateGroupLabel} from '../utils/formatters';
import {StatusBadge} from '../components/StatusBadge';
import {LogItem} from '../components/LogItem';
import {UpdateBanner} from '../components/UpdateBanner';
import {
  ReadinessCard,
  getReadinessProgress,
} from '../components/ReadinessCard';
import {RecoveryBanner} from '../components/RecoveryBanner';
import {SystemSurfacesCard} from '../components/SystemSurfacesCard';
import type {RootStackParamList} from '../navigation/AppNavigator';

type HomeScreenProps = NativeStackScreenProps<RootStackParamList, 'Home'>;

type ActivityRow =
  | {type: 'header'; id: string; label: string}
  | {type: 'entry'; id: string; entry: DeliveryLogEntry};

export function HomeScreen({navigation}: HomeScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {
    isRunning,
    setIsRunning,
    config,
    setConfig,
    readiness,
    setReadiness,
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

  const [refreshing, setRefreshing] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [tileResult, setTileResult] = useState<QuickTileRequestResult | null>(
    null,
  );

  const onNavigateToSettings = useCallback(
    () => navigation.navigate('Settings'),
    [navigation],
  );

  const loadData = useCallback(async () => {
    try {
      const [running, cfg, log, pending, heartbeat, battery, readyStatus] =
        await Promise.all([
          SmsForwarder.isServiceRunning(),
          SmsForwarder.getConfig(),
          SmsForwarder.getDeliveryLog(),
          SmsForwarder.getPendingCount(),
          SmsForwarder.getLastHeartbeat(),
          SmsForwarder.getBatteryLevel(),
          SmsForwarder.getReadinessStatus?.().catch(() => null) ??
            Promise.resolve(null),
        ]);

      setIsRunning(running);
      setConfig(cfg);
      setDeliveryLog(log);
      setPendingCount(pending);
      setLastHeartbeat(heartbeat);
      setBatteryLevel(battery);
      if (readyStatus) {
        setReadiness(readyStatus);
      }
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
    setReadiness,
  ]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 15_000);
    const smsSub = SmsEventEmitter.addListener('onSmsReceived', () =>
      loadData(),
    );
    const appStateSub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        loadData();
      }
    });
    return () => {
      clearInterval(interval);
      smsSub.remove();
      appStateSub.remove();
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

  const handleRequestPermissions = useCallback(async () => {
    if (Platform.OS !== 'android') {
      return;
    }
    try {
      const perms = [
        PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
        PermissionsAndroid.PERMISSIONS.READ_SMS,
      ];
      if (Platform.Version >= 33) {
        perms.push(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
      }
      await PermissionsAndroid.requestMultiple(perms);
      await loadData();
    } catch (_e) {
      // Ignore permission request cancellation
    }
  }, [loadData]);

  const handleConfirmNeverSleeping = useCallback(async () => {
    RNHapticFeedback.trigger('impactLight');
    try {
      await SmsForwarder.setNeverSleepingConfirmed(true);
      await loadData();
    } catch (_e) {
      // Ignore
    }
  }, [loadData]);

  const handleRetryQueue = useCallback(async () => {
    RNHapticFeedback.trigger('impactLight');
    setIsRetrying(true);
    try {
      await SmsForwarder.retryPendingQueue();
      await loadData();
    } catch (_e) {
      // Ignore
    } finally {
      setIsRetrying(false);
    }
  }, [loadData]);

  const handleRequestQuickTile = useCallback(async () => {
    RNHapticFeedback.trigger('impactLight');
    try {
      const result = await SmsForwarder.requestAddQuickSettingsTile();
      setTileResult(result);
    } catch (_e) {
      setTileResult('error');
    }
  }, []);

  const latestFailedSender =
    deliveryLog.length > 0 && deliveryLog[0].status === 'failed'
      ? deliveryLog[0].sender
      : null;

  const sentToday = useMemo(() => countSentToday(deliveryLog), [deliveryLog]);

  const isFullyReady = readiness
    ? getReadinessProgress(readiness).isFullyReady
    : false;
  const isZenProtected =
    isRunning && isFullyReady && pendingCount === 0 && !latestFailedSender;

  const activityRows = useMemo<ActivityRow[]>(() => {
    const recent = deliveryLog.slice(0, 20);
    const rows: ActivityRow[] = [];
    let currentGroup: string | null = null;
    recent.forEach((entry, index) => {
      const group = getDateGroupLabel(entry.loggedAt);
      if (group !== currentGroup) {
        currentGroup = group;
        rows.push({type: 'header', id: `group-${group}`, label: group});
      }
      rows.push({
        type: 'entry',
        id: `entry-${index}-${entry.loggedAt}`,
        entry,
      });
    });
    return rows;
  }, [deliveryLog]);

  const heroContainerColor = isZenProtected
    ? theme.colors.primaryContainer
    : isRunning
      ? theme.colors.surfaceVariant
      : theme.colors.surfaceVariant;
  const heroPrimaryTextColor = isZenProtected
    ? theme.colors.onPrimaryContainer
    : theme.colors.onSurface;
  const heroSecondaryTextColor = isZenProtected
    ? theme.colors.onPrimaryContainer
    : theme.colors.onSurfaceVariant;

  const heroHeadline = isZenProtected
    ? 'All Systems Protected'
    : isRunning
      ? 'Forwarding Active'
      : 'Forwarding Paused';

  const heroSubtitle = config?.toEmail
    ? `Forwarding to ${config.toEmail}${
        sentToday > 0 ? ` · ${sentToday} sent today` : ''
      }`
    : 'Not configured yet';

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
        data={activityRows}
        keyExtractor={item => item.id}
        renderItem={({item}) => (
          <View style={styles.adaptiveColumn}>
            {item.type === 'header' ? (
              <Text
                variant="labelMedium"
                style={[
                  styles.dateGroupHeader,
                  {color: theme.colors.onSurfaceVariant},
                ]}
                testID={`activity-group-${item.label.toLowerCase()}`}>
                {item.label}
              </Text>
            ) : (
              <LogItem entry={item.entry} />
            )}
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

            <RecoveryBanner
              pendingCount={pendingCount}
              latestFailedSender={latestFailedSender}
              isRetrying={isRetrying}
              onRetry={handleRetryQueue}
              onOpenSettings={onNavigateToSettings}
            />

            <Card
              mode={isZenProtected ? 'contained' : 'elevated'}
              style={[
                styles.heroCard,
                isZenProtected && {backgroundColor: heroContainerColor},
              ]}
              testID={isZenProtected ? 'zen-shield-card' : 'hero-status-card'}>
              <Card.Content style={styles.heroContent}>
                <View style={styles.heroTopRow}>
                  <StatusBadge isRunning={isRunning} />
                  <View
                    style={[
                      styles.shieldPill,
                      {
                        backgroundColor: isZenProtected
                          ? theme.colors.primary
                          : theme.colors.surfaceVariant,
                      },
                    ]}>
                    <Icon
                      source={
                        isZenProtected
                          ? 'shield-check'
                          : isRunning
                            ? 'shield-half-full'
                            : 'shield-off-outline'
                      }
                      size={22}
                      color={
                        isZenProtected
                          ? theme.colors.onPrimary
                          : theme.colors.onSurfaceVariant
                      }
                    />
                  </View>
                </View>

                <View style={styles.heroCopy}>
                  <Text
                    variant="titleLarge"
                    style={[styles.heroHeadline, {color: heroPrimaryTextColor}]}>
                    {heroHeadline}
                  </Text>
                  <Text
                    variant="bodyMedium"
                    numberOfLines={2}
                    style={{color: heroSecondaryTextColor}}>
                    {heroSubtitle}
                  </Text>
                </View>

                <Button
                  mode="contained"
                  icon={isRunning ? 'pause' : 'play'}
                  onPress={toggleService}
                  buttonColor={
                    isZenProtected ? theme.colors.primary : undefined
                  }
                  textColor={
                    isZenProtected ? theme.colors.onPrimary : undefined
                  }
                  testID="toggle-button"
                  style={styles.toggleButton}
                  contentStyle={styles.toggleButtonContent}
                  labelStyle={styles.toggleButtonLabel}>
                  {isRunning ? 'Pause Forwarding' : 'Start Forwarding'}
                </Button>
              </Card.Content>
            </Card>

            {readiness && (
              <ReadinessCard
                readiness={readiness}
                onOpenSettings={onNavigateToSettings}
                onRequestPermissions={handleRequestPermissions}
                onDisableBatteryOpt={
                  SmsForwarder.requestDisableBatteryOptimization
                }
                onOpenBatterySettings={SmsForwarder.openAppBatterySettings}
                onConfirmNeverSleeping={handleConfirmNeverSleeping}
              />
            )}

            <SystemSurfacesCard
              isRunning={isRunning}
              pendingCount={pendingCount}
              lastHeartbeat={lastHeartbeat}
              heartbeatMode={config?.heartbeatMode}
              batteryLevel={batteryLevel}
              tileResult={tileResult}
              onRequestQuickTile={handleRequestQuickTile}
            />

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
    borderRadius: 28,
  },
  heroContent: {
    paddingVertical: 20,
    gap: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shieldPill: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCopy: {
    gap: 4,
  },
  heroHeadline: {
    fontWeight: '700',
  },
  toggleButton: {
    marginTop: 4,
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
  sectionTitle: {
    marginTop: 4,
    marginBottom: 8,
    fontWeight: '700',
  },
  dateGroupHeader: {
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 8,
    letterSpacing: 0.4,
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 24,
  },
});
