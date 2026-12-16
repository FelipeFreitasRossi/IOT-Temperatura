import { Ajustes, ConfigBroker } from '../types';

/**
 * Broker MQTT padrão: o público e gratuito da HiveMQ (sem senha).
 * Para usar um broker privado (HiveMQ Cloud), mude na aba Ajustes → Broker MQTT.
 * O app usa WebSocket (porta 8884 com TLS); o ESP32 usa TCP (1883, ou 8883 com TLS).
 */
export const BROKER_PADRAO: ConfigBroker = {
  host: 'broker.hivemq.com',
  porta: 8884,
  caminho: '/mqtt',
  tls: true,
  usuario: '',
  senha: '',
};

/**
 * Valores padrão dos ajustes. Dá para mudar tudo pela aba "Ajustes" do app
 * (fica salvo no celular).
 */
export const AJUSTES_PADRAO: Ajustes = {
  comodos: [{ id: 'sala', nome: 'Sala', topico: 'iot-temperatura/1faisr/sala/dados' }],
  comodoAtivo: 'sala',
  faixas: { idealMin: 18, idealMax: 26, critica: 30 },
  umidade: { min: 40, max: 60 },
  agendamentos: [
    {
      id: 'noite',
      nome: 'Noite',
      inicio: 22 * 60,
      fim: 6 * 60,
      faixas: { idealMin: 19, idealMax: 23, critica: 27 },
      ativo: false,
    },
  ],
  vibrar: true,
  fonte: 'ao-vivo',
  broker: BROKER_PADRAO,
  servidorUrl: '',
};

/** Prefixo dos tópicos deste projeto (o código aleatório evita misturar com outras pessoas). */
export const PREFIXO_TOPICO = 'iot-temperatura/1faisr';

/** Cria o tópico de dados de um cômodo novo: "Quarto do bebê" → ".../quarto-do-bebe/dados". */
export function topicoParaComodo(nome: string) {
  const slug = nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${PREFIXO_TOPICO}/${slug || 'comodo'}/dados`;
}

/**
 * Tópico de comandos (app → ESP32), criado a partir do tópico de dados:
 *   iot-temperatura/1faisr/sala/dados  →  iot-temperatura/1faisr/sala/comandos
 */
export function topicoDeComandos(topicoDados: string) {
  return topicoDados.replace(/\/dados$/, '') + '/comandos';
}

/** Tópico em que o ESP32 avisa se está online e confirma os comandos (ESP32 → app). */
export function topicoDeStatus(topicoDados: string) {
  return topicoDados.replace(/\/dados$/, '') + '/status';
}

/** Se o ESP32 não confirmar um comando nesse tempo (ms), o app mostra um aviso. */
export const TEMPO_CONFIRMACAO = 6000;

/** Limites do controle de simulação (°C). */
export const SIMULACAO = { MIN: 10, MAX: 45, PASSO: 0.5 };

/** Quantas leituras ficam guardadas no celular (por cômodo). */
export const MAX_HISTORICO = 300;

/** Quantas leituras aparecem no gráfico do Painel. */
export const PONTOS_GRAFICO_PAINEL = 30;

/** Sem leitura nova por esse tempo (ms) = dados atrasados. */
export const TEMPO_DADOS_ATRASADOS = 15000;

/** Limite de atraso para um sensor: 15 s, ou 2,5× o intervalo que ele informou (sensores lentos). */
export function limiteDeAtraso(intervaloMs?: number) {
  return intervaloMs ? Math.max(TEMPO_DADOS_ATRASADOS, intervaloMs * 2.5) : TEMPO_DADOS_ATRASADOS;
}
