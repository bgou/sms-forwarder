import {create} from 'zustand';
import type {
  AppConfig,
  DeliveryLogEntry,
  ReadinessStatus,
  UpdateInfo,
} from '../native/SmsForwarderModule';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'needs_permission'
  | 'error';

interface AppState {
  // Service status
  isRunning: boolean;
  setIsRunning: (running: boolean) => void;

  // Config
  config: AppConfig | null;
  setConfig: (config: AppConfig) => void;

  // Readiness
  readiness: ReadinessStatus | null;
  setReadiness: (readiness: ReadinessStatus) => void;

  // Delivery log
  deliveryLog: DeliveryLogEntry[];
  setDeliveryLog: (log: DeliveryLogEntry[]) => void;

  // Pending count
  pendingCount: number;
  setPendingCount: (count: number) => void;

  // Last heartbeat
  lastHeartbeat: string | null;
  setLastHeartbeat: (timestamp: string | null) => void;

  // Battery
  batteryLevel: number;
  setBatteryLevel: (level: number) => void;

  // Setup
  isSetupComplete: boolean;
  setSetupComplete: (complete: boolean) => void;

  // In-app updates
  availableUpdate: UpdateInfo | null;
  setAvailableUpdate: (update: UpdateInfo | null) => void;
  updateDismissed: boolean;
  setUpdateDismissed: (dismissed: boolean) => void;
  updateStatus: UpdateStatus;
  setUpdateStatus: (status: UpdateStatus) => void;
  downloadProgress: number;
  setDownloadProgress: (progress: number) => void;
  downloadedApkPath: string | null;
  setDownloadedApkPath: (path: string | null) => void;
  updateError: string | null;
  setUpdateError: (error: string | null) => void;
}

export const useAppStore = create<AppState>(set => ({
  isRunning: false,
  setIsRunning: (running: boolean) => set({isRunning: running}),

  config: null,
  setConfig: (config: AppConfig) =>
    set(state => {
      const prev = state.config;
      if (
        prev &&
        prev.brevoApiKey === config.brevoApiKey &&
        prev.toEmail === config.toEmail &&
        prev.fromEmail === config.fromEmail &&
        prev.deviceName === config.deviceName &&
        prev.heartbeatIntervalHours === config.heartbeatIntervalHours &&
        prev.heartbeatMode === config.heartbeatMode &&
        prev.heartbeatWebhookUrl === config.heartbeatWebhookUrl &&
        prev.heartbeatWebhookType === config.heartbeatWebhookType &&
        prev.heartbeatAlertOnIssues === config.heartbeatAlertOnIssues &&
        prev.forwardingEnabled === config.forwardingEnabled
      ) {
        return state;
      }
      return {config};
    }),

  readiness: null,
  setReadiness: (readiness: ReadinessStatus) =>
    set(state => {
      const prev = state.readiness;
      if (
        prev &&
        prev.isConfigured === readiness.isConfigured &&
        prev.hasSmsPermission === readiness.hasSmsPermission &&
        prev.hasNotificationPermission === readiness.hasNotificationPermission &&
        prev.batteryOptDisabled === readiness.batteryOptDisabled &&
        prev.neverSleepingConfirmed === readiness.neverSleepingConfirmed &&
        prev.isSamsungDevice === readiness.isSamsungDevice
      ) {
        return state;
      }
      return {readiness};
    }),

  deliveryLog: [],
  setDeliveryLog: (deliveryLog: DeliveryLogEntry[]) => set({deliveryLog}),

  pendingCount: 0,
  setPendingCount: (pendingCount: number) => set({pendingCount}),

  lastHeartbeat: null,
  setLastHeartbeat: (lastHeartbeat: string | null) => set({lastHeartbeat}),

  batteryLevel: 100,
  setBatteryLevel: (batteryLevel: number) => set({batteryLevel}),

  isSetupComplete: false,
  setSetupComplete: (isSetupComplete: boolean) => set({isSetupComplete}),

  availableUpdate: null,
  setAvailableUpdate: (availableUpdate: UpdateInfo | null) =>
    set({availableUpdate}),
  updateDismissed: false,
  setUpdateDismissed: (updateDismissed: boolean) => set({updateDismissed}),
  updateStatus: 'idle',
  setUpdateStatus: (updateStatus: UpdateStatus) => set({updateStatus}),
  downloadProgress: 0,
  setDownloadProgress: (downloadProgress: number) => set({downloadProgress}),
  downloadedApkPath: null,
  setDownloadedApkPath: (downloadedApkPath: string | null) =>
    set({downloadedApkPath}),
  updateError: null,
  setUpdateError: (updateError: string | null) => set({updateError}),
}));
