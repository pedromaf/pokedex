import { Platform, Switch } from 'react-native';

import { colors } from '@/theme';

type ToggleProps = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  color?: string;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
};

const webThumb = Platform.OS === 'web' ? ({ activeThumbColor: colors.text } as object) : {};

export function Toggle({
  value,
  onValueChange,
  color = colors.caught,
  disabled,
  testID,
  accessibilityLabel,
}: ToggleProps) {
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      trackColor={{ true: color, false: colors.border }}
      thumbColor={colors.text}
      {...webThumb}
    />
  );
}
