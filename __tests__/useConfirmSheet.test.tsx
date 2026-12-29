import React from 'react';
import {BackHandler, StyleSheet} from 'react-native';
import {render, fireEvent, act} from '@testing-library/react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {PaperProvider, MD3DarkTheme, Button} from 'react-native-paper';
import {BottomSheetModalProvider} from '@gorhom/bottom-sheet';
import {useConfirmSheet} from '../src/hooks/useConfirmSheet';

const ANDROID_3_BUTTON_METRICS = {
  frame: {x: 0, y: 0, width: 412, height: 915},
  insets: {top: 32, left: 8, right: 8, bottom: 48},
};

function Harness({onConfirm}: {onConfirm?: () => void}) {
  const {Sheet, showSuccess, showConfirm} = useConfirmSheet();
  return (
    <>
      <Button
        testID="trigger-sheet"
        onPress={() =>
          showSuccess(
            'Up to Date',
            'You are running the latest version (v1.0.5).',
          )
        }>
        Show
      </Button>
      <Button
        testID="trigger-confirm"
        onPress={() =>
          showConfirm({
            title: 'Discard changes?',
            body: 'Unsaved edits will be lost.',
            confirmLabel: 'Discard',
            cancelLabel: 'Keep Editing',
            variant: 'error',
            onConfirm: () => onConfirm?.(),
          })
        }>
        Confirm
      </Button>
      {Sheet}
    </>
  );
}

describe('useConfirmSheet', () => {
  it('uses dynamic sizing and applies bottom/horizontal/top safe-area insets for system bars', async () => {
    const {getByTestId, getByText} = render(
      <SafeAreaProvider initialMetrics={ANDROID_3_BUTTON_METRICS}>
        <PaperProvider theme={MD3DarkTheme}>
          <BottomSheetModalProvider>
            <Harness />
          </BottomSheetModalProvider>
        </PaperProvider>
      </SafeAreaProvider>,
    );

    await act(async () => {
      fireEvent.press(getByTestId('trigger-sheet'));
    });

    expect(getByText('Up to Date')).toBeTruthy();
    expect(
      getByText('You are running the latest version (v1.0.5).'),
    ).toBeTruthy();

    const modal = getByTestId('bottom-sheet-modal');
    expect(modal.props.enableDynamicSizing).toBe(true);
    expect(modal.props.enablePanDownToClose).toBe(true);
    expect(modal.props.snapPoints).toBeUndefined();
    expect(modal.props.topInset).toBe(32);
    expect(typeof modal.props.backdropComponent).toBe('function');

    const content = getByTestId('confirm-sheet-content');
    const flattened = StyleSheet.flatten(content.props.style);
    expect(flattened.paddingBottom).toBe(24 + 48);
    expect(flattened.paddingLeft).toBe(24 + 8);
    expect(flattened.paddingRight).toBe(24 + 8);
  });

  it('intercepts Android BackHandler while open and supports two-action showConfirm', async () => {
    let backCallback: (() => boolean) | undefined;
    const removeMock = jest.fn();
    const spy = jest
      .spyOn(BackHandler, 'addEventListener')
      .mockImplementation((_event, handler) => {
        backCallback = handler as () => boolean;
        return {remove: removeMock};
      });

    const onConfirm = jest.fn();
    const {getByTestId} = render(
      <SafeAreaProvider initialMetrics={ANDROID_3_BUTTON_METRICS}>
        <PaperProvider theme={MD3DarkTheme}>
          <BottomSheetModalProvider>
            <Harness onConfirm={onConfirm} />
          </BottomSheetModalProvider>
        </PaperProvider>
      </SafeAreaProvider>,
    );

    await act(async () => {
      fireEvent.press(getByTestId('trigger-confirm'));
    });

    expect(backCallback).toBeDefined();
    let handled = false;
    await act(async () => {
      handled = backCallback!();
    });
    expect(handled).toBe(true);

    // Reopen and confirm action
    await act(async () => {
      fireEvent.press(getByTestId('trigger-confirm'));
    });
    await act(async () => {
      fireEvent.press(getByTestId('confirm-sheet-confirm'));
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);

    spy.mockRestore();
  });
});
