/**
 * Simulador de sensor no próprio computador (não precisa do Wokwi).
 * Publica leituras falsas no mesmo tópico que o ESP32 usaria.
 *
 * Uso:  npm run simular
 * Parar: Ctrl + C
 */
import mqtt from 'mqtt';

const TOPICO = 'iot-temperatura/1faisr/sala/dados'; // igual a src/config/mqtt.ts
const client = mqtt.connect('mqtt://broker.hivemq.com:1883');

let temperatura = 24;
let umidade = 60;

client.on('connect', () => {
  console.log('Conectado ao broker. Publicando a cada 3 s em:', TOPICO);
  setInterval(() => {
    // Variação aleatória pequena, para parecer um sensor de verdade
    temperatura = Math.min(40, Math.max(15, temperatura + (Math.random() - 0.5) * 1.5));
    umidade = Math.min(95, Math.max(20, umidade + (Math.random() - 0.5) * 4));

    const msg = JSON.stringify({
      temperatura: Number(temperatura.toFixed(1)),
      umidade: Number(umidade.toFixed(1)),
    });
    client.publish(TOPICO, msg);
    console.log('Enviado:', msg);
  }, 3000);
});

client.on('error', (err) => console.error('Erro:', err.message));
