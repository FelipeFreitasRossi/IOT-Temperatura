import { useCallback, useEffect, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import mqtt from 'mqtt';

import { MAX_PONTOS, MQTT_CONFIG } from '../config/mqtt';
import { classificarTemperatura } from '../utils/classificacao';
import { Estatisticas, Evento, Fonte, Leitura, NivelTemperatura, StatusConexao } from '../types';

const ESTATISTICAS_INICIAIS: Estatisticas = {
  tempMin: Infinity,
  tempMax: -Infinity,
  umidMin: Infinity,
  umidMax: -Infinity,
  total: 0,
};

/** Para onde cada cenário de demonstração "puxa" a temperatura e a umidade. */
const ALVOS_DEMO: Record<Exclude<Fonte, 'ao-vivo'>, { temp: number; umid: number }> = {
  'demo-normal': { temp: 22, umid: 50 },
  'demo-calor': { temp: 35, umid: 32 },
  'demo-frio': { temp: 13, umid: 72 },
};

const INTERVALO_DEMO_MS = 1200;

/**
 * Fornece as leituras do sensor.
 * - fonte "ao-vivo": dados reais do ESP32 via MQTT
 *   (o ESP32 publica JSON assim: {"temperatura": 24.5, "umidade": 60.2})
 * - fontes "demo-*": dados gerados no próprio app, para testar a interface
 */
export function useSensorData(fonte: Fonte) {
  const [status, setStatus] = useState<StatusConexao>('conectando');
  const [erro, setErro] = useState<string | null>(null);
  const [historico, setHistorico] = useState<Leitura[]>([]);
  const [stats, setStats] = useState<Estatisticas>(ESTATISTICAS_INICIAIS);
  const [eventos, setEventos] = useState<Evento[]>([]);

  const fonteRef = useRef(fonte);
  const ultimoNivelRef = useRef<NivelTemperatura | null>(null);
  const ultimaLeituraRef = useRef<Leitura | null>(null);

  /** Registra uma leitura nova (venha ela do MQTT ou da demonstração). */
  const adicionarLeitura = useCallback((temperatura: number, umidade: number) => {
    const leitura: Leitura = { temperatura, umidade, recebidaEm: Date.now() };
    ultimaLeituraRef.current = leitura;

    setHistorico((anterior) => [...anterior, leitura].slice(-MAX_PONTOS));
    setStats((s) => ({
      tempMin: Math.min(s.tempMin, temperatura),
      tempMax: Math.max(s.tempMax, temperatura),
      umidMin: Math.min(s.umidMin, umidade),
      umidMax: Math.max(s.umidMax, umidade),
      total: s.total + 1,
    }));

    // Mudou de faixa? Registra o evento e, se ficou crítico, vibra o celular.
    const { nivel } = classificarTemperatura(temperatura);
    if (nivel !== ultimoNivelRef.current) {
      ultimoNivelRef.current = nivel;
      setEventos((ev) => [{ id: leitura.recebidaEm, nivel, temperatura, em: leitura.recebidaEm }, ...ev].slice(0, 20));
      if (nivel === 'critico') Vibration.vibrate([0, 400, 200, 400]);
    }
  }, []);

  // Ao trocar a fonte, começa do zero para não misturar dados reais com simulados.
  useEffect(() => {
    fonteRef.current = fonte;
    setHistorico([]);
    setStats(ESTATISTICAS_INICIAIS);
    setEventos([]);
    ultimoNivelRef.current = null;
  }, [fonte]);

  // Conexão MQTT (fica sempre ligada; só usa as mensagens no modo "ao-vivo").
  useEffect(() => {
    const client = mqtt.connect({
      protocol: MQTT_CONFIG.protocol,
      hostname: MQTT_CONFIG.hostname,
      port: MQTT_CONFIG.port,
      path: MQTT_CONFIG.path,
      clientId: `app_${Math.random().toString(16).slice(2, 10)}`,
      reconnectPeriod: 3000,
      connectTimeout: 10000,
    });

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
      if (fonteRef.current !== 'ao-vivo') return;
      const dados = interpretarMensagem(payload.toString());
      if (dados) adicionarLeitura(dados.temperatura, dados.umidade);
    });

    return () => {
      client.end(true);
    };
  }, [adicionarLeitura]);

  // Gerador de dados do modo demonstração.
  useEffect(() => {
    if (fonte === 'ao-vivo') return;
    const alvo = ALVOS_DEMO[fonte];
    let temp = ultimaLeituraRef.current?.temperatura ?? 22;
    let umid = ultimaLeituraRef.current?.umidade ?? 50;

    const gerar = () => {
      // Anda ~15% em direção ao alvo, com um pouco de ruído
      temp += (alvo.temp - temp) * 0.15 + (Math.random() - 0.5) * 0.6;
      umid += (alvo.umid - umid) * 0.15 + (Math.random() - 0.5) * 2;
      adicionarLeitura(Number(temp.toFixed(1)), Number(Math.min(100, Math.max(0, umid)).toFixed(1)));
    };
    gerar();
    const id = setInterval(gerar, INTERVALO_DEMO_MS);
    return () => clearInterval(id);
  }, [fonte, adicionarLeitura]);

  const ultima = historico.length > 0 ? historico[historico.length - 1] : null;

  return { status, erro, ultima, historico, stats, eventos, topico: MQTT_CONFIG.topic };
}

/** Converte o texto recebido via MQTT. Ignora mensagens inválidas. */
function interpretarMensagem(texto: string): { temperatura: number; umidade: number } | null {
  try {
    const dados = JSON.parse(texto);
    const temperatura = Number(dados.temperatura);
    const umidade = Number(dados.umidade);
    if (Number.isNaN(temperatura) || Number.isNaN(umidade)) return null;
    return { temperatura, umidade };
  } catch {
    return null;
  }
}
