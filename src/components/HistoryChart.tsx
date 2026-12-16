import { useState } from 'react';
import { GestureResponderEvent, LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polyline, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { cores } from '../theme';
import { FaixasTemperatura, Leitura } from '../types';
import { classificarTemperatura } from '../utils/classificacao';
import { formatarDataHora, formatarNumero } from '../utils/estatisticas';

const MARGEM = { topo: 14, base: 22, esq: 30, dir: 34 };

interface Props {
  dados: Leitura[];
  faixas: FaixasTemperatura;
  altura?: number;
}

/**
 * Gráfico de linhas em SVG:
 * - temperatura (eixo da esquerda) com área preenchida, faixa ideal em verde e linha crítica
 * - umidade (eixo da direita, 0–100%)
 * - arraste o dedo sobre o gráfico para ver o valor e o horário exatos
 */
export function HistoryChart({ dados, faixas, altura = 190 }: Props) {
  const [largura, setLargura] = useState(0);
  const [toque, setToque] = useState<number | null>(null); // índice da leitura sob o dedo
  const onLayout = (e: LayoutChangeEvent) => setLargura(e.nativeEvent.layout.width);

  const areaW = Math.max(0, largura - MARGEM.esq - MARGEM.dir);
  const areaH = altura - MARGEM.topo - MARGEM.base;
  const base = MARGEM.topo + areaH;

  // A escala sempre mostra a faixa ideal e a linha crítica
  const temps = dados.map((d) => d.temperatura);
  const tMin = Math.floor(Math.min(faixas.idealMin - 2, ...temps.map((t) => t - 1)));
  const tMax = Math.ceil(Math.max(faixas.critica + 2, ...temps.map((t) => t + 1)));

  const x = (i: number) => MARGEM.esq + (dados.length <= 1 ? areaW / 2 : (i / (dados.length - 1)) * areaW);
  const yTemp = (t: number) => MARGEM.topo + areaH - ((t - tMin) / (tMax - tMin)) * areaH;
  const yUmid = (u: number) => MARGEM.topo + areaH - (u / 100) * areaH;

  const pontosTemp = dados.map((d, i) => `${x(i)},${yTemp(d.temperatura)}`).join(' ');
  const pontosUmid = dados.map((d, i) => `${x(i)},${yUmid(d.umidade)}`).join(' ');
  const area =
    dados.length > 1
      ? `M ${x(0)} ${base} L ${dados.map((d, i) => `${x(i)} ${yTemp(d.temperatura)}`).join(' L ')} L ${x(dados.length - 1)} ${base} Z`
      : '';
  const ultima = dados[dados.length - 1];

  const indiceNoPonto = (px: number) => {
    if (dados.length <= 1 || areaW <= 0) return null;
    const f = Math.min(Math.max((px - MARGEM.esq) / areaW, 0), 1);
    return Math.round(f * (dados.length - 1));
  };
  const lido = toque !== null ? dados[toque] : null;

  return (
    <View>
      <View style={styles.legenda}>
        <Item cor={cores.temperatura} texto="Temperatura" />
        <Item cor={cores.umidade} texto="Umidade" />
        <Item cor={cores.ok} texto="Faixa ideal" quadrado />
      </View>

      <View
        onLayout={onLayout}
        style={{ height: altura }}
        // Gráfico interativo: segura o toque enquanto o dedo arrasta
        onStartShouldSetResponder={() => dados.length > 1}
        onMoveShouldSetResponder={() => dados.length > 1}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e: GestureResponderEvent) => setToque(indiceNoPonto(e.nativeEvent.locationX))}
        onResponderMove={(e: GestureResponderEvent) => setToque(indiceNoPonto(e.nativeEvent.locationX))}
        onResponderRelease={() => setToque(null)}
        onResponderTerminate={() => setToque(null)}
      >
        {largura > 0 && (
          <Svg width={largura} height={altura}>
            <Defs>
              <LinearGradient id="gradTemp" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={cores.temperatura} stopOpacity={0.35} />
                <Stop offset="1" stopColor={cores.temperatura} stopOpacity={0} />
              </LinearGradient>
            </Defs>

            {/* Faixa ideal */}
            <Rect
              x={MARGEM.esq}
              y={yTemp(faixas.idealMax)}
              width={areaW}
              height={yTemp(faixas.idealMin) - yTemp(faixas.idealMax)}
              fill={cores.ok}
              fillOpacity={0.08}
            />
            {/* Linha crítica */}
            <Line
              x1={MARGEM.esq}
              x2={MARGEM.esq + areaW}
              y1={yTemp(faixas.critica)}
              y2={yTemp(faixas.critica)}
              stroke={cores.alerta}
              strokeWidth={1}
              strokeDasharray="4,4"
              strokeOpacity={0.8}
            />
            <SvgText x={MARGEM.esq + 4} y={yTemp(faixas.critica) - 5} fill={cores.alerta} fontSize={10} fontWeight="bold">
              crítico {faixas.critica}°
            </SvgText>
            <Line x1={MARGEM.esq} x2={MARGEM.esq + areaW} y1={base} y2={base} stroke={cores.borda} strokeWidth={1} />

            {/* Eixos */}
            <SvgText x={MARGEM.esq - 6} y={MARGEM.topo + 4} fill={cores.temperatura} fontSize={10} textAnchor="end">
              {tMax}°
            </SvgText>
            <SvgText x={MARGEM.esq - 6} y={base} fill={cores.temperatura} fontSize={10} textAnchor="end">
              {tMin}°
            </SvgText>
            <SvgText x={MARGEM.esq + areaW + 6} y={MARGEM.topo + 4} fill={cores.umidade} fontSize={10}>
              100%
            </SvgText>
            <SvgText x={MARGEM.esq + areaW + 6} y={base} fill={cores.umidade} fontSize={10}>
              0%
            </SvgText>

            {dados.length > 0 && (
              <>
                {area !== '' && <Path d={area} fill="url(#gradTemp)" />}
                <Polyline
                  points={pontosUmid}
                  fill="none"
                  stroke={cores.umidade}
                  strokeWidth={2}
                  strokeOpacity={0.75}
                  strokeLinejoin="round"
                />
                <Polyline points={pontosTemp} fill="none" stroke={cores.temperatura} strokeWidth={2.5} strokeLinejoin="round" />
                <Circle
                  cx={x(dados.length - 1)}
                  cy={yTemp(ultima.temperatura)}
                  r={7}
                  fill={classificarTemperatura(ultima.temperatura, faixas).cor}
                  fillOpacity={0.25}
                />
                <Circle
                  cx={x(dados.length - 1)}
                  cy={yTemp(ultima.temperatura)}
                  r={4}
                  fill={classificarTemperatura(ultima.temperatura, faixas).cor}
                />
                {/* Horário da primeira e da última leitura */}
                <SvgText x={MARGEM.esq} y={altura - 4} fill={cores.textoFraco} fontSize={10}>
                  {formatarDataHora(dados[0].recebidaEm)}
                </SvgText>
                {dados.length > 1 && (
                  <SvgText x={MARGEM.esq + areaW} y={altura - 4} fill={cores.textoFraco} fontSize={10} textAnchor="end">
                    {formatarDataHora(ultima.recebidaEm)}
                  </SvgText>
                )}
              </>
            )}
            {lido && toque !== null && (
              <>
                <Line
                  x1={x(toque)}
                  x2={x(toque)}
                  y1={MARGEM.topo}
                  y2={base}
                  stroke="#ffffff"
                  strokeOpacity={0.5}
                  strokeWidth={1}
                />
                <Circle cx={x(toque)} cy={yUmid(lido.umidade)} r={4} fill={cores.umidade} stroke="#fff" strokeWidth={1.5} />
                <Circle
                  cx={x(toque)}
                  cy={yTemp(lido.temperatura)}
                  r={5}
                  fill={cores.temperatura}
                  stroke="#fff"
                  strokeWidth={1.5}
                />
              </>
            )}
          </Svg>
        )}
        {lido && toque !== null && largura > 0 ? (
          <View pointerEvents="none" style={[styles.dica, { left: Math.min(Math.max(x(toque) - 62, 0), largura - 124) }]}>
            <Text style={styles.dicaHora}>{formatarDataHora(lido.recebidaEm)}</Text>
            <Text style={[styles.dicaValor, { color: cores.temperatura }]}>🌡 {formatarNumero(lido.temperatura)} °C</Text>
            <Text style={[styles.dicaValor, { color: cores.umidade }]}>💧 {formatarNumero(lido.umidade, 0)}%</Text>
          </View>
        ) : null}
        {dados.length === 0 && (
          <View style={styles.vazio}>
            <Text style={styles.textoVazio}>Aguardando leituras…</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function Item({ cor, texto, quadrado }: { cor: string; texto: string; quadrado?: boolean }) {
  return (
    <View style={styles.item}>
      <View style={[styles.marca, { backgroundColor: quadrado ? cor + '55' : cor, borderRadius: quadrado ? 2 : 4 }]} />
      <Text style={styles.itemTexto}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dica: {
    position: 'absolute',
    top: 0,
    width: 124,
    backgroundColor: '#000000dd',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#ffffff22',
  },
  dicaHora: { color: '#ffffffaa', fontSize: 10, fontWeight: '700' },
  dicaValor: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  legenda: { flexDirection: 'row', gap: 14, marginBottom: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  marca: { width: 8, height: 8 },
  itemTexto: { color: cores.textoSuave, fontSize: 11, fontWeight: '600' },
  vazio: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  textoVazio: { color: cores.textoFraco, fontSize: 13 },
});
