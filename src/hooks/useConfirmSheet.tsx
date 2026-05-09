import React, {
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import {StyleSheet} from 'react-native';
import {BottomSheetModal, BottomSheetView} from '@gorhom/bottom-sheet';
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
        snapPoints={['30%']}
        backgroundStyle={{backgroundColor: theme.colors.surface}}
        handleIndicatorStyle={{backgroundColor: theme.colors.outline}}>
        <BottomSheetView style={styles.content}>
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
            style={styles.dismiss}>
            OK
          </Button>
        </BottomSheetView>
      </BottomSheetModal>
    ),
    [content, theme, accent],
  );

  return {Sheet, showSuccess, showError, showInfo};
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 32,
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
