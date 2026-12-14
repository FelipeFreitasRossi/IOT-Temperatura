import { Ajustes } from '../types';

/**
 * Configuração do broker MQTT.
 *
 * O ESP32 (no Wokwi) PUBLICA as leituras num tópico e o app ASSINA o mesmo tópico.
 * O app usa WebSocket seguro (wss) na porta 8884; o ESP32 usa a porta 1883.
 */
export const MQTT_BROKER = {
  protocol: 'wss' as const,
  hostname: 'broker.hivemq.com', // broker público e gratuito da HiveMQ (sem login)
  port: 8884,
  path: '/mqtt',
};

/**
 * Valores padrão dos ajustes. Dá para mudar tudo isso pela aba "Ajustes" do app
 * (fica salvo no celular). Se mudar o tópico ou as faixas, atualize também
 * wokwi/sketch.ino para o ESP32 usar os mesmos valores.
 */
export const AJUSTES_PADRAO: Ajustes = {
  topico: 'iot-temperatura/1faisr/sala/dados',
  nomeAmbiente: 'Sala',
  faixas: { idealMin: 18, idealMax: 26, critica: 30 },
  umidade: { min: 40, max: 60 },
  vibrar: true,
  fonte: 'ao-vivo',
};

/**
 * Tópico de comandos (app → ESP32), criado a partir do tópico de dados:
 *   iot-temperatura/1faisr/sala/dados  →  iot-temperatura/1faisr/sala/comandos
 */
export function topicoDeComandos(topicoDados: string) {
  return topicoDados.replace(/\/dados$/, '') + '/comandos';
}

/** Limites do controle de simulação (°C). */
export const SIMULACAO = { MIN: 10, MAX: 45, PASSO: 0.5 };

/** Quantas leituras ficam guardadas no celular. */
export const MAX_HISTORICO = 300;

/** Quantas leituras aparecem no gráfico do Painel. */
export const PONTOS_GRAFICO_PAINEL = 30;

/** Sem leitura nova por esse tempo (ms) = dados atrasados. */
export const TEMPO_DADOS_ATRASADOS = 15000;
