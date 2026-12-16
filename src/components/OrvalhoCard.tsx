import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { cores, raio } from '../theme';
import { formatarNumero } from '../utils/estatisticas';
import { pontoDeOrvalho, riscoDeMofo } from '../utils/tempo';

const COR_RISCO = { baixo: cores.ok, medio: cores.aviso, alto: cores.alerta };
const NOME_RISCO = { baixo: 'Baixo', medio: 'Médio', alto: 'Alto' };

/** Ponto de orvalho e risco de mofo (útil em quartos, armários e porões). */
export function OrvalhoCard({ temperatura, umidade }: { temperatura: number | null; umidade: number | null }) {
  const temDados = temperatura !== null && umidade !== null;
  const orvalho = temDados ? pontoDeOrvalho(temperatura, umidade) : null;
  const risco = temDados ? riscoDeMofo(temperatura, umidade) : null;
  const cor = risco ? COR_RISCO[risco.risco] : cores.textoFraco;

  return (
    <View style={styles.card}>
      <View style={styles.topo}>
        <View style={[styles.iconeFundo, { backgroundColor: cores.frio + '1f' }]}>
          <MaterialCommunityIcons name="water-thermometer-outline" size={18} color={cores.frio} />
        </View>
        <Text style={styles.rotulo}>Orvalho</Text>
      </View>
      <Text style={styles.valor}>
        {formatarNumero(orvalho)}
        <Text style={styles.unidade}>°C</Text>
      </Text>
      <View style={[styles.pilula, { backgroundColor: cor + '22' }]}>
        <Text style={[styles.pilulaTexto, { color: cor }]}>Mofo: {risco ? NOME_RISCO[risco.risco] : '--'}</Text>
      </View>
      <Text style={styles.sub} numberOfLines={3}>
        {risco ? risco.texto : 'Sem dados'}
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
  iconeFundo: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rotulo: { color: cores.textoSuave, fontSize: 13, fontWeight: '700' },
  valor: { color: cores.texto, fontSize: 32, fontWeight: '800', marginTop: 10, fontVariant: ['tabular-nums'] },
  unidade: { fontSize: 16, fontWeight: '600', color: cores.textoSuave },
  pilula: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4 },
  pilulaTexto: { fontSize: 11, fontWeight: '800' },
  sub: { color: cores.textoFraco, fontSize: 11, marginTop: 8, lineHeight: 15 },
});
