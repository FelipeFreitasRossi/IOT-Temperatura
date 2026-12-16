import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { EventList } from '../components/EventList';
import { HistoryChart } from '../components/HistoryChart';
import { HumidityCard } from '../components/HumidityCard';
import { CasaGrid } from '../components/CasaGrid';
import { LaForaCard } from '../components/LaForaCard';
import { OrvalhoCard } from '../components/OrvalhoCard';
import { ResumoDiaCard } from '../components/ResumoDiaCard';
import { Parallax } from '../components/efeitos/Parallax';
import { ScreenScaffold } from '../components/efeitos/ScreenScaffold';
import { StatRow } from '../components/StatRow';
import { StatusBadge } from '../components/StatusBadge';
import { StatusBanner } from '../components/StatusBanner';
import { TemperatureGauge } from '../components/TemperatureGauge';
import { Card } from '../components/ui/Card';
import { VentiladorAnimado } from '../components/VentiladorCard';
import { limiteDeAtraso, PONTOS_GRAFICO_PAINEL } from '../config/padroes';
import { useAjustes, useFaixasAtivas } from '../context/AjustesContext';
import { useSensor } from '../context/SensorContext';
import { useAgora } from '../hooks/useAgora';
import { cores, espaco } from '../theme';
import { classificarTemperatura } from '../utils/classificacao';
import { formatarMinutos } from '../utils/agendamentos';
import { calcularTendencia, detectarEventos, formatarNumero, resumir } from '../utils/estatisticas';
import { descreverSensacao, sensacaoTermica } from '../utils/sensacao';

export function PainelScreen({ irParaHistorico, irParaMundo }: { irParaHistorico: () => void; irParaMundo: () => void }) {
  const { ajustes } = useAjustes();
  const { comodo, status, erro, historico, ultima, emDemonstracao, esp32 } = useSensor();
  const agora = useAgora();
  const { faixas, agendamento } = useFaixasAtivas();
  const sensacao = ultima ? sensacaoTermica(ultima.temperatura, ultima.umidade) : null;
  const ventiladorLigado = !emDemonstracao && (esp32?.ventilador?.ligado ?? ultima?.ventilador ?? false);

  const info = ultima ? classificarTemperatura(ultima.temperatura, faixas) : null;
  const resumo = useMemo(() => resumir(historico), [historico]);
  const { tendencia, porMinuto } = useMemo(() => calcularTendencia(historico), [historico]);
  const eventos = useMemo(() => detectarEventos(historico, faixas), [historico, faixas]);

  const segundos = ultima ? Math.max(0, Math.round((agora - ultima.recebidaEm) / 1000)) : null;
  const atrasado = ultima !== null && !emDemonstracao && agora - ultima.recebidaEm > limiteDeAtraso(esp32?.intervaloMs);

  return (
    <ScreenScaffold
      subtitulo={saudacao()}
      titulo="IOT Temperatura"
      direita={<StatusBadge status={status} demo={emDemonstracao} />}
      corFundo={info?.cor ?? cores.destaque}
    >
      <CasaGrid />

      <LaForaCard onAbrirMundo={irParaMundo} />

      <View style={styles.separador}>
        <View style={styles.separadorLinha} />
        <Text style={styles.separadorTexto}>{comodo.nome}</Text>
        <View style={styles.separadorLinha} />
      </View>

      {erro && !emDemonstracao ? <Text style={styles.erro}>{erro}</Text> : null}

      <StatusBanner info={info} />

      {agendamento || ventiladorLigado ? (
        <View style={styles.chips}>
          {agendamento ? (
            <View style={[styles.chip, { borderColor: cores.destaque + '55', backgroundColor: cores.destaque + '14' }]}>
              <MaterialCommunityIcons name="calendar-clock" size={14} color={cores.destaque} />
              <Text style={[styles.chipTexto, { color: cores.destaque }]}>
                {agendamento.nome} até {formatarMinutos(agendamento.fim)} · ideal {faixas.idealMin}–{faixas.idealMax}°
              </Text>
            </View>
          ) : null}
          {ventiladorLigado ? (
            <View style={[styles.chip, { borderColor: cores.umidade + '55', backgroundColor: cores.umidade + '14' }]}>
              <VentiladorAnimado ligado tamanho={14} cor={cores.umidade} />
              <Text style={[styles.chipTexto, { color: cores.umidade }]}>
                Ventilador ligado{esp32?.ventilador?.modo === 'auto' ? ' (automático)' : ''}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {!emDemonstracao && esp32 && !esp32.online ? (
        <View style={styles.offline}>
          <MaterialCommunityIcons name="chip" size={16} color={cores.aviso} />
          <Text style={styles.offlineTexto}>ESP32 offline: a simulação do Wokwi está parada?</Text>
        </View>
      ) : null}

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
          nomeAmbiente={comodo.nome}
        />
      </Parallax>

      <StatRow
        itens={[
          { rotulo: 'Mínima', valor: `${formatarNumero(resumo.tempMin)}°`, cor: cores.frio },
          { rotulo: 'Média', valor: `${formatarNumero(resumo.tempMedia)}°` },
          { rotulo: 'Máxima', valor: `${formatarNumero(resumo.tempMax)}°`, cor: cores.temperatura },
          {
            rotulo: 'Sensação',
            valor: `${formatarNumero(sensacao)}°`,
            cor: sensacao !== null && ultima && sensacao - ultima.temperatura >= 1 ? cores.aviso : undefined,
          },
        ]}
      />
      {sensacao !== null && ultima && sensacao - ultima.temperatura >= 1 ? (
        <Text style={styles.sensacao}>
          🥵 Com {formatarNumero(ultima.umidade, 0)}% de umidade, parece {formatarNumero(sensacao)} °C (
          {descreverSensacao(sensacao).toLowerCase()}).
        </Text>
      ) : null}

      <View style={styles.linha}>
        <HumidityCard umidade={ultima?.umidade ?? null} faixa={ajustes.umidade} />
        <OrvalhoCard temperatura={ultima?.temperatura ?? null} umidade={ultima?.umidade ?? null} />
      </View>

      <ResumoDiaCard leituras={historico} faixas={faixas} />

      <Card titulo="Últimas leituras · arraste para ver">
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
  separador: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  separadorLinha: { flex: 1, height: 1, backgroundColor: cores.borda },
  separadorTexto: { color: cores.textoSuave, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipTexto: { fontSize: 12, fontWeight: '700' },
  sensacao: { color: cores.aviso, fontSize: 12, textAlign: 'center', marginTop: -6 },
  offline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: cores.aviso + '14',
    borderColor: cores.aviso + '55',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  offlineTexto: { color: cores.aviso, fontSize: 13, fontWeight: '600', flex: 1 },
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
