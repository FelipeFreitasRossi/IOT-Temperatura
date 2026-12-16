import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

import { CIDADES_MUNDO } from '../data/cidadesMundo';
import { buscarClima, buscarClimaDeVarios, ClimaAtual, ClimaCompleto, identificarLocal, Local } from '../services/clima';

const CHAVE_LOCAL = 'clima:local:v1';
const CHAVE_FAVORITAS = 'clima:favoritas:v1';
const ATUALIZAR_A_CADA_MS = 10 * 60 * 1000; // o Open-Meteo atualiza o "tempo atual" a cada ~15 min

export type OrigemLocal = 'gps' | 'internet' | 'manual';

interface ValorContexto {
  /** Onde o usuário está (GPS, estimado pela internet ou escolhido à mão). */
  local: Local | null;
  origem: OrigemLocal | null;
  /** Clima completo (agora + 24h + 7 dias) do local do usuário. */
  climaAqui: ClimaCompleto | null;
  localizando: boolean;
  erro: string | null;
  /** Pede a localização (GPS; se negado, estima pela internet) e busca o clima. */
  localizar: () => Promise<void>;
  definirLocalManual: (local: Local) => void;

  favoritas: Local[];
  adicionarFavorita: (local: Local) => void;
  removerFavorita: (id: string) => void;
  ehFavorita: (id: string) => boolean;

  /** Tempo atual das cidades do mapa e das favoritas (chave = id do local). */
  climaMundo: Record<string, ClimaAtual>;
  carregandoMundo: boolean;
  atualizarMundo: () => Promise<void>;
}

const Contexto = createContext<ValorContexto | null>(null);

export function ClimaProvider({ children }: { children: ReactNode }) {
  const [local, setLocal] = useState<Local | null>(null);
  const [origem, setOrigem] = useState<OrigemLocal | null>(null);
  const [climaAqui, setClimaAqui] = useState<ClimaCompleto | null>(null);
  const [localizando, setLocalizando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [favoritas, setFavoritas] = useState<Local[]>([]);
  const [climaMundo, setClimaMundo] = useState<Record<string, ClimaAtual>>({});
  const [carregandoMundo, setCarregandoMundo] = useState(false);
  const carregado = useRef(false);

  // Recupera o último local e as favoritas
  useEffect(() => {
    (async () => {
      try {
        const [l, f] = await Promise.all([AsyncStorage.getItem(CHAVE_LOCAL), AsyncStorage.getItem(CHAVE_FAVORITAS)]);
        if (l) {
          const salvo = JSON.parse(l);
          setLocal(salvo.local);
          setOrigem(salvo.origem);
        }
        if (f) setFavoritas(JSON.parse(f));
      } catch {
        // ignora dados corrompidos
      } finally {
        carregado.current = true;
      }
    })();
  }, []);

  useEffect(() => {
    if (carregado.current) AsyncStorage.setItem(CHAVE_FAVORITAS, JSON.stringify(favoritas)).catch(() => {});
  }, [favoritas]);

  const salvarLocal = useCallback((l: Local, o: OrigemLocal) => {
    setLocal(l);
    setOrigem(o);
    AsyncStorage.setItem(CHAVE_LOCAL, JSON.stringify({ local: l, origem: o })).catch(() => {});
  }, []);

  const localizar = useCallback(async () => {
    setLocalizando(true);
    setErro(null);
    try {
      let coords: { latitude: number; longitude: number } | undefined;
      try {
        const permissao = await Location.requestForegroundPermissionsAsync();
        if (permissao.granted) {
          const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        }
      } catch {
        // GPS indisponível: segue sem coordenadas
      }
      // Com coordenadas → nome exato do lugar; sem → estimado pela internet
      const l = await identificarLocal(coords);
      salvarLocal(l, coords ? 'gps' : 'internet');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setLocalizando(false);
    }
  }, [salvarLocal]);

  const definirLocalManual = useCallback((l: Local) => salvarLocal({ ...l, id: 'aqui' }, 'manual'), [salvarLocal]);

  // Busca o clima do local (e de novo a cada 10 min)
  useEffect(() => {
    if (!local) return;
    let cancelado = false;
    const carregar = async () => {
      try {
        const c = await buscarClima(local.latitude, local.longitude);
        if (!cancelado) {
          setClimaAqui(c);
          setErro(null);
        }
      } catch (e) {
        if (!cancelado) setErro((e as Error).message);
      }
    };
    carregar();
    const id = setInterval(carregar, ATUALIZAR_A_CADA_MS);
    return () => {
      cancelado = true;
      clearInterval(id);
    };
  }, [local]);

  const atualizarMundo = useCallback(async () => {
    setCarregandoMundo(true);
    try {
      const lugares = [...CIDADES_MUNDO, ...favoritas.filter((f) => !CIDADES_MUNDO.some((c) => c.id === f.id))];
      const climas = await buscarClimaDeVarios(lugares);
      const mapa: Record<string, ClimaAtual> = {};
      lugares.forEach((l, i) => {
        if (climas[i]) mapa[l.id] = climas[i];
      });
      setClimaMundo(mapa);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregandoMundo(false);
    }
  }, [favoritas]);

  const adicionarFavorita = useCallback((l: Local) => {
    setFavoritas((f) => (f.some((x) => x.id === l.id) ? f : [...f, l]));
  }, []);
  const removerFavorita = useCallback((id: string) => setFavoritas((f) => f.filter((x) => x.id !== id)), []);
  const ehFavorita = useCallback((id: string) => favoritas.some((f) => f.id === id), [favoritas]);

  const valor = useMemo<ValorContexto>(
    () => ({
      local,
      origem,
      climaAqui,
      localizando,
      erro,
      localizar,
      definirLocalManual,
      favoritas,
      adicionarFavorita,
      removerFavorita,
      ehFavorita,
      climaMundo,
      carregandoMundo,
      atualizarMundo,
    }),
    [
      local,
      origem,
      climaAqui,
      localizando,
      erro,
      localizar,
      definirLocalManual,
      favoritas,
      adicionarFavorita,
      removerFavorita,
      ehFavorita,
      climaMundo,
      carregandoMundo,
      atualizarMundo,
    ],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useClima() {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error('useClima precisa estar dentro de <ClimaProvider>');
  return ctx;
}
