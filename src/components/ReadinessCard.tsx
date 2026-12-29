import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Button, Card, Icon, Text, useTheme} from 'react-native-paper';
import type {ReadinessStatus} from '../native/SmsForwarderModule';

export interface ReadinessCardProps {
  readiness: ReadinessStatus;
  onOpenSettings: () => void;
  onRequestPermissions: () => void;
  onDisableBatteryOpt: () => void;
  onOpenBatterySettings: () => void;
  onConfirmNeverSleeping: () => void;
}

interface ChecklistRowProps {
  done: boolean;
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  testID: string;
}

function ChecklistRow({
  done,
  title,
  subtitle,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
  testID,
}: ChecklistRowProps) {
  const theme = useTheme();
  const iconName = done ? 'check-circle' : 'alert-circle-outline';
  const iconColor = done ? theme.colors.primary : theme.colors.tertiary;

  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: done
            ? theme.colors.surface
            : theme.colors.surfaceVariant,
        },
      ]}
      testID={testID}>
      <View style={styles.rowHeader}>
        <Icon source={iconName} size={22} color={iconColor} />
        <View style={styles.rowText}>
          <Text
            variant="bodyMedium"
            style={[
              styles.rowTitle,
              {
                color: done
                  ? theme.colors.onSurfaceVariant
                  : theme.colors.onSurface,
              },
            ]}>
            {title}
          </Text>
          <Text
            variant="bodySmall"
            style={{color: theme.colors.onSurfaceVariant}}>
            {subtitle}
          </Text>
        </View>
        {!done && actionLabel && onAction && !secondaryLabel && (
          <Pressable
            onPress={onAction}
            accessibilityRole="button"
            accessibilityLabel={`${actionLabel} — ${title}`}
            style={[
              styles.inlineChip,
              {backgroundColor: theme.colors.primaryContainer},
            ]}
            testID={`${testID}-action`}>
            <Text
              variant="labelMedium"
              style={[
                styles.inlineChipText,
                {color: theme.colors.onPrimaryContainer},
              ]}>
              {actionLabel}
            </Text>
          </Pressable>
        )}
      </View>
      {!done && secondaryLabel && onAction && onSecondaryAction && (
        <View style={styles.dualActions}>
          <Button
            mode="contained-tonal"
            onPress={onAction}
            style={styles.dualButton}
            contentStyle={styles.dualButtonContent}
            testID={`${testID}-action`}>
            {actionLabel}
          </Button>
          <Button
            mode="outlined"
            onPress={onSecondaryAction}
            style={styles.dualButton}
            contentStyle={styles.dualButtonContent}
            testID={`${testID}-confirm`}>
            {secondaryLabel}
          </Button>
        </View>
      )}
    </View>
  );
}

export function getReadinessProgress(readiness: ReadinessStatus): {
  completed: number;
  total: number;
  isFullyReady: boolean;
} {
  const checks = [
    readiness.isConfigured,
    readiness.hasSmsPermission && readiness.hasNotificationPermission,
    readiness.batteryOptDisabled,
  ];
  if (readiness.isSamsungDevice) {
    checks.push(readiness.neverSleepingConfirmed);
  }
  const completed = checks.filter(Boolean).length;
  return {
    completed,
    total: checks.length,
    isFullyReady: completed === checks.length,
  };
}

export function ReadinessCard({
  readiness,
  onOpenSettings,
  onRequestPermissions,
  onDisableBatteryOpt,
  onOpenBatterySettings,
  onConfirmNeverSleeping,
}: ReadinessCardProps) {
  const theme = useTheme();
  const {completed, total, isFullyReady} = getReadinessProgress(readiness);

  if (isFullyReady) {
    return null;
  }

  const permissionsGranted =
    readiness.hasSmsPermission && readiness.hasNotificationPermission;

  return (
    <Card
      mode="elevated"
      style={styles.card}
      testID="readiness-card">
      <Card.Content style={styles.content}>
        <View style={styles.header}>
          <View style={styles.headerTitleGroup}>
            <Icon
              source="shield-alert-outline"
              size={22}
              color={theme.colors.tertiary}
            />
            <Text
              variant="titleMedium"
              style={[styles.title, {color: theme.colors.onSurface}]}>
              Readiness: {completed} of {total}
            </Text>
          </View>
          <View
            style={[
              styles.badge,
              {backgroundColor: theme.colors.tertiaryContainer},
            ]}>
            <Text
              variant="labelSmall"
              style={[
                styles.badgeText,
                {color: theme.colors.onTertiaryContainer},
              ]}>
              Setup
            </Text>
          </View>
        </View>

        <Text
          variant="bodySmall"
          style={{color: theme.colors.onSurfaceVariant}}>
          Complete these checks so Android never delays or pauses your SMS
          forwarding.
        </Text>

        <View style={styles.list}>
          <ChecklistRow
            done={readiness.isConfigured}
            title="Email & Brevo API"
            subtitle={
              readiness.isConfigured
                ? 'Brevo API key and email addresses configured'
                : 'Add your Brevo API key, sender, and recipient'
            }
            actionLabel="Set up"
            onAction={onOpenSettings}
            testID="readiness-config"
          />

          <ChecklistRow
            done={permissionsGranted}
            title="SMS & Notification permissions"
            subtitle={
              permissionsGranted
                ? 'Allowed to read SMS and show service status'
                : 'Required to intercept incoming SMS and stay active'
            }
            actionLabel="Grant"
            onAction={onRequestPermissions}
            testID="readiness-permissions"
          />

          <ChecklistRow
            done={readiness.batteryOptDisabled}
            title="Unrestricted battery usage"
            subtitle={
              readiness.batteryOptDisabled
                ? 'Exempt from Doze and background throttling'
                : 'Disable battery optimization so forwarding stays alive'
            }
            actionLabel="Fix"
            onAction={onDisableBatteryOpt}
            testID="readiness-battery"
          />

          {readiness.isSamsungDevice && (
            <ChecklistRow
              done={readiness.neverSleepingConfirmed}
              title="Samsung Never sleeping apps"
              subtitle="Add SMS Forwarder under Battery > Background usage limits"
              actionLabel="App Info"
              onAction={onOpenBatterySettings}
              secondaryLabel="Mark Done"
              onSecondaryAction={onConfirmNeverSleeping}
              testID="readiness-samsung"
            />
          )}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
    borderRadius: 24,
  },
  content: {
    paddingVertical: 18,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  title: {
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontWeight: '700',
  },
  list: {
    gap: 8,
  },
  row: {
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontWeight: '600',
  },
  inlineChip: {
    minHeight: 48,
    minWidth: 68,
    paddingHorizontal: 14,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineChipText: {
    fontWeight: '700',
  },
  dualActions: {
    flexDirection: 'row',
    gap: 8,
  },
  dualButton: {
    flex: 1,
    borderRadius: 999,
  },
  dualButtonContent: {
    minHeight: 48,
  },
});
