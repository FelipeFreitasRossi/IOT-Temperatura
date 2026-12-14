import { StyleSheet, Text, View } from 'react-native';

import { cores } from '../theme';
import { Evento } from '../types';
import { COR_NIVEL, NOME_NIVEL } from '../utils/classificacao';
import { formatarHora, formatarNumero } from '../utils/estatisticas';

/** Linha do tempo das mudanças de faixa (ex.: "Crítico 30,4 °C às 20:15"). */
export function EventList({ eventos, limite = 6 }: { eventos: Evento[]; limite?: number }) {
  if (eventos.length === 0) {
    return <Text style={styles.vazio}>Nenhuma mudança de faixa ainda.</Text>;
  }
  const lista = eventos.slice(0, limite);
  return (
    <View>
      {lista.map((e, i) => {
        const cor = COR_NIVEL[e.nivel];
        const ultimo = i === lista.length - 1;
        return (
          <View key={`${e.em}-${i}`} style={styles.linha}>
            <View style={styles.trilho}>
              <View style={[styles.ponto, { borderColor: cor, backgroundColor: i === 0 ? cor : cores.card }]} />
              {!ultimo && <View style={styles.conector} />}
            </View>
            <View style={styles.conteudo}>
              <Text style={styles.texto}>
                Entrou em <Text style={{ color: cor, fontWeight: '800' }}>{NOME_NIVEL[e.nivel]}</Text>
              </Text>
              <Text style={styles.detalhe}>
                {formatarNumero(e.temperatura)} °C · {formatarHora(e.em)}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  vazio: { color: cores.textoFraco, fontSize: 13 },
  linha: { flexDirection: 'row', gap: 12 },
  trilho: { alignItems: 'center', width: 14 },
  ponto: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, marginTop: 3 },
  conector: { flex: 1, width: 2, backgroundColor: cores.borda, marginVertical: 2 },
  conteudo: { flex: 1, paddingBottom: 14 },
  texto: { color: cores.texto, fontSize: 14 },
  detalhe: { color: cores.textoSuave, fontSize: 12, marginTop: 2, fontVariant: ['tabular-nums'] },
});
