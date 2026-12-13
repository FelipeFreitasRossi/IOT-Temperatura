import { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Polyline, Text as SvgText } from 'react-native-svg';

import { cores } from '../theme';
import { Leitura } from '../types';

const ALTURA = 200;
const MARGEM = { topo: 12, base: 12, esq: 34, dir: 34 };

/**
 * Gráfico de linhas simples feito com SVG:
 * temperatura (eixo da esquerda) e umidade (eixo da direita, 0–100%).
 */
export function HistoryChart({ dados }: { dados: Leitura[] }) {
  const [largura, setLargura] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setLargura(e.nativeEvent.layout.width);

  const areaW = largura - MARGEM.esq - MARGEM.dir;
  const areaH = ALTURA - MARGEM.topo - MARGEM.base;

  // Escala da temperatura com folga de 2 °C para cima e para baixo.
  const temps = dados.map((d) => d.temperatura);
  const tMin = temps.length ? Math.floor(Math.min(...temps) - 2) : 0;
  const tMax = temps.length ? Math.ceil(Math.max(...temps) + 2) : 40;

  const x = (i: number) => MARGEM.esq + (dados.length <= 1 ? areaW / 2 : (i / (dados.length - 1)) * areaW);
  const yTemp = (t: number) => MARGEM.topo + areaH - ((t - tMin) / (tMax - tMin)) * areaH;
  const yUmid = (u: number) => MARGEM.topo + areaH - (u / 100) * areaH;

  const pontosTemp = dados.map((d, i) => `${x(i)},${yTemp(d.temperatura)}`).join(' ');
  const pontosUmid = dados.map((d, i) => `${x(i)},${yUmid(d.umidade)}`).join(' ');

  return (
    <View style={styles.container}>
      <View style={styles.legenda}>
        <Text style={[styles.itemLegenda, { color: cores.temperatura }]}>● Temperatura (°C)</Text>
        <Text style={[styles.itemLegenda, { color: cores.umidade }]}>● Umidade (%)</Text>
      </View>

      <View onLayout={onLayout} style={{ height: ALTURA }}>
        {largura > 0 && (
          <Svg width={largura} height={ALTURA}>
            {/* Linhas de grade */}
            {[0, 0.25, 0.5, 0.75, 1].map((p) => {
              const y = MARGEM.topo + areaH * p;
              return (
                <Line key={p} x1={MARGEM.esq} x2={largura - MARGEM.dir} y1={y} y2={y} stroke={cores.borda} strokeWidth={1} />
              );
            })}

            {/* Rótulos dos eixos */}
            <SvgText x={MARGEM.esq - 6} y={MARGEM.topo + 4} fill={cores.temperatura} fontSize={10} textAnchor="end">{tMax}</SvgText>
            <SvgText x={MARGEM.esq - 6} y={MARGEM.topo + areaH} fill={cores.temperatura} fontSize={10} textAnchor="end">{tMin}</SvgText>
            <SvgText x={largura - MARGEM.dir + 6} y={MARGEM.topo + 4} fill={cores.umidade} fontSize={10}>100</SvgText>
            <SvgText x={largura - MARGEM.dir + 6} y={MARGEM.topo + areaH} fill={cores.umidade} fontSize={10}>0</SvgText>

            {dados.length > 0 && (
              <>
                <Polyline points={pontosUmid} fill="none" stroke={cores.umidade} strokeWidth={2} />
                <Polyline points={pontosTemp} fill="none" stroke={cores.temperatura} strokeWidth={2} />
              </>
            )}
          </Svg>
        )}
        {dados.length === 0 && (
          <View style={styles.vazio}>
            <Text style={styles.textoVazio}>Aguardando leituras do ESP32…</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: cores.card,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
  },
  legenda: { flexDirection: 'row', gap: 16, marginBottom: 8 },
  itemLegenda: { fontSize: 12 },
  vazio: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  textoVazio: { color: cores.textoSuave, fontSize: 13 },
});
