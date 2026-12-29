import React from 'react';
import {View, StyleSheet} from 'react-native';
import {Icon, Surface, Text, useTheme} from 'react-native-paper';
import type {DeliveryLogEntry} from '../native/SmsForwarderModule';
import {timeAgo, truncate} from '../utils/formatters';

interface LogItemProps {
  entry: DeliveryLogEntry;
}

export function LogItem({entry}: LogItemProps) {
  const theme = useTheme();
  const isSent = entry.status === 'sent';
  const accentContainer = isSent
    ? theme.colors.primaryContainer
    : theme.colors.errorContainer;
  const onAccentContainer = isSent
    ? theme.colors.onPrimaryContainer
    : theme.colors.onErrorContainer;
  const statusColor = isSent ? theme.colors.primary : theme.colors.error;
  const relativeTime = timeAgo(entry.loggedAt);

  return (
    <Surface
      mode="flat"
      accessible
      accessibilityRole="text"
      accessibilityLabel={`SMS from ${entry.sender}, ${entry.status}, ${relativeTime}`}
      style={[
        styles.container,
        {backgroundColor: theme.colors.surfaceVariant},
      ]}
      testID="log-item">
      <View
        style={[
          styles.iconCircle,
          {backgroundColor: accentContainer},
        ]}
        testID={isSent ? 'log-icon-sent' : 'log-icon-failed'}>
        <Icon
          source={isSent ? 'check' : 'alert-circle-outline'}
          size={20}
          color={onAccentContainer}
        />
      </View>
      <View style={styles.content}>
        <Text
          variant="bodyMedium"
          numberOfLines={1}
          style={[styles.sender, {color: theme.colors.onSurface}]}>
          {truncate(entry.sender, 20)}
        </Text>
        <Text
          variant="bodySmall"
          style={{color: theme.colors.onSurfaceVariant}}>
          {relativeTime}
        </Text>
      </View>
      <Text
        variant="labelMedium"
        style={[styles.statusText, {color: statusColor}]}>
        {entry.status}
      </Text>
    </Surface>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  content: {
    flex: 1,
    marginRight: 8,
  },
  sender: {
    fontWeight: '500',
  },
  statusText: {
    textTransform: 'uppercase',
    fontWeight: '600',
  },
});
