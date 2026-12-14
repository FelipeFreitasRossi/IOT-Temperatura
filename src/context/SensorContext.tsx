import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import mqtt, { MqttClient } from 'mqtt';

import { MAX_HISTORICO, MQTT_BROKER, topicoDeComandos } from '../config/padroes';
import { Comando, ComandoEnviado, Fonte, Leitura, NivelTemperatura, StatusConexao } from '../types';
import { nivelDaTemperatura } from '../utils/classificacao';
import { useAjustes } from './AjustesContext';

const CHAVE_HISTORICO = 'historico:v1';

/** Para onde cada cenário de demonstração "puxa" a temperatura e a umidade. */
const ALVOS_DEMO: Record<Exclude<Fonte, 'ao-vivo'>, { temp: number; umid: number }> = {
  'demo-normal': { temp: 22, umid: 50 },
  'demo-calor': { temp: 35, umid: 32 },
  'demo-frio': { temp: 13, umid: 72 },
};
const INTERVALO_DEMO_MS = 1200;

interface ValorContexto {
  status: StatusConexao;
  erro: string | null;
  /** Leituras da fonte que está selecionada (ao vivo ou demonstração). */
  historico: Leitura[];
  ultima: Leitura | null;
  emDemonstracao: boolean;
  limparHistorico: () => void;
  /** Envia um comando ao ESP32. Devolve false se não estiver conectado ou estiver em demonstração. */
  enviarComando: (comando: Comando) => boolean;
  comandosEnviados: ComandoEnviado[];
  /** Quando as faixas foram enviadas ao ESP32 pela última vez (null = ainda não). */
  faixasSincronizadasEm: number | null;
  podeEnviar: boolean;
}

const Contexto = createContext<ValorContexto | null>(null);

/**
 * Centro dos dados do app:
 * - conecta ao broker MQTT e assina o tópico do ESP32
 *   (o ESP32 publica JSON assim: {"temperatura": 24.5, "umidade": 60.2})
 * - guarda o histórico real no celular, para não perder ao fechar o app
 * - gera dados falsos no modo demonstração
 * - vibra quando a temperatura entra no nível crítico
 * - envia comandos ao ESP32 (simular temperatura, sincronizar faixas)
 */
export function SensorProvider({ children }: { children: ReactNode }) {
  const { ajustes, carregado } = useAjustes();
  const { topico, fonte, faixas, vibrar } = ajustes;

  const [status, setStatus] = useState<StatusConexao>('conectando');
  const [erro, setErro] = useState<string | null>(null);
  const [historicoVivo, setHistoricoVivo] = useState<Leitura[]>([]);
  const [historicoDemo, setHistoricoDemo] = useState<Leitura[]>([]);
  const [conectado, setConectado] = useState(false);
  const [comandosEnviados, setComandosEnviados] = useState<ComandoEnviado[]>([]);
  const [faixasSincronizadasEm, setFaixasSincronizadasEm] = useState<number | null>(null);

  const clientRef = useRef<MqttClient | null>(null);
  const topicoRef = useRef(topico);
  const historicoCarregado = useRef(false);

  // Valores "atuais" para usar dentro de callbacks sem recriá-los
  const atual = useRef({ fonte, faixas, vibrar });
  atual.current = { fonte, faixas, vibrar };
  const ultimoNivel = useRef<Record<'vivo' | 'demo', NivelTemperatura | null>>({ vivo: null, demo: null });

  /** Vibra se a temperatura acabou de entrar no crítico (só para a fonte que está na tela). */
  const verificarAlerta = useCallback((origem: 'vivo' | 'demo', temperatura: number) => {
    const nivel = nivelDaTemperatura(temperatura, atual.current.faixas);
    const anterior = ultimoNivel.current[origem];
    ultimoNivel.current[origem] = nivel;
    const naTela = (origem === 'vivo') === (atual.current.fonte === 'ao-vivo');
    if (naTela && nivel === 'critico' && anterior !== 'critico' && atual.current.vibrar) {
      Vibration.vibrate([0, 400, 200, 400]);
    }
  }, []);

  // 1) Carrega o histórico salvo
  useEffect(() => {
    AsyncStorage.getItem(CHAVE_HISTORICO)
      .then((texto) => {
        if (texto) setHistoricoVivo((atuais) => [...(JSON.parse(texto) as Leitura[]), ...atuais].slice(-MAX_HISTORICO));
      })
      .catch(() => {})
      .finally(() => {
        historicoCarregado.current = true;
      });
  }, []);

  // 2) Salva o histórico real (espera 2 s para não gravar a cada leitura)
  useEffect(() => {
    if (!historicoCarregado.current) return;
    const id = setTimeout(() => {
      AsyncStorage.setItem(CHAVE_HISTORICO, JSON.stringify(historicoVivo)).catch(() => {});
    }, 2000);
    return () => clearTimeout(id);
  }, [historicoVivo]);

  // 3) Conexão MQTT (sempre ligada; os dados reais continuam chegando mesmo no modo demo)
  useEffect(() => {
    const client = mqtt.connect({
      ...MQTT_BROKER,
      clientId: `app_${Math.random().toString(16).slice(2, 10)}`,
      reconnectPeriod: 3000,
      connectTimeout: 10000,
    });
    clientRef.current = client;

    client.on('connect', () => {
      setStatus('conectado');
      setErro(null);
      setConectado(true);
    });
    client.on('reconnect', () => setStatus('reconectando'));
    client.on('offline', () => {
      setStatus('offline');
      setConectado(false);
    });
    client.on('error', (err) => {
      setStatus('erro');
      setErro(err.message);
    });
    client.on('message', (topicoMsg, payload) => {
      if (topicoMsg !== topicoRef.current) return;
      const dados = interpretarMensagem(payload.toString());
      if (!dados) return;
      const leitura: Leitura = { ...dados, recebidaEm: Date.now() };
      setHistoricoVivo((h) => [...h, leitura].slice(-MAX_HISTORICO));
      verificarAlerta('vivo', leitura.temperatura);
    });

    return () => {
      client.end(true);
      clientRef.current = null;
    };
  }, [verificarAlerta]);

  // 4) Assina o tópico (e troca a assinatura se o tópico mudar nos Ajustes)
  useEffect(() => {
    const client = clientRef.current;
    if (!client || !conectado || !carregado) return;
    const anterior = topicoRef.current;
    if (anterior !== topico) client.unsubscribe(anterior);
    topicoRef.current = topico;
    client.subscribe(topico, (err) => {
      if (err) setErro(`Falha ao assinar o tópico: ${err.message}`);
    });
  }, [topico, conectado, carregado]);

  // 5) Gerador do modo demonstração
  const ultimaDemo = useRef<Leitura | null>(null);
  useEffect(() => {
    if (fonte === 'ao-vivo') {
      // Ao sair do modo demo, apaga os dados falsos
      setHistoricoDemo([]);
      ultimaDemo.current = null;
      ultimoNivel.current.demo = null;
      return;
    }
    const alvo = ALVOS_DEMO[fonte];
    let temp = ultimaDemo.current?.temperatura ?? 22;
    let umid = ultimaDemo.current?.umidade ?? 50;

    const gerar = () => {
      // Anda ~15% em direção ao alvo, com um pouco de ruído
      temp += (alvo.temp - temp) * 0.15 + (Math.random() - 0.5) * 0.6;
      umid += (alvo.umid - umid) * 0.15 + (Math.random() - 0.5) * 2;
      const leitura: Leitura = {
        temperatura: Number(temp.toFixed(1)),
        umidade: Number(Math.min(100, Math.max(0, umid)).toFixed(1)),
        recebidaEm: Date.now(),
      };
      ultimaDemo.current = leitura;
      setHistoricoDemo((h) => [...h, leitura].slice(-MAX_HISTORICO));
      verificarAlerta('demo', leitura.temperatura);
    };
    gerar();
    const id = setInterval(gerar, INTERVALO_DEMO_MS);
    return () => clearInterval(id);
  }, [fonte, verificarAlerta]);

  const emDemonstracao = fonte !== 'ao-vivo';
  const historico = emDemonstracao ? historicoDemo : historicoVivo;
  const podeEnviar = conectado && !emDemonstracao;

  // 6) Envio de comandos ao ESP32 (tópico ".../comandos")
  const enviarComando = useCallback(
    (comando: Comando) => {
      const client = clientRef.current;
      if (!client || !client.connected || atual.current.fonte !== 'ao-vivo') return false;
      // As faixas vão com "retain": o broker guarda a última e entrega ao ESP32 quando ele ligar
      const retain = comando.acao === 'faixas';
      client.publish(topicoDeComandos(topico), JSON.stringify(comando), { qos: 1, retain });
      setComandosEnviados((c) => [{ comando, em: Date.now() }, ...c].slice(0, 10));
      if (comando.acao === 'faixas') setFaixasSincronizadasEm(Date.now());
      return true;
    },
    [topico],
  );

  // 7) Sempre que as faixas mudarem nos Ajustes, envia ao ESP32 (espera 800 ms o usuário parar de clicar)
  useEffect(() => {
    if (!podeEnviar || !carregado) return;
    const id = setTimeout(() => {
      enviarComando({ acao: 'faixas', idealMin: faixas.idealMin, idealMax: faixas.idealMax, critica: faixas.critica });
    }, 800);
    return () => clearTimeout(id);
  }, [faixas.idealMin, faixas.idealMax, faixas.critica, podeEnviar, carregado, enviarComando]);

  const limparHistorico = useCallback(() => {
    if (atual.current.fonte === 'ao-vivo') {
      setHistoricoVivo([]);
      AsyncStorage.removeItem(CHAVE_HISTORICO).catch(() => {});
    } else {
      setHistoricoDemo([]);
    }
  }, []);

  const valor = useMemo<ValorContexto>(
    () => ({
      status,
      erro,
      historico,
      ultima: historico.length ? historico[historico.length - 1] : null,
      emDemonstracao,
      limparHistorico,
      enviarComando,
      comandosEnviados,
      faixasSincronizadasEm,
      podeEnviar,
    }),
    [status, erro, historico, emDemonstracao, limparHistorico, enviarComando, comandosEnviados, faixasSincronizadasEm, podeEnviar],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSensor() {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error('useSensor precisa estar dentro de <SensorProvider>');
  return ctx;
}

/** Converte o texto recebido via MQTT. Ignora mensagens inválidas. */
function interpretarMensagem(texto: string): Omit<Leitura, 'recebidaEm'> | null {
  try {
    const dados = JSON.parse(texto);
    const temperatura = Number(dados.temperatura);
    const umidade = Number(dados.umidade);
    if (Number.isNaN(temperatura) || Number.isNaN(umidade)) return null;
    const alvo = dados.alvo === undefined || dados.alvo === null ? null : Number(dados.alvo);
    return { temperatura, umidade, simulado: dados.simulado === true, alvo };
  } catch {
    return null;
  }
}
