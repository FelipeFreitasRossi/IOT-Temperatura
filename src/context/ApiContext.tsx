import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

import { useAjustes } from './AjustesContext';

const CHAVE_SESSAO = 'api:sessao:v1';

export type Periodo = '1h' | '24h' | '7d';

export interface Usuario {
  id: number;
  nome: string;
  email: string;
}

export interface PontoHistorico {
  em: number;
  temperatura: number;
  umidade: number;
  tempMin: number;
  tempMax: number;
}

export interface RespostaLeituras {
  pontos: PontoHistorico[];
  resumo: { total: number; tempMin: number | null; tempMax: number | null; tempMedia: number | null };
}

type EstadoPush = 'desativado' | 'registrado' | 'sem-suporte' | 'negado' | 'erro';

interface ValorContexto {
  /** true quando há um endereço de backend configurado em Ajustes. */
  configurado: boolean;
  usuario: Usuario | null;
  carregado: boolean;
  push: { estado: EstadoPush; mensagem: string };
  entrar: (email: string, senha: string) => Promise<void>;
  registrar: (nome: string, email: string, senha: string) => Promise<void>;
  sair: () => void;
  testarServidor: (url?: string) => Promise<{ ok: boolean; mensagem: string }>;
  buscarLeituras: (topico: string, periodo: Periodo) => Promise<RespostaLeituras>;
  urlCsv: (topico: string, periodo: Periodo) => string | null;
}

const Contexto = createContext<ValorContexto | null>(null);

/**
 * Conversa com o backend (pasta /backend): login, histórico longo, CSV e notificações push.
 * Tudo é opcional: sem servidor configurado, o app funciona só com o MQTT.
 */
export function ApiProvider({ children }: { children: ReactNode }) {
  const { ajustes } = useAjustes();
  const base = ajustes.servidorUrl.trim().replace(/\/+$/, '');
  const configurado = base.length > 0;

  const [token, setToken] = useState<string | null>(null);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregado, setCarregado] = useState(false);
  const [push, setPush] = useState<{ estado: EstadoPush; mensagem: string }>({ estado: 'desativado', mensagem: '' });

  // Recupera a sessão salva
  useEffect(() => {
    AsyncStorage.getItem(CHAVE_SESSAO)
      .then((t) => {
        if (t) {
          const s = JSON.parse(t);
          setToken(s.token);
          setUsuario(s.usuario);
        }
      })
      .catch(() => {})
      .finally(() => setCarregado(true));
  }, []);

  const chamar = useCallback(
    async <T,>(caminho: string, opcoes: RequestInit = {}, comToken = true): Promise<T> => {
      if (!configurado) throw new Error('Configure o endereço do servidor em Ajustes.');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (comToken && token) headers.Authorization = `Bearer ${token}`;
      let resp: Response;
      try {
        resp = await fetch(`${base}${caminho}`, { ...opcoes, headers: { ...headers, ...(opcoes.headers as object) } });
      } catch {
        throw new Error('Não foi possível falar com o servidor. Ele está ligado e no mesmo Wi-Fi?');
      }
      const corpo = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(corpo.erro ?? `Erro ${resp.status}`);
      return corpo as T;
    },
    [base, configurado, token],
  );

  const salvarSessao = useCallback((t: string, u: Usuario) => {
    setToken(t);
    setUsuario(u);
    AsyncStorage.setItem(CHAVE_SESSAO, JSON.stringify({ token: t, usuario: u })).catch(() => {});
  }, []);

  const entrar = useCallback(
    async (email: string, senha: string) => {
      const r = await chamar<{ token: string; usuario: Usuario }>(
        '/api/auth/entrar',
        { method: 'POST', body: JSON.stringify({ email, senha }) },
        false,
      );
      salvarSessao(r.token, r.usuario);
    },
    [chamar, salvarSessao],
  );

  const registrar = useCallback(
    async (nome: string, email: string, senha: string) => {
      const r = await chamar<{ token: string; usuario: Usuario }>(
        '/api/auth/registrar',
        { method: 'POST', body: JSON.stringify({ nome, email, senha }) },
        false,
      );
      salvarSessao(r.token, r.usuario);
    },
    [chamar, salvarSessao],
  );

  const sair = useCallback(() => {
    setToken(null);
    setUsuario(null);
    setPush({ estado: 'desativado', mensagem: '' });
    AsyncStorage.removeItem(CHAVE_SESSAO).catch(() => {});
  }, []);

  const testarServidor = useCallback(
    async (url?: string) => {
      const alvo = (url ?? base).trim().replace(/\/+$/, '');
      if (!alvo) return { ok: false, mensagem: 'Informe o endereço do servidor.' };
      try {
        const resp = await fetch(`${alvo}/api/saude`).catch(() => {
          throw new Error('Não foi possível falar com o servidor. Ele está ligado e no mesmo Wi-Fi?');
        });
        if (!resp.ok) throw new Error(`Erro ${resp.status}`);
        const r = (await resp.json()) as { ok: boolean; mqtt: boolean; leituras: number };
        return {
          ok: r.ok,
          mensagem: `Servidor online · MQTT ${r.mqtt ? 'conectado' : 'desconectado'} · ${r.leituras} leituras salvas`,
        };
      } catch (e) {
        return { ok: false, mensagem: (e as Error).message };
      }
    },
    [base],
  );

  const buscarLeituras = useCallback(
    (topico: string, periodo: Periodo) =>
      chamar<RespostaLeituras>(`/api/leituras?topico=${encodeURIComponent(topico)}&periodo=${periodo}`),
    [chamar],
  );

  const urlCsv = useCallback(
    (topico: string, periodo: Periodo) =>
      configurado && token
        ? `${base}/api/exportar.csv?topico=${encodeURIComponent(topico)}&periodo=${periodo}&token=${encodeURIComponent(token)}`
        : null,
    [base, configurado, token],
  );

  // Depois do login, registra o celular para receber notificações push
  useEffect(() => {
    if (!token || !configurado) return;
    let cancelado = false;
    (async () => {
      const r = await registrarPush();
      if (cancelado) return;
      if (r.token) {
        try {
          await chamar('/api/push/registrar', { method: 'POST', body: JSON.stringify({ token: r.token }) });
          setPush({ estado: 'registrado', mensagem: 'Você vai receber alertas mesmo com o app fechado.' });
        } catch (e) {
          setPush({ estado: 'erro', mensagem: (e as Error).message });
        }
      } else {
        setPush({ estado: r.estado, mensagem: r.mensagem });
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [token, configurado, chamar]);

  const valor = useMemo<ValorContexto>(
    () => ({
      configurado,
      usuario: configurado ? usuario : null,
      carregado,
      push,
      entrar,
      registrar,
      sair,
      testarServidor,
      buscarLeituras,
      urlCsv,
    }),
    [configurado, usuario, carregado, push, entrar, registrar, sair, testarServidor, buscarLeituras, urlCsv],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useApi() {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error('useApi precisa estar dentro de <ApiProvider>');
  return ctx;
}

/**
 * Pede permissão e pega o "Expo push token" do celular.
 * Só funciona num APK/IPA gerado pelo EAS Build (o Expo Go não recebe push desde o SDK 53).
 */
async function registrarPush(): Promise<{ token?: string; estado: EstadoPush; mensagem: string }> {
  if (Platform.OS === 'web') {
    return { estado: 'sem-suporte', mensagem: 'Notificações push não funcionam na versão web.' };
  }
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return { estado: 'sem-suporte', mensagem: 'No Expo Go não há push. Gere o APK com "npm run apk" para ativar.' };
  }
  if (!Device.isDevice) {
    return { estado: 'sem-suporte', mensagem: 'Push só funciona em celular de verdade (não no emulador).' };
  }
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    return { estado: 'sem-suporte', mensagem: 'Falta o projectId do EAS. Rode "npx eas init" uma vez.' };
  }
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('alertas', {
        name: 'Alertas de temperatura',
        importance: AndroidImportance.HIGH,
        vibrationPattern: [0, 400, 200, 400],
      });
    }
    const atual = await Notifications.getPermissionsAsync();
    const final = atual.granted ? atual : await Notifications.requestPermissionsAsync();
    if (!final.granted) return { estado: 'negado', mensagem: 'Permissão de notificação negada nas configurações.' };
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { token: data, estado: 'registrado', mensagem: '' };
  } catch (e) {
    return { estado: 'erro', mensagem: (e as Error).message };
  }
}
