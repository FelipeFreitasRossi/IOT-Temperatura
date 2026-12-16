import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { connect, MqttClient } from 'mqtt';

import { MAX_HISTORICO, topicoDeComandos, topicoDeStatus } from '../config/padroes';
import { Comando, ComandoEnviado, Comodo, Fonte, Leitura, NivelTemperatura, StatusConexao, StatusEsp32 } from '../types';
import { nivelDaTemperatura } from '../utils/classificacao';
import { interpretarLeitura, interpretarStatus } from '../utils/mensagens';
import { useAjustes, useComodoAtivo, useFaixasAtivas } from './AjustesContext';

const chaveHistorico = (comodoId: string) => `historico:v2:${comodoId}`;
const CHAVE_HISTORICO_ANTIGA = 'historico:v1';

/** Para onde cada cenário de demonstração "puxa" a temperatura e a umidade. */
const ALVOS_DEMO: Record<Exclude<Fonte, 'ao-vivo'>, { temp: number; umid: number }> = {
  'demo-normal': { temp: 22, umid: 50 },
  'demo-calor': { temp: 35, umid: 32 },
  'demo-frio': { temp: 13, umid: 72 },
};
const INTERVALO_DEMO_MS = 1200;
const SEM_LEITURAS: Leitura[] = [];

export interface ResumoComodo {
  comodo: Comodo;
  ultima: Leitura | null;
  esp32: StatusEsp32 | null;
}

interface ValorContexto {
  /** Cômodo selecionado. Os campos abaixo se referem a ele. */
  comodo: Comodo;
  status: StatusConexao;
  erro: string | null;
  /** Leituras da fonte que está selecionada (ao vivo ou demonstração). */
  historico: Leitura[];
  ultima: Leitura | null;
  emDemonstracao: boolean;
  limparHistorico: () => void;
  /** Envia um comando ao ESP32 do cômodo. Devolve false se não estiver conectado ou em demonstração. */
  enviarComando: (comando: Comando, comodoId?: string) => boolean;
  comandosEnviados: ComandoEnviado[];
  faixasSincronizadasEm: number | null;
  podeEnviar: boolean;
  /** Último status publicado pelo ESP32 (online/offline, modo, ventilador, confirmações). */
  esp32: StatusEsp32 | null;
  /** Quando chegou a última leitura REAL do ESP32 (mesmo no modo demo). */
  ultimaLeituraEsp32Em: number | null;
  /** Situação de todos os cômodos (para o seletor no topo do Painel). */
  resumoComodos: ResumoComodo[];
}

const Contexto = createContext<ValorContexto | null>(null);

/**
 * Centro dos dados do app:
 * - conecta ao broker MQTT (público ou privado com senha) e assina os tópicos de TODOS os cômodos
 * - guarda o histórico real de cada cômodo no celular
 * - gera dados falsos no modo demonstração
 * - vibra quando algum cômodo entra no nível crítico
 * - envia comandos ao ESP32 (simular, faixas, ventilador, termostato) e recebe as confirmações
 */
export function SensorProvider({ children }: { children: ReactNode }) {
  const { ajustes, carregado } = useAjustes();
  const comodo = useComodoAtivo();
  const { faixas } = useFaixasAtivas();
  const { fonte, vibrar, broker, comodos } = ajustes;

  const [status, setStatus] = useState<StatusConexao>('conectando');
  const [erro, setErro] = useState<string | null>(null);
  const [conectado, setConectado] = useState(false);
  const [vivo, setVivo] = useState<Record<string, Leitura[]>>({});
  const [demo, setDemo] = useState<Leitura[]>([]);
  const [esp32Por, setEsp32Por] = useState<Record<string, StatusEsp32>>({});
  const [ultimaLeituraEm, setUltimaLeituraEm] = useState<Record<string, number>>({});
  const [comandosEnviados, setComandosEnviados] = useState<ComandoEnviado[]>([]);
  const [faixasSincronizadasEm, setFaixasSincronizadasEm] = useState<number | null>(null);

  const clientRef = useRef<MqttClient | null>(null);
  /** tópico → { cômodo, tipo } para saber de quem é cada mensagem */
  const mapaTopicos = useRef(new Map<string, { comodoId: string; tipo: 'dados' | 'status' }>());
  const assinados = useRef(new Set<string>());
  const historicosCarregados = useRef(new Set<string>());

  // Valores atuais para usar dentro dos callbacks do MQTT sem recriá-los
  const atual = useRef({ fonte, faixas, vibrar, comodoId: comodo.id });
  useEffect(() => {
    atual.current = { fonte, faixas, vibrar, comodoId: comodo.id };
  }, [fonte, faixas, vibrar, comodo.id]);
  const ultimoNivel = useRef<Record<string, NivelTemperatura | null>>({});

  /** Vibra quando uma fonte entra no crítico (qualquer cômodo real, ou a demonstração na tela). */
  const verificarAlerta = useCallback((chave: string, temperatura: number) => {
    const nivel = nivelDaTemperatura(temperatura, atual.current.faixas);
    const anterior = ultimoNivel.current[chave] ?? null;
    ultimoNivel.current[chave] = nivel;
    const ehDemo = chave === 'demo';
    if (ehDemo && atual.current.fonte === 'ao-vivo') return;
    if (nivel === 'critico' && anterior !== 'critico' && atual.current.vibrar) {
      Vibration.vibrate([0, 400, 200, 400]);
    }
  }, []);

  // 1) Carrega o histórico salvo de cada cômodo
  const idsComodos = comodos.map((c) => c.id).join('|');
  useEffect(() => {
    if (!carregado) return;
    comodos.forEach(async (c, indice) => {
      if (historicosCarregados.current.has(c.id)) return;
      try {
        let texto = await AsyncStorage.getItem(chaveHistorico(c.id));
        if (!texto && indice === 0) texto = await AsyncStorage.getItem(CHAVE_HISTORICO_ANTIGA); // versão antiga
        if (texto) {
          const salvo = JSON.parse(texto) as Leitura[];
          setVivo((v) => ({ ...v, [c.id]: [...salvo, ...(v[c.id] ?? [])].slice(-MAX_HISTORICO) }));
        }
      } catch {
        // ignora histórico corrompido
      } finally {
        historicosCarregados.current.add(c.id);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carregado, idsComodos]);

  // 2) Salva os históricos (espera 2 s para não gravar a cada leitura)
  useEffect(() => {
    const id = setTimeout(() => {
      Object.entries(vivo).forEach(([comodoId, lista]) => {
        if (historicosCarregados.current.has(comodoId)) {
          AsyncStorage.setItem(chaveHistorico(comodoId), JSON.stringify(lista)).catch(() => {});
        }
      });
    }, 2000);
    return () => clearTimeout(id);
  }, [vivo]);

  // 3) Conexão MQTT — refeita se o broker mudar nos Ajustes
  const chaveBroker = JSON.stringify(broker);
  useEffect(() => {
    if (!carregado) return;
    // Reinicia o estado da conexão ao (re)conectar num broker novo
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus('conectando');
    setConectado(false);
    assinados.current.clear();

    const client = connect({
      protocol: broker.tls ? 'wss' : 'ws',
      hostname: broker.host,
      port: broker.porta,
      path: broker.caminho,
      username: broker.usuario || undefined,
      password: broker.senha || undefined,
      clientId: `app_${Math.random().toString(16).slice(2, 10)}`,
      reconnectPeriod: 3000,
      connectTimeout: 10000,
    });
    clientRef.current = client;

    client.on('connect', () => {
      setStatus('conectado');
      setErro(null);
      assinados.current.clear();
      setConectado(true);
    });
    client.on('reconnect', () => setStatus('reconectando'));
    client.on('offline', () => {
      setStatus('offline');
      setConectado(false);
    });
    client.on('error', (err) => {
      setStatus('erro');
      setErro(err.message.includes('Not authorized') ? 'Usuário ou senha do broker incorretos' : err.message);
    });
    client.on('message', (topico, payload) => {
      const destino = mapaTopicos.current.get(topico);
      if (!destino) return;
      const texto = payload.toString();

      if (destino.tipo === 'status') {
        const st = interpretarStatus(texto);
        if (!st) return;
        setEsp32Por((m) => ({ ...m, [destino.comodoId]: st }));
        if (st.ackId) {
          setComandosEnviados((lista) =>
            lista.map((c) => (c.id === st.ackId && c.confirmadoEm === null ? { ...c, confirmadoEm: st.recebidoEm } : c)),
          );
        }
        return;
      }

      const dados = interpretarLeitura(texto);
      if (!dados) return;
      const leitura: Leitura = { ...dados, recebidaEm: Date.now() };
      setUltimaLeituraEm((m) => ({ ...m, [destino.comodoId]: leitura.recebidaEm }));
      setVivo((v) => ({ ...v, [destino.comodoId]: [...(v[destino.comodoId] ?? []), leitura].slice(-MAX_HISTORICO) }));
      verificarAlerta(`vivo:${destino.comodoId}`, leitura.temperatura);
    });

    return () => {
      client.end(true);
      clientRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveBroker, carregado, verificarAlerta]);

  // 4) Assina os tópicos de dados e status de todos os cômodos
  const chaveTopicos = comodos.map((c) => `${c.id}=${c.topico}`).join('|');
  useEffect(() => {
    const client = clientRef.current;
    if (!client || !conectado) return;

    const mapa = new Map<string, { comodoId: string; tipo: 'dados' | 'status' }>();
    comodos.forEach((c) => {
      mapa.set(c.topico, { comodoId: c.id, tipo: 'dados' });
      mapa.set(topicoDeStatus(c.topico), { comodoId: c.id, tipo: 'status' });
    });
    mapaTopicos.current = mapa;

    const desejados = new Set(mapa.keys());
    const remover = [...assinados.current].filter((t) => !desejados.has(t));
    const novos = [...desejados].filter((t) => !assinados.current.has(t));
    if (remover.length) client.unsubscribe(remover);
    if (novos.length) {
      client.subscribe(novos, (err) => {
        if (err) setErro(`Falha ao assinar os tópicos: ${err.message}`);
      });
    }
    assinados.current = desejados;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conectado, chaveTopicos]);

  // 5) Gerador do modo demonstração (para o cômodo selecionado)
  const ultimaDemo = useRef<Leitura | null>(null);
  useEffect(() => {
    if (fonte === 'ao-vivo') {
      // Saiu do modo demonstração: apaga os dados falsos
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDemo([]);
      ultimaDemo.current = null;
      ultimoNivel.current.demo = null;
      return;
    }
    const alvo = ALVOS_DEMO[fonte];
    let temp = ultimaDemo.current?.temperatura ?? 22;
    let umid = ultimaDemo.current?.umidade ?? 50;

    const gerar = () => {
      temp += (alvo.temp - temp) * 0.15 + (Math.random() - 0.5) * 0.6;
      umid += (alvo.umid - umid) * 0.15 + (Math.random() - 0.5) * 2;
      const leitura: Leitura = {
        temperatura: Number(temp.toFixed(1)),
        umidade: Number(Math.min(100, Math.max(0, umid)).toFixed(1)),
        recebidaEm: Date.now(),
      };
      ultimaDemo.current = leitura;
      setDemo((h) => [...h, leitura].slice(-MAX_HISTORICO));
      verificarAlerta('demo', leitura.temperatura);
    };
    gerar();
    const id = setInterval(gerar, INTERVALO_DEMO_MS);
    return () => clearInterval(id);
  }, [fonte, verificarAlerta]);

  const emDemonstracao = fonte !== 'ao-vivo';
  const podeEnviar = conectado && !emDemonstracao;

  // 6) Envio de comandos (tópico ".../comandos" do cômodo)
  const enviarComando = useCallback(
    (comando: Comando, comodoId?: string) => {
      const client = clientRef.current;
      if (!client || !client.connected || atual.current.fonte !== 'ao-vivo') return false;
      const alvo = comodos.find((c) => c.id === (comodoId ?? atual.current.comodoId));
      if (!alvo) return false;
      // Cada comando leva um "id"; o ESP32 devolve esse id no tópico de status para confirmar
      const id = Math.floor(Math.random() * 1_000_000_000) + 1;
      // Faixas e termostato vão com "retain": o broker entrega ao ESP32 quando ele ligar
      const retain = comando.acao === 'faixas' || comando.acao === 'termostato';
      client.publish(topicoDeComandos(alvo.topico), JSON.stringify({ ...comando, id }), { qos: 1, retain });
      setComandosEnviados((c) => [{ id, comodoId: alvo.id, comando, em: Date.now(), confirmadoEm: null }, ...c].slice(0, 30));
      if (comando.acao === 'faixas') setFaixasSincronizadasEm(Date.now());
      return true;
    },
    [comodos],
  );

  // 7) Quando as faixas vigentes mudam (Ajustes ou agendamento), envia a todos os ESP32
  useEffect(() => {
    if (!podeEnviar) return;
    const id = setTimeout(() => {
      comodos.forEach((c) =>
        enviarComando({ acao: 'faixas', idealMin: faixas.idealMin, idealMax: faixas.idealMax, critica: faixas.critica }, c.id),
      );
    }, 800);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faixas.idealMin, faixas.idealMax, faixas.critica, podeEnviar, chaveTopicos]);

  const historico = useMemo(
    () => (emDemonstracao ? demo : (vivo[comodo.id] ?? SEM_LEITURAS)),
    [emDemonstracao, demo, vivo, comodo.id],
  );

  const limparHistorico = useCallback(() => {
    if (atual.current.fonte === 'ao-vivo') {
      const id = atual.current.comodoId;
      setVivo((v) => ({ ...v, [id]: [] }));
      AsyncStorage.removeItem(chaveHistorico(id)).catch(() => {});
    } else {
      setDemo([]);
    }
  }, []);

  const resumoComodos = useMemo<ResumoComodo[]>(
    () =>
      comodos.map((c) => {
        const lista = vivo[c.id] ?? [];
        return { comodo: c, ultima: lista.length ? lista[lista.length - 1] : null, esp32: esp32Por[c.id] ?? null };
      }),
    [comodos, vivo, esp32Por],
  );

  const valor = useMemo<ValorContexto>(
    () => ({
      comodo,
      status,
      erro,
      historico,
      ultima: historico.length ? historico[historico.length - 1] : null,
      emDemonstracao,
      limparHistorico,
      enviarComando,
      comandosEnviados: comandosEnviados.filter((c) => c.comodoId === comodo.id),
      faixasSincronizadasEm,
      podeEnviar,
      esp32: esp32Por[comodo.id] ?? null,
      ultimaLeituraEsp32Em: ultimaLeituraEm[comodo.id] ?? null,
      resumoComodos,
    }),
    [
      comodo,
      status,
      erro,
      historico,
      emDemonstracao,
      limparHistorico,
      enviarComando,
      comandosEnviados,
      faixasSincronizadasEm,
      podeEnviar,
      esp32Por,
      ultimaLeituraEm,
      resumoComodos,
    ],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSensor() {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error('useSensor precisa estar dentro de <SensorProvider>');
  return ctx;
}
