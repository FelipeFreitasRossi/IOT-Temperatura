import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';

import { useAjustes, useFaixasAtivas } from '../context/AjustesContext';
import { useSensor } from '../context/SensorContext';
import { cores, raio } from '../theme';
import { classificarTemperatura } from '../utils/classificacao';
import { formatarNumero } from '../utils/estatisticas';

/** Fileira de "chips" com cada cômodo e a temperatura atual dele. Toque para trocar. */
export function ComodoSelector() {
  const { ajustes, atualizar } = useAjustes();
  const { resumoComodos } = useSensor();
  const { faixas } = useFaixasAtivas();

  if (resumoComodos.length <= 1) return null;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.lista}>
      {resumoComodos.map(({ comodo, ultima, esp32 }) => {
        const ativo = comodo.id === ajustes.comodoAtivo;
        const cor = ultima ? classificarTemperatura(ultima.temperatura, faixas).cor : cores.textoFraco;
        const online = esp32?.online ?? ultima !== null;
        return (
          <Pressable
            key={comodo.id}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              atualizar({ comodoAtivo: comodo.id });
            }}
            style={[styles.chip, ativo && { borderColor: cor + 'aa', backgroundColor: cor + '1a' }]}
            accessibilityRole="button"
            accessibilityState={{ selected: ativo }}
          >
            <View style={[styles.ponto, { backgroundColor: online ? cor : cores.textoFraco }]} />
            <Text style={[styles.nome, ativo && { color: cores.texto }]}>{comodo.nome}</Text>
            <Text style={[styles.temp, { color: cor }]}>{ultima ? `${formatarNumero(ultima.temperatura)}°` : '--'}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  lista: { gap: 8, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.card,
    borderRadius: raio.pilula,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  ponto: { width: 8, height: 8, borderRadius: 4 },
  nome: { color: cores.textoSuave, fontSize: 13, fontWeight: '700' },
  temp: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
