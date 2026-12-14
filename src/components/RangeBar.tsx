import { StyleSheet, Text, View } from 'react-native';

import { cores } from '../theme';
import { NivelTemperatura } from '../types';
import { COR_NIVEL, NOME_NIVEL } from '../utils/classificacao';

const ORDEM: NivelTemperatura[] = ['frio', 'ideal', 'atencao', 'critico'];

/** Barra empilhada: quanto do tempo a temperatura ficou em cada faixa. */
export function RangeBar({ porcentagens }: { porcentagens: Record<NivelTemperatura, number> }) {
  const total = ORDEM.reduce((s, n) => s + porcentagens[n], 0);

  return (
    <View>
      <View style={styles.barra}>
        {total === 0 ? (
          <View style={[styles.segmento, { flex: 1, backgroundColor: cores.cardClaro }]} />
        ) : (
          ORDEM.filter((n) => porcentagens[n] > 0).map((n) => (
            <View key={n} style={[styles.segmento, { flex: porcentagens[n], backgroundColor: COR_NIVEL[n] }]} />
          ))
        )}
      </View>
      <View style={styles.legenda}>
        {ORDEM.map((n) => (
          <View key={n} style={styles.item}>
            <View style={[styles.ponto, { backgroundColor: COR_NIVEL[n] }]} />
            <Text style={styles.nome}>{NOME_NIVEL[n]}</Text>
            <Text style={styles.pct}>{Math.round(porcentagens[n])}%</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  barra: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 },
  segmento: { height: '100%' },
  legenda: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, rowGap: 8 },
  item: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 6 },
  ponto: { width: 8, height: 8, borderRadius: 4 },
  nome: { color: cores.textoSuave, fontSize: 13, flex: 1 },
  pct: { color: cores.texto, fontSize: 13, fontWeight: '700', marginRight: 16, fontVariant: ['tabular-nums'] },
});
