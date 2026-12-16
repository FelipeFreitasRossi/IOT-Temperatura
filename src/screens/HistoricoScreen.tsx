import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { EventList } from '../components/EventList';
import { HistoryChart } from '../components/HistoryChart';
import { RangeBar } from '../components/RangeBar';
import { ScreenScaffold } from '../components/efeitos/ScreenScaffold';
import { StatRow } from '../components/StatRow';
import { Card } from '../components/ui/Card';
import { ComodoSelector } from '../components/ComodoSelector';
import { Segmentado } from '../components/ui/Segmentado';
import { useFaixasAtivas } from '../context/AjustesContext';
import { Periodo, useApi } from '../context/ApiContext';
import { Leitura } from '../types';
import { useSensor } from '../context/SensorContext';
import { cores, raio } from '../theme';
import { NOME_NIVEL } from '../utils/classificacao';
import { detectarEventos, formatarDataHora, formatarNumero, resumir, tempoPorFaixa } from '../utils/estatisticas';

export function HistoricoScreen() {
  const { comodo, historico: historicoLocal, emDemonstracao, limparHistorico } = useSensor();
  const { faixas } = useFaixasAtivas();
  const api = useApi();

  // Período: "local" = leituras guardadas no celular; 1h/24h/7d = vindas do backend
  const [periodo, setPeriodo] = useState<'local' | Periodo>('local');
  const usarServidor = periodo !== 'local' && !!api.usuario && !emDemonstracao;
  const [remoto, setRemoto] = useState<Leitura[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erroServidor, setErroServidor] = useState<string | null>(null);

  useEffect(() => {
    if (!usarServidor) return;
    let cancelado = false;
    const carregar = async () => {
      setCarregando(true);
      try {
        const r = await api.buscarLeituras(comodo.topico, periodo as Periodo);
        if (!cancelado) {
          setRemoto(r.pontos.map((p) => ({ temperatura: p.temperatura, umidade: p.umidade, recebidaEm: p.em })));
          setErroServidor(null);
        }
      } catch (e) {
        if (!cancelado) setErroServidor((e as Error).message);
      } finally {
        if (!cancelado) setCarregando(false);
      }
    };
    carregar();
    const id = setInterval(carregar, 30000); // atualiza a cada 30 s
    return () => {
      cancelado = true;
      clearInterval(id);
    };
  }, [usarServidor, periodo, comodo.topico, api.buscarLeituras]); // eslint-disable-line react-hooks/exhaustive-deps

  const historico = usarServidor ? remoto : historicoLocal;

  const resumo = useMemo(() => resumir(historico), [historico]);
  const porFaixa = useMemo(() => tempoPorFaixa(historico, faixas), [historico, faixas]);
  const eventos = useMemo(() => detectarEventos(historico, faixas), [historico, faixas]);

  // "Limpar" pede um segundo toque para confirmar
  const [confirmando, setConfirmando] = useState(false);
  useEffect(() => {
    if (!confirmando) return;
    const id = setTimeout(() => setConfirmando(false), 3000);
    return () => clearTimeout(id);
  }, [confirmando]);

  const textoPeriodo =
    historico.length > 1
      ? `${formatarDataHora(historico[0].recebidaEm)} até ${formatarDataHora(historico[historico.length - 1].recebidaEm)}`
      : 'Sem dados suficientes';

  const compartilhar = () => {
    const texto = [
      `🌡️ ${comodo.nome} — resumo do monitoramento`,
      `Período: ${textoPeriodo} (${resumo.total} ${usarServidor ? 'pontos' : 'leituras'})`,
      ``,
      `Temperatura: mín ${formatarNumero(resumo.tempMin)} °C · média ${formatarNumero(resumo.tempMedia)} °C · máx ${formatarNumero(resumo.tempMax)} °C`,
      `Umidade: mín ${formatarNumero(resumo.umidMin, 0)}% · média ${formatarNumero(resumo.umidMedia, 0)}% · máx ${formatarNumero(resumo.umidMax, 0)}%`,
      ``,
      `Tempo em cada faixa:`,
      ...(['frio', 'ideal', 'atencao', 'critico'] as const).map((n) => `• ${NOME_NIVEL[n]}: ${Math.round(porFaixa[n])}%`),
      ``,
      `Enviado pelo app IOT Temperatura`,
    ].join('\n');
    Share.share({ message: texto }).catch(() => {});
  };

  return (
    <ScreenScaffold
      subtitulo={emDemonstracao ? 'Dados de demonstração' : comodo.nome}
      titulo="Histórico"
      corFundo={cores.umidade}
    >
      <ComodoSelector />

      {api.usuario && !emDemonstracao ? (
        <Segmentado
          opcoes={[
            { valor: 'local', rotulo: 'Recentes' },
            { valor: '1h', rotulo: '1 hora' },
            { valor: '24h', rotulo: '24 horas' },
            { valor: '7d', rotulo: '7 dias' },
          ]}
          valor={periodo}
          onChange={setPeriodo}
        />
      ) : (
        <View style={styles.dica}>
          <MaterialCommunityIcons name="server-outline" size={16} color={cores.textoSuave} />
          <Text style={styles.dicaTexto}>Conecte o servidor em Ajustes para ver 24 horas, 7 dias e exportar CSV.</Text>
        </View>
      )}

      <View style={styles.linhaPeriodo}>
        {carregando ? <ActivityIndicator size="small" color={cores.textoSuave} /> : null}
        <Text style={styles.periodo}>{erroServidor && usarServidor ? erroServidor : textoPeriodo}</Text>
      </View>

      <Card titulo="Temperatura e umidade">
        <HistoryChart dados={historico} faixas={faixas} altura={230} />
      </Card>

      <Card titulo="Tempo em cada faixa">
        <RangeBar porcentagens={porFaixa} />
      </Card>

      <Text style={styles.secao}>Temperatura</Text>
      <StatRow
        itens={[
          { rotulo: 'Mínima', valor: `${formatarNumero(resumo.tempMin)}°`, cor: cores.frio },
          { rotulo: 'Média', valor: `${formatarNumero(resumo.tempMedia)}°` },
          { rotulo: 'Máxima', valor: `${formatarNumero(resumo.tempMax)}°`, cor: cores.temperatura },
        ]}
      />
      <Text style={styles.secao}>Umidade</Text>
      <StatRow
        itens={[
          { rotulo: 'Mínima', valor: `${formatarNumero(resumo.umidMin, 0)}%` },
          { rotulo: 'Média', valor: `${formatarNumero(resumo.umidMedia, 0)}%` },
          { rotulo: 'Máxima', valor: `${formatarNumero(resumo.umidMax, 0)}%`, cor: cores.umidade },
        ]}
      />

      <Card titulo={`Eventos (${eventos.length})`}>
        <EventList eventos={eventos} limite={15} />
      </Card>

      <View style={styles.acoes}>
        <Pressable
          style={({ pressed }) => [styles.botao, styles.botaoPrimario, pressed && { opacity: 0.8 }]}
          onPress={compartilhar}
          disabled={resumo.total === 0}
        >
          <MaterialCommunityIcons name="share-variant" size={18} color="#fff" />
          <Text style={styles.botaoTextoPrimario}>Compartilhar resumo</Text>
        </Pressable>
        {usarServidor && api.urlCsv(comodo.topico, periodo as Periodo) ? (
          <Pressable
            style={({ pressed }) => [styles.botao, styles.botaoSecundario, pressed && { opacity: 0.8 }]}
            onPress={() => Linking.openURL(api.urlCsv(comodo.topico, periodo as Periodo)!).catch(() => {})}
          >
            <MaterialCommunityIcons name="file-delimited-outline" size={18} color={cores.texto} />
            <Text style={styles.botaoTextoSecundario}>Exportar CSV ({periodo})</Text>
          </Pressable>
        ) : null}
        <Pressable
          style={({ pressed }) => [styles.botao, styles.botaoPerigo, pressed && { opacity: 0.8 }]}
          onPress={() => {
            if (confirmando) {
              limparHistorico();
              setConfirmando(false);
            } else {
              setConfirmando(true);
            }
          }}
        >
          <MaterialCommunityIcons name="trash-can-outline" size={18} color={cores.alerta} />
          <Text style={styles.botaoTextoPerigo}>{confirmando ? 'Toque de novo para apagar' : 'Limpar histórico'}</Text>
        </Pressable>
      </View>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  periodo: { color: cores.textoSuave, fontSize: 13 },
  linhaPeriodo: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -4 },
  dica: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dicaTexto: { color: cores.textoSuave, fontSize: 12, flex: 1 },
  botaoSecundario: { borderWidth: 1, borderColor: cores.borda, backgroundColor: cores.cardClaro },
  botaoTextoSecundario: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  secao: {
    color: cores.textoSuave,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: -6,
  },
  acoes: { gap: 10, marginBottom: 10 },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: raio.pequeno + 4,
  },
  botaoPrimario: { backgroundColor: cores.destaque },
  botaoTextoPrimario: { color: '#fff', fontSize: 15, fontWeight: '700' },
  botaoPerigo: { borderWidth: 1, borderColor: cores.alerta + '66', backgroundColor: cores.alerta + '10' },
  botaoTextoPerigo: { color: cores.alerta, fontSize: 15, fontWeight: '700' },
});
