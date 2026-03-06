import React from 'react';
import {render, fireEvent, waitFor, act} from '@testing-library/react-native';
import {SettingsScreen} from '../src/screens/SettingsScreen';
import {useAppStore} from '../src/store/useAppStore';

describe('SettingsScreen', () => {
  const mockBack = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({
      config: {
        sendgridApiKey: 'SG.test',
        toEmail: 'user@example.com',
        fromEmail: 'from@example.com',
        deviceName: 'Test Phone',
        heartbeatIntervalHours: 6,
        forwardingEnabled: false,
      },
    });
  });

  it('renders the settings title', async () => {
    const {getByText} = render(<SettingsScreen onBack={mockBack} />);
    await waitFor(() => {
      expect(getByText('Settings')).toBeTruthy();
    });
  });

  it('navigates back when back button is pressed', async () => {
    const {getByTestId} = render(<SettingsScreen onBack={mockBack} />);
    await act(async () => {
      fireEvent.press(getByTestId('back-button'));
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it('renders all input fields', async () => {
    const {getByTestId} = render(<SettingsScreen onBack={mockBack} />);
    await waitFor(() => {
      expect(getByTestId('sendgrid-input')).toBeTruthy();
      expect(getByTestId('to-email-input')).toBeTruthy();
      expect(getByTestId('from-email-input')).toBeTruthy();
      expect(getByTestId('device-name-input')).toBeTruthy();
    });
  });

  it('renders heartbeat interval options', async () => {
    const {getByTestId} = render(<SettingsScreen onBack={mockBack} />);
    await waitFor(() => {
      expect(getByTestId('heartbeat-1h')).toBeTruthy();
      expect(getByTestId('heartbeat-6h')).toBeTruthy();
      expect(getByTestId('heartbeat-12h')).toBeTruthy();
      expect(getByTestId('heartbeat-24h')).toBeTruthy();
    });
  });

  it('renders save and test email buttons', async () => {
    const {getByTestId} = render(<SettingsScreen onBack={mockBack} />);
    await waitFor(() => {
      expect(getByTestId('save-button')).toBeTruthy();
      expect(getByTestId('test-email-button')).toBeTruthy();
    });
  });

  it('shows Samsung-specific hint', async () => {
    const {getByText} = render(<SettingsScreen onBack={mockBack} />);
    await waitFor(() => {
      expect(getByText(/Never sleeping apps/)).toBeTruthy();
    });
  });
});
