import React from 'react';
import {render} from '@testing-library/react-native';
import {LogItem} from '../src/components/LogItem';

describe('LogItem', () => {
  it('renders a sent log entry with icon and accessible summary', () => {
    const entry = {
      sender: '+15550100',
      timestamp: '2026-01-01 10:00:00',
      status: 'sent' as const,
      loggedAt: new Date().toISOString(),
    };
    const {getByText, getByTestId} = render(<LogItem entry={entry} />);
    expect(getByText('+15550100')).toBeTruthy();
    expect(getByText('sent')).toBeTruthy();
    expect(getByTestId('log-icon-sent')).toBeTruthy();
    expect(getByTestId('log-item').props.accessibilityLabel).toContain(
      'SMS from +15550100, sent',
    );
  });

  it('renders a failed log entry with icon and accessible summary', () => {
    const entry = {
      sender: '+15559999',
      timestamp: '2026-01-01 10:00:00',
      status: 'failed' as const,
      loggedAt: new Date().toISOString(),
    };
    const {getByText, getByTestId} = render(<LogItem entry={entry} />);
    expect(getByText('+15559999')).toBeTruthy();
    expect(getByText('failed')).toBeTruthy();
    expect(getByTestId('log-icon-failed')).toBeTruthy();
    expect(getByTestId('log-item').props.accessibilityLabel).toContain(
      'SMS from +15559999, failed',
    );
  });

  it('truncates long sender names', () => {
    const entry = {
      sender: '+1555010012345678901234567890',
      timestamp: '2026-01-01 10:00:00',
      status: 'sent' as const,
      loggedAt: new Date().toISOString(),
    };
    const {getByText} = render(<LogItem entry={entry} />);
    expect(getByText('+1555010012345678...')).toBeTruthy();
  });
});
