import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { cores, raio } from '../theme';
import { FaixaUmidade } from '../types';
import { descreverUmidade } from '../utils/classificacao';
import { formatarNumero } from '../utils/estatisticas';

/** Cartão de umidade com barra de 0 a 100% e a faixa confortável marcada. */
export function HumidityCard({ umidade, faixa }: { umidade: number | null; faixa: FaixaUmidade }) {
  const desc = umidade !== null ? descreverUmidade(umidade, faixa) : null;
  const pct = umidade !== null ? Math.min(100, Math.max(0, umidade)) : 0;

  return (
    <View style={styles.card}>
      <View style={styles.topo}>
        <View style={styles.iconeFundo}>
          <MaterialCommunityIcons name="water-percent" size={18} color={cores.umidade} />
        </View>
        <Text style={styles.rotulo}>Umidade</Text>
      </View>

      <Text style={styles.valor}>
        {formatarNumero(umidade)}
        <Text style={styles.unidade}>%</Text>
      </Text>
      {desc ? (
        <Text style={[styles.estado, { color: desc.cor }]}>{desc.texto}</Text>
      ) : (
        <Text style={[styles.estado, { color: cores.textoFraco }]}>Sem dados</Text>
      )}

      <View style={styles.trilha}>
        <View style={[styles.faixaIdeal, { left: `${faixa.min}%`, width: `${faixa.max - faixa.min}%` }]} />
        <View style={[styles.preenchimento, { width: `${pct}%` }]} />
      </View>
      <Text style={styles.sub}>
        ideal {faixa.min}–{faixa.max}%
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
    borderRadius: raio.card,
    padding: 16,
  },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconeFundo: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: cores.umidade + '1f',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rotulo: { color: cores.textoSuave, fontSize: 13, fontWeight: '700' },
  valor: { color: cores.texto, fontSize: 32, fontWeight: '800', marginTop: 10, fontVariant: ['tabular-nums'] },
  unidade: { fontSize: 16, fontWeight: '600', color: cores.textoSuave },
  estado: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  trilha: { height: 8, borderRadius: 4, backgroundColor: cores.cardClaro, marginTop: 12, overflow: 'hidden' },
  faixaIdeal: { position: 'absolute', top: 0, bottom: 0, backgroundColor: cores.ok + '40' },
  preenchimento: { height: '100%', borderRadius: 4, backgroundColor: cores.umidade },
  sub: { color: cores.textoFraco, fontSize: 11, marginTop: 6, fontWeight: '600' },
});
