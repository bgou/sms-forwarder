import {useAppStore} from '../src/store/useAppStore';

describe('useAppStore', () => {
  beforeEach(() => {
    // Reset store to initial state
    useAppStore.setState({
      isRunning: false,
      config: null,
      deliveryLog: [],
      pendingCount: 0,
      lastHeartbeat: null,
      batteryLevel: 100,
      isSetupComplete: false,
    });
  });

  it('has correct initial state', () => {
    const state = useAppStore.getState();
    expect(state.isRunning).toBe(false);
    expect(state.config).toBeNull();
    expect(state.deliveryLog).toEqual([]);
    expect(state.pendingCount).toBe(0);
    expect(state.lastHeartbeat).toBeNull();
    expect(state.batteryLevel).toBe(100);
    expect(state.isSetupComplete).toBe(false);
  });

  it('updates isRunning', () => {
    useAppStore.getState().setIsRunning(true);
    expect(useAppStore.getState().isRunning).toBe(true);
  });

  it('updates config', () => {
    const config = {
      brevoApiKey: 'xkeysib-test',
      toEmail: 'user@example.com',
      fromEmail: 'from@example.com',
      deviceName: 'Test Phone',
      heartbeatIntervalHours: 6,
      forwardingEnabled: true,
    };
    useAppStore.getState().setConfig(config);
    expect(useAppStore.getState().config).toEqual(config);
  });

  it('does not replace config reference when values are unchanged', () => {
    const config = {
      brevoApiKey: 'xkeysib-test',
      toEmail: 'user@example.com',
      fromEmail: 'from@example.com',
      deviceName: 'Test Phone',
      heartbeatIntervalHours: 6,
      forwardingEnabled: true,
    };
    useAppStore.getState().setConfig(config);
    const firstRef = useAppStore.getState().config;

    useAppStore.getState().setConfig({...config});
    expect(useAppStore.getState().config).toBe(firstRef);
  });

  it('updates delivery log', () => {
    const log = [
      {
        sender: '+15550100',
        timestamp: '2026-01-01 10:00:00',
        status: 'sent' as const,
        loggedAt: '2026-01-01 10:00:01',
      },
    ];
    useAppStore.getState().setDeliveryLog(log);
    expect(useAppStore.getState().deliveryLog).toEqual(log);
  });

  it('updates pending count', () => {
    useAppStore.getState().setPendingCount(5);
    expect(useAppStore.getState().pendingCount).toBe(5);
  });

  it('updates last heartbeat', () => {
    useAppStore.getState().setLastHeartbeat('2026-01-01 10:00:00');
    expect(useAppStore.getState().lastHeartbeat).toBe('2026-01-01 10:00:00');
  });

  it('updates battery level', () => {
    useAppStore.getState().setBatteryLevel(42);
    expect(useAppStore.getState().batteryLevel).toBe(42);
  });

  it('updates setup complete', () => {
    useAppStore.getState().setSetupComplete(true);
    expect(useAppStore.getState().isSetupComplete).toBe(true);
  });
});
