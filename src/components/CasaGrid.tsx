import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useAjustes, useFaixasAtivas } from '../context/AjustesContext';
import { useSensor } from '../context/SensorContext';
import { cores, raio } from '../theme';
import { classificarTemperatura } from '../utils/classificacao';
import { formatarNumero } from '../utils/estatisticas';

/** Grade com um cartão por cômodo, colorido pela temperatura. Toque para ver os detalhes. */
export function CasaGrid() {
  const { ajustes, atualizar } = useAjustes();
  const { resumoComodos, emDemonstracao, ultima } = useSensor();
  const { faixas } = useFaixasAtivas();

  return (
    <View>
      <Text style={styles.titulo}>Sua casa</Text>
      <View style={styles.grade}>
        {resumoComodos.map(({ comodo, ultima: ultimaReal, esp32 }) => {
          const ativo = comodo.id === ajustes.comodoAtivo;
          // No modo demonstração, o cômodo selecionado mostra os dados simulados
          const leitura = emDemonstracao && ativo ? ultima : ultimaReal;
          const info = leitura ? classificarTemperatura(leitura.temperatura, faixas) : null;
          const cor = info?.cor ?? cores.textoFraco;
          const online = emDemonstracao ? ativo : (esp32?.online ?? leitura !== null);
          const vent = !emDemonstracao && (esp32?.ventilador?.ligado ?? leitura?.ventilador ?? false);

          return (
            <Pressable
              key={comodo.id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                atualizar({ comodoAtivo: comodo.id });
              }}
              style={({ pressed }) => [
                styles.cartao,
                { borderColor: ativo ? cor + 'cc' : cores.borda, backgroundColor: ativo ? cor + '17' : cores.card },
                pressed && { transform: [{ scale: 0.97 }] },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: ativo }}
            >
              <View style={styles.cartaoTopo}>
                <View style={[styles.ponto, { backgroundColor: online ? cores.ok : cores.textoFraco }]} />
                <Text style={styles.nome} numberOfLines={1}>
                  {comodo.nome}
                </Text>
                {vent ? <MaterialCommunityIcons name="fan" size={14} color={cores.umidade} /> : null}
              </View>
              <Text style={[styles.temp, { color: cor }]}>
                {leitura ? formatarNumero(leitura.temperatura) : '--'}
                <Text style={styles.unidade}>°</Text>
              </Text>
              <View style={styles.cartaoBase}>
                <Text style={[styles.estado, { color: cor }]} numberOfLines={1}>
                  {info ? info.titulo.replace('Temperatura ', '') : online ? 'Aguardando' : 'Offline'}
                </Text>
                {leitura ? (
                  <Text style={styles.umidade}>
                    <MaterialCommunityIcons name="water" size={11} color={cores.umidade} /> {Math.round(leitura.umidade)}%
                  </Text>
                ) : null}
              </View>
              {/* barrinha colorida embaixo */}
              <View style={[styles.barra, { backgroundColor: cor }]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  titulo: {
    color: cores.textoSuave,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cartao: {
    flexBasis: '47%',
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: raio.card,
    padding: 14,
    paddingBottom: 16,
    overflow: 'hidden',
  },
  cartaoTopo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ponto: { width: 7, height: 7, borderRadius: 4 },
  nome: { color: cores.texto, fontSize: 14, fontWeight: '700', flex: 1 },
  temp: { fontSize: 34, fontWeight: '800', letterSpacing: -1, marginTop: 6, fontVariant: ['tabular-nums'] },
  unidade: { fontSize: 20, fontWeight: '600' },
  cartaoBase: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  estado: { fontSize: 12, fontWeight: '800', flex: 1 },
  umidade: { color: cores.textoSuave, fontSize: 12, fontWeight: '600' },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
});
