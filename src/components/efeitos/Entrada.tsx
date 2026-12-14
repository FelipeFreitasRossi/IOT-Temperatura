import { ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

/** Faz o conteúdo surgir de baixo para cima, com um atraso por posição (efeito "cascata"). */
export function Entrada({ indice, children }: { indice: number; children: ReactNode }) {
  const progresso = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progresso, {
      toValue: 1,
      duration: 480,
      delay: Math.min(indice, 10) * 70,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [indice, progresso]);

  return (
    <Animated.View
      style={{
        opacity: progresso,
        transform: [
          { translateY: progresso.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) },
          { scale: progresso.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}
