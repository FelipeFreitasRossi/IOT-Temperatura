import { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { CONTORNO_TERRA } from '../../data/mapaMundi';
import { cores } from '../../theme';
import { corDaTemperatura } from '../../utils/tempo';

export interface PontoMapa {
  id: string;
  nome: string;
  latitude: number;
  longitude: number;
  temperatura?: number;
}

interface Props {
  pontos: PontoMapa[];
  meuLocal?: { latitude: number; longitude: number; temperatura?: number } | null;
  selecionado?: string | null;
  onSelecionar: (id: string) => void;
}

// Mostra da latitude 82°N até 60°S (corta a Antártida e o extremo Ártico)
const TOPO = 8;
const ALTURA_VISIVEL = 150;

/** Converte latitude/longitude em posição no mapa (projeção equiretangular 360 × 180). */
const xDe = (lon: number) => lon + 180;
const yDe = (lat: number) => 90 - lat;

/**
 * Mapa-múndi em SVG com um ponto colorido pela temperatura em cada cidade.
 * Toque num ponto para ver a previsão daquela cidade.
 */
export function MapaMundi({ pontos, meuLocal, selecionado, onSelecionar }: Props) {
  const [largura, setLargura] = useState(0);
  const altura = (largura * ALTURA_VISIVEL) / 360;
  // Raio em unidades do mapa equivalente a ~4 px na tela, qualquer que seja a largura
  const r = 4 / Math.max(largura / 360, 0.5);

  const sel = pontos.find((p) => p.id === selecionado);

  return (
    <View onLayout={(e: LayoutChangeEvent) => setLargura(e.nativeEvent.layout.width)}>
      {largura > 0 && (
        <Svg width={largura} height={altura} viewBox={`0 ${TOPO} 360 ${ALTURA_VISIVEL}`}>
          <Defs>
            <LinearGradient id="oceano" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#0f1a2a" />
              <Stop offset="1" stopColor="#0b121c" />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={TOPO} width={360} height={ALTURA_VISIVEL} fill="url(#oceano)" />
          {/* linhas de latitude: equador e trópicos */}
          {[0, 23.4, -23.4].map((lat) => (
            <Path
              key={lat}
              d={`M0 ${yDe(lat)} H360`}
              stroke={lat === 0 ? '#ffffff22' : '#ffffff10'}
              strokeWidth={0.3}
              strokeDasharray={lat === 0 ? undefined : '2,2'}
            />
          ))}
          <Path d={CONTORNO_TERRA} fill="#1f2a37" stroke="#2c3a4b" strokeWidth={0.25} />

          {pontos.map((p) => {
            const cor = p.temperatura !== undefined ? corDaTemperatura(p.temperatura) : cores.textoFraco;
            const ativo = p.id === selecionado;
            return (
              <G key={p.id} onPress={() => onSelecionar(p.id)}>
                <Circle cx={xDe(p.longitude)} cy={yDe(p.latitude)} r={r * 2.6} fill={cor} fillOpacity={0.16} />
                <Circle
                  cx={xDe(p.longitude)}
                  cy={yDe(p.latitude)}
                  r={ativo ? r * 1.5 : r}
                  fill={cor}
                  stroke={ativo ? '#ffffff' : '#0b121c'}
                  strokeWidth={ativo ? 0.8 : 0.4}
                />
                {/* área de toque maior que o ponto */}
                <Circle cx={xDe(p.longitude)} cy={yDe(p.latitude)} r={r * 3.2} fill="#000" fillOpacity={0.001} />
              </G>
            );
          })}

          {meuLocal && (
            <G>
              <Circle
                cx={xDe(meuLocal.longitude)}
                cy={yDe(meuLocal.latitude)}
                r={r * 3.4}
                fill={cores.destaque}
                fillOpacity={0.18}
              />
              <Circle
                cx={xDe(meuLocal.longitude)}
                cy={yDe(meuLocal.latitude)}
                r={r * 1.4}
                fill={cores.destaque}
                stroke="#ffffff"
                strokeWidth={0.8}
              />
            </G>
          )}

          {sel && sel.temperatura !== undefined && (
            <G>
              <Rect
                x={Math.min(Math.max(xDe(sel.longitude) - 26, 1), 307)}
                y={Math.max(yDe(sel.latitude) - 17, TOPO + 1)}
                width={52}
                height={11}
                rx={3}
                fill="#000000cc"
              />
              <SvgText
                x={Math.min(Math.max(xDe(sel.longitude), 27), 333)}
                y={Math.max(yDe(sel.latitude) - 9.5, TOPO + 8.5)}
                fill="#fff"
                fontSize={5.5}
                fontWeight="bold"
                textAnchor="middle"
              >
                {`${sel.nome} ${Math.round(sel.temperatura)}°`}
              </SvgText>
            </G>
          )}
        </Svg>
      )}
    </View>
  );
}

/** Barra de cores com a escala de temperatura. */
export function LegendaTemperatura() {
  const passos = Array.from({ length: 24 }, (_, i) => -10 + (i * 50) / 23);
  return (
    <View style={styles.legenda}>
      <Text style={styles.legendaTexto}>-10°</Text>
      <View style={styles.barra}>
        {passos.map((t) => (
          <View key={t} style={{ flex: 1, backgroundColor: corDaTemperatura(t) }} />
        ))}
      </View>
      <Text style={styles.legendaTexto}>40°</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  legenda: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  barra: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden', flexDirection: 'row' },
  legendaTexto: { color: cores.textoSuave, fontSize: 11, fontWeight: '700' },
});
