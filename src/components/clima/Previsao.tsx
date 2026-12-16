import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { PrevisaoDia, PrevisaoHora } from '../../services/clima';
import { cores, raio } from '../../theme';
import { corDaTemperatura, descreverTempo } from '../../utils/tempo';

/** Faixa horizontal com as próximas 24 horas. */
export function PrevisaoHoras({ horas }: { horas: PrevisaoHora[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horas}>
      {horas.map((h, i) => {
        const tempo = descreverTempo(h.codigo, h.dia);
        return (
          <View key={`${h.hora}-${i}`} style={[styles.hora, i === 0 && styles.horaAgora]}>
            <Text style={styles.horaTexto}>{i === 0 ? 'Agora' : h.hora}</Text>
            <MaterialCommunityIcons name={tempo.icone} size={22} color={cores.texto} />
            {h.chanceChuva >= 20 ? (
              <Text style={styles.chuva}>{h.chanceChuva}%</Text>
            ) : (
              <Text style={[styles.chuva, { opacity: 0 }]}>0%</Text>
            )}
            <Text style={[styles.horaTemp, { color: corDaTemperatura(h.temperatura) }]}>{Math.round(h.temperatura)}°</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** Lista dos próximos 7 dias com barra de mínima → máxima. */
export function PrevisaoDias({ dias }: { dias: PrevisaoDia[] }) {
  if (dias.length === 0) return null;
  const minGeral = Math.min(...dias.map((d) => d.min));
  const maxGeral = Math.max(...dias.map((d) => d.max));
  const amplitude = Math.max(maxGeral - minGeral, 1);

  return (
    <View>
      {dias.map((d, i) => {
        const data = new Date(`${d.data}T12:00:00`);
        const nome = i === 0 ? 'Hoje' : DIAS_SEMANA[data.getDay()];
        const tempo = descreverTempo(d.codigo, true);
        const inicio = ((d.min - minGeral) / amplitude) * 100;
        const largura = Math.max(((d.max - d.min) / amplitude) * 100, 4);
        return (
          <View key={d.data} style={styles.dia}>
            <Text style={styles.diaNome}>{nome}</Text>
            <View style={styles.diaIcone}>
              <MaterialCommunityIcons name={tempo.icone} size={20} color={cores.texto} />
              {d.chanceChuva >= 30 ? <Text style={styles.chuva}>{d.chanceChuva}%</Text> : null}
            </View>
            <Text style={styles.diaMin}>{Math.round(d.min)}°</Text>
            <View style={styles.trilha}>
              <View
                style={[
                  styles.faixa,
                  {
                    left: `${inicio}%`,
                    width: `${largura}%`,
                    backgroundColor: corDaTemperatura((d.min + d.max) / 2),
                  },
                ]}
              />
            </View>
            <Text style={styles.diaMax}>{Math.round(d.max)}°</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  horas: { gap: 8, paddingVertical: 2 },
  hora: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: raio.pequeno,
    backgroundColor: cores.fundo + '88',
    minWidth: 54,
  },
  horaAgora: { backgroundColor: cores.destaque + '26', borderWidth: 1, borderColor: cores.destaque + '55' },
  horaTexto: { color: cores.textoSuave, fontSize: 11, fontWeight: '700' },
  horaTemp: { fontSize: 15, fontWeight: '800' },
  chuva: { color: cores.umidade, fontSize: 10, fontWeight: '700' },
  dia: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  diaNome: { color: cores.texto, fontSize: 14, fontWeight: '700', width: 40 },
  diaIcone: { width: 44, flexDirection: 'row', alignItems: 'center', gap: 2 },
  diaMin: { color: cores.textoSuave, fontSize: 14, fontWeight: '700', width: 30, textAlign: 'right' },
  diaMax: { color: cores.texto, fontSize: 14, fontWeight: '800', width: 30 },
  trilha: { flex: 1, height: 6, borderRadius: 3, backgroundColor: cores.cardClaro },
  faixa: { position: 'absolute', top: 0, bottom: 0, borderRadius: 3 },
});
