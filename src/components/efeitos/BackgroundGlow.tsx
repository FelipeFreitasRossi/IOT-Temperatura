import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { cores } from '../../theme';

interface Props {
  /** Cor principal do brilho (muda conforme a faixa da temperatura). */
  cor: string;
  /** Posição do scroll, para o efeito parallax (o fundo anda mais devagar que o conteúdo). */
  scrollY: Animated.Value;
}

/**
 * Fundo animado: duas "manchas" de luz que flutuam devagar + uma grade de pontinhos.
 * A mancha principal assume a cor do estado (verde, amarelo, vermelho…).
 */
export function BackgroundGlow({ cor, scrollY }: Props) {
  const { width, height } = useWindowDimensions();
  const [flutuar] = useState(() => new Animated.Value(0));
  const [aparecer] = useState(() => new Animated.Value(0));

  // Movimento contínuo, ida e volta, em 9 segundos
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(flutuar, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(flutuar, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [flutuar]);

  // Quando a cor muda (ex.: ideal → crítico), o brilho reaparece suavemente
  useEffect(() => {
    aparecer.setValue(0.2);
    Animated.timing(aparecer, { toValue: 1, duration: 900, useNativeDriver: true }).start();
  }, [cor, aparecer]);

  const parallax = scrollY.interpolate({ inputRange: [0, 1000], outputRange: [0, -300], extrapolate: 'clamp' });
  const parallaxLento = scrollY.interpolate({ inputRange: [0, 1000], outputRange: [0, -120], extrapolate: 'clamp' });

  const tamanho1 = Math.max(width, 420) * 1.3;
  const tamanho2 = Math.max(width, 420) * 1.1;

  const mancha1 = {
    transform: [
      { translateX: flutuar.interpolate({ inputRange: [0, 1], outputRange: [-40, 40] }) },
      { translateY: Animated.add(flutuar.interpolate({ inputRange: [0, 1], outputRange: [-20, 30] }), parallax) },
      { scale: flutuar.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
    ],
    opacity: aparecer,
  };
  const mancha2 = {
    transform: [
      { translateX: flutuar.interpolate({ inputRange: [0, 1], outputRange: [30, -50] }) },
      { translateY: Animated.add(flutuar.interpolate({ inputRange: [0, 1], outputRange: [20, -30] }), parallaxLento) },
    ],
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Mancha principal (cor do estado) no topo */}
      <Animated.View style={[styles.mancha, { top: -tamanho1 * 0.55, left: width / 2 - tamanho1 / 2 }, mancha1]}>
        <Mancha tamanho={tamanho1} cor={cor} id="m1" intensidade={0.42} />
      </Animated.View>

      {/* Mancha secundária (azul/roxa) mais abaixo */}
      <Animated.View style={[styles.mancha, { top: height * 0.45, left: -tamanho2 * 0.55 }, mancha2]}>
        <Mancha tamanho={tamanho2} cor={cores.destaque} id="m2" intensidade={0.18} />
      </Animated.View>

      {/* Grade de pontinhos bem sutil */}
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: parallaxLento }] }]}>
        <Svg width={width} height={height + 200}>
          <Defs>
            <Pattern id="pontos" x="0" y="0" width="22" height="22" patternUnits="userSpaceOnUse">
              <Circle cx="1.5" cy="1.5" r="1" fill="#ffffff" fillOpacity={0.045} />
            </Pattern>
          </Defs>
          <Rect x="0" y="0" width={width} height={height + 200} fill="url(#pontos)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

function Mancha({ tamanho, cor, id, intensidade }: { tamanho: number; cor: string; id: string; intensidade: number }) {
  return (
    <Svg width={tamanho} height={tamanho}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={cor} stopOpacity={intensidade} />
          <Stop offset="0.45" stopColor={cor} stopOpacity={intensidade * 0.35} />
          <Stop offset="1" stopColor={cor} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={tamanho / 2} cy={tamanho / 2} r={tamanho / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  mancha: { position: 'absolute' },
});
