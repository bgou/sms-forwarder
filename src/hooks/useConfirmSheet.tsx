import React, {
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import {StyleSheet} from 'react-native';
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
}

export function useConfirmSheet() {
  const ref = useRef<BottomSheetModal>(null);
  const [content, setContent] = useState<SheetContent | null>(null);
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const show = useCallback(
    (variant: Variant, title: string, body?: string) => {
      setContent({variant, title, body});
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

  const Sheet = useMemo(
    () => (
      <BottomSheetModal
        ref={ref}
        enableDynamicSizing
        enablePanDownToClose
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
          <Button
            mode="contained"
            onPress={() => ref.current?.dismiss()}
            style={styles.dismiss}
            testID="confirm-sheet-ok">
            OK
          </Button>
        </BottomSheetView>
      </BottomSheetModal>
    ),
    [content, theme, accent, insets.top, insets.bottom, insets.left, insets.right, renderBackdrop],
  );

  return {Sheet, showSuccess, showError, showInfo};
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 24,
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
});
