import { useEffect, useState } from 'react';

/** Relógio que se atualiza sozinho (padrão: a cada segundo, para textos como "atualizado há 5s"). */
export function useAgora(intervaloMs = 1000) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), intervaloMs);
    return () => clearInterval(id);
  }, [intervaloMs]);
  return agora;
}
