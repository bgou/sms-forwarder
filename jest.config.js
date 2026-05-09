module.exports = {
  preset: 'react-native',
  setupFiles: [
    './node_modules/react-native-gesture-handler/jestSetup.js',
    './__tests__/setup.ts',
  ],
  testPathIgnorePatterns: ['__tests__/setup.ts', '__tests__/test-utils.tsx'],
  // RN preset's default ignore is too narrow — it skips react-native-* (with
  // the trailing dash), which breaks reanimated/bottom-sheet/etc. that ship
  // raw TS in node_modules.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native[-a-z]*|@react-native(-community)?|@react-navigation|@gorhom)/)',
  ],
};
