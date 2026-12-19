import React, { Component, ErrorInfo, ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii, spacing, typography } from '../theme';
import { AppButton } from './AppButton';
import { AppIcon } from './icons/AppIcon';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends Component<Props, State> {
  override state: State = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error details are captured in state for user recovery; offline-first app
    // does not transmit crash telemetry to external servers.
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.card} testID="app-error-boundary">
          <View style={styles.iconWrap}>
            <AppIcon name="sparkles" size={26} color={colors.error} />
          </View>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.body}>
            Clipforge recovered from an unexpected error. Your saved projects and
            original media remain intact on device.
          </Text>
          {this.state.errorMessage ? (
            <Text numberOfLines={3} style={styles.detail}>
              {this.state.errorMessage}
            </Text>
          ) : null}
          <AppButton
            testID="error-boundary-retry-button"
            label="Reload Workspace"
            onPress={this.handleReset}
            style={styles.button}
          />
        </View>
      </SafeAreaView>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.cardBackground,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.heading,
    fontSize: 19,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  body: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  detail: {
    ...typography.caption,
    color: colors.error,
    backgroundColor: colors.dangerSoft,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginBottom: spacing.lg,
    textAlign: 'center',
    width: '100%',
  },
  button: {
    width: '100%',
  },
});
