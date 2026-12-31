import { Platform, type ViewStyle } from 'react-native';

export function backgroundGradient(value: string): ViewStyle {
  return (
    Platform.OS === 'web' ? { backgroundImage: value } : { experimental_backgroundImage: value }
  ) as ViewStyle;
}
