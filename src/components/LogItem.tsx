import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import type {DeliveryLogEntry} from '../native/SmsForwarderModule';
import {timeAgo, truncate} from '../utils/formatters';

interface LogItemProps {
  entry: DeliveryLogEntry;
}

export function LogItem({entry}: LogItemProps) {
  const isSent = entry.status === 'sent';

  return (
    <View style={styles.container} testID="log-item">
      <Text style={[styles.statusIcon, isSent ? styles.sent : styles.failed]}>
        {isSent ? 'OK' : '!!'}
      </Text>
      <View style={styles.content}>
        <Text style={styles.sender}>{truncate(entry.sender, 20)}</Text>
        <Text style={styles.time}>{timeAgo(entry.loggedAt)}</Text>
      </View>
      <Text style={[styles.statusText, isSent ? styles.sent : styles.failed]}>
        {entry.status}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  statusIcon: {
    fontSize: 12,
    fontWeight: '700',
    marginRight: 12,
    width: 20,
    textAlign: 'center',
  },
  content: {
    flex: 1,
  },
  sender: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  time: {
    color: '#666',
    fontSize: 12,
    marginTop: 2,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  sent: {
    color: '#4ade80',
  },
  failed: {
    color: '#f87171',
  },
});
