import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {BackHandler, StyleSheet, View} from 'react-native';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Text, Button, useTheme} from 'react-native-paper';
import RNHapticFeedback from 'react-native-haptic-feedback';

type Variant = 'success' | 'error' | 'info';

interface SheetContent {
  variant: Variant;
  title: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
}

export function useConfirmSheet() {
  const ref = useRef<BottomSheetModal>(null);
  const [content, setContent] = useState<SheetContent | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const dismiss = useCallback(() => {
    setIsOpen(false);
    ref.current?.dismiss();
  }, []);

  // Intercept Android system Back / predictive back gesture while sheet is open
  // so Back dismisses the sheet instead of popping the underlying screen.
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      dismiss();
      return true;
    });
    return () => {
      sub.remove();
    };
  }, [isOpen, dismiss]);

  const show = useCallback(
    (variant: Variant, title: string, body?: string) => {
      setContent({variant, title, body});
      setIsOpen(true);
      RNHapticFeedback.trigger(
        variant === 'error' ? 'notificationError' : 'notificationSuccess',
      );
      ref.current?.present();
    },
    [],
  );

  const showSuccess = useCallback(
    (title: string, body?: string) => show('success', title, body),
    [show],
  );
  const showError = useCallback(
    (title: string, body?: string) => show('error', title, body),
    [show],
  );
  const showInfo = useCallback(
    (title: string, body?: string) => show('info', title, body),
    [show],
  );

  const showConfirm = useCallback(
    (options: {
      title: string;
      body?: string;
      confirmLabel: string;
      cancelLabel?: string;
      variant?: Variant;
      onConfirm: () => void;
    }) => {
      const variant = options.variant ?? 'info';
      setContent({
        variant,
        title: options.title,
        body: options.body,
        confirmLabel: options.confirmLabel,
        cancelLabel: options.cancelLabel ?? 'Cancel',
        onConfirm: options.onConfirm,
      });
      setIsOpen(true);
      RNHapticFeedback.trigger('impactLight');
      ref.current?.present();
    },
    [],
  );

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
      />
    ),
    [],
  );

  const accent =
    content?.variant === 'error'
      ? theme.colors.error
      : content?.variant === 'success'
      ? theme.colors.primary
      : theme.colors.secondary;

  const handleConfirmPress = useCallback(() => {
    const callback = content?.onConfirm;
    dismiss();
    callback?.();
  }, [content, dismiss]);

  const Sheet = useMemo(
    () => (
      <BottomSheetModal
        ref={ref}
        enableDynamicSizing
        enablePanDownToClose
        onDismiss={() => setIsOpen(false)}
        topInset={insets.top}
        backdropComponent={renderBackdrop}
        backgroundStyle={{backgroundColor: theme.colors.surface}}
        handleIndicatorStyle={{backgroundColor: theme.colors.outline}}>
        <BottomSheetView
          testID="confirm-sheet-content"
          style={[
            styles.content,
            {
              paddingBottom: 24 + insets.bottom,
              paddingLeft: 24 + insets.left,
              paddingRight: 24 + insets.right,
            },
          ]}>
          <View style={styles.inner}>
            <Text variant="titleLarge" style={[styles.title, {color: accent}]}>
              {content?.title ?? ''}
            </Text>
            {content?.body ? (
              <Text
                variant="bodyMedium"
                style={[
                  styles.body,
                  {color: theme.colors.onSurfaceVariant},
                ]}>
                {content.body}
              </Text>
            ) : null}
            {content?.onConfirm ? (
              <View style={styles.actionRow}>
                <Button
                  mode="outlined"
                  onPress={dismiss}
                  style={styles.actionButton}
                  contentStyle={styles.buttonContent}
                  testID="confirm-sheet-cancel">
                  {content.cancelLabel ?? 'Cancel'}
                </Button>
                <Button
                  mode="contained"
                  buttonColor={
                    content.variant === 'error' ? theme.colors.error : undefined
                  }
                  textColor={
                    content.variant === 'error'
                      ? theme.colors.onError
                      : undefined
                  }
                  onPress={handleConfirmPress}
                  style={styles.actionButton}
                  contentStyle={styles.buttonContent}
                  testID="confirm-sheet-confirm">
                  {content.confirmLabel ?? 'Confirm'}
                </Button>
              </View>
            ) : (
              <Button
                mode="contained"
                onPress={dismiss}
                style={styles.dismiss}
                contentStyle={styles.buttonContent}
                testID="confirm-sheet-ok">
                OK
              </Button>
            )}
          </View>
        </BottomSheetView>
      </BottomSheetModal>
    ),
    [
      content,
      theme,
      accent,
      insets.top,
      insets.bottom,
      insets.left,
      insets.right,
      renderBackdrop,
      dismiss,
      handleConfirmPress,
    ],
  );

  return {Sheet, showSuccess, showError, showInfo, showConfirm};
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 24,
  },
  inner: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  title: {
    fontWeight: '700',
  },
  body: {
    marginTop: 8,
  },
  dismiss: {
    marginTop: 20,
    borderRadius: 999,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  actionButton: {
    flex: 1,
    borderRadius: 999,
  },
  buttonContent: {
    minHeight: 48,
  },
});
