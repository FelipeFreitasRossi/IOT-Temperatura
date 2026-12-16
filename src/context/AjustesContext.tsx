import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { AJUSTES_PADRAO, BROKER_PADRAO } from '../config/padroes';
import { useAgora } from '../hooks/useAgora';
import { Agendamento, Ajustes, Comodo, FaixasTemperatura } from '../types';
import { faixasVigentes } from '../utils/agendamentos';

const CHAVE = 'ajustes:v2';
const CHAVE_ANTIGA = 'ajustes:v1';

interface ValorContexto {
  ajustes: Ajustes;
  carregado: boolean;
  atualizar: (parcial: Partial<Ajustes>) => void;
  restaurarPadrao: () => void;
}

const Contexto = createContext<ValorContexto | null>(null);

/** Junta o que foi salvo com os padrões (para versões antigas do app que não tinham algum campo). */
function completar(salvo: Partial<Ajustes>): Ajustes {
  const comodos = salvo.comodos?.length ? salvo.comodos : AJUSTES_PADRAO.comodos;
  return {
    ...AJUSTES_PADRAO,
    ...salvo,
    comodos,
    comodoAtivo: comodos.some((c) => c.id === salvo.comodoAtivo) ? salvo.comodoAtivo! : comodos[0].id,
    faixas: { ...AJUSTES_PADRAO.faixas, ...salvo.faixas },
    umidade: { ...AJUSTES_PADRAO.umidade, ...salvo.umidade },
    broker: { ...BROKER_PADRAO, ...salvo.broker },
    agendamentos: salvo.agendamentos ?? AJUSTES_PADRAO.agendamentos,
  };
}

/** Converte os ajustes da versão anterior (um só cômodo) para a nova. */
function migrarV1(antigo: Record<string, unknown>): Partial<Ajustes> {
  const topico = typeof antigo.topico === 'string' ? antigo.topico : AJUSTES_PADRAO.comodos[0].topico;
  const nome = typeof antigo.nomeAmbiente === 'string' ? antigo.nomeAmbiente : 'Sala';
  return {
    comodos: [{ id: 'sala', nome, topico }],
    comodoAtivo: 'sala',
    faixas: antigo.faixas as FaixasTemperatura,
    umidade: antigo.umidade as Ajustes['umidade'],
    vibrar: antigo.vibrar as boolean,
    fonte: antigo.fonte as Ajustes['fonte'],
  };
}

/** Guarda os ajustes do usuário e salva no celular (AsyncStorage). */
export function AjustesProvider({ children }: { children: ReactNode }) {
  const [ajustes, setAjustes] = useState<Ajustes>(AJUSTES_PADRAO);
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const texto = await AsyncStorage.getItem(CHAVE);
        if (texto) {
          setAjustes(completar(JSON.parse(texto)));
        } else {
          const antigo = await AsyncStorage.getItem(CHAVE_ANTIGA);
          if (antigo) setAjustes(completar(migrarV1(JSON.parse(antigo))));
        }
      } catch {
        // ajustes corrompidos: fica com os padrões
      } finally {
        setCarregado(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (carregado) AsyncStorage.setItem(CHAVE, JSON.stringify(ajustes)).catch(() => {});
  }, [ajustes, carregado]);

  const atualizar = useCallback((parcial: Partial<Ajustes>) => {
    setAjustes((a) => completar({ ...a, ...parcial }));
  }, []);

  const restaurarPadrao = useCallback(() => setAjustes(AJUSTES_PADRAO), []);

  const valor = useMemo(
    () => ({ ajustes, carregado, atualizar, restaurarPadrao }),
    [ajustes, carregado, atualizar, restaurarPadrao],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useAjustes() {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error('useAjustes precisa estar dentro de <AjustesProvider>');
  return ctx;
}

/** O cômodo que está selecionado no app. */
export function useComodoAtivo(): Comodo {
  const { ajustes } = useAjustes();
  return ajustes.comodos.find((c) => c.id === ajustes.comodoAtivo) ?? ajustes.comodos[0];
}

/**
 * Faixas de temperatura que valem AGORA: as normais ou as de um agendamento
 * (ex.: à noite, ideal 19–23 °C). Atualiza sozinho quando o horário muda.
 */
export function useFaixasAtivas(): { faixas: FaixasTemperatura; agendamento: Agendamento | null } {
  const { ajustes } = useAjustes();
  const agora = useAgora(30000);
  const minuto = Math.floor(agora / 60000);
  return useMemo(
    () => faixasVigentes(ajustes.faixas, ajustes.agendamentos, new Date(minuto * 60000)),
    [ajustes.faixas, ajustes.agendamentos, minuto],
  );
}
