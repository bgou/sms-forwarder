import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Card, Icon, Text, useTheme} from 'react-native-paper';
import type {
  HeartbeatMode,
  QuickTileRequestResult,
} from '../native/SmsForwarderModule';
import {timeAgo} from '../utils/formatters';

interface SystemSurfacesCardProps {
  isRunning: boolean;
  pendingCount: number;
  lastHeartbeat: string | null;
  heartbeatMode?: HeartbeatMode;
  batteryLevel: number;
  tileResult: QuickTileRequestResult | null;
  onRequestQuickTile: () => void;
}

export function SystemSurfacesCard({
  isRunning,
  pendingCount,
  lastHeartbeat,
  heartbeatMode = 'email',
  batteryLevel,
  tileResult,
  onRequestQuickTile,
}: SystemSurfacesCardProps) {
  const theme = useTheme();
  const tileAdded = tileResult === 'added' || tileResult === 'already_added';

  const tileSubtitle = tileAdded
    ? isRunning
      ? pendingCount > 0
        ? `On · ${pendingCount} queued`
        : 'Pinned · Active'
      : 'Pinned · Paused'
    : tileResult === 'denied'
      ? 'Tap to try again'
      : 'Pin to Quick Panel';

  const isHeartbeatOff = heartbeatMode === 'off';
  const heartbeatText = isHeartbeatOff
    ? 'Off'
    : lastHeartbeat
      ? timeAgo(lastHeartbeat)
      : 'Never';
  const heartbeatModeLabel =
    heartbeatMode === 'webhook'
      ? 'Webhook'
      : heartbeatMode === 'both'
        ? 'Dual'
        : 'Heartbeat';

  return (
    <View style={styles.section} testID="system-surfaces-section">
      <Text
        variant="labelLarge"
        style={[styles.sectionLabel, {color: theme.colors.onSurfaceVariant}]}>
        SYSTEM CONTROLS
      </Text>

      <View style={styles.row}>
        <Pressable
          onPress={onRequestQuickTile}
          accessibilityRole="button"
          accessibilityLabel={`Quick Settings Tile: ${tileSubtitle}`}
          style={[
            styles.tileCard,
            {
              backgroundColor: tileAdded
                ? theme.colors.secondaryContainer
                : theme.colors.surfaceVariant,
            },
          ]}
          testID="quick-tile-card">
          <View
            style={[
              styles.iconPill,
              {
                backgroundColor: tileAdded
                  ? theme.colors.secondary
                  : theme.colors.surface,
              },
            ]}>
            <Icon
              source={tileAdded ? 'check' : 'view-grid-plus-outline'}
              size={18}
              color={
                tileAdded ? theme.colors.onSecondary : theme.colors.primary
              }
            />
          </View>
          <View style={styles.tileText}>
            <Text
              variant="titleSmall"
              numberOfLines={1}
              style={[
                styles.tileTitle,
                {
                  color: tileAdded
                    ? theme.colors.onSecondaryContainer
                    : theme.colors.onSurface,
                },
              ]}>
              Quick Tile
            </Text>
            <Text
              variant="bodySmall"
              numberOfLines={1}
              style={{
                color: tileAdded
                  ? theme.colors.onSecondaryContainer
                  : theme.colors.onSurfaceVariant,
              }}>
              {tileSubtitle}
            </Text>
          </View>
        </Pressable>

        <Card
          mode="contained"
          accessible
          accessibilityRole="text"
          accessibilityLabel={`${heartbeatModeLabel} ${heartbeatText}, Battery ${batteryLevel} percent`}
          style={[
            styles.metricCard,
            {backgroundColor: theme.colors.surfaceVariant},
          ]}
          testID="heartbeat-battery-card">
          <Card.Content style={styles.metricContent}>
            <View
              style={[
                styles.iconPill,
                {backgroundColor: theme.colors.surface},
              ]}>
              <Icon
                source={isHeartbeatOff ? 'heart-off-outline' : 'heart-pulse'}
                size={18}
                color={
                  isHeartbeatOff
                    ? theme.colors.onSurfaceVariant
                    : theme.colors.primary
                }
              />
            </View>
            <View style={styles.tileText}>
              <Text
                variant="titleSmall"
                numberOfLines={1}
                style={[styles.tileTitle, {color: theme.colors.onSurface}]}>
                {heartbeatText}
              </Text>
              <Text
                variant="bodySmall"
                numberOfLines={1}
                style={{color: theme.colors.onSurfaceVariant}}>
                {heartbeatModeLabel} · {batteryLevel}%
              </Text>
            </View>
          </Card.Content>
        </Card>
      </View>

      <Card
        mode="contained"
        accessible
        accessibilityRole="text"
        accessibilityLabel="Notification controls: Ongoing notification lets you Pause or Send Test directly from the notification shade."
        style={[
          styles.notifCard,
          {backgroundColor: theme.colors.surfaceVariant},
        ]}
        testID="notification-controls-hint">
        <Card.Content style={styles.notifContent}>
          <Icon
            source="bell-ring-outline"
            size={18}
            color={theme.colors.primary}
          />
          <Text
            variant="bodySmall"
            style={[styles.notifText, {color: theme.colors.onSurfaceVariant}]}>
            {isRunning
              ? 'Notification shade active — use Pause or Send Test without opening the app.'
              : 'When active, the ongoing notification provides quick Pause and Send Test actions.'}
          </Text>
        </Card.Content>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: 16,
    gap: 10,
  },
  sectionLabel: {
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  tileCard: {
    flex: 1,
    minHeight: 68,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metricCard: {
    flex: 1,
    borderRadius: 20,
  },
  metricContent: {
    minHeight: 68,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileText: {
    flex: 1,
    gap: 1,
  },
  tileTitle: {
    fontWeight: '700',
  },
  notifCard: {
    borderRadius: 18,
  },
  notifContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  notifText: {
    flex: 1,
  },
});
