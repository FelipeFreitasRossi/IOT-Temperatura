import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useFaixasAtivas } from '../context/AjustesContext';
import { useClima } from '../context/ClimaContext';
import { useSensor } from '../context/SensorContext';
import { cores, raio } from '../theme';
import { formatarNumero } from '../utils/estatisticas';
import { recomendar } from '../utils/recomendacao';
import { corDaTemperatura, descreverTempo } from '../utils/tempo';

/** Cartão "Lá fora": clima real da cidade × temperatura do cômodo selecionado. */
export function LaForaCard({ onAbrirMundo }: { onAbrirMundo?: () => void }) {
  const { local, climaAqui, localizar, localizando } = useClima();
  const { ultima, comodo } = useSensor();
  const { faixas } = useFaixasAtivas();

  if (!local) {
    return (
      <Pressable style={[styles.cartao, styles.vazio]} onPress={localizar} disabled={localizando}>
        {localizando ? (
          <ActivityIndicator color={cores.destaque} />
        ) : (
          <MaterialCommunityIcons name="crosshairs-gps" size={22} color={cores.destaque} />
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.vazioTitulo}>Comparar com lá fora</Text>
          <Text style={styles.vazioTexto}>Toque para usar sua localização e ver o clima real da sua cidade.</Text>
        </View>
      </Pressable>
    );
  }

  if (!climaAqui) {
    return (
      <View style={[styles.cartao, styles.vazio]}>
        <ActivityIndicator color={cores.textoSuave} />
        <Text style={styles.vazioTexto}>Buscando o clima de {local.nome}…</Text>
      </View>
    );
  }

  const tempo = descreverTempo(climaAqui.atual.codigo, climaAqui.atual.dia);
  const fora = climaAqui.atual.temperatura;
  const dentro = ultima?.temperatura ?? null;
  const rec = recomendar(dentro, climaAqui, faixas);
  const hoje = climaAqui.dias[0];

  return (
    <Pressable style={styles.cartao} onPress={onAbrirMundo}>
      <View style={styles.linha}>
        <View style={styles.lado}>
          <Text style={styles.rotulo}>
            <MaterialCommunityIcons name="home-outline" size={12} color={cores.textoSuave} /> {comodo.nome}
          </Text>
          <Text style={[styles.valor, { color: dentro !== null ? corDaTemperatura(dentro) : cores.textoFraco }]}>
            {dentro !== null ? `${formatarNumero(dentro)}°` : '--'}
          </Text>
        </View>

        <View style={styles.meio}>
          <MaterialCommunityIcons name="swap-horizontal" size={18} color={cores.textoFraco} />
          {dentro !== null ? (
            <Text style={styles.diferenca}>
              {fora - dentro >= 0 ? '+' : ''}
              {formatarNumero(fora - dentro)}°
            </Text>
          ) : null}
        </View>

        <View style={[styles.lado, { alignItems: 'flex-end' }]}>
          <Text style={styles.rotulo} numberOfLines={1}>
            <MaterialCommunityIcons name={tempo.icone} size={12} color={cores.textoSuave} /> {local.nome}
          </Text>
          <Text style={[styles.valor, { color: corDaTemperatura(fora) }]}>{formatarNumero(fora)}°</Text>
        </View>
      </View>

      <Text style={styles.condicao}>
        {tempo.texto} · sensação {Math.round(climaAqui.atual.sensacao)}° · umidade {Math.round(climaAqui.atual.umidade)}%
        {hoje ? ` · hoje ${Math.round(hoje.min)}°/${Math.round(hoje.max)}°` : ''}
      </Text>

      <View style={[styles.recomendacao, { backgroundColor: rec.cor + '17', borderColor: rec.cor + '44' }]}>
        <MaterialCommunityIcons name={rec.icone} size={18} color={rec.cor} />
        <Text style={[styles.recomendacaoTexto, { color: rec.cor }]}>{rec.texto}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cartao: {
    backgroundColor: cores.card,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.card,
    padding: 16,
  },
  vazio: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  vazioTitulo: { color: cores.texto, fontSize: 15, fontWeight: '800' },
  vazioTexto: { color: cores.textoSuave, fontSize: 12, marginTop: 2, lineHeight: 17, flexShrink: 1 },
  linha: { flexDirection: 'row', alignItems: 'center' },
  lado: { flex: 1 },
  meio: { alignItems: 'center', paddingHorizontal: 8 },
  rotulo: { color: cores.textoSuave, fontSize: 12, fontWeight: '700' },
  valor: { fontSize: 30, fontWeight: '800', letterSpacing: -1, marginTop: 2, fontVariant: ['tabular-nums'] },
  diferenca: { color: cores.textoSuave, fontSize: 12, fontWeight: '800', marginTop: 2 },
  condicao: { color: cores.textoSuave, fontSize: 12, marginTop: 8 },
  recomendacao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    borderWidth: 1,
    borderRadius: raio.pequeno,
    padding: 10,
  },
  recomendacaoTexto: { flex: 1, fontSize: 13, fontWeight: '700', lineHeight: 18 },
});
