import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { cores, raio } from '../theme';
import { FaixasTemperatura, Tendencia } from '../types';
import { classificarTemperatura } from '../utils/classificacao';
import { formatarNumero } from '../utils/estatisticas';

const ESCALA_MIN = 10;
const ESCALA_MAX = 40;
const LARGURA = 270;
const RAIO = 110;
const ESPESSURA = 14;
const CX = LARGURA / 2;
const CY = RAIO + ESPESSURA;

/** Converte uma temperatura em um ponto do arco (meia-lua de 180°). */
function ponto(temp: number) {
  const limitado = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, temp));
  const angulo = Math.PI + ((limitado - ESCALA_MIN) / (ESCALA_MAX - ESCALA_MIN)) * Math.PI;
  return { x: CX + RAIO * Math.cos(angulo), y: CY + RAIO * Math.sin(angulo) };
}

function arco(de: number, ate: number) {
  const a = ponto(de);
  const b = ponto(ate);
  return `M ${a.x} ${a.y} A ${RAIO} ${RAIO} 0 0 1 ${b.x} ${b.y}`;
}

const TENDENCIA_INFO: Record<Tendencia, { icone: 'trending-up' | 'trending-down' | 'trending-neutral'; texto: string }> = {
  subindo: { icone: 'trending-up', texto: 'Subindo' },
  descendo: { icone: 'trending-down', texto: 'Caindo' },
  estavel: { icone: 'trending-neutral', texto: 'Estável' },
};

interface Props {
  temperatura: number | null;
  faixas: FaixasTemperatura;
  tendencia: Tendencia;
  porMinuto: number;
  nomeAmbiente: string;
}

/** Medidor principal em meia-lua com as faixas frio / ideal / atenção / crítico. */
export function TemperatureGauge({ temperatura, faixas, tendencia, porMinuto, nomeAmbiente }: Props) {
  const info = temperatura !== null ? classificarTemperatura(temperatura, faixas) : null;
  const marcador = temperatura !== null ? ponto(temperatura) : null;
  const tend = TENDENCIA_INFO[tendencia];
  const corTend = tendencia === 'subindo' ? cores.temperatura : tendencia === 'descendo' ? cores.frio : cores.textoSuave;

  const segmentos = [
    { de: ESCALA_MIN, ate: faixas.idealMin, cor: cores.frio },
    { de: faixas.idealMin, ate: faixas.idealMax, cor: cores.ok },
    { de: faixas.idealMax, ate: faixas.critica, cor: cores.aviso },
    { de: faixas.critica, ate: ESCALA_MAX, cor: cores.alerta },
  ].filter((s) => s.ate > s.de);

  return (
    <View style={styles.card}>
      <View style={styles.topo}>
        <View style={styles.local}>
          <MaterialCommunityIcons name="home-thermometer-outline" size={16} color={cores.textoSuave} />
          <Text style={styles.localTexto}>{nomeAmbiente}</Text>
        </View>
        {temperatura !== null && (
          <View style={[styles.tendencia, { backgroundColor: corTend + '1a' }]}>
            <MaterialCommunityIcons name={tend.icone} size={15} color={corTend} />
            <Text style={[styles.tendenciaTexto, { color: corTend }]}>
              {tend.texto}
              {tendencia !== 'estavel' ? ` ${porMinuto > 0 ? '+' : ''}${formatarNumero(porMinuto)}°/min` : ''}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.medidor}>
        <Svg width={LARGURA} height={CY + 8}>
          {/* trilho de fundo */}
          <Path
            d={arco(ESCALA_MIN, ESCALA_MAX)}
            stroke={cores.cardClaro}
            strokeWidth={ESPESSURA + 8}
            strokeLinecap="round"
            fill="none"
          />
          {segmentos.map((s) => {
            const ativo = info !== null && temperatura! >= s.de && temperatura! <= s.ate;
            return (
              <Path
                key={s.de}
                d={arco(s.de, s.ate)}
                stroke={s.cor}
                strokeWidth={ESPESSURA}
                strokeOpacity={info === null || ativo ? 1 : 0.25}
                fill="none"
              />
            );
          })}
          {marcador && (
            <>
              <Circle cx={marcador.x} cy={marcador.y} r={14} fill={cores.cardSolido} />
              <Circle cx={marcador.x} cy={marcador.y} r={10} fill="#ffffff" />
              <Circle cx={marcador.x} cy={marcador.y} r={5.5} fill={info!.cor} />
            </>
          )}
        </Svg>

        <View style={styles.centro}>
          <Text style={[styles.valor, { color: info?.cor ?? cores.textoFraco }]}>
            {formatarNumero(temperatura)}
            <Text style={styles.unidade}>°C</Text>
          </Text>
          <View style={[styles.pilula, { backgroundColor: (info?.cor ?? cores.textoFraco) + '22' }]}>
            <Text style={[styles.pilulaTexto, { color: info?.cor ?? cores.textoSuave }]}>{info ? info.titulo : 'Sem dados'}</Text>
          </View>
        </View>
      </View>

      <View style={styles.escala}>
        <Text style={styles.escalaTexto}>{ESCALA_MIN}°</Text>
        <Text style={styles.escalaTexto}>
          ideal {faixas.idealMin}–{faixas.idealMax}° · crítico &gt;{faixas.critica}°
        </Text>
        <Text style={styles.escalaTexto}>{ESCALA_MAX}°</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: cores.card,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.card,
    padding: 18,
  },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  local: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  localTexto: { color: cores.textoSuave, fontSize: 13, fontWeight: '700' },
  tendencia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: raio.pilula,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tendenciaTexto: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  medidor: { alignItems: 'center', marginTop: 10 },
  centro: { position: 'absolute', bottom: 0, alignItems: 'center' },
  valor: { fontSize: 54, fontWeight: '800', letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  unidade: { fontSize: 22, fontWeight: '600', letterSpacing: 0 },
  pilula: { borderRadius: raio.pilula, paddingHorizontal: 12, paddingVertical: 4, marginTop: 2 },
  pilulaTexto: { fontSize: 12, fontWeight: '800' },
  escala: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingHorizontal: 2 },
  escalaTexto: { color: cores.textoFraco, fontSize: 11, fontWeight: '600' },
});
