import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { SegmentedControl } from '@/components/segmented-control';
import { type DexRecord, parseDexRecord } from '@/domain/home-registry';
import { useLayout } from '@/theme';

export function useDexRecord(fallback: DexRecord): [DexRecord, (record: DexRecord) => void] {
  const params = useLocalSearchParams<{ record?: string }>();
  const record = parseDexRecord(params.record, fallback);
  const setRecord = useCallback((next: DexRecord) => router.setParams({ record: next }), []);
  return [record, setRecord];
}

type DexRecordToggleProps = {
  value: DexRecord;
  onChange: (record: DexRecord) => void;
  testPrefix: string;
};

export function DexRecordToggle({ value, onChange, testPrefix }: DexRecordToggleProps) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  return (
    <View style={desktop && styles.desktop}>
      <SegmentedControl<DexRecord>
        options={[
          {
            value: 'registered',
            label: t('dex.record.registered'),
            testID: `${testPrefix}-record-registered`,
          },
          { value: 'stored', label: t('dex.record.stored'), testID: `${testPrefix}-record-stored` },
        ]}
        value={value}
        onChange={onChange}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  desktop: {
    width: 260,
  },
});
