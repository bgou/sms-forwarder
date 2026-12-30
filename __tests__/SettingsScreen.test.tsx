import React from 'react';
import {fireEvent, waitFor, act} from '@testing-library/react-native';
import {SettingsScreen} from '../src/screens/SettingsScreen';
import {useAppStore} from '../src/store/useAppStore';
import {renderScreen, makeMockNav, makeMockRoute} from './test-utils';

describe('SettingsScreen', () => {
  let navigation: ReturnType<typeof makeMockNav>;
  const route = makeMockRoute('Settings');

  beforeEach(() => {
    jest.clearAllMocks();
    navigation = makeMockNav();
    useAppStore.setState({
      config: {
        brevoApiKey: 'xkeysib-test',
        toEmail: 'user@example.com',
        fromEmail: 'from@example.com',
        deviceName: 'Test Phone',
        heartbeatIntervalHours: 6,
        forwardingEnabled: false,
      },
    });
  });

  it('renders the settings title', async () => {
    const {getByText} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );
    await waitFor(() => {
      expect(getByText('Settings')).toBeTruthy();
    });
  });

  it('navigates back when back button is pressed', async () => {
    const {getByTestId} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );
    await act(async () => {
      fireEvent.press(getByTestId('back-button'));
    });
    expect(navigation.goBack).toHaveBeenCalled();
  });

  it('renders all input fields', async () => {
    const {getByTestId} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );
    await waitFor(() => {
      expect(getByTestId('brevo-input')).toBeTruthy();
      expect(getByTestId('to-email-input')).toBeTruthy();
      expect(getByTestId('from-email-input')).toBeTruthy();
      expect(getByTestId('device-name-input')).toBeTruthy();
    });
  });

  it('renders heartbeat interval options', async () => {
    const {getByTestId} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );
    await waitFor(() => {
      expect(getByTestId('heartbeat-1h')).toBeTruthy();
      expect(getByTestId('heartbeat-6h')).toBeTruthy();
      expect(getByTestId('heartbeat-12h')).toBeTruthy();
      expect(getByTestId('heartbeat-24h')).toBeTruthy();
    });
  });

  it('renders save and test email buttons', async () => {
    const {getByTestId} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );
    await waitFor(() => {
      expect(getByTestId('save-button')).toBeTruthy();
      expect(getByTestId('test-email-button')).toBeTruthy();
    });
  });

  it('shows Samsung-specific hint', async () => {
    const {getByText} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );
    await waitFor(() => {
      expect(getByText(/Never sleeping apps/)).toBeTruthy();
    });
  });

  it('renders filter mode options', async () => {
    const {getByTestId} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );
    await waitFor(() => {
      expect(getByTestId('filter-all')).toBeTruthy();
      expect(getByTestId('filter-whitelist')).toBeTruthy();
      expect(getByTestId('filter-blacklist')).toBeTruthy();
    });
  });

  it('renders save filters button', async () => {
    const {getByTestId} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );
    await waitFor(() => {
      expect(getByTestId('save-filters-button')).toBeTruthy();
    });
  });

  it('renders simulate SMS button', async () => {
    const {getByTestId} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );
    await waitFor(() => {
      expect(getByTestId('simulate-sms-button')).toBeTruthy();
    });
  });

  it('calls simulateIncomingSms when simulate button is pressed', async () => {
    const {SmsForwarder} = require('../src/native/SmsForwarderModule');
    const {getByTestId} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );
    await act(async () => {
      fireEvent.press(getByTestId('simulate-sms-button'));
    });
    expect(SmsForwarder.simulateIncomingSms).toHaveBeenCalledWith(
      '+15550199',
      expect.stringContaining('Test SMS'),
    );
  });

  it('shows filter list input when whitelist mode is selected', async () => {
    const {getByTestId, queryByTestId} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );

    // Initially in "all" mode — no filter list input
    await waitFor(() => {
      expect(queryByTestId('filter-list-input')).toBeNull();
    });

    // Switch to whitelist
    await act(async () => {
      fireEvent.press(getByTestId('filter-whitelist'));
    });

    await waitFor(() => {
      expect(getByTestId('filter-list-input')).toBeTruthy();
    });
  });

  it('preserves unsaved form edits when store config refreshes in the background', async () => {
    useAppStore.setState({
      config: {
        brevoApiKey: '',
        toEmail: '',
        fromEmail: '',
        deviceName: 'My Phone',
        heartbeatIntervalHours: 6,
        forwardingEnabled: false,
      },
    });

    const {getByTestId} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );

    await waitFor(() => {
      expect(getByTestId('brevo-input')).toBeTruthy();
    });

    await act(async () => {
      fireEvent.changeText(getByTestId('brevo-input'), 'xkeysib-unsaved-key');
      fireEvent.changeText(getByTestId('to-email-input'), 'new@example.com');
      fireEvent.changeText(getByTestId('from-email-input'), 'sender@example.com');
      fireEvent.changeText(getByTestId('device-name-input'), 'Galaxy S24');
      fireEvent.press(getByTestId('filter-whitelist'));
    });

    await act(async () => {
      fireEvent.changeText(getByTestId('filter-list-input'), '+15551234567');
    });

    // Simulate HomeScreen's 15s background poll or SMS event updating config in store
    await act(async () => {
      useAppStore.setState({
        config: {
          brevoApiKey: '',
          toEmail: '',
          fromEmail: '',
          deviceName: 'My Phone',
          heartbeatIntervalHours: 6,
          forwardingEnabled: true,
        },
      });
    });

    expect(getByTestId('brevo-input').props.value).toBe('xkeysib-unsaved-key');
    expect(getByTestId('to-email-input').props.value).toBe('new@example.com');
    expect(getByTestId('from-email-input').props.value).toBe('sender@example.com');
    expect(getByTestId('device-name-input').props.value).toBe('Galaxy S24');
    expect(getByTestId('filter-list-input').props.value).toBe('+15551234567');
  });

  it('renders app version and checks for updates without requiring a token', async () => {
    const {SmsForwarder} = require('../src/native/SmsForwarderModule');
    const {getByTestId, getByText, queryByTestId} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );

    await waitFor(() => {
      expect(getByText(/Installed version: v1\.0\.3 \(build 103\)/)).toBeTruthy();
    });

    expect(queryByTestId('github-token-input')).toBeNull();

    await act(async () => {
      fireEvent.press(getByTestId('check-update-button'));
    });

    expect(SmsForwarder.checkForUpdate).toHaveBeenCalled();
  });

  it('prompts to discard unsaved changes when pressing back after editing', async () => {
    const {getByTestId, getByText} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );

    await waitFor(() => {
      expect(getByTestId('device-name-input')).toBeTruthy();
    });

    await act(async () => {
      fireEvent.changeText(getByTestId('device-name-input'), 'Edited Phone');
    });

    await act(async () => {
      fireEvent.press(getByTestId('back-button'));
    });

    expect(navigation.goBack).not.toHaveBeenCalled();
    expect(getByText('Discard unsaved changes?')).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByTestId('confirm-sheet-confirm'));
    });

    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('requests Quick Settings Tile when Add Quick Settings Tile button is pressed', async () => {
    const {SmsForwarder} = require('../src/native/SmsForwarderModule');
    const {getByTestId} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );

    await act(async () => {
      fireEvent.press(getByTestId('add-quick-tile-button'));
    });

    expect(SmsForwarder.requestAddQuickSettingsTile).toHaveBeenCalled();
  });

  it('reveals webhook provider options and validates https URL before sending test heartbeat', async () => {
    const {SmsForwarder} = require('../src/native/SmsForwarderModule');
    const {getByTestId, queryByTestId, getByText} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );

    // Default mode is email — webhook input hidden
    await waitFor(() => {
      expect(queryByTestId('heartbeat-webhook-input')).toBeNull();
    });

    // Switch to Webhook mode
    await act(async () => {
      fireEvent.press(getByTestId('heartbeat-mode-webhook'));
    });

    await waitFor(() => {
      expect(getByTestId('heartbeat-webhook-input')).toBeTruthy();
      expect(getByTestId('webhook-type-healthchecks')).toBeTruthy();
      expect(getByTestId('webhook-type-uptime_kuma')).toBeTruthy();
      expect(getByTestId('webhook-type-generic')).toBeTruthy();
      expect(getByTestId('heartbeat-alert-switch')).toBeTruthy();
    });

    // Switch to Uptime Kuma preset and check provider hint
    await act(async () => {
      fireEvent.press(getByTestId('webhook-type-uptime_kuma'));
    });
    expect(getByText(/Uptime Kuma/)).toBeTruthy();

    // Invalid URL blocks test heartbeat
    await act(async () => {
      fireEvent.changeText(
        getByTestId('heartbeat-webhook-input'),
        'http://insecure.local/push',
      );
    });
    await act(async () => {
      fireEvent.press(getByTestId('test-heartbeat-button'));
    });
    expect(SmsForwarder.sendHeartbeat).not.toHaveBeenCalled();
    expect(getByText('Invalid Webhook URL')).toBeTruthy();

    // Valid HTTPS URL saves heartbeat settings and sends test ping
    await act(async () => {
      fireEvent.changeText(
        getByTestId('heartbeat-webhook-input'),
        'https://hc-ping.com/1234-5678',
      );
    });
    await act(async () => {
      fireEvent.press(getByTestId('test-heartbeat-button'));
    });

    expect(SmsForwarder.saveConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        heartbeatMode: 'webhook',
        heartbeatWebhookType: 'uptime_kuma',
        heartbeatWebhookUrl: 'https://hc-ping.com/1234-5678',
      }),
    );
    expect(SmsForwarder.sendHeartbeat).toHaveBeenCalled();
  });

  it('cancels scheduled heartbeat when mode is set to Off and saved', async () => {
    const {SmsForwarder} = require('../src/native/SmsForwarderModule');
    const {getByTestId, queryByTestId} = renderScreen(
      <SettingsScreen navigation={navigation} route={route} />,
    );

    await act(async () => {
      fireEvent.press(getByTestId('heartbeat-mode-off'));
    });

    expect(queryByTestId('test-heartbeat-button')).toBeNull();

    await act(async () => {
      fireEvent.press(getByTestId('save-heartbeat-button'));
    });

    expect(SmsForwarder.cancelHeartbeat).toHaveBeenCalled();
  });
});
