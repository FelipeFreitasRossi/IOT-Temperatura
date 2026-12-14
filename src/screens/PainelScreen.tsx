import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { EventList } from '../components/EventList';
import { HistoryChart } from '../components/HistoryChart';
import { HumidityCard } from '../components/HumidityCard';
import { IdealTimeCard } from '../components/IdealTimeCard';
import { Parallax } from '../components/efeitos/Parallax';
import { ScreenScaffold } from '../components/efeitos/ScreenScaffold';
import { StatRow } from '../components/StatRow';
import { StatusBadge } from '../components/StatusBadge';
import { StatusBanner } from '../components/StatusBanner';
import { TemperatureGauge } from '../components/TemperatureGauge';
import { Card } from '../components/ui/Card';
import { PONTOS_GRAFICO_PAINEL, TEMPO_DADOS_ATRASADOS } from '../config/padroes';
import { useAjustes } from '../context/AjustesContext';
import { useSensor } from '../context/SensorContext';
import { useAgora } from '../hooks/useAgora';
import { cores, espaco } from '../theme';
import { classificarTemperatura } from '../utils/classificacao';
import { calcularTendencia, detectarEventos, formatarNumero, resumir, tempoPorFaixa } from '../utils/estatisticas';

export function PainelScreen({ irParaHistorico }: { irParaHistorico: () => void }) {
  const { ajustes } = useAjustes();
  const { status, erro, historico, ultima, emDemonstracao } = useSensor();
  const agora = useAgora();
  const { faixas } = ajustes;

  const info = ultima ? classificarTemperatura(ultima.temperatura, faixas) : null;
  const resumo = useMemo(() => resumir(historico), [historico]);
  const { tendencia, porMinuto } = useMemo(() => calcularTendencia(historico), [historico]);
  const pctIdeal = useMemo(() => tempoPorFaixa(historico, faixas).ideal, [historico, faixas]);
  const eventos = useMemo(() => detectarEventos(historico, faixas), [historico, faixas]);

  const segundos = ultima ? Math.max(0, Math.round((agora - ultima.recebidaEm) / 1000)) : null;
  const atrasado = ultima !== null && agora - ultima.recebidaEm > TEMPO_DADOS_ATRASADOS;

  return (
    <ScreenScaffold
      subtitulo={saudacao()}
      titulo="IOT Temperatura"
      direita={<StatusBadge status={status} demo={emDemonstracao} />}
      corFundo={info?.cor ?? cores.destaque}
    >
      {erro && !emDemonstracao ? <Text style={styles.erro}>{erro}</Text> : null}

      <StatusBanner info={info} />

      {ultima?.simulado ? (
        <View style={styles.simulado}>
          <MaterialCommunityIcons name="remote" size={14} color={cores.destaque} />
          <Text style={styles.simuladoTexto}>
            Temperatura controlada pelo celular{ultima.alvo != null ? ` (alvo ${formatarNumero(ultima.alvo)} °C)` : ''}
          </Text>
        </View>
      ) : null}

      <Parallax>
        <TemperatureGauge
          temperatura={ultima?.temperatura ?? null}
          faixas={faixas}
          tendencia={tendencia}
          porMinuto={porMinuto}
          nomeAmbiente={ajustes.nomeAmbiente}
        />
      </Parallax>

      <StatRow
        itens={[
          { rotulo: 'Mínima', valor: `${formatarNumero(resumo.tempMin)}°`, cor: cores.frio },
          { rotulo: 'Média', valor: `${formatarNumero(resumo.tempMedia)}°` },
          { rotulo: 'Máxima', valor: `${formatarNumero(resumo.tempMax)}°`, cor: cores.temperatura },
        ]}
      />

      <View style={styles.linha}>
        <HumidityCard umidade={ultima?.umidade ?? null} faixa={ajustes.umidade} />
        <IdealTimeCard porcentagem={pctIdeal} total={resumo.total} />
      </View>

      <Card titulo="Últimas leituras">
        <HistoryChart dados={historico.slice(-PONTOS_GRAFICO_PAINEL)} faixas={faixas} altura={170} />
      </Card>

      <Card
        titulo="Eventos recentes"
        direita={
          <Pressable onPress={irParaHistorico} style={styles.link} accessibilityRole="link">
            <Text style={styles.linkTexto}>Ver tudo</Text>
            <MaterialCommunityIcons name="chevron-right" size={16} color={cores.destaque} />
          </Pressable>
        }
      >
        <EventList eventos={eventos} limite={3} />
      </Card>

      <View style={styles.rodape}>
        <MaterialCommunityIcons
          name={atrasado ? 'clock-alert-outline' : 'clock-outline'}
          size={14}
          color={atrasado ? cores.aviso : cores.textoFraco}
        />
        <Text style={[styles.rodapeTexto, atrasado && { color: cores.aviso }]}>
          {segundos === null
            ? 'Nenhuma leitura ainda'
            : atrasado
              ? `Sem dados novos há ${segundos}s. O ESP32 está ligado?`
              : `Atualizado há ${segundos}s · ${resumo.total} leituras`}
        </Text>
      </View>
    </ScreenScaffold>
  );
}

function saudacao() {
  const h = new Date().getHours();
  if (h < 12) return 'Bom dia 👋';
  if (h < 18) return 'Boa tarde 👋';
  return 'Boa noite 👋';
}

const styles = StyleSheet.create({
  erro: { color: cores.alerta, fontSize: 12 },
  linha: { flexDirection: 'row', gap: espaco.entreCards },
  link: { flexDirection: 'row', alignItems: 'center' },
  linkTexto: { color: cores.destaque, fontSize: 13, fontWeight: '700' },
  simulado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'center',
    backgroundColor: cores.destaque + '1f',
    borderColor: cores.destaque + '55',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  simuladoTexto: { color: cores.destaque, fontSize: 12, fontWeight: '700' },
  rodape: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 4 },
  rodapeTexto: { color: cores.textoFraco, fontSize: 12 },
});
