import { useEffect, useRef, useState } from 'react';
import mqtt, { MqttClient } from 'mqtt';

import { MAX_PONTOS, MQTT_CONFIG } from '../config/mqtt';
import { Estatisticas, Leitura, StatusConexao } from '../types';

const ESTATISTICAS_INICIAIS: Estatisticas = {
  tempMin: Infinity,
  tempMax: -Infinity,
  umidMin: Infinity,
  umidMax: -Infinity,
  total: 0,
};

/**
 * Conecta ao broker MQTT, assina o tópico do sensor e devolve as leituras.
 *
 * O ESP32 publica mensagens JSON assim:
 *   {"temperatura": 24.5, "umidade": 60.2}
 */
export function useSensorMqtt() {
  const [status, setStatus] = useState<StatusConexao>('conectando');
  const [erro, setErro] = useState<string | null>(null);
  const [historico, setHistorico] = useState<Leitura[]>([]);
  const [stats, setStats] = useState<Estatisticas>(ESTATISTICAS_INICIAIS);
  const clientRef = useRef<MqttClient | null>(null);

  useEffect(() => {
    const client = mqtt.connect({
      protocol: MQTT_CONFIG.protocol,
      hostname: MQTT_CONFIG.hostname,
      port: MQTT_CONFIG.port,
      path: MQTT_CONFIG.path,
      clientId: `app_${Math.random().toString(16).slice(2, 10)}`,
      reconnectPeriod: 3000, // tenta reconectar a cada 3 s
      connectTimeout: 10000,
    });
    clientRef.current = client;

    client.on('connect', () => {
      setStatus('conectado');
      setErro(null);
      client.subscribe(MQTT_CONFIG.topic, (err) => {
        if (err) setErro(`Falha ao assinar o tópico: ${err.message}`);
      });
    });

    client.on('reconnect', () => setStatus('reconectando'));
    client.on('offline', () => setStatus('offline'));
    client.on('error', (err) => {
      setStatus('erro');
      setErro(err.message);
    });

    client.on('message', (_topic, payload) => {
      const leitura = interpretarMensagem(payload.toString());
      if (!leitura) return;

      setHistorico((anterior) => [...anterior, leitura].slice(-MAX_PONTOS));
      setStats((s) => ({
        tempMin: Math.min(s.tempMin, leitura.temperatura),
        tempMax: Math.max(s.tempMax, leitura.temperatura),
        umidMin: Math.min(s.umidMin, leitura.umidade),
        umidMax: Math.max(s.umidMax, leitura.umidade),
        total: s.total + 1,
      }));
    });

    // Ao sair da tela, desconecta do broker.
    return () => {
      client.end(true);
      clientRef.current = null;
    };
  }, []);

  const ultima = historico.length > 0 ? historico[historico.length - 1] : null;

  return { status, erro, ultima, historico, stats, topico: MQTT_CONFIG.topic };
}

/** Converte o texto recebido em uma Leitura. Ignora mensagens inválidas. */
function interpretarMensagem(texto: string): Leitura | null {
  try {
    const dados = JSON.parse(texto);
    const temperatura = Number(dados.temperatura);
    const umidade = Number(dados.umidade);
    if (Number.isNaN(temperatura) || Number.isNaN(umidade)) return null;
    return { temperatura, umidade, recebidaEm: Date.now() };
  } catch {
    return null;
  }
}
