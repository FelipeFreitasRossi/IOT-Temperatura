import mqtt, { MqttClient } from 'mqtt';

import { avaliarLeitura, avaliarOffline, nomeDoTopico, novoEstadoAlertas } from './alertas.js';
import { Banco, salvarLeitura } from './banco.js';
import { config } from './config.js';
import { enviarPushParaTodos } from './push.js';

/**
 * Coletor: fica ligado 24h ouvindo o MQTT de TODOS os cômodos.
 *   <prefixo>/+/dados     → salva no banco e verifica alertas
 *   <prefixo>/+/status    → avisa quando um ESP32 fica offline
 *   <prefixo>/+/comandos  → aprende as faixas que o app enviou (para saber o que é "crítico")
 */
export interface Coletor {
  cliente: MqttClient;
  conectado: () => boolean;
  parar: () => Promise<void>;
}

export function iniciarColetor(db: Banco, opcoes: { url?: string; enviarPush?: typeof enviarPushParaTodos } = {}): Coletor {
  const url = opcoes.url ?? config.mqttUrl;
  const enviarPush = opcoes.enviarPush ?? enviarPushParaTodos;
  const estado = novoEstadoAlertas();
  const criticaPorComodo = new Map<string, number>(); // base do tópico → limite crítico
  const intervaloMs = config.intervaloAlertaMin * 60 * 1000;
  let conectado = false;

  const cliente = mqtt.connect(url, {
    clientId: `backend-iot-${Math.random().toString(16).slice(2, 10)}`,
    username: config.mqttUsuario || undefined,
    password: config.mqttSenha || undefined,
    reconnectPeriod: 5000,
  });

  const p = config.prefixoTopico;
  cliente.on('connect', () => {
    conectado = true;
    console.log(`📡 MQTT conectado (${url}). Ouvindo ${p}/+/dados`);
    cliente.subscribe([`${p}/+/dados`, `${p}/+/status`, `${p}/+/comandos`]);
  });
  cliente.on('close', () => (conectado = false));
  cliente.on('error', (e) => console.error('MQTT:', e.message));

  cliente.on('message', (topico, payload) => {
    const base = topico.replace(/\/(dados|status|comandos)$/, '');
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(payload.toString());
    } catch {
      return;
    }

    if (topico.endsWith('/comandos')) {
      if (msg.acao === 'faixas' && typeof msg.critica === 'number') criticaPorComodo.set(base, msg.critica);
      return;
    }

    if (topico.endsWith('/status')) {
      if (msg.online === false && avaliarOffline(estado, base, intervaloMs)) {
        registrarAlerta(db, topico, 'offline', null);
        void enviarPush(db, `📴 ${nomeDoTopico(topico.replace('/status', '/dados'))} offline`, 'O ESP32 parou de responder.', {
          topico: `${base}/dados`,
        });
      }
      return;
    }

    // dados
    const temperatura = Number(msg.temperatura);
    const umidade = Number(msg.umidade);
    if (!Number.isFinite(temperatura) || !Number.isFinite(umidade)) return;
    const agora = Date.now();
    salvarLeitura(db, {
      topico,
      em: agora,
      temperatura,
      umidade,
      simulado: msg.simulado === true,
      ventilador: typeof msg.ventilador === 'boolean' ? msg.ventilador : undefined,
    });

    const critica = criticaPorComodo.get(base) ?? config.criticaPadrao;
    if (avaliarLeitura(estado, topico, temperatura, critica, intervaloMs, agora)) {
      registrarAlerta(db, topico, 'critico', temperatura);
      console.log(`🔥 Alerta: ${topico} a ${temperatura} °C (crítico > ${critica})`);
      void enviarPush(
        db,
        `🔥 ${nomeDoTopico(topico)}: ${temperatura.toFixed(1).replace('.', ',')} °C`,
        `Temperatura crítica (acima de ${critica} °C). Verifique o ambiente.`,
        { topico },
      );
    }
  });

  return {
    cliente,
    conectado: () => conectado,
    parar: () => new Promise((resolve) => cliente.end(false, {}, () => resolve())),
  };
}

function registrarAlerta(db: Banco, topico: string, tipo: 'critico' | 'offline', temperatura: number | null) {
  db.prepare('INSERT INTO alertas (topico, tipo, temperatura, em) VALUES (?, ?, ?, ?)').run(
    topico,
    tipo,
    temperatura,
    Date.now(),
  );
}
