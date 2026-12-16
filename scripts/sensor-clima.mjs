/**
 * SENSOR VIRTUAL COM CLIMA REAL
 *
 * Funciona como um ESP32, mas em vez de um DHT22 usa a temperatura e a umidade REAIS
 * de uma cidade (serviço gratuito Open-Meteo, sem chave). Publica no MQTT no cômodo
 * "Lá fora", então tudo do projeto funciona com dados reais: app, histórico, backend,
 * gráficos de 24 h / 7 dias, CSV e alertas.
 *
 * Uso:
 *   npm run sensor-clima -- "São Paulo"
 *   npm run sensor-clima -- "Lisboa"
 *   npm run sensor-clima -- Tokyo
 *   LAT=-22.9 LON=-43.2 npm run sensor-clima        (coordenadas exatas)
 *
 * No app: Ajustes → Cômodos → "Adicionar 'Lá fora' (clima real)".
 * Parar: Ctrl + C
 *
 * Variáveis opcionais: MQTT_URL, MQTT_USUARIO, MQTT_SENHA (broker privado),
 * COMODO (padrão "la-fora"), INTERVALO_MIN (padrão 5).
 */
import { connect } from 'mqtt';

const PREFIXO = 'iot-temperatura/1faisr';
const COMODO = process.env.COMODO || 'la-fora';
const BROKER = process.env.MQTT_URL || 'mqtt://broker.hivemq.com:1883';
const INTERVALO_MS = (Number(process.env.INTERVALO_MIN) || 5) * 60 * 1000;

const base = `${PREFIXO}/${COMODO}`;
const TOPICO_DADOS = `${base}/dados`;
const TOPICO_COMANDOS = `${base}/comandos`;
const TOPICO_STATUS = `${base}/status`;

async function acharCidade() {
  if (process.env.LAT && process.env.LON) {
    return {
      nome: `${process.env.LAT}, ${process.env.LON}`,
      latitude: Number(process.env.LAT),
      longitude: Number(process.env.LON),
    };
  }
  const nome = process.argv.slice(2).join(' ').trim();
  if (!nome) {
    console.error('Informe a cidade. Exemplo:  npm run sensor-clima -- "São Paulo"');
    process.exit(1);
  }
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(nome)}&count=1&language=pt&format=json`;
  const r = await (await fetch(url)).json();
  const c = r.results?.[0];
  if (!c) {
    console.error(`Cidade "${nome}" não encontrada.`);
    process.exit(1);
  }
  return { nome: `${c.name}${c.admin1 ? `, ${c.admin1}` : ''}, ${c.country}`, latitude: c.latitude, longitude: c.longitude };
}

async function lerClima(cidade) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${cidade.latitude}&longitude=${cidade.longitude}` +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code&timezone=auto';
  const r = await (await fetch(url)).json();
  return {
    temperatura: Number(r.current.temperature_2m),
    umidade: Number(r.current.relative_humidity_2m),
    sensacao: Number(r.current.apparent_temperature),
    codigo: Number(r.current.weather_code),
    horario: r.current.time,
  };
}

const cidade = await acharCidade();
console.log(`🌍 Sensor virtual: clima real de ${cidade.nome}`);

const client = connect(BROKER, {
  clientId: `sensor-clima-${Math.random().toString(16).slice(2, 8)}`,
  username: process.env.MQTT_USUARIO || undefined,
  password: process.env.MQTT_SENHA || undefined,
  will: { topic: TOPICO_STATUS, payload: JSON.stringify({ online: false }), qos: 1, retain: true },
});

const publicarStatus = (ackId, ack) => {
  const st = {
    online: true,
    comodo: COMODO,
    modo: 'sensor',
    fonte: 'open-meteo',
    cidade: cidade.nome,
    intervalo_ms: INTERVALO_MS,
  };
  if (ackId) st.ack_id = ackId;
  if (ack) st.ack = ack;
  client.publish(TOPICO_STATUS, JSON.stringify(st), { qos: 1, retain: true });
};

async function enviar() {
  try {
    const c = await lerClima(cidade);
    const msg = JSON.stringify({ temperatura: c.temperatura, umidade: c.umidade, simulado: false, alvo: null });
    client.publish(TOPICO_DADOS, msg);
    console.log(
      `[${new Date().toLocaleTimeString('pt-BR')}] ${c.temperatura} °C, ${c.umidade}% (sensação ${c.sensacao} °C) → ${TOPICO_DADOS}`,
    );
  } catch (e) {
    console.error('Falha ao buscar o clima:', e.message);
  }
}

client.on('connect', () => {
  console.log(`Conectado a ${BROKER}. Enviando a cada ${INTERVALO_MS / 60000} min.\n`);
  client.subscribe(TOPICO_COMANDOS, { qos: 1 });
  publicarStatus();
  enviar();
  setInterval(enviar, INTERVALO_MS);
});

// É um sensor real "só leitura": confirma os comandos, mas não dá para simular o clima 😉
client.on('message', (_t, payload) => {
  try {
    const cmd = JSON.parse(payload.toString());
    console.log(`>> Comando recebido (${cmd.acao}): o clima real não pode ser alterado, só confirmado.`);
    publicarStatus(cmd.id, cmd.acao);
  } catch {
    // ignora
  }
});

client.on('error', (e) => console.error('MQTT:', e.message));

process.on('SIGINT', () => {
  client.publish(TOPICO_STATUS, JSON.stringify({ online: false }), { qos: 1, retain: true }, () => {
    client.end(false, () => process.exit(0));
  });
});
