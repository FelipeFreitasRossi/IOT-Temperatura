/**
 * Simulador de ESP32 no próprio computador (não precisa do Wokwi).
 * Faz o mesmo que o wokwi/sketch.ino:
 *   - publica leituras falsas no tópico .../dados a cada 3 s
 *   - OBEDECE aos comandos do app (aba Controle) no tópico .../comandos
 *
 * Uso:
 *   npm run simular            → temperatura normal (~22 °C)
 *   npm run simular -- calor   → sobe até ~35 °C (passa do crítico)
 *   npm run simular -- frio    → desce até ~13 °C
 * Parar: Ctrl + C
 */
import mqtt from 'mqtt';

const TOPICO_DADOS = 'iot-temperatura/1faisr/sala/dados'; // igual ao app
const TOPICO_COMANDOS = 'iot-temperatura/1faisr/sala/comandos';
const BROKER = process.env.BROKER || 'mqtt://broker.hivemq.com:1883';
const INTERVALO_MS = Number(process.env.INTERVALO_MS) || 3000;

const CENARIOS = {
  normal: { temp: 22, umid: 50 },
  calor: { temp: 35, umid: 32 },
  frio: { temp: 13, umid: 72 },
};
const nome = (process.argv[2] || 'normal').replace(/^--/, '');
const cenario = CENARIOS[nome];
if (!cenario) {
  console.error(`Cenário "${nome}" não existe. Use: normal, calor ou frio.`);
  process.exit(1);
}

let temperatura = 22;
let umidade = 50;
let simulando = false; // true quando o app manda "simular"
let alvo = null;

const client = mqtt.connect(BROKER);

client.on('connect', () => {
  console.log(`Conectado. Cenário "${nome}". Publicando em ${TOPICO_DADOS}`);
  client.subscribe(TOPICO_COMANDOS);
  console.log(`Ouvindo comandos do app em ${TOPICO_COMANDOS}\n`);

  setInterval(() => {
    if (simulando) {
      // Igual ao ESP32: anda até 1 °C por leitura em direção ao alvo
      const dif = alvo - temperatura;
      temperatura += Math.abs(dif) <= 1 ? dif : Math.sign(dif);
    } else {
      temperatura += (cenario.temp - temperatura) * 0.15 + (Math.random() - 0.5) * 0.6;
    }
    umidade += (cenario.umid - umidade) * 0.15 + (Math.random() - 0.5) * 2;

    const msg = JSON.stringify({
      temperatura: Number(temperatura.toFixed(1)),
      umidade: Number(umidade.toFixed(1)),
      simulado: simulando,
      alvo: simulando ? alvo : null,
    });
    client.publish(TOPICO_DADOS, msg);
    console.log(simulando ? '[SIMULADO] Enviado:' : 'Enviado:', msg);
  }, INTERVALO_MS);
});

client.on('message', (_topico, payload) => {
  try {
    const cmd = JSON.parse(payload.toString());
    console.log('>> Comando recebido do app:', cmd);
    if (cmd.acao === 'simular') {
      simulando = true;
      alvo = Number(cmd.temperatura);
    } else if (cmd.acao === 'parar_simulacao') {
      simulando = false;
      alvo = null;
    } else if (cmd.acao === 'faixas') {
      console.log(`   (faixas recebidas: ideal ${cmd.idealMin}–${cmd.idealMax}, crítico > ${cmd.critica})`);
    }
  } catch {
    console.log('>> Comando inválido:', payload.toString());
  }
});

client.on('error', (err) => console.error('Erro:', err.message));
