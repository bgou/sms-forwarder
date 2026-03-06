import React from 'react';
import {render} from '@testing-library/react-native';
import {StatusBadge} from '../src/components/StatusBadge';

describe('StatusBadge', () => {
  it('shows ACTIVE when running', () => {
    const {getByText} = render(<StatusBadge isRunning={true} />);
    expect(getByText('ACTIVE')).toBeTruthy();
  });

  it('shows PAUSED when not running', () => {
    const {getByText} = render(<StatusBadge isRunning={false} />);
    expect(getByText('PAUSED')).toBeTruthy();
  });
});
