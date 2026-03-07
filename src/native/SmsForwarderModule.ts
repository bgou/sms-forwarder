import {NativeModules, NativeEventEmitter} from 'react-native';

const {SmsForwarderModule} = NativeModules;

export interface SmsMessage {
  sender: string;
  body: string;
  timestamp: string;
}

export interface AppConfig {
  sendgridApiKey: string;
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

export const SmsForwarder = {
  startService: (): Promise<boolean> => SmsForwarderModule.startService(),
  stopService: (): Promise<boolean> => SmsForwarderModule.stopService(),
  isServiceRunning: (): Promise<boolean> => SmsForwarderModule.isServiceRunning(),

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
