import React from 'react';
import {View, StyleSheet} from 'react-native';
import {Surface, Text, useTheme} from 'react-native-paper';

interface StatusBadgeProps {
  isRunning: boolean;
}

export function StatusBadge({isRunning}: StatusBadgeProps) {
  const theme = useTheme();

  const bg = isRunning
    ? theme.colors.primaryContainer
    : theme.colors.errorContainer;
  const fg = isRunning
    ? theme.colors.onPrimaryContainer
    : theme.colors.onErrorContainer;

  return (
    <Surface
      mode="flat"
      accessible
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      accessibilityLabel={
        isRunning ? 'Forwarding status: Active' : 'Forwarding status: Paused'
      }
      style={[styles.badge, {backgroundColor: bg}]}
      testID="status-badge">
      <View style={[styles.dot, {backgroundColor: fg}]} />
      <Text variant="labelLarge" style={[styles.text, {color: fg}]}>
        {isRunning ? 'ACTIVE' : 'PAUSED'}
      </Text>
    </Surface>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  text: {
    fontWeight: '700',
    letterSpacing: 1.2,
  },
});
