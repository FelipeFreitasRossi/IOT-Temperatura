import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { AJUSTES_PADRAO } from '../config/padroes';
import { Ajustes } from '../types';

const CHAVE = 'ajustes:v1';

interface ValorContexto {
  ajustes: Ajustes;
  carregado: boolean;
  atualizar: (parcial: Partial<Ajustes>) => void;
  restaurarPadrao: () => void;
}

const Contexto = createContext<ValorContexto | null>(null);

/** Guarda os ajustes do usuário e salva no celular (AsyncStorage). */
export function AjustesProvider({ children }: { children: ReactNode }) {
  const [ajustes, setAjustes] = useState<Ajustes>(AJUSTES_PADRAO);
  const [carregado, setCarregado] = useState(false);

  // Carrega os ajustes salvos ao abrir o app
  useEffect(() => {
    AsyncStorage.getItem(CHAVE)
      .then((texto) => {
        if (texto) {
          const salvo = JSON.parse(texto) as Partial<Ajustes>;
          setAjustes({
            ...AJUSTES_PADRAO,
            ...salvo,
            faixas: { ...AJUSTES_PADRAO.faixas, ...salvo.faixas },
            umidade: { ...AJUSTES_PADRAO.umidade, ...salvo.umidade },
          });
        }
      })
      .catch(() => {})
      .finally(() => setCarregado(true));
  }, []);

  // Salva sempre que mudar
  useEffect(() => {
    if (carregado) AsyncStorage.setItem(CHAVE, JSON.stringify(ajustes)).catch(() => {});
  }, [ajustes, carregado]);

  const atualizar = useCallback((parcial: Partial<Ajustes>) => {
    setAjustes((a) => ({ ...a, ...parcial }));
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
