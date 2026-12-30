import {NativeModules, NativeEventEmitter} from 'react-native';

const {SmsForwarderModule} = NativeModules;

export interface SmsMessage {
  sender: string;
  body: string;
  timestamp: string;
}

export type HeartbeatMode = 'off' | 'email' | 'webhook' | 'both';
export type HeartbeatWebhookType = 'healthchecks' | 'uptime_kuma' | 'generic';

export interface AppConfig {
  brevoApiKey: string;
  toEmail: string;
  fromEmail: string;
  deviceName: string;
  heartbeatIntervalHours: number;
  heartbeatMode?: HeartbeatMode;
  heartbeatWebhookUrl?: string;
  heartbeatWebhookType?: HeartbeatWebhookType;
  heartbeatAlertOnIssues?: boolean;
  forwardingEnabled: boolean;
}

export interface AppVersionInfo {
  versionCode: number;
  versionName: string;
}

export interface UpdateInfo {
  updateAvailable: boolean;
  currentVersionName: string;
  currentVersionCode: number;
  latestVersionName: string;
  latestVersionCode: number | null;
  tagName: string;
  releaseNotes: string;
  assetName: string;
  assetUrl: string;
  assetSize: number;
  assetSha256: string | null;
  htmlUrl: string;
}

export interface UpdateDownloadProgress {
  bytesDownloaded: number;
  totalBytes: number;
  progress: number;
}

export interface UpdateDownloadResult {
  filePath: string;
  installedPromptLaunched: boolean;
  needsInstallPermission: boolean;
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

export interface ReadinessStatus {
  isConfigured: boolean;
  hasSmsPermission: boolean;
  hasNotificationPermission: boolean;
  batteryOptDisabled: boolean;
  neverSleepingConfirmed: boolean;
  isSamsungDevice: boolean;
}

export type QuickTileRequestResult =
  | 'added'
  | 'already_added'
  | 'denied'
  | 'unsupported'
  | 'error';

export const SmsForwarder = {
  startService: (): Promise<boolean> => SmsForwarderModule.startService(),
  stopService: (): Promise<boolean> => SmsForwarderModule.stopService(),
  isServiceRunning: (): Promise<boolean> => SmsForwarderModule.isServiceRunning(),

  getDynamicColors: (isDark = true): Promise<DynamicColors | null> =>
    SmsForwarderModule.getDynamicColors(isDark),

  saveConfig: (config: Partial<AppConfig>): Promise<boolean> =>
    SmsForwarderModule.saveConfig(config),
  getConfig: (): Promise<AppConfig> => SmsForwarderModule.getConfig(),

  getDeliveryLog: (): Promise<DeliveryLogEntry[]> =>
    SmsForwarderModule.getDeliveryLog(),
  getPendingCount: (): Promise<number> => SmsForwarderModule.getPendingCount(),
  retryPendingQueue: (): Promise<boolean> =>
    SmsForwarderModule.retryPendingQueue(),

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
  openAppBatterySettings: (): void =>
    SmsForwarderModule.openAppBatterySettings(),

  getReadinessStatus: (): Promise<ReadinessStatus> =>
    SmsForwarderModule.getReadinessStatus(),
  setNeverSleepingConfirmed: (confirmed: boolean): Promise<boolean> =>
    SmsForwarderModule.setNeverSleepingConfirmed(confirmed),
  requestAddQuickSettingsTile: (): Promise<QuickTileRequestResult> =>
    SmsForwarderModule.requestAddQuickSettingsTile(),

  getAppVersion: (): Promise<AppVersionInfo> =>
    SmsForwarderModule.getAppVersion(),
  checkForUpdate: (): Promise<UpdateInfo> =>
    SmsForwarderModule.checkForUpdate(),
  canInstallPackages: (): Promise<boolean> =>
    SmsForwarderModule.canInstallPackages(),
  requestInstallPackagesPermission: (): void =>
    SmsForwarderModule.requestInstallPackagesPermission(),
  downloadAndInstallUpdate: (
    assetUrl: string,
    assetName: string,
    expectedSha256: string | null,
  ): Promise<UpdateDownloadResult> =>
    SmsForwarderModule.downloadAndInstallUpdate(
      assetUrl,
      assetName,
      expectedSha256,
    ),
  installDownloadedApk: (filePath: string): Promise<boolean> =>
    SmsForwarderModule.installDownloadedApk(filePath),
};

export const SmsEventEmitter = new NativeEventEmitter(SmsForwarderModule);
