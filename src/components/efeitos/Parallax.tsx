import { createContext, ReactNode, useContext } from 'react';
import { Animated } from 'react-native';

/** Compartilha a posição do scroll da tela com os componentes de dentro. */
export const ScrollYContext = createContext<Animated.Value | null>(null);

/**
 * Conteúdo que se move mais devagar que o scroll e some aos poucos
 * (dá sensação de profundidade). Use no cartão principal do topo.
 */
export function Parallax({ children, distancia = 320 }: { children: ReactNode; distancia?: number }) {
  const scrollY = useContext(ScrollYContext);
  if (!scrollY) return <>{children}</>;

  const translateY = scrollY.interpolate({
    inputRange: [-100, 0, distancia],
    outputRange: [-30, 0, distancia * 0.35],
    extrapolate: 'clamp',
  });
  const scale = scrollY.interpolate({ inputRange: [-150, 0, distancia], outputRange: [1.06, 1, 0.92], extrapolate: 'clamp' });
  const opacity = scrollY.interpolate({ inputRange: [0, distancia], outputRange: [1, 0.25], extrapolate: 'clamp' });

  return <Animated.View style={{ transform: [{ translateY }, { scale }], opacity }}>{children}</Animated.View>;
}
