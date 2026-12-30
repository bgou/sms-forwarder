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
  SegmentedButtons,
  Switch,
  Text,
  TextInput,
  useTheme,
} from 'react-native-paper';
import RNHapticFeedback from 'react-native-haptic-feedback';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {
  SmsForwarder,
  type AppVersionInfo,
  type HeartbeatMode,
  type HeartbeatWebhookType,
} from '../native/SmsForwarderModule';
import {useAppStore} from '../store/useAppStore';
import {isValidEmail, isValidHttpsUrl} from '../utils/formatters';
import {useConfirmSheet} from '../hooks/useConfirmSheet';
import {UpdateBanner} from '../components/UpdateBanner';
import type {RootStackParamList} from '../navigation/AppNavigator';

type SettingsScreenProps = NativeStackScreenProps<RootStackParamList, 'Settings'>;

const HEARTBEAT_OPTIONS = ['1', '6', '12', '24'];

const WEBHOOK_PROVIDER_META: Record<
  HeartbeatWebhookType,
  {placeholder: string; hint: string; alertHint: string}
> = {
  healthchecks: {
    placeholder: 'https://hc-ping.com/your-uuid',
    hint: 'Create a free check at healthchecks.io and paste its ping URL. Silent when healthy; alerts only if a ping is missed.',
    alertHint: 'Appends /fail when battery ≤ 15% or SMS are queued.',
  },
  uptime_kuma: {
    placeholder: 'https://kuma.example.com/api/push/your-token',
    hint: 'Create a Push monitor in Uptime Kuma and paste its Push URL. Sends GET with status and battery/queue summary.',
    alertHint: 'Sends status=down when battery ≤ 15% or SMS are queued.',
  },
  generic: {
    placeholder: 'https://your-endpoint.example.com/heartbeat',
    hint: 'Works with Home Assistant, Better Stack, Cloudflare Workers, or any HTTPS endpoint (POST JSON payload).',
    alertHint: 'Sets JSON status to "warning" when battery ≤ 15% or SMS are queued.',
  },
};

interface SavedConfigSnapshot {
  brevoApiKey: string;
  toEmail: string;
  fromEmail: string;
  deviceName: string;
  heartbeatIntervalHours: number;
  heartbeatMode: HeartbeatMode;
  heartbeatWebhookUrl: string;
  heartbeatWebhookType: HeartbeatWebhookType;
  heartbeatAlertOnIssues: boolean;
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
  const [heartbeatMode, setHeartbeatMode] = useState<HeartbeatMode>('email');
  const [heartbeatWebhookType, setHeartbeatWebhookType] =
    useState<HeartbeatWebhookType>('healthchecks');
  const [heartbeatWebhookUrl, setHeartbeatWebhookUrl] = useState('');
  const [heartbeatAlertOnIssues, setHeartbeatAlertOnIssues] = useState(true);
  const [appVersion, setAppVersion] = useState<AppVersionInfo | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isHeartbeatSaving, setIsHeartbeatSaving] = useState(false);
  const [isTestingHeartbeat, setIsTestingHeartbeat] = useState(false);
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
      const mode: HeartbeatMode = config.heartbeatMode ?? 'email';
      const webhookUrl = config.heartbeatWebhookUrl ?? '';
      const webhookType: HeartbeatWebhookType =
        config.heartbeatWebhookType ?? 'healthchecks';
      const alertOnIssues = config.heartbeatAlertOnIssues ?? true;

      setBrevoApiKey(config.brevoApiKey);
      setToEmail(config.toEmail);
      setFromEmail(config.fromEmail);
      setDeviceName(config.deviceName);
      setHeartbeatInterval(config.heartbeatIntervalHours);
      setHeartbeatMode(mode);
      setHeartbeatWebhookUrl(webhookUrl);
      setHeartbeatWebhookType(webhookType);
      setHeartbeatAlertOnIssues(alertOnIssues);
      setSavedConfig({
        brevoApiKey: config.brevoApiKey,
        toEmail: config.toEmail,
        fromEmail: config.fromEmail,
        deviceName: config.deviceName,
        heartbeatIntervalHours: config.heartbeatIntervalHours,
        heartbeatMode: mode,
        heartbeatWebhookUrl: webhookUrl,
        heartbeatWebhookType: webhookType,
        heartbeatAlertOnIssues: alertOnIssues,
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
        heartbeatInterval !== savedConfig.heartbeatIntervalHours ||
        heartbeatMode !== savedConfig.heartbeatMode ||
        heartbeatWebhookUrl !== savedConfig.heartbeatWebhookUrl ||
        heartbeatWebhookType !== savedConfig.heartbeatWebhookType ||
        heartbeatAlertOnIssues !== savedConfig.heartbeatAlertOnIssues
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
    heartbeatMode,
    heartbeatWebhookUrl,
    heartbeatWebhookType,
    heartbeatAlertOnIssues,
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

  const syncHeartbeatSchedule = useCallback(async (mode: HeartbeatMode) => {
    if (mode === 'off') {
      await SmsForwarder.cancelHeartbeat();
      return;
    }
    const running = await SmsForwarder.isServiceRunning();
    if (running) {
      await SmsForwarder.scheduleHeartbeat();
    }
  }, []);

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
    if (
      (heartbeatMode === 'webhook' || heartbeatMode === 'both') &&
      !isValidHttpsUrl(heartbeatWebhookUrl)
    ) {
      showError(
        'Invalid Webhook URL',
        'Please enter a valid https:// heartbeat webhook URL.',
      );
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
        heartbeatMode,
        heartbeatWebhookUrl: heartbeatWebhookUrl.trim(),
        heartbeatWebhookType,
        heartbeatAlertOnIssues,
      };
      await SmsForwarder.saveConfig(newConfig);
      await syncHeartbeatSchedule(heartbeatMode);
      const updated = await SmsForwarder.getConfig();
      const updatedMode: HeartbeatMode = updated.heartbeatMode ?? heartbeatMode;
      const updatedWebhookUrl =
        updated.heartbeatWebhookUrl ?? heartbeatWebhookUrl.trim();
      const updatedWebhookType: HeartbeatWebhookType =
        updated.heartbeatWebhookType ?? heartbeatWebhookType;
      const updatedAlertOnIssues =
        updated.heartbeatAlertOnIssues ?? heartbeatAlertOnIssues;

      setConfig(updated);
      setBrevoApiKey(updated.brevoApiKey);
      setToEmail(updated.toEmail);
      setFromEmail(updated.fromEmail);
      setDeviceName(updated.deviceName);
      setHeartbeatInterval(updated.heartbeatIntervalHours);
      setHeartbeatMode(updatedMode);
      setHeartbeatWebhookUrl(updatedWebhookUrl);
      setHeartbeatWebhookType(updatedWebhookType);
      setHeartbeatAlertOnIssues(updatedAlertOnIssues);
      setSavedConfig({
        brevoApiKey: updated.brevoApiKey,
        toEmail: updated.toEmail,
        fromEmail: updated.fromEmail,
        deviceName: updated.deviceName,
        heartbeatIntervalHours: updated.heartbeatIntervalHours,
        heartbeatMode: updatedMode,
        heartbeatWebhookUrl: updatedWebhookUrl,
        heartbeatWebhookType: updatedWebhookType,
        heartbeatAlertOnIssues: updatedAlertOnIssues,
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
    heartbeatMode,
    heartbeatWebhookUrl,
    heartbeatWebhookType,
    heartbeatAlertOnIssues,
    syncHeartbeatSchedule,
    setConfig,
    showSuccess,
    showError,
  ]);

  const persistHeartbeatOnly = useCallback(async () => {
    const trimmedUrl = heartbeatWebhookUrl.trim();
    if (
      (heartbeatMode === 'webhook' || heartbeatMode === 'both') &&
      !isValidHttpsUrl(trimmedUrl)
    ) {
      showError(
        'Invalid Webhook URL',
        'Please enter a valid https:// heartbeat webhook URL.',
      );
      return false;
    }

    await SmsForwarder.saveConfig({
      heartbeatIntervalHours: heartbeatInterval,
      heartbeatMode,
      heartbeatWebhookUrl: trimmedUrl,
      heartbeatWebhookType,
      heartbeatAlertOnIssues,
    });
    await syncHeartbeatSchedule(heartbeatMode);
    const updated = await SmsForwarder.getConfig();
    setConfig(updated);
    setHeartbeatWebhookUrl(trimmedUrl);
    setSavedConfig(prev => ({
      brevoApiKey: prev?.brevoApiKey ?? updated.brevoApiKey,
      toEmail: prev?.toEmail ?? updated.toEmail,
      fromEmail: prev?.fromEmail ?? updated.fromEmail,
      deviceName: prev?.deviceName ?? updated.deviceName,
      heartbeatIntervalHours: heartbeatInterval,
      heartbeatMode,
      heartbeatWebhookUrl: trimmedUrl,
      heartbeatWebhookType,
      heartbeatAlertOnIssues,
    }));
    return true;
  }, [
    heartbeatInterval,
    heartbeatMode,
    heartbeatWebhookUrl,
    heartbeatWebhookType,
    heartbeatAlertOnIssues,
    syncHeartbeatSchedule,
    setConfig,
    showError,
  ]);

  const handleSaveHeartbeat = useCallback(async () => {
    RNHapticFeedback.trigger('impactLight');
    setIsHeartbeatSaving(true);
    try {
      const saved = await persistHeartbeatOnly();
      if (saved) {
        showSuccess('Saved', 'Heartbeat monitoring settings saved.');
      }
    } catch (_e) {
      showError('Error', 'Failed to save heartbeat settings.');
    } finally {
      setIsHeartbeatSaving(false);
    }
  }, [persistHeartbeatOnly, showError, showSuccess]);

  const handleTestHeartbeat = useCallback(async () => {
    if (heartbeatMode === 'off') {
      showError(
        'Heartbeat Off',
        'Choose Webhook, Email, or Both to test heartbeat monitoring.',
      );
      return;
    }
    RNHapticFeedback.trigger('impactLight');
    setIsTestingHeartbeat(true);
    try {
      const saved = await persistHeartbeatOnly();
      if (!saved) {
        return;
      }
      await SmsForwarder.sendHeartbeat();
      const targetLabel =
        heartbeatMode === 'webhook'
          ? 'webhook endpoint'
          : heartbeatMode === 'both'
            ? 'webhook and email'
            : 'inbox';
      showSuccess(
        'Heartbeat Sent',
        `Test heartbeat delivered — check your ${targetLabel}.`,
      );
    } catch (e: any) {
      showError(
        'Heartbeat Failed',
        e?.message || 'Could not deliver test heartbeat.',
      );
    } finally {
      setIsTestingHeartbeat(false);
    }
  }, [heartbeatMode, persistHeartbeatOnly, showError, showSuccess]);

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

  const handleRequestQuickTile = useCallback(async () => {
    RNHapticFeedback.trigger('impactLight');
    try {
      const result = await SmsForwarder.requestAddQuickSettingsTile();
      if (result === 'added') {
        showSuccess(
          'Quick Tile Added',
          'You can now toggle SMS Relay directly from Quick Settings.',
        );
      } else if (result === 'already_added') {
        showSuccess(
          'Already Pinned',
          'The SMS Relay tile is already in your Quick Settings panel.',
        );
      } else if (result === 'unsupported') {
        showError(
          'Not Supported',
          'Quick tile prompts require Android 13 or newer. You can still add SMS Relay manually from Quick Settings edit mode.',
        );
      }
    } catch (e: any) {
      showError(
        'Quick Tile Error',
        e?.message || 'Could not open Quick Settings tile prompt.',
      );
    }
  }, [showError, showSuccess]);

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
              paddingBottom: 28 + insets.bottom,
              paddingLeft: 16 + insets.left,
              paddingRight: 16 + insets.right,
            },
          ]}
          keyboardShouldPersistTaps="handled">
          <View style={styles.adaptiveColumn}>
            {/* Email & Brevo Configuration Card */}
            <Text
              variant="labelLarge"
              style={[
                styles.sectionLabel,
                {color: theme.colors.onSurfaceVariant},
              ]}>
              EMAIL &amp; BREVO
            </Text>
            <Card
              mode="contained"
              style={[
                styles.sectionCard,
                {backgroundColor: theme.colors.surface},
              ]}>
              <Card.Content style={styles.sectionCardContent}>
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
              </Card.Content>
            </Card>

            {/* Heartbeat Monitoring Card */}
            <Text
              variant="labelLarge"
              style={[
                styles.sectionLabel,
                {color: theme.colors.onSurfaceVariant},
              ]}>
              HEARTBEAT MONITORING
            </Text>
            <Card
              mode="contained"
              style={[
                styles.sectionCard,
                {backgroundColor: theme.colors.surface},
              ]}>
              <Card.Content style={styles.sectionCardContent}>
                <Text
                  variant="labelMedium"
                  style={[
                    styles.innerLabel,
                    {color: theme.colors.onSurfaceVariant},
                  ]}>
                  Delivery Method
                </Text>
                <SegmentedButtons
                  value={heartbeatMode}
                  onValueChange={v => setHeartbeatMode(v as HeartbeatMode)}
                  buttons={[
                    {value: 'off', label: 'Off', testID: 'heartbeat-mode-off'},
                    {value: 'email', label: 'Email', testID: 'heartbeat-mode-email'},
                    {
                      value: 'webhook',
                      label: 'Webhook',
                      testID: 'heartbeat-mode-webhook',
                    },
                    {value: 'both', label: 'Both', testID: 'heartbeat-mode-both'},
                  ]}
                  style={styles.segmented}
                />

                {heartbeatMode === 'off' && (
                  <HelperText
                    type="info"
                    visible
                    style={[
                      styles.hint,
                      {color: theme.colors.onSurfaceVariant},
                    ]}>
                    Periodic heartbeat pings are disabled. Switch to Webhook for
                    silent dead-man&apos;s-switch monitoring without inbox noise.
                  </HelperText>
                )}

                {heartbeatMode !== 'off' && (
                  <>
                    <Text
                      variant="labelMedium"
                      style={[
                        styles.innerLabel,
                        {color: theme.colors.onSurfaceVariant},
                      ]}>
                      Interval
                    </Text>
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
                  </>
                )}

                {(heartbeatMode === 'webhook' || heartbeatMode === 'both') && (
                  <>
                    <Text
                      variant="labelMedium"
                      style={[
                        styles.innerLabel,
                        {color: theme.colors.onSurfaceVariant},
                      ]}>
                      Webhook Provider
                    </Text>
                    <SegmentedButtons
                      value={heartbeatWebhookType}
                      onValueChange={v =>
                        setHeartbeatWebhookType(v as HeartbeatWebhookType)
                      }
                      buttons={[
                        {
                          value: 'healthchecks',
                          label: 'Healthchecks',
                          testID: 'webhook-type-healthchecks',
                        },
                        {
                          value: 'uptime_kuma',
                          label: 'Kuma',
                          testID: 'webhook-type-uptime_kuma',
                        },
                        {
                          value: 'generic',
                          label: 'JSON',
                          testID: 'webhook-type-generic',
                        },
                      ]}
                      style={styles.segmented}
                    />

                    <TextInput
                      mode="outlined"
                      label="Heartbeat Webhook URL"
                      value={heartbeatWebhookUrl}
                      onChangeText={setHeartbeatWebhookUrl}
                      placeholder={
                        WEBHOOK_PROVIDER_META[heartbeatWebhookType].placeholder
                      }
                      keyboardType="url"
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="done"
                      style={styles.input}
                      testID="heartbeat-webhook-input"
                    />

                    <HelperText
                      type="info"
                      visible
                      style={[
                        styles.hint,
                        {color: theme.colors.onSurfaceVariant},
                      ]}
                      testID="webhook-provider-hint">
                      {WEBHOOK_PROVIDER_META[heartbeatWebhookType].hint}
                    </HelperText>

                    <View
                      style={[
                        styles.switchRow,
                        {backgroundColor: theme.colors.surfaceVariant},
                      ]}>
                      <View style={styles.switchText}>
                        <Text
                          variant="bodyMedium"
                          style={[
                            styles.switchTitle,
                            {color: theme.colors.onSurface},
                          ]}>
                          Alert on low battery or queued SMS
                        </Text>
                        <Text
                          variant="bodySmall"
                          style={{color: theme.colors.onSurfaceVariant}}>
                          {WEBHOOK_PROVIDER_META[heartbeatWebhookType].alertHint}
                        </Text>
                      </View>
                      <Switch
                        value={heartbeatAlertOnIssues}
                        onValueChange={setHeartbeatAlertOnIssues}
                        accessibilityLabel="Alert on low battery or queued SMS"
                        testID="heartbeat-alert-switch"
                      />
                    </View>
                  </>
                )}

                <Button
                  mode="contained"
                  onPress={handleSaveHeartbeat}
                  loading={isHeartbeatSaving}
                  disabled={isHeartbeatSaving}
                  style={styles.action}
                  contentStyle={styles.actionContent}
                  testID="save-heartbeat-button">
                  Save Heartbeat
                </Button>

                {heartbeatMode !== 'off' && (
                  <Button
                    mode="contained-tonal"
                    icon="heart-pulse"
                    onPress={handleTestHeartbeat}
                    loading={isTestingHeartbeat}
                    disabled={isTestingHeartbeat}
                    style={styles.action}
                    contentStyle={styles.actionContent}
                    testID="test-heartbeat-button">
                    Send Test Heartbeat
                  </Button>
                )}
              </Card.Content>
            </Card>

            {/* Diagnostics Card */}
            <Text
              variant="labelLarge"
              style={[
                styles.sectionLabel,
                {color: theme.colors.onSurfaceVariant},
              ]}>
              DIAGNOSTICS
            </Text>
            <Card
              mode="contained"
              style={[
                styles.sectionCard,
                {backgroundColor: theme.colors.surface},
              ]}>
              <Card.Content style={styles.sectionCardContent}>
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
              </Card.Content>
            </Card>

            {/* SMS Filters Card */}
            <Text
              variant="labelLarge"
              style={[
                styles.sectionLabel,
                {color: theme.colors.onSurfaceVariant},
              ]}>
              SMS FILTERS
            </Text>
            <Card
              mode="contained"
              style={[
                styles.sectionCard,
                {backgroundColor: theme.colors.surface},
              ]}>
              <Card.Content style={styles.sectionCardContent}>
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
              </Card.Content>
            </Card>

            {/* Reliability & OS Controls Card */}
            <Text
              variant="labelLarge"
              style={[
                styles.sectionLabel,
                {color: theme.colors.onSurfaceVariant},
              ]}>
              RELIABILITY &amp; SYSTEM CONTROLS
            </Text>
            <Card
              mode="contained"
              style={[
                styles.sectionCard,
                {backgroundColor: theme.colors.surface},
              ]}>
              <Card.Content style={styles.sectionCardContent}>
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

                <Button
                  mode="outlined"
                  icon="view-grid-plus-outline"
                  onPress={handleRequestQuickTile}
                  style={styles.action}
                  contentStyle={styles.actionContent}
                  testID="add-quick-tile-button">
                  Add Quick Settings Tile
                </Button>

                <HelperText
                  type="info"
                  visible
                  style={[styles.hint, {color: theme.colors.onSurfaceVariant}]}>
                  On Samsung devices, also go to Settings &gt; Battery &gt;
                  Background usage limits &gt; Never sleeping apps and add SMS
                  Forwarder.
                </HelperText>
              </Card.Content>
            </Card>

            {/* App Updates Card */}
            <Text
              variant="labelLarge"
              style={[
                styles.sectionLabel,
                {color: theme.colors.onSurfaceVariant},
              ]}>
              APP UPDATES
            </Text>
            <Card
              mode="contained"
              style={[
                styles.sectionCard,
                {backgroundColor: theme.colors.surface},
              ]}>
              <Card.Content style={styles.sectionCardContent}>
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
              </Card.Content>
            </Card>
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
    paddingTop: 8,
    paddingBottom: 28,
  },
  adaptiveColumn: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  sectionLabel: {
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 8,
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionCard: {
    borderRadius: 22,
    marginBottom: 12,
  },
  sectionCardContent: {
    paddingVertical: 14,
    gap: 10,
  },
  innerLabel: {
    fontWeight: '600',
    marginTop: 4,
  },
  input: {
    marginVertical: 2,
  },
  multiline: {
    minHeight: 100,
  },
  segmented: {
    marginVertical: 2,
  },
  action: {
    borderRadius: 999,
  },
  actionContent: {
    minHeight: 48,
    paddingVertical: 6,
  },
  statusCard: {
    borderRadius: 16,
  },
  statusCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  statusCardText: {
    flex: 1,
    fontWeight: '500',
  },
  hint: {
    paddingHorizontal: 2,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 56,
  },
  switchText: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontWeight: '600',
  },
  versionText: {
    paddingHorizontal: 2,
  },
});
