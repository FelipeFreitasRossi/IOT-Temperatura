/**
 * Configuração do MQTT.
 *
 * O ESP32 (no Wokwi) PUBLICA as leituras neste tópico e o app ASSINA o mesmo tópico.
 * Se você trocar o TOPICO aqui, troque também no arquivo wokwi/sketch.ino.
 */
export const MQTT_CONFIG = {
  // Broker público e gratuito da HiveMQ (bom para testes, sem login).
  // O app usa WebSocket seguro (wss) na porta 8884.
  protocol: 'wss' as const,
  hostname: 'broker.hivemq.com',
  port: 8884,
  path: '/mqtt',

  // Tópico único deste projeto. Qualquer pessoa que souber esse nome consegue ver
  // as mensagens, por isso ele tem um código aleatório no meio.
  topic: 'iot-temperatura/1faisr/sala/dados',
};

/** Acima dessa temperatura (°C) o app mostra um alerta. */
export const ALERTA_TEMPERATURA = 30;

/** Quantas leituras guardar no gráfico. */
export const MAX_PONTOS = 40;
