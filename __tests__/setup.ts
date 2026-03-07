// Mock the native module
jest.mock('react-native/Libraries/EventEmitter/NativeEventEmitter');

jest.mock('../src/native/SmsForwarderModule', () => {
  const mockModule = {
    startService: jest.fn().mockResolvedValue(true),
    stopService: jest.fn().mockResolvedValue(true),
    isServiceRunning: jest.fn().mockResolvedValue(false),
    saveConfig: jest.fn().mockResolvedValue(true),
    getConfig: jest.fn().mockResolvedValue({
      sendgridApiKey: '',
      toEmail: '',
      fromEmail: '',
      deviceName: 'My Phone',
      heartbeatIntervalHours: 6,
      forwardingEnabled: false,
    }),
    getDeliveryLog: jest.fn().mockResolvedValue([]),
    getPendingCount: jest.fn().mockResolvedValue(0),
    simulateIncomingSms: jest.fn().mockResolvedValue(true),
    sendTestEmail: jest.fn().mockResolvedValue(true),
    sendHeartbeat: jest.fn().mockResolvedValue(true),
    scheduleHeartbeat: jest.fn().mockResolvedValue(true),
    cancelHeartbeat: jest.fn().mockResolvedValue(true),
    getLastHeartbeat: jest.fn().mockResolvedValue(null),
    getBatteryLevel: jest.fn().mockResolvedValue(85),
    isBatteryOptimizationDisabled: jest.fn().mockResolvedValue(false),
    setFilterMode: jest.fn().mockResolvedValue(true),
    getFilterMode: jest.fn().mockResolvedValue('all'),
    setFilterList: jest.fn().mockResolvedValue(true),
    getFilterList: jest.fn().mockResolvedValue([]),
    requestDisableBatteryOptimization: jest.fn(),
  };

  return {
    SmsForwarder: mockModule,
    SmsEventEmitter: {
      addListener: jest.fn().mockReturnValue({remove: jest.fn()}),
      removeAllListeners: jest.fn(),
    },
  };
});
