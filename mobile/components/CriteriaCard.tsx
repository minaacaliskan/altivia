import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Badge, DemoBadge } from './Badge';
import { Button } from './Button';
import { Chip } from './Chip';
import { Input } from './Input';
import { Text } from './Text';
import {
  buildChipLabels,
  type AnalyzeResult,
  type Clarification,
  type Parsed,
} from '@/lib/analyze';
import { spacing } from '@/theme/theme';

const MAX_ITEMS = 8;
const MAX_ITEM_LENGTH = 40;
const MAX_BUDGET = 10_000_000;

type Props = {
  parsed: Parsed;
  clarification: Clarification | null;
  reply?: string | null;
  source: AnalyzeResult['source'];
  matchCount: number;
  onEdit: (next: Parsed) => void;
  onAnswer: (option: string) => void;
  onShowResults: () => void;
};

/** "Şunu anladım" kartı: sistemin anladığı ölçütleri gösterir; kullanıcı bütçeyi ve amaçları düzeltebilir. */
export function CriteriaCard({
  parsed,
  clarification,
  reply,
  source,
  matchCount,
  onEdit,
  onAnswer,
  onShowResults,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [budgetText, setBudgetText] = useState('');
  const [purposes, setPurposes] = useState<string[]>([]);
  const [exclude, setExclude] = useState<string[]>([]);
  const [newPurpose, setNewPurpose] = useState('');

  const startEditing = () => {
    setBudgetText(parsed.budget_max != null ? String(Math.round(parsed.budget_max)) : '');
    setPurposes(parsed.purposes);
    setExclude(parsed.exclude);
    setNewPurpose('');
    setEditing(true);
  };

  const budgetValue = budgetText === '' ? null : Number(budgetText);
  const budgetError =
    budgetValue !== null &&
    (!Number.isFinite(budgetValue) || budgetValue <= 0 || budgetValue > MAX_BUDGET)
      ? 'Geçerli bir tutar yaz (en fazla 10.000.000 TL).'
      : budgetValue !== null && parsed.budget_min != null && budgetValue < parsed.budget_min
        ? 'En çok bütçe, en az bütçeden küçük olamaz.'
        : undefined;

  const addPurpose = () => {
    const value = newPurpose.trim().toLocaleLowerCase('tr-TR').slice(0, MAX_ITEM_LENGTH);
    if (!value || purposes.includes(value) || purposes.length >= MAX_ITEMS) return;
    setPurposes([...purposes, value]);
    setExclude(exclude.filter((x) => x !== value));
    setNewPurpose('');
  };

  const save = () => {
    if (budgetError) return;
    onEdit({ ...parsed, budget_max: budgetValue, purposes, exclude });
    setEditing(false);
  };

  const labels = buildChipLabels(parsed);

  if (editing) {
    return (
      <View style={styles.wrap}>
        <Text variant="title">Ölçütleri düzelt</Text>
        <Input
          label="En çok bütçe (TL)"
          value={budgetText}
          onChangeText={(t) => setBudgetText(t.replace(/[^0-9]/g, '').slice(0, 8))}
          keyboardType="numeric"
          placeholder="Örn. 25000"
          hint="Boş bırakırsan bütçe sınırı olmaz."
          error={budgetError}
        />
        <View style={styles.group}>
          <Text variant="bodySmall" color="textMuted">
            Amaçlar (kaldırmak için dokun)
          </Text>
          <View style={styles.row}>
            {purposes.length === 0 ? <Text variant="bodySmall">Henüz amaç yok.</Text> : null}
            {purposes.map((p) => (
              <Chip
                key={p}
                label={`${p} ✕`}
                accessibilityHint="Amacı kaldırır"
                onPress={() => setPurposes(purposes.filter((x) => x !== p))}
              />
            ))}
          </View>
        </View>
        {exclude.length ? (
          <View style={styles.group}>
            <Text variant="bodySmall" color="textMuted">
              İstemediklerin (kaldırmak için dokun)
            </Text>
            <View style={styles.row}>
              {exclude.map((x) => (
                <Chip
                  key={x}
                  label={`${x} yok ✕`}
                  accessibilityHint="Bu şartı kaldırır"
                  onPress={() => setExclude(exclude.filter((y) => y !== x))}
                />
              ))}
            </View>
          </View>
        ) : null}
        <Input
          label="Amaç ekle"
          value={newPurpose}
          onChangeText={setNewPurpose}
          maxLength={MAX_ITEM_LENGTH}
          placeholder="Örn. spor"
          returnKeyType="done"
          onSubmitEditing={addPurpose}
        />
        <Button
          label="Amaç ekle"
          variant="ghost"
          onPress={addPurpose}
          disabled={!newPurpose.trim() || purposes.length >= MAX_ITEMS}
        />
        <Button label="Kaydet" onPress={save} disabled={!!budgetError} />
        <Button label="Vazgeç" variant="ghost" onPress={() => setEditing(false)} />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {reply ? <Text>{reply}</Text> : null}
      {labels.length ? (
        <Text>Şunu anladım:</Text>
      ) : reply ? null : (
        <Text>Henüz bir ölçüt çıkaramadım.</Text>
      )}
      {labels.length ? (
        <View style={styles.row} accessibilityLabel={`Anladıklarım: ${labels.join(', ')}`}>
          {labels.map((label) => (
            <Badge key={label} label={label} tone="neutral" />
          ))}
        </View>
      ) : null}

      {clarification ? (
        <View style={styles.group}>
          <Text accessibilityLiveRegion="polite">{clarification.question}</Text>
          <View style={styles.row}>
            {clarification.options.map((option) => (
              <Chip key={option} label={option} onPress={() => onAnswer(option)} />
            ))}
          </View>
          <Text variant="caption" color="textMuted">
            İstersen kendi cümlenle de cevap yazabilirsin.
          </Text>
        </View>
      ) : null}

      {parsed.category ? (
        <Button label={`Sonuçları gör (${matchCount} ürün)`} onPress={onShowResults} />
      ) : null}
      {labels.length || !reply ? (
        <Button label="Düzelt" variant="ghost" onPress={startEditing} />
      ) : null}
      {source === 'demo' ? <DemoBadge /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  group: { gap: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
