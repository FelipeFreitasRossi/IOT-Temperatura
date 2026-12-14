/**
 * Configuração do MQTT.
 *
 * O ESP32 (no Wokwi) PUBLICA as leituras neste tópico e o app ASSINA o mesmo tópico.
 * Se você trocar o TOPICO aqui, troque também em wokwi/sketch.ino e scripts/simular-sensor.mjs.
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

/**
 * Faixas de temperatura (°C).
 *   abaixo de IDEAL_MIN        → Frio
 *   IDEAL_MIN até IDEAL_MAX    → Ideal
 *   IDEAL_MAX até CRITICA      → Atenção
 *   acima de CRITICA           → Crítico (alerta + vibração)
 * Os mesmos valores estão em wokwi/sketch.ino (para os LEDs e o buzzer).
 */
export const FAIXAS_TEMPERATURA = {
  IDEAL_MIN: 18,
  IDEAL_MAX: 26,
  CRITICA: 30,
};

/** Faixa de umidade confortável (%). */
export const FAIXA_UMIDADE = { MIN: 40, MAX: 60 };

/** Quantas leituras guardar no gráfico. */
export const MAX_PONTOS = 40;

/** Se passar esse tempo (ms) sem leitura nova, o app avisa que os dados estão atrasados. */
export const TEMPO_DADOS_ATRASADOS = 15000;
