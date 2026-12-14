import { useEffect, useState } from 'react';

/** Relógio que atualiza a cada segundo (para textos como "atualizado há 5s"). */
export function useAgora() {
  const [agora, setAgora] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return agora;
}
