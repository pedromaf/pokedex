import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { genderGlyph } from '@/components/gender-symbol';
import { ModalBody, ModalCard, ModalFooter, ModalHeader } from '@/components/modal-card';
import { SegmentedControl } from '@/components/segmented-control';
import { SelectField } from '@/components/select-field';
import { TextField } from '@/components/text-field';
import { type ReferenceData } from '@/data/reference';
import { type BoxFilter, EMPTY_FILTER } from '@/domain/box-search';
import { BallIcon } from '@/features/assets/ball-icon';
import { formLabel } from '@/features/dex/form-label';
import { spacing } from '@/theme';

type ShinyChoice = 'all' | 'shiny' | 'normal';

type BoxFilterSheetProps = {
  visible: boolean;
  filter: BoxFilter;
  reference: ReferenceData;
  onChange: (filter: BoxFilter) => void;
  onClose: () => void;
};

function parseLevel(text: string): number | null {
  const digits = text.replace(/\D/g, '');
  if (!digits) return null;
  return Math.min(100, Math.max(1, Number(digits)));
}

export function BoxFilterSheet({ visible, filter, reference, onChange, onClose }: BoxFilterSheetProps) {
  const { t } = useTranslation();

  const speciesOptions = useMemo(
    () =>
      [...reference.species.values()]
        .sort((a, b) => a.id - b.id)
        .map((species) => ({ value: species.id, label: species.name, detail: `#${species.id}` })),
    [reference.species],
  );

  const formOptions = useMemo(() => {
    if (filter.speciesId === null) return [];
    return [...reference.forms.values()]
      .filter((form) => form.speciesId === filter.speciesId)
      .sort((a, b) => reference.formOrder(a.id) - reference.formOrder(b.id))
      .map((form) => ({ value: form.id, label: formLabel(form, t) }));
  }, [filter.speciesId, reference, t]);

  if (!visible) return null;

  const shiny: ShinyChoice = filter.shiny === null ? 'all' : filter.shiny ? 'shiny' : 'normal';
  const set = (patch: Partial<BoxFilter>) => onChange({ ...filter, ...patch });

  return (
    <ModalCard visible onRequestClose={onClose} size="md" testID="box-filter-sheet">
      <ModalHeader title={t('boxes.search.title')} onClose={onClose} closeTestID="box-filter-close" />
      <ModalBody contentContainerStyle={styles.body}>
        <SegmentedControl<ShinyChoice>
          options={[
            { value: 'all', label: t('boxes.search.shinyAll'), testID: 'box-filter-shiny-all' },
            { value: 'shiny', label: t('boxes.search.shinyOnly'), testID: 'box-filter-shiny-only' },
            { value: 'normal', label: t('boxes.search.shinyNot'), testID: 'box-filter-shiny-not' },
          ]}
          value={shiny}
          onChange={(value) => set({ shiny: value === 'all' ? null : value === 'shiny' })}
        />
        <SelectField
          label={t('boxes.search.species')}
          value={filter.speciesId}
          placeholder={t('boxes.search.any')}
          options={speciesOptions}
          onChange={(speciesId) => set({ speciesId, formId: null })}
          testID="box-filter-species"
        />
        {formOptions.length > 1 ? (
          <SelectField
            label={t('boxes.search.form')}
            value={filter.formId}
            placeholder={t('boxes.search.any')}
            options={formOptions}
            onChange={(formId) => set({ formId })}
            testID="box-filter-form"
          />
        ) : null}
        <SelectField
          label={t('boxes.pokemon.gender')}
          value={filter.gender}
          placeholder={t('boxes.search.any')}
          options={[
            { value: 'male', label: `${genderGlyph('male')} ${t('dex.forms.male')}` },
            { value: 'female', label: `${genderGlyph('female')} ${t('dex.forms.female')}` },
          ]}
          onChange={(gender) => set({ gender })}
          testID="box-filter-gender"
        />
        <SelectField
          label={t('boxes.pokemon.ball')}
          value={filter.ballId}
          placeholder={t('boxes.search.any')}
          options={reference.balls.map((ball) => ({
            value: ball.id,
            label: ball.isHisuian ? t('boxes.pokemon.hisuianBall', { name: ball.name }) : ball.name,
            icon: <BallIcon slug={ball.slug} size={22} />,
          }))}
          onChange={(ballId) => set({ ballId })}
          testID="box-filter-ball"
        />
        <SelectField
          label={t('boxes.pokemon.origin')}
          value={filter.originGameId}
          placeholder={t('boxes.search.any')}
          options={reference.games
            .filter((game) => game.offeredAsOrigin || game.id === filter.originGameId)
            .map((game) => ({
              value: game.id,
              label: game.name,
              detail: t('boxes.pokemon.generation', { number: game.generationId }),
            }))}
          onChange={(originGameId) => set({ originGameId })}
          testID="box-filter-origin"
        />
        <View style={styles.chips}>
          <Chip
            label={t('boxes.search.alphaOnly')}
            selected={filter.alpha}
            onPress={() => set({ alpha: !filter.alpha })}
            testID="box-filter-alpha"
          />
          <Chip
            label={t('boxes.search.gmaxOnly')}
            selected={filter.gmax}
            onPress={() => set({ gmax: !filter.gmax })}
            testID="box-filter-gmax"
          />
        </View>
        <View style={styles.levels}>
          <View style={styles.level}>
            <TextField
              label={t('boxes.search.levelMin')}
              value={filter.levelMin === null ? '' : String(filter.levelMin)}
              onChangeText={(text) => set({ levelMin: parseLevel(text) })}
              placeholder={t('boxes.pokemon.levelPlaceholder')}
              inputMode="numeric"
              testID="box-filter-level-min"
            />
          </View>
          <View style={styles.level}>
            <TextField
              label={t('boxes.search.levelMax')}
              value={filter.levelMax === null ? '' : String(filter.levelMax)}
              onChangeText={(text) => set({ levelMax: parseLevel(text) })}
              placeholder={t('boxes.pokemon.levelPlaceholder')}
              inputMode="numeric"
              testID="box-filter-level-max"
            />
          </View>
        </View>
      </ModalBody>
      <ModalFooter>
        <View style={styles.footer}>
          <Button
            label={t('boxes.search.clearFilters')}
            variant="secondary"
            onPress={() => onChange({ ...EMPTY_FILTER, text: filter.text })}
            testID="box-filter-clear"
          />
          <Button label={t('boxes.search.done')} onPress={onClose} testID="box-filter-done" />
        </View>
      </ModalFooter>
    </ModalCard>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: spacing.md,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  levels: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  level: {
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
