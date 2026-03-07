import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import {SmsForwarder} from '../native/SmsForwarderModule';
import {useAppStore} from '../store/useAppStore';
import {isValidEmail} from '../utils/formatters';

interface SettingsScreenProps {
  onBack: () => void;
}

const HEARTBEAT_OPTIONS = [1, 6, 12, 24];

export function SettingsScreen({onBack}: SettingsScreenProps) {
  const {config, setConfig} = useAppStore();

  const [sendgridApiKey, setSendgridApiKey] = useState('');
  const [toEmail, setToEmail] = useState('');
  const [fromEmail, setFromEmail] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [heartbeatInterval, setHeartbeatInterval] = useState(6);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [batteryOptDisabled, setBatteryOptDisabled] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'whitelist' | 'blacklist'>('all');
  const [filterListText, setFilterListText] = useState('');
  const [isFilterSaving, setIsFilterSaving] = useState(false);

  useEffect(() => {
    if (config) {
      setSendgridApiKey(config.sendgridApiKey);
      setToEmail(config.toEmail);
      setFromEmail(config.fromEmail);
      setDeviceName(config.deviceName);
      setHeartbeatInterval(config.heartbeatIntervalHours);
    }
    SmsForwarder.isBatteryOptimizationDisabled().then(setBatteryOptDisabled);
    SmsForwarder.getFilterMode().then(mode => setFilterMode(mode as any));
    SmsForwarder.getFilterList().then(list => setFilterListText(list.join('\n')));
  }, [config]);

  const handleSave = useCallback(async () => {
    if (!isValidEmail(toEmail)) {
      Alert.alert('Invalid Email', 'Please enter a valid destination email.');
      return;
    }
    if (!isValidEmail(fromEmail)) {
      Alert.alert('Invalid Email', 'Please enter a valid sender email.');
      return;
    }
    if (!sendgridApiKey.trim()) {
      Alert.alert('Missing API Key', 'Please enter your SendGrid API key.');
      return;
    }

    setIsSaving(true);
    try {
      const newConfig = {
        sendgridApiKey,
        toEmail,
        fromEmail,
        deviceName: deviceName || 'My Phone',
        heartbeatIntervalHours: heartbeatInterval,
      };
      await SmsForwarder.saveConfig(newConfig);
      // Reschedule heartbeat with new interval if service is running
      const running = await SmsForwarder.isServiceRunning();
      if (running) {
        await SmsForwarder.scheduleHeartbeat();
      }
      const updated = await SmsForwarder.getConfig();
      setConfig(updated);
      Alert.alert('Saved', 'Configuration saved successfully.');
    } catch (_e) {
      Alert.alert('Error', 'Failed to save configuration.');
    } finally {
      setIsSaving(false);
    }
  }, [
    sendgridApiKey,
    toEmail,
    fromEmail,
    deviceName,
    heartbeatInterval,
    setConfig,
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
      Alert.alert('Saved', 'Filter settings saved.');
    } catch (_e) {
      Alert.alert('Error', 'Failed to save filter settings.');
    } finally {
      setIsFilterSaving(false);
    }
  }, [filterMode, filterListText]);

  const handleTestEmail = useCallback(async () => {
    setIsTesting(true);
    try {
      await SmsForwarder.sendTestEmail();
      Alert.alert('Success', 'Test email sent! Check your inbox.');
    } catch (e: any) {
      Alert.alert('Failed', e?.message || 'Could not send test email.');
    } finally {
      setIsTesting(false);
    }
  }, []);

  const [isSimulating, setIsSimulating] = useState(false);
  const handleSimulateSms = useCallback(async () => {
    setIsSimulating(true);
    try {
      await SmsForwarder.simulateIncomingSms(
        '+15550199',
        'Test SMS — simulated at ' + new Date().toLocaleTimeString(),
      );
      Alert.alert('Queued', 'Fake SMS queued. It will be forwarded shortly.');
    } catch (e: any) {
      Alert.alert('Failed', e?.message || 'Could not simulate SMS.');
    } finally {
      setIsSimulating(false);
    }
  }, []);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} testID="back-button">
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <Text style={styles.sectionTitle}>Email Configuration</Text>

      <Text style={styles.label}>SendGrid API Key</Text>
      <TextInput
        style={styles.input}
        value={sendgridApiKey}
        onChangeText={setSendgridApiKey}
        placeholder="SG.xxxxx..."
        placeholderTextColor="#555"
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        testID="sendgrid-input"
      />

      <Text style={styles.label}>Destination Email</Text>
      <TextInput
        style={styles.input}
        value={toEmail}
        onChangeText={setToEmail}
        placeholder="you@example.com"
        placeholderTextColor="#555"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        testID="to-email-input"
      />

      <Text style={styles.label}>Sender Email (SendGrid verified)</Text>
      <TextInput
        style={styles.input}
        value={fromEmail}
        onChangeText={setFromEmail}
        placeholder="sms-forwarder@yourdomain.com"
        placeholderTextColor="#555"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        testID="from-email-input"
      />

      <Text style={styles.label}>Device Name</Text>
      <TextInput
        style={styles.input}
        value={deviceName}
        onChangeText={setDeviceName}
        placeholder="My Phone"
        placeholderTextColor="#555"
        testID="device-name-input"
      />

      <Text style={styles.sectionTitle}>Heartbeat Interval</Text>
      <View style={styles.heartbeatRow}>
        {HEARTBEAT_OPTIONS.map(hours => (
          <TouchableOpacity
            key={hours}
            style={[
              styles.heartbeatOption,
              heartbeatInterval === hours && styles.heartbeatSelected,
            ]}
            onPress={() => setHeartbeatInterval(hours)}
            testID={`heartbeat-${hours}h`}>
            <Text
              style={[
                styles.heartbeatText,
                heartbeatInterval === hours && styles.heartbeatTextSelected,
              ]}>
              {hours}h
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.button, styles.saveButton]}
        onPress={handleSave}
        disabled={isSaving}
        testID="save-button">
        <Text style={styles.buttonText}>
          {isSaving ? 'Saving...' : 'Save Configuration'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.testButton]}
        onPress={handleTestEmail}
        disabled={isTesting}
        testID="test-email-button">
        <Text style={styles.buttonText}>
          {isTesting ? 'Sending...' : 'Send Test Email'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.testButton]}
        onPress={handleSimulateSms}
        disabled={isSimulating}
        testID="simulate-sms-button">
        <Text style={styles.buttonText}>
          {isSimulating ? 'Queuing...' : 'Simulate Incoming SMS'}
        </Text>
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>SMS Filters</Text>
      <View style={styles.heartbeatRow}>
        {(['all', 'whitelist', 'blacklist'] as const).map(mode => (
          <TouchableOpacity
            key={mode}
            style={[
              styles.heartbeatOption,
              filterMode === mode && styles.heartbeatSelected,
            ]}
            onPress={() => setFilterMode(mode)}
            testID={`filter-${mode}`}>
            <Text
              style={[
                styles.heartbeatText,
                filterMode === mode && styles.heartbeatTextSelected,
              ]}>
              {mode === 'all' ? 'All' : mode === 'whitelist' ? 'Allow' : 'Block'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {filterMode !== 'all' && (
        <>
          <Text style={styles.label}>
            Phone numbers (one per line)
          </Text>
          <TextInput
            style={[styles.input, styles.multilineInput]}
            value={filterListText}
            onChangeText={setFilterListText}
            placeholder={'+15550100\n+15559999'}
            placeholderTextColor="#555"
            multiline
            numberOfLines={4}
            testID="filter-list-input"
          />
        </>
      )}

      <TouchableOpacity
        style={[styles.button, styles.saveButton]}
        onPress={handleSaveFilters}
        disabled={isFilterSaving}
        testID="save-filters-button">
        <Text style={styles.buttonText}>
          {isFilterSaving ? 'Saving...' : 'Save Filters'}
        </Text>
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>Battery Optimization</Text>
      {batteryOptDisabled ? (
        <Text style={styles.batteryGood}>
          Battery optimization is disabled for this app.
        </Text>
      ) : (
        <TouchableOpacity
          style={[styles.button, styles.batteryButton]}
          onPress={() => {
            SmsForwarder.requestDisableBatteryOptimization();
          }}
          testID="battery-opt-button">
          <Text style={styles.buttonText}>
            Disable Battery Optimization
          </Text>
        </TouchableOpacity>
      )}

      <Text style={styles.hint}>
        On Samsung devices, also go to Settings &gt; Battery &gt; Background
        usage limits &gt; Never sleeping apps and add SMS Forwarder.
      </Text>

      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f0f',
    paddingTop: 60,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  backText: {
    color: '#6c8cff',
    fontSize: 16,
    fontWeight: '600',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  headerSpacer: {
    width: 40,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#aaa',
    marginTop: 20,
    marginBottom: 12,
    textTransform: 'uppercase',
  },
  label: {
    fontSize: 14,
    color: '#888',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    padding: 14,
    color: '#fff',
    fontSize: 15,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  multilineInput: {
    height: 100,
    textAlignVertical: 'top',
  },
  heartbeatRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  heartbeatOption: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  heartbeatSelected: {
    backgroundColor: '#1a2a4a',
    borderColor: '#6c8cff',
  },
  heartbeatText: {
    color: '#888',
    fontSize: 15,
    fontWeight: '600',
  },
  heartbeatTextSelected: {
    color: '#6c8cff',
  },
  button: {
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  saveButton: {
    backgroundColor: '#2d7a3a',
  },
  testButton: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
  },
  batteryButton: {
    backgroundColor: '#7a5a2d',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  batteryGood: {
    color: '#4a9',
    fontSize: 14,
    marginBottom: 12,
  },
  hint: {
    color: '#555',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
  },
  bottomSpacer: {
    height: 40,
  },
});
