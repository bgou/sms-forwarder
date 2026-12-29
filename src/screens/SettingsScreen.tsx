import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput as RNTextInput,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {
  Appbar,
  Button,
  Card,
  HelperText,
  Icon,
  List,
  SegmentedButtons,
  Text,
  TextInput,
  useTheme,
} from 'react-native-paper';
import RNHapticFeedback from 'react-native-haptic-feedback';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {
  SmsForwarder,
  type AppVersionInfo,
} from '../native/SmsForwarderModule';
import {useAppStore} from '../store/useAppStore';
import {isValidEmail} from '../utils/formatters';
import {useConfirmSheet} from '../hooks/useConfirmSheet';
import {UpdateBanner} from '../components/UpdateBanner';
import type {RootStackParamList} from '../navigation/AppNavigator';

type SettingsScreenProps = NativeStackScreenProps<RootStackParamList, 'Settings'>;

const HEARTBEAT_OPTIONS = ['1', '6', '12', '24'];

interface SavedConfigSnapshot {
  brevoApiKey: string;
  toEmail: string;
  fromEmail: string;
  deviceName: string;
  heartbeatIntervalHours: number;
}

interface SavedFilterSnapshot {
  mode: 'all' | 'whitelist' | 'blacklist';
  listText: string;
}

export function SettingsScreen({navigation}: SettingsScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {
    config,
    setConfig,
    setAvailableUpdate,
    setUpdateDismissed,
    setUpdateStatus,
    setUpdateError,
  } = useAppStore();
  const {Sheet, showSuccess, showError, showConfirm} = useConfirmSheet();

  const [brevoApiKey, setBrevoApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [toEmail, setToEmail] = useState('');
  const [fromEmail, setFromEmail] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [heartbeatInterval, setHeartbeatInterval] = useState(6);
  const [appVersion, setAppVersion] = useState<AppVersionInfo | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [batteryOptDisabled, setBatteryOptDisabled] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'whitelist' | 'blacklist'>('all');
  const [filterListText, setFilterListText] = useState('');
  const [isFilterSaving, setIsFilterSaving] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);

  const hasHydratedConfigRef = useRef(false);
  const allowLeaveRef = useRef(false);
  const [savedConfig, setSavedConfig] = useState<SavedConfigSnapshot | null>(null);
  const [savedFilters, setSavedFilters] = useState<SavedFilterSnapshot>({
    mode: 'all',
    listText: '',
  });

  const toEmailRef = useRef<RNTextInput>(null);
  const fromEmailRef = useRef<RNTextInput>(null);
  const deviceNameRef = useRef<RNTextInput>(null);

  useEffect(() => {
    if (config && !hasHydratedConfigRef.current) {
      hasHydratedConfigRef.current = true;
      setBrevoApiKey(config.brevoApiKey);
      setToEmail(config.toEmail);
      setFromEmail(config.fromEmail);
      setDeviceName(config.deviceName);
      setHeartbeatInterval(config.heartbeatIntervalHours);
      setSavedConfig({
        brevoApiKey: config.brevoApiKey,
        toEmail: config.toEmail,
        fromEmail: config.fromEmail,
        deviceName: config.deviceName,
        heartbeatIntervalHours: config.heartbeatIntervalHours,
      });
    }
  }, [config]);

  useEffect(() => {
    SmsForwarder.isBatteryOptimizationDisabled().then(setBatteryOptDisabled);
    Promise.all([SmsForwarder.getFilterMode(), SmsForwarder.getFilterList()])
      .then(([mode, list]) => {
        const normalizedMode = mode as 'all' | 'whitelist' | 'blacklist';
        const listText = list.join('\n');
        setFilterMode(normalizedMode);
        setFilterListText(listText);
        setSavedFilters({mode: normalizedMode, listText});
      })
      .catch(() => {});
    SmsForwarder.getAppVersion()
      .then(setAppVersion)
      .catch(() => {});
  }, []);

  const hasUnsavedChanges = useMemo(() => {
    const configDirty = savedConfig
      ? brevoApiKey !== savedConfig.brevoApiKey ||
        toEmail !== savedConfig.toEmail ||
        fromEmail !== savedConfig.fromEmail ||
        deviceName !== savedConfig.deviceName ||
        heartbeatInterval !== savedConfig.heartbeatIntervalHours
      : false;
    const filtersDirty =
      filterMode !== savedFilters.mode ||
      filterListText !== savedFilters.listText;
    return configDirty || filtersDirty;
  }, [
    savedConfig,
    brevoApiKey,
    toEmail,
    fromEmail,
    deviceName,
    heartbeatInterval,
    savedFilters,
    filterMode,
    filterListText,
  ]);

  useEffect(() => {
    return navigation.addListener('beforeRemove', e => {
      if (!hasUnsavedChanges || allowLeaveRef.current) {
        return;
      }
      e.preventDefault();
      showConfirm({
        title: 'Discard unsaved changes?',
        body: 'You have unsaved edits in Settings. Leave without saving?',
        confirmLabel: 'Discard',
        cancelLabel: 'Keep Editing',
        variant: 'error',
        onConfirm: () => {
          allowLeaveRef.current = true;
          navigation.dispatch(e.data.action);
        },
      });
    });
  }, [navigation, hasUnsavedChanges, showConfirm]);

  const onBack = useCallback(() => {
    if (!hasUnsavedChanges) {
      navigation.goBack();
      return;
    }
    showConfirm({
      title: 'Discard unsaved changes?',
      body: 'You have unsaved edits in Settings. Leave without saving?',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep Editing',
      variant: 'error',
      onConfirm: () => {
        allowLeaveRef.current = true;
        navigation.goBack();
      },
    });
  }, [hasUnsavedChanges, navigation, showConfirm]);

  const handleSave = useCallback(async () => {
    if (!isValidEmail(toEmail)) {
      showError('Invalid Email', 'Please enter a valid destination email.');
      return;
    }
    if (!isValidEmail(fromEmail)) {
      showError('Invalid Email', 'Please enter a valid sender email.');
      return;
    }
    if (!brevoApiKey.trim()) {
      showError('Missing API Key', 'Please enter your Brevo API key.');
      return;
    }

    RNHapticFeedback.trigger('impactLight');
    setIsSaving(true);
    try {
      const newConfig = {
        brevoApiKey,
        toEmail,
        fromEmail,
        deviceName: deviceName || 'My Phone',
        heartbeatIntervalHours: heartbeatInterval,
      };
      await SmsForwarder.saveConfig(newConfig);
      const running = await SmsForwarder.isServiceRunning();
      if (running) {
        await SmsForwarder.scheduleHeartbeat();
      }
      const updated = await SmsForwarder.getConfig();
      setConfig(updated);
      setBrevoApiKey(updated.brevoApiKey);
      setToEmail(updated.toEmail);
      setFromEmail(updated.fromEmail);
      setDeviceName(updated.deviceName);
      setHeartbeatInterval(updated.heartbeatIntervalHours);
      setSavedConfig({
        brevoApiKey: updated.brevoApiKey,
        toEmail: updated.toEmail,
        fromEmail: updated.fromEmail,
        deviceName: updated.deviceName,
        heartbeatIntervalHours: updated.heartbeatIntervalHours,
      });
      showSuccess('Saved', 'Configuration saved successfully.');
    } catch (_e) {
      showError('Error', 'Failed to save configuration.');
    } finally {
      setIsSaving(false);
    }
  }, [
    brevoApiKey,
    toEmail,
    fromEmail,
    deviceName,
    heartbeatInterval,
    setConfig,
    showSuccess,
    showError,
  ]);

  const handleSaveFilters = useCallback(async () => {
    setIsFilterSaving(true);
    try {
      await SmsForwarder.setFilterMode(filterMode);
      const numbers = filterListText
        .split('\n')
        .map(n => n.trim())
        .filter(n => n.length > 0);
      await SmsForwarder.setFilterList(numbers);
      const normalizedText = numbers.join('\n');
      setFilterListText(normalizedText);
      setSavedFilters({mode: filterMode, listText: normalizedText});
      showSuccess('Saved', 'Filter settings saved.');
    } catch (_e) {
      showError('Error', 'Failed to save filter settings.');
    } finally {
      setIsFilterSaving(false);
    }
  }, [filterMode, filterListText, showSuccess, showError]);

  const handleTestEmail = useCallback(async () => {
    setIsTesting(true);
    try {
      await SmsForwarder.sendTestEmail();
      showSuccess('Sent', 'Test email sent — check your inbox.');
    } catch (e: any) {
      showError('Failed', e?.message || 'Could not send test email.');
    } finally {
      setIsTesting(false);
    }
  }, [showSuccess, showError]);

  const handleSimulateSms = useCallback(async () => {
    setIsSimulating(true);
    try {
      await SmsForwarder.simulateIncomingSms(
        '+15550199',
        'Test SMS — simulated at ' + new Date().toLocaleTimeString(),
      );
      showSuccess('Queued', 'Fake SMS queued. It will be forwarded shortly.');
    } catch (e: any) {
      showError('Failed', e?.message || 'Could not simulate SMS.');
    } finally {
      setIsSimulating(false);
    }
  }, [showSuccess, showError]);

  const handleCheckForUpdates = useCallback(async () => {
    RNHapticFeedback.trigger('impactLight');
    setIsCheckingUpdate(true);
    try {
      const info = await SmsForwarder.checkForUpdate();
      if (info.updateAvailable) {
        setAvailableUpdate(info);
        setUpdateDismissed(false);
        setUpdateStatus('idle');
        setUpdateError(null);
      } else {
        setAvailableUpdate(null);
        showSuccess(
          'Up to Date',
          `You are running the latest version (v${info.currentVersionName}).`,
        );
      }
    } catch (e: any) {
      showError('Update Check Failed', e?.message || 'Could not check for updates.');
    } finally {
      setIsCheckingUpdate(false);
    }
  }, [
    setAvailableUpdate,
    setUpdateDismissed,
    setUpdateError,
    setUpdateStatus,
    showError,
    showSuccess,
  ]);

  return (
    <View
      style={[styles.container, {backgroundColor: theme.colors.background}]}>
      <Appbar.Header mode="small" elevated={false}>
        <Appbar.BackAction onPress={onBack} testID="back-button" />
        <Appbar.Content title="Settings" titleStyle={styles.appbarTitle} />
      </Appbar.Header>

      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'android' ? 'height' : 'padding'}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            {
              paddingBottom: 24 + insets.bottom,
              paddingLeft: 16 + insets.left,
              paddingRight: 16 + insets.right,
            },
          ]}
          keyboardShouldPersistTaps="handled">
          <View style={styles.adaptiveColumn}>
            <List.Section>
              <List.Subheader style={styles.subheader}>Email</List.Subheader>
              <TextInput
                mode="outlined"
                label="Brevo API Key"
                value={brevoApiKey}
                onChangeText={setBrevoApiKey}
                placeholder="xkeysib-xxxxx..."
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry={!showApiKey}
                returnKeyType="next"
                onSubmitEditing={() => toEmailRef.current?.focus()}
                right={
                  <TextInput.Icon
                    icon={showApiKey ? 'eye-off' : 'eye'}
                    accessibilityLabel={
                      showApiKey ? 'Hide Brevo API key' : 'Show Brevo API key'
                    }
                    onPress={() => setShowApiKey(v => !v)}
                  />
                }
                style={styles.input}
                testID="brevo-input"
              />
              <TextInput
                ref={toEmailRef}
                mode="outlined"
                label="Destination Email"
                value={toEmail}
                onChangeText={setToEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                onSubmitEditing={() => fromEmailRef.current?.focus()}
                style={styles.input}
                testID="to-email-input"
              />
              <TextInput
                ref={fromEmailRef}
                mode="outlined"
                label="Sender Email (Brevo verified)"
                value={fromEmail}
                onChangeText={setFromEmail}
                placeholder="sms-forwarder@yourdomain.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                onSubmitEditing={() => deviceNameRef.current?.focus()}
                style={styles.input}
                testID="from-email-input"
              />
              <TextInput
                ref={deviceNameRef}
                mode="outlined"
                label="Device Name"
                value={deviceName}
                onChangeText={setDeviceName}
                placeholder="My Phone"
                returnKeyType="done"
                style={styles.input}
                testID="device-name-input"
              />
            </List.Section>

            <List.Section>
              <List.Subheader style={styles.subheader}>Heartbeat</List.Subheader>
              <SegmentedButtons
                value={String(heartbeatInterval)}
                onValueChange={v => setHeartbeatInterval(Number(v))}
                buttons={HEARTBEAT_OPTIONS.map(h => ({
                  value: h,
                  label: `${h}h`,
                  testID: `heartbeat-${h}h`,
                }))}
                style={styles.segmented}
              />
            </List.Section>

            <View style={styles.actions}>
              <Button
                mode="contained"
                onPress={handleSave}
                loading={isSaving}
                disabled={isSaving}
                style={styles.action}
                contentStyle={styles.actionContent}
                testID="save-button">
                Save Configuration
              </Button>
              <Button
                mode="contained-tonal"
                onPress={handleTestEmail}
                loading={isTesting}
                disabled={isTesting}
                icon="email-fast-outline"
                style={styles.action}
                contentStyle={styles.actionContent}
                testID="test-email-button">
                Send Test Email
              </Button>
              <Button
                mode="outlined"
                onPress={handleSimulateSms}
                loading={isSimulating}
                disabled={isSimulating}
                icon="message-text-outline"
                style={styles.action}
                contentStyle={styles.actionContent}
                testID="simulate-sms-button">
                Simulate Incoming SMS
              </Button>
            </View>

            <List.Section>
              <List.Subheader style={styles.subheader}>SMS Filters</List.Subheader>
              <SegmentedButtons
                value={filterMode}
                onValueChange={v => setFilterMode(v as any)}
                buttons={[
                  {value: 'all', label: 'All', testID: 'filter-all'},
                  {value: 'whitelist', label: 'Allow', testID: 'filter-whitelist'},
                  {value: 'blacklist', label: 'Block', testID: 'filter-blacklist'},
                ]}
                style={styles.segmented}
              />
              {filterMode !== 'all' && (
                <TextInput
                  mode="outlined"
                  label="Phone numbers (one per line)"
                  value={filterListText}
                  onChangeText={setFilterListText}
                  placeholder={'+15550100\n+15559999'}
                  multiline
                  style={[styles.input, styles.multiline]}
                  testID="filter-list-input"
                />
              )}
              <Button
                mode="contained"
                onPress={handleSaveFilters}
                loading={isFilterSaving}
                disabled={isFilterSaving}
                style={styles.action}
                contentStyle={styles.actionContent}
                testID="save-filters-button">
                Save Filters
              </Button>
            </List.Section>

            <List.Section>
              <List.Subheader style={styles.subheader}>
                Battery Optimization
              </List.Subheader>
              {batteryOptDisabled ? (
                <Card
                  mode="contained"
                  accessible
                  accessibilityRole="text"
                  style={[
                    styles.statusCard,
                    {backgroundColor: theme.colors.primaryContainer},
                  ]}
                  testID="battery-opt-status-card">
                  <Card.Content style={styles.statusCardContent}>
                    <Icon
                      source="check-circle-outline"
                      size={22}
                      color={theme.colors.onPrimaryContainer}
                    />
                    <Text
                      variant="bodyMedium"
                      style={[
                        styles.statusCardText,
                        {color: theme.colors.onPrimaryContainer},
                      ]}>
                      Battery optimization is disabled for this app.
                    </Text>
                  </Card.Content>
                </Card>
              ) : (
                <Button
                  mode="contained-tonal"
                  icon="battery-alert"
                  onPress={SmsForwarder.requestDisableBatteryOptimization}
                  style={styles.action}
                  contentStyle={styles.actionContent}
                  testID="battery-opt-button">
                  Disable Battery Optimization
                </Button>
              )}
              <HelperText
                type="info"
                visible
                style={[styles.hint, {color: theme.colors.onSurfaceVariant}]}>
                On Samsung devices, also go to Settings &gt; Battery &gt;
                Background usage limits &gt; Never sleeping apps and add SMS
                Forwarder.
              </HelperText>
            </List.Section>

            <List.Section>
              <List.Subheader style={styles.subheader}>App Updates</List.Subheader>
              {appVersion && (
                <Text
                  variant="bodySmall"
                  style={[
                    styles.versionText,
                    {color: theme.colors.onSurfaceVariant},
                  ]}
                  testID="app-version-text">
                  Installed version: v{appVersion.versionName} (build{' '}
                  {appVersion.versionCode})
                </Text>
              )}
              <UpdateBanner />
              <Button
                mode="contained-tonal"
                icon="update"
                onPress={handleCheckForUpdates}
                loading={isCheckingUpdate}
                disabled={isCheckingUpdate}
                style={styles.action}
                contentStyle={styles.actionContent}
                testID="check-update-button">
                Check for Updates
              </Button>
            </List.Section>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {Sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  appbarTitle: {fontWeight: '700'},
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  adaptiveColumn: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  subheader: {
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    fontSize: 12,
  },
  input: {
    marginVertical: 6,
  },
  multiline: {
    minHeight: 100,
  },
  segmented: {
    marginHorizontal: 12,
    marginVertical: 4,
  },
  actions: {
    gap: 8,
    marginTop: 4,
  },
  action: {
    borderRadius: 999,
    marginHorizontal: 12,
  },
  actionContent: {
    minHeight: 48,
    paddingVertical: 6,
  },
  statusCard: {
    marginHorizontal: 12,
    marginBottom: 4,
    borderRadius: 16,
  },
  statusCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  statusCardText: {
    flex: 1,
    fontWeight: '500',
  },
  hint: {
    paddingHorizontal: 16,
  },
  versionText: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
});
