import {NativeModules, NativeEventEmitter} from 'react-native';

const {SmsForwarderModule} = NativeModules;

export interface SmsMessage {
  sender: string;
  body: string;
  timestamp: string;
}

export interface AppConfig {
  brevoApiKey: string;
  toEmail: string;
  fromEmail: string;
  deviceName: string;
  heartbeatIntervalHours: number;
  forwardingEnabled: boolean;
}

export interface DeliveryLogEntry {
  sender: string;
  timestamp: string;
  status: 'sent' | 'failed';
  loggedAt: string;
}

export interface DynamicColors {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  background: string;
  onBackground: string;
  surface: string;
  onSurface: string;
  surfaceVariant: string;
  onSurfaceVariant: string;
  outline: string;
}

export const SmsForwarder = {
  startService: (): Promise<boolean> => SmsForwarderModule.startService(),
  stopService: (): Promise<boolean> => SmsForwarderModule.stopService(),
  isServiceRunning: (): Promise<boolean> => SmsForwarderModule.isServiceRunning(),

  getDynamicColors: (): Promise<DynamicColors | null> =>
    SmsForwarderModule.getDynamicColors(),

  saveConfig: (config: Partial<AppConfig>): Promise<boolean> =>
    SmsForwarderModule.saveConfig(config),
  getConfig: (): Promise<AppConfig> => SmsForwarderModule.getConfig(),

  getDeliveryLog: (): Promise<DeliveryLogEntry[]> =>
    SmsForwarderModule.getDeliveryLog(),
  getPendingCount: (): Promise<number> => SmsForwarderModule.getPendingCount(),

  simulateIncomingSms: (
    sender: string,
    body: string,
  ): Promise<boolean> => SmsForwarderModule.simulateIncomingSms(sender, body),
  sendTestEmail: (): Promise<boolean> => SmsForwarderModule.sendTestEmail(),
  sendHeartbeat: (): Promise<boolean> => SmsForwarderModule.sendHeartbeat(),
  scheduleHeartbeat: (): Promise<boolean> =>
    SmsForwarderModule.scheduleHeartbeat(),
  cancelHeartbeat: (): Promise<boolean> =>
    SmsForwarderModule.cancelHeartbeat(),
  getLastHeartbeat: (): Promise<string | null> =>
    SmsForwarderModule.getLastHeartbeat(),

  setFilterMode: (mode: 'all' | 'whitelist' | 'blacklist'): Promise<boolean> =>
    SmsForwarderModule.setFilterMode(mode),
  getFilterMode: (): Promise<string> => SmsForwarderModule.getFilterMode(),
  setFilterList: (numbers: string[]): Promise<boolean> =>
    SmsForwarderModule.setFilterList(JSON.stringify(numbers)),
  getFilterList: (): Promise<string[]> =>
    SmsForwarderModule.getFilterList().then((json: string) => JSON.parse(json)),

  getBatteryLevel: (): Promise<number> => SmsForwarderModule.getBatteryLevel(),
  isBatteryOptimizationDisabled: (): Promise<boolean> =>
    SmsForwarderModule.isBatteryOptimizationDisabled(),
  requestDisableBatteryOptimization: (): void =>
    SmsForwarderModule.requestDisableBatteryOptimization(),
};

export const SmsEventEmitter = new NativeEventEmitter(SmsForwarderModule);
