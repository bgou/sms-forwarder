import {create} from 'zustand';
import type {AppConfig, DeliveryLogEntry} from '../native/SmsForwarderModule';

interface AppState {
  // Service status
  isRunning: boolean;
  setIsRunning: (running: boolean) => void;

  // Config
  config: AppConfig | null;
  setConfig: (config: AppConfig) => void;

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
        prev.forwardingEnabled === config.forwardingEnabled
      ) {
        return state;
      }
      return {config};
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
}));
