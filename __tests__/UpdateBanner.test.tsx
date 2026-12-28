import React from 'react';
import {fireEvent, waitFor, act} from '@testing-library/react-native';
import {UpdateBanner} from '../src/components/UpdateBanner';
import {SmsForwarder} from '../src/native/SmsForwarderModule';
import {useAppStore} from '../src/store/useAppStore';
import {renderScreen} from './test-utils';

const MOCK_UPDATE = {
  updateAvailable: true,
  authRequired: false,
  currentVersionName: '1.0.3',
  currentVersionCode: 103,
  latestVersionName: '1.0.4',
  latestVersionCode: 104,
  tagName: 'v1.0.4',
  releaseNotes: 'Bug fixes',
  assetName: 'sms-forwarder-v1.0.4.apk',
  assetUrl: 'https://api.github.com/repos/bgou/sms-forwarder/releases/assets/99',
  assetSize: 29360128,
  assetSha256: 'abc123',
  htmlUrl: 'https://github.com/bgou/sms-forwarder/releases/tag/v1.0.4',
};

describe('UpdateBanner', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({
      availableUpdate: MOCK_UPDATE,
      updateDismissed: false,
      updateStatus: 'idle',
      downloadProgress: 0,
      downloadedApkPath: null,
      updateError: null,
    });
  });

  it('renders nothing when no update is available', () => {
    useAppStore.setState({availableUpdate: null});
    const {queryByTestId} = renderScreen(<UpdateBanner />);
    expect(queryByTestId('update-banner')).toBeNull();
  });

  it('shows version and size and allows dismissing for the session', async () => {
    const {getByTestId, getByText, queryByTestId} = renderScreen(
      <UpdateBanner />,
    );

    expect(getByText('Update available — v1.0.4')).toBeTruthy();
    expect(getByText(/v1\.0\.3 → v1\.0\.4/)).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByTestId('update-dismiss-button'));
    });

    expect(queryByTestId('update-banner')).toBeNull();
  });

  it('downloads and installs APK on approval', async () => {
    const {getByTestId} = renderScreen(<UpdateBanner />);

    await act(async () => {
      fireEvent.press(getByTestId('update-install-button'));
    });

    expect(SmsForwarder.downloadAndInstallUpdate).toHaveBeenCalledWith(
      MOCK_UPDATE.assetUrl,
      MOCK_UPDATE.assetName,
      MOCK_UPDATE.assetSha256,
    );
    expect(useAppStore.getState().updateStatus).toBe('idle');
  });

  it('opens install permission settings when unknown-apps permission is missing', async () => {
    (SmsForwarder.downloadAndInstallUpdate as jest.Mock).mockResolvedValueOnce({
      filePath: '/cache/updates/sms-forwarder-v1.0.4.apk',
      installedPromptLaunched: false,
      needsInstallPermission: true,
    });

    const {getByTestId} = renderScreen(<UpdateBanner />);

    await act(async () => {
      fireEvent.press(getByTestId('update-install-button'));
    });

    expect(SmsForwarder.requestInstallPackagesPermission).toHaveBeenCalled();
    await waitFor(() => {
      expect(getByTestId('update-permission-button')).toBeTruthy();
    });
  });

  it('shows error state and allows retry when download fails', async () => {
    (SmsForwarder.downloadAndInstallUpdate as jest.Mock).mockRejectedValueOnce(
      new Error('Network timeout'),
    );

    const {getByTestId, getByText} = renderScreen(<UpdateBanner />);

    await act(async () => {
      fireEvent.press(getByTestId('update-install-button'));
    });

    await waitFor(() => {
      expect(getByText('Network timeout')).toBeTruthy();
      expect(getByTestId('update-retry-button')).toBeTruthy();
    });
  });
});
