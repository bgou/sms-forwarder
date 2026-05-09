import React from 'react';
import {View, StyleSheet} from 'react-native';
import {Surface, Text, useTheme} from 'react-native-paper';
import type {DeliveryLogEntry} from '../native/SmsForwarderModule';
import {timeAgo, truncate} from '../utils/formatters';

interface LogItemProps {
  entry: DeliveryLogEntry;
}

export function LogItem({entry}: LogItemProps) {
  const theme = useTheme();
  const isSent = entry.status === 'sent';
  const accent = isSent ? theme.colors.primary : theme.colors.error;
  const accentContainer = isSent
    ? theme.colors.primaryContainer
    : theme.colors.errorContainer;

  return (
    <Surface
      mode="flat"
      style={[
        styles.container,
        {backgroundColor: theme.colors.surfaceVariant},
      ]}
      testID="log-item">
      <View
        style={[
          styles.iconCircle,
          {backgroundColor: accentContainer},
        ]}>
        <Text
          variant="labelLarge"
          style={[styles.statusIcon, {color: accent}]}>
          {isSent ? 'OK' : '!!'}
        </Text>
      </View>
      <View style={styles.content}>
        <Text
          variant="bodyMedium"
          style={[styles.sender, {color: theme.colors.onSurface}]}>
          {truncate(entry.sender, 20)}
        </Text>
        <Text
          variant="bodySmall"
          style={{color: theme.colors.onSurfaceVariant}}>
          {timeAgo(entry.loggedAt)}
        </Text>
      </View>
      <Text
        variant="labelMedium"
        style={[styles.statusText, {color: accent}]}>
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
  statusIcon: {
    fontWeight: '700',
  },
  content: {
    flex: 1,
  },
  sender: {
    fontWeight: '500',
  },
  statusText: {
    textTransform: 'uppercase',
    fontWeight: '600',
  },
});
