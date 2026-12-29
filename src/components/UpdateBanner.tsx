import React, {useCallback, useEffect} from 'react';
import {AppState, StyleSheet, View} from 'react-native';
import {Button, Card, ProgressBar, Text, useTheme} from 'react-native-paper';
import RNHapticFeedback from 'react-native-haptic-feedback';
import {
  SmsEventEmitter,
  SmsForwarder,
  type UpdateDownloadProgress,
} from '../native/SmsForwarderModule';
import {useAppStore} from '../store/useAppStore';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) {
    return '';
  }
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) {
    return `${mb.toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

let isResumingInstall = false;

export function UpdateBanner() {
  const theme = useTheme();
  const {
    availableUpdate,
    updateDismissed,
    setUpdateDismissed,
    updateStatus,
    setUpdateStatus,
    downloadProgress,
    setDownloadProgress,
    downloadedApkPath,
    setDownloadedApkPath,
    updateError,
    setUpdateError,
  } = useAppStore();

  useEffect(() => {
    const sub = SmsEventEmitter.addListener(
      'onUpdateDownloadProgress',
      (event: UpdateDownloadProgress) => {
        if (typeof event?.progress === 'number') {
          setDownloadProgress(event.progress);
        }
      },
    );
    return () => {
      sub.remove();
    };
  }, [setDownloadProgress]);

  // If the user returned from Android's "Install unknown apps" screen after
  // granting permission, automatically launch the installer for the downloaded APK.
  useEffect(() => {
    if (updateStatus !== 'needs_permission' || !downloadedApkPath) {
      return;
    }
    const sub = AppState.addEventListener('change', async nextState => {
      if (
        nextState !== 'active' ||
        isResumingInstall ||
        useAppStore.getState().updateStatus !== 'needs_permission'
      ) {
        return;
      }
      isResumingInstall = true;
      try {
        const granted = await SmsForwarder.canInstallPackages();
        if (granted) {
          const launched =
            await SmsForwarder.installDownloadedApk(downloadedApkPath);
          if (launched) {
            setUpdateStatus('idle');
            setUpdateError(null);
          }
        }
      } catch (e: any) {
        setUpdateStatus('error');
        setUpdateError(e?.message || 'Could not launch installer.');
      } finally {
        isResumingInstall = false;
      }
    });
    return () => {
      sub.remove();
    };
  }, [updateStatus, downloadedApkPath, setUpdateStatus, setUpdateError]);

  const handleDownloadAndInstall = useCallback(async () => {
    if (!availableUpdate) {
      return;
    }
    RNHapticFeedback.trigger('impactLight');
    setUpdateStatus('downloading');
    setDownloadProgress(0);
    setUpdateError(null);

    try {
      const result = await SmsForwarder.downloadAndInstallUpdate(
        availableUpdate.assetUrl,
        availableUpdate.assetName,
        availableUpdate.assetSha256,
      );
      setDownloadedApkPath(result.filePath);
      if (result.needsInstallPermission) {
        setUpdateStatus('needs_permission');
        SmsForwarder.requestInstallPackagesPermission();
      } else {
        setUpdateStatus('idle');
      }
    } catch (e: any) {
      setUpdateStatus('error');
      setUpdateError(e?.message || 'Could not download update.');
    }
  }, [
    availableUpdate,
    setDownloadProgress,
    setDownloadedApkPath,
    setUpdateError,
    setUpdateStatus,
  ]);

  const handleOpenPermissionSettings = useCallback(() => {
    SmsForwarder.requestInstallPackagesPermission();
  }, []);

  const handleInstallDownloaded = useCallback(async () => {
    if (!downloadedApkPath) {
      return handleDownloadAndInstall();
    }
    try {
      const granted = await SmsForwarder.canInstallPackages();
      if (!granted) {
        SmsForwarder.requestInstallPackagesPermission();
        return;
      }
      await SmsForwarder.installDownloadedApk(downloadedApkPath);
      setUpdateStatus('idle');
      setUpdateError(null);
    } catch (e: any) {
      setUpdateStatus('error');
      setUpdateError(e?.message || 'Could not launch installer.');
    }
  }, [
    downloadedApkPath,
    handleDownloadAndInstall,
    setUpdateError,
    setUpdateStatus,
  ]);

  const handleDismiss = useCallback(() => {
    setUpdateDismissed(true);
  }, [setUpdateDismissed]);

  if (!availableUpdate || updateDismissed) {
    return null;
  }

  const isError = updateStatus === 'error';
  const containerColor = isError
    ? theme.colors.errorContainer
    : theme.colors.primaryContainer;
  const contentColor = isError
    ? theme.colors.onErrorContainer
    : theme.colors.onPrimaryContainer;

  const sizeLabel = formatBytes(availableUpdate.assetSize);
  const subtitle = sizeLabel
    ? `v${availableUpdate.currentVersionName} → v${availableUpdate.latestVersionName} · ${sizeLabel}`
    : `v${availableUpdate.currentVersionName} → v${availableUpdate.latestVersionName}`;
  const pct = Math.round(Math.max(0, Math.min(1, downloadProgress)) * 100);

  return (
    <Card
      mode="contained"
      style={[styles.card, {backgroundColor: containerColor}]}
      testID="update-banner">
      <Card.Content style={styles.content}>
        <Text
          variant="titleSmall"
          style={[styles.title, {color: contentColor}]}>
          Update available — v{availableUpdate.latestVersionName}
        </Text>
        <Text variant="bodySmall" style={{color: contentColor}}>
          {subtitle}
        </Text>

        {updateStatus === 'downloading' && (
          <View style={styles.progressWrap} testID="update-progress">
            <ProgressBar
              progress={downloadProgress}
              color={contentColor}
              style={styles.progressBar}
            />
            <Text variant="labelSmall" style={{color: contentColor}}>
              Downloading update… {pct}%
            </Text>
          </View>
        )}

        {updateStatus === 'needs_permission' && (
          <View style={styles.sectionGap}>
            <Text variant="bodySmall" style={{color: contentColor}}>
              Enable “Install unknown apps” for SMS Forwarder, then return here
              or tap Install.
            </Text>
            <View style={styles.actions}>
              <Button
                mode="contained"
                contentStyle={styles.buttonContent}
                onPress={handleOpenPermissionSettings}
                testID="update-permission-button">
                Allow Permission
              </Button>
              <Button
                mode="contained-tonal"
                contentStyle={styles.buttonContent}
                onPress={handleInstallDownloaded}
                testID="update-install-ready-button">
                Install
              </Button>
              <Button
                mode="text"
                contentStyle={styles.buttonContent}
                textColor={contentColor}
                onPress={handleDismiss}
                testID="update-dismiss-button">
                Later
              </Button>
            </View>
          </View>
        )}

        {isError && (
          <View style={styles.sectionGap}>
            <Text
              variant="bodySmall"
              style={{color: contentColor}}
              testID="update-error-text">
              {updateError || 'Update failed.'}
            </Text>
            <View style={styles.actions}>
              <Button
                mode="contained"
                buttonColor={theme.colors.error}
                textColor={theme.colors.onError}
                contentStyle={styles.buttonContent}
                onPress={handleDownloadAndInstall}
                testID="update-retry-button">
                Retry
              </Button>
              <Button
                mode="text"
                contentStyle={styles.buttonContent}
                textColor={contentColor}
                onPress={handleDismiss}
                testID="update-dismiss-button">
                Later
              </Button>
            </View>
          </View>
        )}

        {updateStatus === 'idle' && (
          <View style={styles.actions}>
            <Button
              mode="contained"
              icon="download"
              contentStyle={styles.buttonContent}
              onPress={handleDownloadAndInstall}
              testID="update-install-button">
              Download &amp; Install
            </Button>
            <Button
              mode="text"
              contentStyle={styles.buttonContent}
              textColor={contentColor}
              onPress={handleDismiss}
              testID="update-dismiss-button">
              Later
            </Button>
          </View>
        )}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 8,
    marginBottom: 8,
    borderRadius: 18,
  },
  content: {
    gap: 6,
  },
  title: {
    fontWeight: '700',
  },
  progressWrap: {
    marginTop: 6,
    gap: 6,
  },
  progressBar: {
    height: 6,
    borderRadius: 3,
  },
  sectionGap: {
    marginTop: 4,
    gap: 8,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  buttonContent: {
    minHeight: 48,
  },
});
