import { StyleSheet, Text, View } from 'react-native';

import { cores, raio } from '../theme';

interface Item {
  rotulo: string;
  valor: string;
  cor?: string;
}

/** Linha com 3 ou 4 números pequenos (mín, média, máx…). */
export function StatRow({ itens }: { itens: Item[] }) {
  return (
    <View style={styles.linha}>
      {itens.map((i, idx) => (
        <View key={i.rotulo} style={[styles.item, idx > 0 && styles.divisor]}>
          <Text style={styles.rotulo}>{i.rotulo}</Text>
          <Text style={[styles.valor, i.cor ? { color: i.cor } : null]}>{i.valor}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  linha: {
    flexDirection: 'row',
    backgroundColor: cores.card,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.card,
    paddingVertical: 14,
  },
  item: { flex: 1, alignItems: 'center' },
  divisor: { borderLeftWidth: 1, borderLeftColor: cores.borda },
  rotulo: { color: cores.textoFraco, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  valor: { color: cores.texto, fontSize: 17, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] },
});
