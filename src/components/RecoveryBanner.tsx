import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Button, Card, Icon, Text, useTheme} from 'react-native-paper';

interface RecoveryBannerProps {
  pendingCount: number;
  latestFailedSender: string | null;
  isRetrying: boolean;
  onRetry: () => void;
  onOpenSettings: () => void;
}

export function RecoveryBanner({
  pendingCount,
  latestFailedSender,
  isRetrying,
  onRetry,
  onOpenSettings,
}: RecoveryBannerProps) {
  const theme = useTheme();

  if (pendingCount === 0 && !latestFailedSender) {
    return null;
  }

  const isError = Boolean(latestFailedSender);
  const containerColor = isError
    ? theme.colors.errorContainer
    : theme.colors.tertiaryContainer;
  const contentColor = isError
    ? theme.colors.onErrorContainer
    : theme.colors.onTertiaryContainer;

  const title =
    pendingCount > 0
      ? `${pendingCount} ${pendingCount === 1 ? 'message' : 'messages'} queued for retry`
      : 'Latest delivery failed';

  const subtitle = latestFailedSender
    ? `Last failure from ${latestFailedSender}. Retry now or verify Brevo credentials.`
    : 'Queued SMS messages will be retried automatically, or flush them now.';

  return (
    <Card
      mode="contained"
      style={[styles.card, {backgroundColor: containerColor}]}
      testID="recovery-banner">
      <Card.Content style={styles.content}>
        <View style={styles.header}>
          <Icon
            source={isError ? 'alert-octagon-outline' : 'tray-alert'}
            size={22}
            color={contentColor}
          />
          <View style={styles.textBlock}>
            <Text
              variant="titleSmall"
              style={[styles.title, {color: contentColor}]}>
              {title}
            </Text>
            <Text variant="bodySmall" style={{color: contentColor}}>
              {subtitle}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          <Button
            mode="contained"
            icon="refresh"
            onPress={onRetry}
            loading={isRetrying}
            disabled={isRetrying}
            buttonColor={isError ? theme.colors.error : theme.colors.tertiary}
            textColor={isError ? theme.colors.onError : theme.colors.onTertiary}
            style={styles.button}
            contentStyle={styles.buttonContent}
            testID="recovery-retry-button">
            Retry Now
          </Button>
          <Button
            mode="text"
            onPress={onOpenSettings}
            textColor={contentColor}
            style={styles.button}
            contentStyle={styles.buttonContent}
            testID="recovery-settings-button">
            Settings
          </Button>
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 14,
    borderRadius: 22,
  },
  content: {
    paddingVertical: 14,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  textBlock: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  button: {
    borderRadius: 999,
  },
  buttonContent: {
    minHeight: 48,
    paddingHorizontal: 8,
  },
});
