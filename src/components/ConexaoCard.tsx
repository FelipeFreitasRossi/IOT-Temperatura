import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { limiteDeAtraso, TEMPO_CONFIRMACAO } from '../config/padroes';
import { useAjustes } from '../context/AjustesContext';
import { useSensor } from '../context/SensorContext';
import { useAgora } from '../hooks/useAgora';
import { cores } from '../theme';
import { descreverComando, formatarHora } from '../utils/estatisticas';
import { Card } from './ui/Card';

type Estado = 'ok' | 'aviso' | 'erro' | 'aguardando';

const ICONE: Record<Estado, { nome: 'check-circle' | 'alert' | 'close-circle' | 'timer-sand'; cor: string }> = {
  ok: { nome: 'check-circle', cor: cores.ok },
  aviso: { nome: 'alert', cor: cores.aviso },
  erro: { nome: 'close-circle', cor: cores.alerta },
  aguardando: { nome: 'timer-sand', cor: cores.textoSuave },
};

/**
 * Diagnóstico da comunicação, em 3 etapas:
 *   1. App ↔ Broker   2. ESP32 ↔ Broker   3. Último comando confirmado pelo ESP32
 * Mostra o que está faltando quando algo não funciona.
 */
export function ConexaoCard() {
  const { status, esp32, ultimaLeituraEsp32Em, comandosEnviados } = useSensor();
  const agora = useAgora();
  const { broker } = useAjustes().ajustes;

  // 1) App ↔ Broker
  const app: { estado: Estado; titulo: string; detalhe: string } =
    status === 'conectado'
      ? {
          estado: 'ok',
          titulo: 'App conectado ao broker',
          detalhe: `${broker.host} via WebSocket${broker.tls ? ' seguro' : ''}${broker.usuario ? ' · com senha' : ''}`,
        }
      : status === 'conectando' || status === 'reconectando'
        ? { estado: 'aguardando', titulo: 'App conectando ao broker…', detalhe: 'Verifique a internet do celular' }
        : { estado: 'erro', titulo: 'App sem conexão com o broker', detalhe: 'Sem internet ou porta 8884 bloqueada na rede' };

  // 2) ESP32 ↔ Broker
  const segundosLeitura = ultimaLeituraEsp32Em ? Math.round((agora - ultimaLeituraEsp32Em) / 1000) : null;
  const leituraRecente = ultimaLeituraEsp32Em !== null && agora - ultimaLeituraEsp32Em < limiteDeAtraso(esp32?.intervaloMs);
  let esp: { estado: Estado; titulo: string; detalhe: string };
  if (esp32?.online && leituraRecente) {
    esp = {
      estado: 'ok',
      titulo: 'ESP32 online',
      detalhe: `Última leitura há ${segundosLeitura}s · modo: ${esp32.modo === 'celular' ? 'controlado pelo celular' : 'sensor real'}`,
    };
  } else if (esp32 && !esp32.online) {
    esp = { estado: 'erro', titulo: 'ESP32 offline', detalhe: 'A simulação do Wokwi está parada? Clique em ▶ no Wokwi.' };
  } else if (leituraRecente && !esp32) {
    esp = {
      estado: 'aviso',
      titulo: 'Recebendo leituras, mas sem confirmação',
      detalhe: 'O Wokwi está com o sketch.ino antigo. Cole o novo para receber comandos.',
    };
  } else if (esp32?.online && !leituraRecente) {
    esp = { estado: 'aviso', titulo: 'ESP32 conectado, mas sem leituras novas', detalhe: 'Veja o Serial Monitor do Wokwi.' };
  } else {
    esp = {
      estado: status === 'conectado' ? 'erro' : 'aguardando',
      titulo: 'Nenhum sinal do ESP32',
      detalhe: 'Inicie o Wokwi (▶) e confira se o tópico do sketch é igual ao do app.',
    };
  }

  // 3) Último comando
  const ultimo = comandosEnviados[0];
  let cmd: { estado: Estado; titulo: string; detalhe: string };
  if (!ultimo) {
    cmd = { estado: 'aguardando', titulo: 'Nenhum comando enviado ainda', detalhe: 'Envie um comando abaixo para testar' };
  } else if (ultimo.confirmadoEm) {
    cmd = {
      estado: 'ok',
      titulo: 'ESP32 confirmou o último comando',
      detalhe: `"${descreverComando(ultimo.comando)}" · resposta em ${((ultimo.confirmadoEm - ultimo.em) / 1000).toFixed(1).replace('.', ',')} s`,
    };
  } else if (agora - ultimo.em < TEMPO_CONFIRMACAO) {
    cmd = { estado: 'aguardando', titulo: 'Esperando o ESP32 confirmar…', detalhe: `"${descreverComando(ultimo.comando)}"` };
  } else {
    cmd = {
      estado: 'erro',
      titulo: 'Comando sem resposta do ESP32',
      detalhe: `"${descreverComando(ultimo.comando)}" (${formatarHora(ultimo.em)}). O Wokwi está rodando o sketch novo?`,
    };
  }

  const tudoOk = app.estado === 'ok' && esp.estado === 'ok' && (cmd.estado === 'ok' || !ultimo);

  return (
    <Card
      titulo="Comunicação com o ESP32"
      direita={
        <Text style={[styles.resumo, { color: tudoOk ? cores.ok : cores.aviso }]}>{tudoOk ? 'Tudo certo' : 'Verifique'}</Text>
      }
    >
      <Etapa {...app} numero={1} />
      <Etapa {...esp} numero={2} />
      <Etapa {...cmd} numero={3} ultimo />
    </Card>
  );
}

function Etapa({
  estado,
  titulo,
  detalhe,
  ultimo,
}: {
  estado: Estado;
  titulo: string;
  detalhe: string;
  numero: number;
  ultimo?: boolean;
}) {
  const icone = ICONE[estado];
  return (
    <View style={styles.etapa}>
      <View style={styles.trilho}>
        <MaterialCommunityIcons name={icone.nome} size={20} color={icone.cor} />
        {!ultimo && <View style={styles.linha} />}
      </View>
      <View style={styles.textos}>
        <Text style={styles.titulo}>{titulo}</Text>
        <Text
          style={[styles.detalhe, estado === 'erro' && { color: cores.alerta }, estado === 'aviso' && { color: cores.aviso }]}
        >
          {detalhe}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  resumo: { fontSize: 12, fontWeight: '800' },
  etapa: { flexDirection: 'row', gap: 12 },
  trilho: { alignItems: 'center', width: 20 },
  linha: { flex: 1, width: 2, backgroundColor: cores.borda, marginVertical: 3 },
  textos: { flex: 1, paddingBottom: 14 },
  titulo: { color: cores.texto, fontSize: 14, fontWeight: '700' },
  detalhe: { color: cores.textoSuave, fontSize: 12, marginTop: 2, lineHeight: 17 },
});
