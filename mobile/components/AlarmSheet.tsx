import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { Input } from './Input';
import { Sheet } from './Sheet';
import { Text } from './Text';
import { formatPrice } from '@/lib/format';
import { spacing } from '@/theme/theme';

type Props = {
  visible: boolean;
  productName: string;
  /** Şu anki en düşük fiyat: hedef bunun altında olmalı ki alarm anlamlı olsun. */
  currentPrice: number;
  currentTarget?: number;
  onClose: () => void;
  /** Hedef fiyatı kaydeder; null = alarmı kaldır. */
  onSave: (target: number | null) => void;
};

const MAX_TARGET = 10_000_000;

export function AlarmSheet(props: Props) {
  return (
    <Sheet visible={props.visible} title="Fiyat alarmı kur" onClose={props.onClose}>
      {/* Form yalnızca açıkken oluşur; her açılışta alanlar baştan hazırlanır. */}
      {props.visible ? <AlarmForm {...props} /> : null}
    </Sheet>
  );
}

function AlarmForm({ productName, currentPrice, currentTarget, onClose, onSave }: Props) {
  const [text, setText] = useState(String(currentTarget ?? Math.round(currentPrice * 0.9)));
  const [error, setError] = useState<string | undefined>();

  const save = () => {
    const value = Number(text.replace(/\D/g, ''));
    if (!value || value <= 0) return setError('Geçerli bir tutar yaz. Örn. 22000');
    if (value > MAX_TARGET) return setError('Bu tutar çok yüksek.');
    if (value >= currentPrice) {
      return setError(`Hedef, şu anki fiyatın (${formatPrice(currentPrice)}) altında olmalı.`);
    }
    onSave(value);
  };

  return (
    <>
      <Text variant="bodySmall" color="textMuted">
        {productName} fiyatı bu tutarın altına inince haber veririz (günde en fazla 1 bildirim).
        Ürün favorilerine de eklenir; bildirim izni yalnızca bir kez sorulur.
      </Text>
      <Input
        label="Hedef fiyat (TL)"
        value={text}
        onChangeText={(v) => {
          setText(v);
          setError(undefined);
        }}
        keyboardType="number-pad"
        maxLength={8}
        error={error}
        hint={`Şu anki en düşük fiyat: ${formatPrice(currentPrice)}`}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button label="Vazgeç" variant="ghost" onPress={onClose} />
        </View>
        <View style={styles.flex}>
          <Button label="Alarmı kur" onPress={save} />
        </View>
      </View>
      {currentTarget ? (
        <Button label="Alarmı kaldır" variant="ghost" onPress={() => onSave(null)} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
