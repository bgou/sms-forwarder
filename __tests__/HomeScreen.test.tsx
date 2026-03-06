import React from 'react';
import {render, fireEvent, waitFor, act} from '@testing-library/react-native';
import {HomeScreen} from '../src/screens/HomeScreen';
import {SmsForwarder} from '../src/native/SmsForwarderModule';
import {useAppStore} from '../src/store/useAppStore';

describe('HomeScreen', () => {
  const mockNavigate = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({
      isRunning: false,
      config: null,
      deliveryLog: [],
      pendingCount: 0,
      lastHeartbeat: null,
      batteryLevel: 85,
      isSetupComplete: false,
    });
  });

  it('renders the title', async () => {
    const {getByText} = render(
      <HomeScreen onNavigateToSettings={mockNavigate} />,
    );
    await waitFor(() => {
      expect(getByText('SMS Forwarder')).toBeTruthy();
    });
  });

  it('shows PAUSED status initially', async () => {
    const {getByText} = render(
      <HomeScreen onNavigateToSettings={mockNavigate} />,
    );
    await waitFor(() => {
      expect(getByText('PAUSED')).toBeTruthy();
    });
  });

  it('shows Start Forwarding button when not running', async () => {
    const {getByText} = render(
      <HomeScreen onNavigateToSettings={mockNavigate} />,
    );
    await waitFor(() => {
      expect(getByText('Start Forwarding')).toBeTruthy();
    });
  });

  it('navigates to settings when settings button is pressed', async () => {
    const {getByTestId} = render(
      <HomeScreen onNavigateToSettings={mockNavigate} />,
    );
    await act(async () => {
      fireEvent.press(getByTestId('settings-button'));
    });
    expect(mockNavigate).toHaveBeenCalled();
  });

  it('calls startService and scheduleHeartbeat when toggle button is pressed', async () => {
    const {getByTestId} = render(
      <HomeScreen onNavigateToSettings={mockNavigate} />,
    );
    await act(async () => {
      fireEvent.press(getByTestId('toggle-button'));
    });
    await waitFor(() => {
      expect(SmsForwarder.startService).toHaveBeenCalled();
      expect(SmsForwarder.scheduleHeartbeat).toHaveBeenCalled();
    });
  });

  it('calls stopService and cancelHeartbeat when stopping', async () => {
    useAppStore.setState({isRunning: true});
    const {getByTestId} = render(
      <HomeScreen onNavigateToSettings={mockNavigate} />,
    );
    await act(async () => {
      fireEvent.press(getByTestId('toggle-button'));
    });
    await waitFor(() => {
      expect(SmsForwarder.stopService).toHaveBeenCalled();
      expect(SmsForwarder.cancelHeartbeat).toHaveBeenCalled();
    });
  });

  it('shows "No activity yet" when log is empty', async () => {
    const {getByText} = render(
      <HomeScreen onNavigateToSettings={mockNavigate} />,
    );
    await waitFor(() => {
      expect(getByText('No activity yet')).toBeTruthy();
    });
  });
});
