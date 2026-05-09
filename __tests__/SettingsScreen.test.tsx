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
});
