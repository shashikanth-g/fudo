import React, { Component, ErrorInfo, ReactNode } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ChatRowErrorBoundary extends Component<Props, State> {
  override state: State = {
    hasError: false,
  };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    if (__DEV__) {
      console.warn('[ChatRowErrorBoundary] Caught error in message row:', error, info);
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false });
  };

  override render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle-outline" size={18} color="#D64545" style={{ marginRight: 6 }} />
          <Text style={styles.errorText}>{strings.chat.errors.generic}</Text>
          <TouchableOpacity onPress={this.handleRetry} style={styles.retryBtn}>
            <Text style={styles.retryText}>{strings.common.retry}</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(214, 69, 69, 0.08)',
  },
  errorText: {
    color: '#D64545',
    fontSize: 13,
  },
  retryBtn: {
    marginLeft: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(214, 69, 69, 0.15)',
  },
  retryText: {
    color: '#D64545',
    fontWeight: '600',
    fontSize: 12,
  },
});
