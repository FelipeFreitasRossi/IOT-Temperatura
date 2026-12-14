import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { cores, raio } from '../theme';

const TAMANHO = 64;
const ESPESSURA = 7;
const R = (TAMANHO - ESPESSURA) / 2;
const CIRC = 2 * Math.PI * R;

/** Anel com a porcentagem do tempo em que a temperatura ficou na faixa ideal. */
export function IdealTimeCard({ porcentagem, total }: { porcentagem: number; total: number }) {
  const temDados = total > 0;
  const cor = !temDados ? cores.textoFraco : porcentagem >= 80 ? cores.ok : porcentagem >= 50 ? cores.aviso : cores.alerta;

  return (
    <View style={styles.card}>
      <View style={styles.topo}>
        <View style={styles.iconeFundo}>
          <MaterialCommunityIcons name="bullseye-arrow" size={18} color={cores.ok} />
        </View>
        <Text style={styles.rotulo}>No ideal</Text>
      </View>

      <View style={styles.corpo}>
        <View>
          <Svg width={TAMANHO} height={TAMANHO}>
            <Circle cx={TAMANHO / 2} cy={TAMANHO / 2} r={R} stroke={cores.cardClaro} strokeWidth={ESPESSURA} fill="none" />
            {temDados && (
              <Circle
                cx={TAMANHO / 2}
                cy={TAMANHO / 2}
                r={R}
                stroke={cor}
                strokeWidth={ESPESSURA}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${(porcentagem / 100) * CIRC} ${CIRC}`}
                transform={`rotate(-90 ${TAMANHO / 2} ${TAMANHO / 2})`}
              />
            )}
          </Svg>
          <View style={styles.anelCentro}>
            <Text style={[styles.anelTexto, { color: cor }]}>{temDados ? `${Math.round(porcentagem)}%` : '--'}</Text>
          </View>
        </View>
      </View>
      <Text style={styles.sub}>{temDados ? `de ${total} leituras` : 'sem leituras'}</Text>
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
    backgroundColor: cores.ok + '1f',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rotulo: { color: cores.textoSuave, fontSize: 13, fontWeight: '700' },
  corpo: { alignItems: 'center', marginTop: 12 },
  anelCentro: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  anelTexto: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  sub: { color: cores.textoFraco, fontSize: 11, marginTop: 10, fontWeight: '600', textAlign: 'center' },
});
