import { useEffect, useMemo, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { EventList } from '../components/EventList';
import { HistoryChart } from '../components/HistoryChart';
import { RangeBar } from '../components/RangeBar';
import { ScreenScaffold } from '../components/efeitos/ScreenScaffold';
import { StatRow } from '../components/StatRow';
import { Card } from '../components/ui/Card';
import { useAjustes } from '../context/AjustesContext';
import { useSensor } from '../context/SensorContext';
import { cores, raio } from '../theme';
import { NOME_NIVEL } from '../utils/classificacao';
import { detectarEventos, formatarHora, formatarNumero, resumir, tempoPorFaixa } from '../utils/estatisticas';

export function HistoricoScreen() {
  const { ajustes } = useAjustes();
  const { historico, emDemonstracao, limparHistorico } = useSensor();
  const { faixas } = ajustes;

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

  const periodo =
    historico.length > 1
      ? `${formatarHora(historico[0].recebidaEm)} até ${formatarHora(historico[historico.length - 1].recebidaEm)}`
      : 'Sem dados suficientes';

  const compartilhar = () => {
    const texto = [
      `🌡️ ${ajustes.nomeAmbiente} — resumo do monitoramento`,
      `Período: ${periodo} (${resumo.total} leituras)`,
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
      subtitulo={emDemonstracao ? 'Dados de demonstração' : ajustes.nomeAmbiente}
      titulo="Histórico"
      corFundo={cores.umidade}
    >
      <Text style={styles.periodo}>{periodo}</Text>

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
  periodo: { color: cores.textoSuave, fontSize: 13, marginTop: -8 },
  secao: { color: cores.textoSuave, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: -6 },
  acoes: { gap: 10, marginBottom: 10 },
  botao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: raio.pequeno + 4 },
  botaoPrimario: { backgroundColor: cores.destaque },
  botaoTextoPrimario: { color: '#fff', fontSize: 15, fontWeight: '700' },
  botaoPerigo: { borderWidth: 1, borderColor: cores.alerta + '66', backgroundColor: cores.alerta + '10' },
  botaoTextoPerigo: { color: cores.alerta, fontSize: 15, fontWeight: '700' },
});
