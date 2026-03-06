import React, {useCallback, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  RefreshControl,
} from 'react-native';
import {useAppStore} from '../store/useAppStore';
import {SmsForwarder, SmsEventEmitter} from '../native/SmsForwarderModule';
import {timeAgo, truncate} from '../utils/formatters';
import {StatusBadge} from '../components/StatusBadge';
import {LogItem} from '../components/LogItem';

interface HomeScreenProps {
  onNavigateToSettings: () => void;
}

export function HomeScreen({onNavigateToSettings}: HomeScreenProps) {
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
  } = useAppStore();

  const [refreshing, setRefreshing] = React.useState(false);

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

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const toggleService = useCallback(async () => {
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

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>SMS Forwarder</Text>
        <TouchableOpacity
          onPress={onNavigateToSettings}
          testID="settings-button">
          <Text style={styles.settingsIcon}>Settings</Text>
        </TouchableOpacity>
      </View>

      <StatusBadge isRunning={isRunning} />

      {config?.toEmail ? (
        <Text style={styles.subtitle}>
          Forwarding to: {config.toEmail}
        </Text>
      ) : null}

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Last SMS</Text>
          <Text style={styles.statValue}>
            {deliveryLog.length > 0
              ? `${truncate(deliveryLog[0].sender, 12)} · ${timeAgo(deliveryLog[0].loggedAt)}`
              : 'None yet'}
          </Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Heartbeat</Text>
          <Text style={styles.statValue}>
            {lastHeartbeat ? timeAgo(lastHeartbeat) : 'Never'}
          </Text>
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Battery</Text>
          <Text style={styles.statValue}>{batteryLevel}%</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Queued</Text>
          <Text style={styles.statValue}>{pendingCount}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={[
          styles.toggleButton,
          isRunning ? styles.stopButton : styles.startButton,
        ]}
        onPress={toggleService}
        testID="toggle-button">
        <Text style={styles.toggleButtonText}>
          {isRunning ? 'Pause Forwarding' : 'Start Forwarding'}
        </Text>
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>Recent Activity</Text>
      <FlatList
        data={deliveryLog.slice(0, 20)}
        keyExtractor={(_, index) => index.toString()}
        renderItem={({item}) => <LogItem entry={item} />}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>No activity yet</Text>
        }
        style={styles.logList}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f0f',
    paddingTop: 60,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#ffffff',
  },
  settingsIcon: {
    fontSize: 16,
    color: '#6c8cff',
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 14,
    color: '#888',
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  statValue: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '500',
  },
  toggleButton: {
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginVertical: 16,
  },
  startButton: {
    backgroundColor: '#2d7a3a',
  },
  stopButton: {
    backgroundColor: '#7a2d2d',
  },
  toggleButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  logList: {
    flex: 1,
  },
  emptyText: {
    color: '#555',
    textAlign: 'center',
    marginTop: 20,
    fontSize: 14,
  },
});
