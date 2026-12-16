/**
 * Configuração do backend, lida de variáveis de ambiente (arquivo .env).
 * Copie .env.example para .env e ajuste.
 */
try {
  process.loadEnvFile?.('.env');
} catch {
  // sem .env: usa os padrões abaixo
}

function numero(nome: string, padrao: number) {
  const v = Number(process.env[nome]);
  return Number.isFinite(v) && process.env[nome] !== '' ? v : padrao;
}

export const config = {
  porta: numero('PORTA', 3000),

  /** Ex.: mqtt://broker.hivemq.com:1883 ou mqtts://xxxx.s1.eu.hivemq.cloud:8883 */
  mqttUrl: process.env.MQTT_URL || 'mqtt://broker.hivemq.com:1883',
  mqttUsuario: process.env.MQTT_USUARIO || '',
  mqttSenha: process.env.MQTT_SENHA || '',
  /** Prefixo dos tópicos: o backend escuta <prefixo>/+/dados, /status e /comandos (todos os cômodos). */
  prefixoTopico: process.env.PREFIXO_TOPICO || 'iot-temperatura/1faisr',

  /** Segredo para assinar os tokens de login. TROQUE em produção. */
  jwtSegredo: process.env.JWT_SEGREDO || 'troque-este-segredo-em-producao',
  /** Validade do login (dias). */
  jwtDias: numero('JWT_DIAS', 30),

  arquivoBanco: process.env.BANCO || 'dados/iot.db',
  /** Leituras mais antigas que isso são apagadas (dias). */
  retencaoDias: numero('RETENCAO_DIAS', 30),

  /** Limite crítico usado até o app enviar as faixas (o backend aprende as faixas pelo MQTT). */
  criticaPadrao: numero('CRITICA_PADRAO', 30),
  /** Não repete o mesmo alerta do mesmo cômodo antes desse tempo (minutos). */
  intervaloAlertaMin: numero('INTERVALO_ALERTA_MIN', 10),
  /** Permite criar contas novas? (true/false) */
  permitirCadastro: (process.env.PERMITIR_CADASTRO ?? 'true') !== 'false',
};

if (config.jwtSegredo === 'troque-este-segredo-em-producao') {
  console.warn('⚠️  JWT_SEGREDO não definido no .env: usando um segredo de teste.');
}
