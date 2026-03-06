import React from 'react';
import {View, Text, StyleSheet} from 'react-native';

interface StatusBadgeProps {
  isRunning: boolean;
}

export function StatusBadge({isRunning}: StatusBadgeProps) {
  return (
    <View
      style={[
        styles.badge,
        isRunning ? styles.activeBadge : styles.inactiveBadge,
      ]}
      testID="status-badge">
      <View
        style={[
          styles.dot,
          isRunning ? styles.activeDot : styles.inactiveDot,
        ]}
      />
      <Text
        style={[
          styles.text,
          isRunning ? styles.activeText : styles.inactiveText,
        ]}>
        {isRunning ? 'ACTIVE' : 'PAUSED'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 8,
  },
  activeBadge: {
    backgroundColor: '#1a3a1a',
  },
  inactiveBadge: {
    backgroundColor: '#3a1a1a',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  activeDot: {
    backgroundColor: '#4ade80',
  },
  inactiveDot: {
    backgroundColor: '#f87171',
  },
  text: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
  },
  activeText: {
    color: '#4ade80',
  },
  inactiveText: {
    color: '#f87171',
  },
});
