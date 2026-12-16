/**
 * Simulador de ESP32 no próprio computador (não precisa do Wokwi).
 * Faz o mesmo que o wokwi/sketch.ino:
 *   - publica leituras em <prefixo>/<comodo>/dados
 *   - obedece aos comandos do app (simular, faixas, ventilador, termostato)
 *   - confirma cada comando e avisa se está online em .../status
 *   - tem o ventilador com termostato (liga/desliga sozinho)
 *
 * Uso:
 *   npm run simular                    → cômodo "sala", temperatura normal (~22 °C)
 *   npm run simular -- calor           → sobe até ~35 °C (o ventilador automático entra em ação)
 *   npm run simular -- frio quarto     → cômodo "quarto", desce até ~13 °C
 * Parar: Ctrl + C
 *
 * Variáveis de ambiente opcionais (para broker privado):
 *   MQTT_URL=mqtts://xxx.hivemq.cloud:8883  MQTT_USUARIO=...  MQTT_SENHA=...
 */
import { connect } from 'mqtt';

const PREFIXO = 'iot-temperatura/1faisr';
const BROKER = process.env.MQTT_URL || process.env.BROKER || 'mqtt://broker.hivemq.com:1883';
const INTERVALO_MS = Number(process.env.INTERVALO_MS) || 2000;
const RESFRIAMENTO_VENT = 6;

const CENARIOS = {
  normal: { temp: 22, umid: 50 },
  calor: { temp: 35, umid: 32 },
  frio: { temp: 13, umid: 72 },
};
const args = process.argv.slice(2).map((a) => a.replace(/^--/, ''));
const nomeCenario = args.find((a) => a in CENARIOS) ?? 'normal';
const comodo = args.find((a) => !(a in CENARIOS)) ?? 'sala';
const cenario = CENARIOS[nomeCenario];

const base = `${PREFIXO}/${comodo}`;
const TOPICO_DADOS = `${base}/dados`;
const TOPICO_COMANDOS = `${base}/comandos`;
const TOPICO_STATUS = `${base}/status`;

let temperatura = 22;
let umidade = 50;
let simulando = false;
let alvo = null;
let faixas = { idealMin: 18, idealMax: 26, critica: 30 };
const vent = { ligado: false, modo: 'auto', setpoint: 26, histerese: 1 };

const client = connect(BROKER, {
  clientId: `simulador-${comodo}-${Math.random().toString(16).slice(2, 8)}`,
  username: process.env.MQTT_USUARIO || undefined,
  password: process.env.MQTT_SENHA || undefined,
  will: { topic: TOPICO_STATUS, payload: JSON.stringify({ online: false }), qos: 1, retain: true },
});

function publicarStatus(ackId, ack) {
  const st = {
    online: true,
    comodo,
    modo: simulando ? 'celular' : 'sensor',
    alvo: simulando ? alvo : null,
    ...faixas,
    ventilador: { ...vent },
  };
  if (ackId) st.ack_id = ackId;
  if (ack) st.ack = ack;
  client.publish(TOPICO_STATUS, JSON.stringify(st), { qos: 1, retain: true });
}

/** Termostato com histerese (igual ao ESP32). */
function atualizarVentilador(t) {
  const antes = vent.ligado;
  if (vent.modo === 'ligado') vent.ligado = true;
  else if (vent.modo === 'desligado') vent.ligado = false;
  else if (t > vent.setpoint + vent.histerese) vent.ligado = true;
  else if (t < vent.setpoint - vent.histerese) vent.ligado = false;
  if (vent.ligado !== antes) {
    console.log(`   💨 Ventilador ${vent.ligado ? 'LIGOU' : 'DESLIGOU'} (${t.toFixed(1)} °C)`);
    publicarStatus();
  }
}

client.on('connect', () => {
  console.log(`Conectado a ${BROKER}`);
  console.log(`Cômodo "${comodo}", cenário "${nomeCenario}" → publicando em ${TOPICO_DADOS}`);
  client.subscribe(TOPICO_COMANDOS, { qos: 1 });
  console.log(`Ouvindo comandos do app em ${TOPICO_COMANDOS}\n`);
  publicarStatus();

  setInterval(() => {
    if (simulando) {
      // Igual ao ESP32: anda até 1 °C por leitura; o ventilador ligado "esfria" o ambiente
      const alvoEfetivo = vent.ligado ? alvo - RESFRIAMENTO_VENT : alvo;
      const dif = alvoEfetivo - temperatura;
      temperatura += Math.abs(dif) <= 1 ? dif : Math.sign(dif);
    } else {
      const alvoCenario = vent.ligado ? cenario.temp - RESFRIAMENTO_VENT : cenario.temp;
      temperatura += (alvoCenario - temperatura) * 0.15 + (Math.random() - 0.5) * 0.6;
    }
    umidade += (cenario.umid - umidade) * 0.15 + (Math.random() - 0.5) * 2;
    atualizarVentilador(temperatura);

    const msg = JSON.stringify({
      temperatura: Number(temperatura.toFixed(1)),
      umidade: Number(umidade.toFixed(1)),
      simulado: simulando,
      alvo: simulando ? alvo : null,
      ventilador: vent.ligado,
    });
    client.publish(TOPICO_DADOS, msg);
    console.log(`${simulando ? '[CELULAR] ' : ''}${vent.ligado ? '[VENT] ' : ''}Enviado: ${msg}`);
  }, INTERVALO_MS);
});

client.on('message', (_topico, payload) => {
  let cmd;
  try {
    cmd = JSON.parse(payload.toString());
  } catch {
    console.log('>> Comando inválido:', payload.toString());
    return;
  }
  console.log('>> Comando recebido do app:', JSON.stringify(cmd));
  switch (cmd.acao) {
    case 'simular':
      if (!simulando) temperatura = Number(temperatura.toFixed(1));
      simulando = true;
      alvo = Number(cmd.temperatura);
      break;
    case 'parar_simulacao':
      simulando = false;
      alvo = null;
      break;
    case 'faixas':
      faixas = { idealMin: cmd.idealMin, idealMax: cmd.idealMax, critica: cmd.critica };
      break;
    case 'ventilador':
      vent.modo = ['auto', 'ligado', 'desligado'].includes(cmd.modo) ? cmd.modo : 'auto';
      atualizarVentilador(temperatura);
      break;
    case 'termostato':
      vent.setpoint = Number(cmd.setpoint) || vent.setpoint;
      vent.histerese = Number(cmd.histerese) || vent.histerese;
      break;
    default:
      return;
  }
  publicarStatus(cmd.id, cmd.acao); // confirma para o app
});

client.on('error', (err) => console.error('Erro:', err.message));

// Ctrl+C: avisa que ficou offline antes de sair
process.on('SIGINT', () => {
  client.publish(TOPICO_STATUS, JSON.stringify({ online: false }), { qos: 1, retain: true }, () => {
    client.end(false, () => process.exit(0));
  });
});
