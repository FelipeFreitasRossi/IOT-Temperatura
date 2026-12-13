import { StyleSheet, Text, View } from 'react-native';

import { cores } from '../theme';

interface Props {
  titulo: string;
  valor: number | null;
  unidade: string;
  cor: string;
  min: number;
  max: number;
  alerta?: boolean;
}

export function SensorCard({ titulo, valor, unidade, cor, min, max, alerta }: Props) {
  const temDados = valor !== null;
  return (
    <View style={[styles.card, alerta && styles.cardAlerta]}>
      <Text style={styles.titulo}>{titulo}</Text>
      <Text style={[styles.valor, { color: alerta ? cores.alerta : cor }]}>
        {temDados ? `${valor.toFixed(1)} ${unidade}` : '--'}
      </Text>
      <Text style={styles.sub}>
        {Number.isFinite(min) ? `mín ${min.toFixed(1)} · máx ${max.toFixed(1)}` : 'aguardando dados'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: cores.card,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
  },
  cardAlerta: { borderColor: cores.alerta },
  titulo: { color: cores.textoSuave, fontSize: 13, marginBottom: 6 },
  valor: { fontSize: 30, fontWeight: '700', fontVariant: ['tabular-nums'] },
  sub: { color: cores.textoSuave, fontSize: 12, marginTop: 6, fontVariant: ['tabular-nums'] },
});
