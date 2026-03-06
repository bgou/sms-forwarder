import React from 'react';
import {render, waitFor} from '@testing-library/react-native';
import App from '../App';

jest.mock('react-native/Libraries/PermissionsAndroid/PermissionsAndroid', () => ({
  requestMultiple: jest.fn().mockResolvedValue({}),
  PERMISSIONS: {
    RECEIVE_SMS: 'android.permission.RECEIVE_SMS',
    READ_SMS: 'android.permission.READ_SMS',
    POST_NOTIFICATIONS: 'android.permission.POST_NOTIFICATIONS',
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({children}: {children: React.ReactNode}) => children,
  useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0}),
}));

describe('App', () => {
  it('renders the home screen by default', async () => {
    const {getByText} = render(<App />);
    await waitFor(() => {
      expect(getByText('SMS Forwarder')).toBeTruthy();
    });
  });
});
