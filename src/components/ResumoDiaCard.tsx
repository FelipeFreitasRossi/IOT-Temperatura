import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { cores, raio } from '../theme';
import { FaixasTemperatura, Leitura } from '../types';
import { formatarNumero } from '../utils/estatisticas';
import { formatarDuracao, resumirDia } from '../utils/resumoDia';
import { Card } from './ui/Card';

type Icone = keyof typeof MaterialCommunityIcons.glyphMap;

/** "Como foi o dia": máxima, mínima, tempo no ideal, tempo crítico e ventilador. */
export function ResumoDiaCard({ leituras, faixas }: { leituras: Leitura[]; faixas: FaixasTemperatura }) {
  const r = resumirDia(leituras, faixas);
  const hora = (ts: number) => new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const pctIdeal = r.msTotal > 0 ? Math.round((r.msIdeal / r.msTotal) * 100) : null;

  const frase =
    r.leituras === 0
      ? 'Ainda não há leituras hoje.'
      : r.msCritico > 0
        ? `Hoje ficou ${formatarDuracao(r.msCritico)} acima de ${faixas.critica} °C${r.vezesCritico > 1 ? ` (${r.vezesCritico} vezes)` : ''}.`
        : pctIdeal !== null && pctIdeal >= 80
          ? `Dia tranquilo: ${pctIdeal}% do tempo na faixa ideal. 👌`
          : 'Nenhum momento crítico hoje.';

  return (
    <Card titulo="Resumo de hoje">
      <Text style={styles.frase}>{frase}</Text>
      <View style={styles.grade}>
        <Item
          icone="thermometer-chevron-up"
          cor={cores.temperatura}
          rotulo="Máxima"
          valor={r.max ? `${formatarNumero(r.max.valor)}°` : '--'}
          sub={r.max ? `às ${hora(r.max.em)}` : ''}
        />
        <Item
          icone="thermometer-chevron-down"
          cor={cores.frio}
          rotulo="Mínima"
          valor={r.min ? `${formatarNumero(r.min.valor)}°` : '--'}
          sub={r.min ? `às ${hora(r.min.em)}` : ''}
        />
        <Item
          icone="bullseye-arrow"
          cor={cores.ok}
          rotulo="No ideal"
          valor={pctIdeal !== null ? `${pctIdeal}%` : '--'}
          sub={r.msIdeal ? formatarDuracao(r.msIdeal) : ''}
        />
        <Item
          icone="fire"
          cor={cores.alerta}
          rotulo="Crítico"
          valor={r.msCritico ? formatarDuracao(r.msCritico) : '0 min'}
          sub={r.vezesCritico ? `${r.vezesCritico}× hoje` : ''}
        />
        <Item
          icone="fan"
          cor={cores.umidade}
          rotulo="Ventilador"
          valor={r.msVentilador ? formatarDuracao(r.msVentilador) : '0 min'}
          sub="ligado"
        />
        <Item icone="counter" cor={cores.textoSuave} rotulo="Leituras" valor={String(r.leituras)} sub="hoje" />
      </View>
    </Card>
  );
}

function Item({ icone, cor, rotulo, valor, sub }: { icone: Icone; cor: string; rotulo: string; valor: string; sub: string }) {
  return (
    <View style={styles.item}>
      <MaterialCommunityIcons name={icone} size={18} color={cor} />
      <Text style={styles.itemRotulo}>{rotulo}</Text>
      <Text style={styles.itemValor}>{valor}</Text>
      <Text style={styles.itemSub}>{sub || ' '}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frase: { color: cores.texto, fontSize: 14, fontWeight: '600', marginBottom: 12, lineHeight: 20 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  item: {
    flexBasis: '30%',
    flexGrow: 1,
    backgroundColor: cores.fundo + '88',
    borderRadius: raio.pequeno,
    padding: 10,
    gap: 2,
  },
  itemRotulo: { color: cores.textoFraco, fontSize: 10, fontWeight: '800', textTransform: 'uppercase', marginTop: 4 },
  itemValor: { color: cores.texto, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  itemSub: { color: cores.textoSuave, fontSize: 11 },
});
