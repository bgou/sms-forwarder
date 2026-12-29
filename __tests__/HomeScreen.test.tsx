import React from 'react';
import {fireEvent, waitFor, act} from '@testing-library/react-native';
import {HomeScreen} from '../src/screens/HomeScreen';
import {SmsForwarder} from '../src/native/SmsForwarderModule';
import {useAppStore} from '../src/store/useAppStore';
import {renderScreen, makeMockNav, makeMockRoute} from './test-utils';

describe('HomeScreen', () => {
  let navigation: ReturnType<typeof makeMockNav>;
  const route = makeMockRoute('Home');

  beforeEach(() => {
    jest.clearAllMocks();
    navigation = makeMockNav();
    useAppStore.setState({
      isRunning: false,
      config: null,
      readiness: null,
      deliveryLog: [],
      pendingCount: 0,
      lastHeartbeat: null,
      batteryLevel: 85,
      isSetupComplete: false,
      availableUpdate: null,
      updateDismissed: false,
      updateStatus: 'idle',
      downloadProgress: 0,
      downloadedApkPath: null,
      updateError: null,
    });
  });

  it('renders the title', async () => {
    const {getByText} = renderScreen(
      <HomeScreen navigation={navigation} route={route} />,
    );
    await waitFor(() => {
      expect(getByText('SMS Forwarder')).toBeTruthy();
    });
  });

  it('shows PAUSED status initially', async () => {
    const {getByText} = renderScreen(
      <HomeScreen navigation={navigation} route={route} />,
    );
    await waitFor(() => {
      expect(getByText('PAUSED')).toBeTruthy();
    });
  });

  it('shows Start Forwarding button when not running', async () => {
    const {getByText} = renderScreen(
      <HomeScreen navigation={navigation} route={route} />,
    );
    await waitFor(() => {
      expect(getByText('Start Forwarding')).toBeTruthy();
    });
  });

  it('navigates to settings when settings button is pressed', async () => {
    const {getByTestId} = renderScreen(
      <HomeScreen navigation={navigation} route={route} />,
    );
    await act(async () => {
      fireEvent.press(getByTestId('settings-button'));
    });
    expect(navigation.navigate).toHaveBeenCalledWith('Settings');
  });

  it('calls startService and scheduleHeartbeat when toggle button is pressed', async () => {
    const {getByTestId} = renderScreen(
      <HomeScreen navigation={navigation} route={route} />,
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
    (SmsForwarder.isServiceRunning as jest.Mock).mockResolvedValueOnce(true);
    useAppStore.setState({isRunning: true});
    const {getByTestId} = renderScreen(
      <HomeScreen navigation={navigation} route={route} />,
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
    const {getByText} = renderScreen(
      <HomeScreen navigation={navigation} route={route} />,
    );
    await waitFor(() => {
      expect(getByText('No activity yet')).toBeTruthy();
    });
  });

  it('shows non-blocking update banner on launch when a newer release is found', async () => {
    (SmsForwarder.checkForUpdate as jest.Mock).mockResolvedValueOnce({
      updateAvailable: true,
      currentVersionName: '1.0.3',
      currentVersionCode: 103,
      latestVersionName: '1.0.4',
      latestVersionCode: 104,
      tagName: 'v1.0.4',
      releaseNotes: '',
      assetName: 'sms-forwarder-v1.0.4.apk',
      assetUrl: 'https://api.github.com/repos/bgou/sms-forwarder/releases/assets/99',
      assetSize: 29317973,
      assetSha256: null,
      htmlUrl: 'https://github.com/bgou/sms-forwarder/releases/tag/v1.0.4',
    });

    const {getByTestId, getByText} = renderScreen(
      <HomeScreen navigation={navigation} route={route} />,
    );

    await waitFor(() => {
      expect(getByTestId('update-banner')).toBeTruthy();
      expect(getByText('Update available — v1.0.4')).toBeTruthy();
    });
  });

  it('shows ReadinessCard when setup checks are incomplete and confirms Samsung step', async () => {
    const {getByTestId, getByText} = renderScreen(
      <HomeScreen navigation={navigation} route={route} />,
    );

    await waitFor(() => {
      expect(getByTestId('readiness-card')).toBeTruthy();
      expect(getByText('Readiness: 1 of 4')).toBeTruthy();
    });

    await act(async () => {
      fireEvent.press(getByTestId('readiness-samsung-confirm'));
    });

    expect(SmsForwarder.setNeverSleepingConfirmed).toHaveBeenCalledWith(true);
  });

  it('collapses ReadinessCard into Zen Protected Shield when fully ready and active', async () => {
    (SmsForwarder.isServiceRunning as jest.Mock).mockResolvedValueOnce(true);
    (SmsForwarder.getConfig as jest.Mock).mockResolvedValueOnce({
      brevoApiKey: 'xkeysib-ok',
      toEmail: 'inbox@example.com',
      fromEmail: 'relay@example.com',
      deviceName: 'S24 Ultra',
      heartbeatIntervalHours: 6,
      forwardingEnabled: true,
    });
    (SmsForwarder.getReadinessStatus as jest.Mock).mockResolvedValueOnce({
      isConfigured: true,
      hasSmsPermission: true,
      hasNotificationPermission: true,
      batteryOptDisabled: true,
      neverSleepingConfirmed: true,
      isSamsungDevice: true,
    });

    const {getByTestId, getByText, queryByTestId} = renderScreen(
      <HomeScreen navigation={navigation} route={route} />,
    );

    await waitFor(() => {
      expect(getByTestId('zen-shield-card')).toBeTruthy();
      expect(getByText('All Systems Protected')).toBeTruthy();
      expect(queryByTestId('readiness-card')).toBeNull();
    });
  });

  it('shows contextual RecoveryBanner when messages are queued and retries on press', async () => {
    (SmsForwarder.getPendingCount as jest.Mock).mockResolvedValueOnce(2);
    (SmsForwarder.getDeliveryLog as jest.Mock).mockResolvedValueOnce([
      {
        sender: 'BankOTP',
        timestamp: '2026-12-28 23:00:00',
        status: 'failed',
        loggedAt: '2026-12-28 23:00:05',
      },
    ]);

    const {getByTestId, getByText} = renderScreen(
      <HomeScreen navigation={navigation} route={route} />,
    );

    await waitFor(() => {
      expect(getByTestId('recovery-banner')).toBeTruthy();
      expect(getByText('2 messages queued for retry')).toBeTruthy();
    });

    await act(async () => {
      fireEvent.press(getByTestId('recovery-retry-button'));
    });

    expect(SmsForwarder.retryPendingQueue).toHaveBeenCalled();
  });

  it('requests Android Quick Settings Tile when Quick Tile card is pressed', async () => {
    const {getByTestId} = renderScreen(
      <HomeScreen navigation={navigation} route={route} />,
    );

    await waitFor(() => {
      expect(getByTestId('quick-tile-card')).toBeTruthy();
    });

    await act(async () => {
      fireEvent.press(getByTestId('quick-tile-card'));
    });

    expect(SmsForwarder.requestAddQuickSettingsTile).toHaveBeenCalled();
  });
});
