import React from 'react';
import {render} from '@testing-library/react-native';
import {StatusBadge} from '../src/components/StatusBadge';

describe('StatusBadge', () => {
  it('shows ACTIVE when running with polite live region', () => {
    const {getByText, getByTestId} = render(<StatusBadge isRunning={true} />);
    expect(getByText('ACTIVE')).toBeTruthy();
    const badge = getByTestId('status-badge');
    expect(badge.props.accessibilityLiveRegion).toBe('polite');
    expect(badge.props.accessibilityLabel).toBe('Forwarding status: Active');
  });

  it('shows PAUSED when not running with polite live region', () => {
    const {getByText, getByTestId} = render(<StatusBadge isRunning={false} />);
    expect(getByText('PAUSED')).toBeTruthy();
    const badge = getByTestId('status-badge');
    expect(badge.props.accessibilityLiveRegion).toBe('polite');
    expect(badge.props.accessibilityLabel).toBe('Forwarding status: Paused');
  });
});
