// Mock NativeEventEmitter so modules extending it (such as Keyboard used by
// KeyboardAvoidingView) return valid removable subscriptions during unmount.
jest.mock('react-native/Libraries/EventEmitter/NativeEventEmitter', () => {
  return class MockNativeEventEmitter {
    addListener = jest.fn(() => ({remove: jest.fn()}));
    removeAllListeners = jest.fn();
    removeSubscription = jest.fn();
    listenerCount = jest.fn(() => 0);
    emit = jest.fn();
  };
});

// Reanimated 4's bundled mock pulls in the real worklets module which can't
// initialize in jest. Manual minimal mock instead.
jest.mock('react-native-reanimated', () => {
  const View = require('react-native').View;
  const noop = () => {};
  const identity = (v: unknown) => v;
  return {
    __esModule: true,
    default: {
      View,
      Image: View,
      ScrollView: View,
      FlatList: View,
      Text: View,
      createAnimatedComponent: (c: unknown) => c,
      addWhitelistedNativeProps: noop,
    },
    View,
    Image: View,
    ScrollView: View,
    FlatList: View,
    Text: View,
    useSharedValue: (v: unknown) => ({value: v}),
    useDerivedValue: (fn: () => unknown) => ({value: fn()}),
    useAnimatedRef: () => ({current: null}),
    useAnimatedStyle: () => ({}),
    useAnimatedScrollHandler: () => noop,
    useAnimatedReaction: noop,
    useAnimatedGestureHandler: () => ({}),
    useFrameCallback: () => ({setActive: noop}),
    runOnJS: identity,
    runOnUI: identity,
    withTiming: identity,
    withSpring: identity,
    withDelay: (_d: unknown, v: unknown) => v,
    withDecay: identity,
    withSequence: (...a: unknown[]) => a[0],
    withRepeat: identity,
    cancelAnimation: noop,
    interpolate: () => 0,
    interpolateColor: () => '#000',
    Extrapolation: {CLAMP: 'clamp', EXTEND: 'extend', IDENTITY: 'identity'},
    Extrapolate: {CLAMP: 'clamp', EXTEND: 'extend', IDENTITY: 'identity'},
    Easing: {
      linear: identity,
      ease: identity,
      bezier: () => identity,
      in: identity,
      out: identity,
      inOut: identity,
    },
    Layout: {duration: () => ({})},
    FadeIn: {duration: () => ({}), delay: () => ({})},
    FadeOut: {duration: () => ({}), delay: () => ({})},
  };
});

// @gorhom/bottom-sheet uses reanimated internals heavily; for unit tests we
// only care that the provider renders and that calls to present/dismiss are
// observable.
jest.mock('@gorhom/bottom-sheet', () => {
  const React = require('react');
  const {View} = require('react-native');
  const passthrough = ({children}: {children?: React.ReactNode}) =>
    React.createElement(React.Fragment, null, children);
  const viewWrapper = ({
    children,
    ...props
  }: {
    children?: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement(View, props, children);
  const BottomSheetModal = React.forwardRef(
    (
      {
        children,
        ...props
      }: {children?: React.ReactNode; [key: string]: unknown},
      ref: React.Ref<unknown>,
    ) => {
      React.useImperativeHandle(ref, () => ({
        present: jest.fn(),
        dismiss: jest.fn(),
      }));
      return React.createElement(View, {testID: 'bottom-sheet-modal', ...props}, children);
    },
  );
  return {
    __esModule: true,
    default: passthrough,
    BottomSheet: passthrough,
    BottomSheetModal,
    BottomSheetModalProvider: passthrough,
    BottomSheetView: viewWrapper,
    BottomSheetScrollView: viewWrapper,
    BottomSheetBackdrop: passthrough,
    useBottomSheetModal: () => ({
      dismiss: jest.fn(),
      dismissAll: jest.fn(),
    }),
  };
});

// Haptic feedback — no-op trigger in tests.
jest.mock('react-native-haptic-feedback', () => ({
  __esModule: true,
  default: {trigger: jest.fn()},
  trigger: jest.fn(),
}));

jest.mock('../src/native/SmsForwarderModule', () => {
  const mockModule = {
    startService: jest.fn().mockResolvedValue(true),
    stopService: jest.fn().mockResolvedValue(true),
    isServiceRunning: jest.fn().mockResolvedValue(false),
    getDynamicColors: jest.fn().mockResolvedValue(null),
    saveConfig: jest.fn().mockResolvedValue(true),
    getConfig: jest.fn().mockResolvedValue({
      brevoApiKey: '',
      toEmail: '',
      fromEmail: '',
      deviceName: 'My Phone',
      heartbeatIntervalHours: 6,
      heartbeatMode: 'email',
      heartbeatWebhookUrl: '',
      heartbeatWebhookType: 'healthchecks',
      heartbeatAlertOnIssues: true,
      forwardingEnabled: false,
    }),
    getDeliveryLog: jest.fn().mockResolvedValue([]),
    getPendingCount: jest.fn().mockResolvedValue(0),
    retryPendingQueue: jest.fn().mockResolvedValue(true),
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
    openAppBatterySettings: jest.fn(),
    getReadinessStatus: jest.fn().mockResolvedValue({
      isConfigured: false,
      hasSmsPermission: true,
      hasNotificationPermission: true,
      batteryOptDisabled: false,
      neverSleepingConfirmed: false,
      isSamsungDevice: true,
    }),
    setNeverSleepingConfirmed: jest.fn().mockResolvedValue(true),
    requestAddQuickSettingsTile: jest.fn().mockResolvedValue('added'),
    getAppVersion: jest.fn().mockResolvedValue({
      versionCode: 103,
      versionName: '1.0.3',
    }),
    checkForUpdate: jest.fn().mockResolvedValue({
      updateAvailable: false,
      currentVersionName: '1.0.3',
      currentVersionCode: 103,
      latestVersionName: '1.0.3',
      latestVersionCode: 103,
      tagName: 'v1.0.3',
      releaseNotes: '',
      assetName: 'sms-forwarder-v1.0.3.apk',
      assetUrl: 'https://api.github.com/repos/bgou/sms-forwarder/releases/assets/1',
      assetSize: 29317973,
      assetSha256: null,
      htmlUrl: 'https://github.com/bgou/sms-forwarder/releases/tag/v1.0.3',
    }),
    canInstallPackages: jest.fn().mockResolvedValue(true),
    requestInstallPackagesPermission: jest.fn(),
    downloadAndInstallUpdate: jest.fn().mockResolvedValue({
      filePath: '/cache/updates/sms-forwarder-v1.0.4.apk',
      installedPromptLaunched: true,
      needsInstallPermission: false,
    }),
    installDownloadedApk: jest.fn().mockResolvedValue(true),
  };

  return {
    SmsForwarder: mockModule,
    SmsEventEmitter: {
      addListener: jest.fn().mockReturnValue({remove: jest.fn()}),
      removeAllListeners: jest.fn(),
    },
  };
});
