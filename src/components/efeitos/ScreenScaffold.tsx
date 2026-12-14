import { Children, isValidElement, ReactNode, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { cores, espaco } from '../../theme';
import { BackgroundGlow } from './BackgroundGlow';
import { Entrada } from './Entrada';
import { ScrollYContext } from './Parallax';

interface Props {
  titulo: string;
  subtitulo?: string;
  direita?: ReactNode;
  /** Cor do brilho do fundo. */
  corFundo?: string;
  children: ReactNode;
}

const ALTURA_BARRA = 52;

/**
 * Estrutura comum das telas, com os efeitos:
 * - fundo com brilho animado + parallax
 * - título grande que encolhe/some ao rolar
 * - barra compacta com o título que aparece no topo depois de rolar
 * - cartões surgindo em cascata
 */
export function ScreenScaffold({ titulo, subtitulo, direita, corFundo = cores.destaque, children }: Props) {
  const scrollY = useRef(new Animated.Value(0)).current;

  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true });

  // Título grande: sobe, diminui e some entre 0 e 70 px de scroll
  const tituloGrande = {
    opacity: scrollY.interpolate({ inputRange: [0, 60], outputRange: [1, 0], extrapolate: 'clamp' }),
    transform: [
      { translateY: scrollY.interpolate({ inputRange: [-100, 0, 70], outputRange: [20, 0, -12], extrapolate: 'clamp' }) },
      { scale: scrollY.interpolate({ inputRange: [-100, 0, 70], outputRange: [1.08, 1, 0.94], extrapolate: 'clamp' }) },
    ],
  };
  // Barra compacta: aparece entre 40 e 80 px de scroll
  const barraCompacta = {
    opacity: scrollY.interpolate({ inputRange: [40, 80], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [{ translateY: scrollY.interpolate({ inputRange: [40, 80], outputRange: [-8, 0], extrapolate: 'clamp' }) }],
  };

  let indice = 0;
  const itens = Children.toArray(children).map((filho) => {
    if (!isValidElement(filho)) return filho;
    indice += 1;
    return (
      <Entrada key={filho.key ?? indice} indice={indice}>
        {filho}
      </Entrada>
    );
  });

  return (
    <ScrollYContext.Provider value={scrollY}>
      <View style={styles.tela}>
        <BackgroundGlow cor={corFundo} scrollY={scrollY} />

        <Animated.ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={styles.conteudo}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={[styles.cabecalho, tituloGrande]}>
            <View style={{ flex: 1 }}>
              {subtitulo && <Text style={styles.subtitulo}>{subtitulo}</Text>}
              <Text style={styles.titulo}>{titulo}</Text>
            </View>
            {direita}
          </Animated.View>
          {itens}
        </Animated.ScrollView>

        <Animated.View style={[styles.barra, barraCompacta]} pointerEvents="none">
          <Text style={styles.barraTitulo}>{titulo}</Text>
          <View style={[styles.barraPonto, { backgroundColor: corFundo }]} />
        </Animated.View>
      </View>
    </ScrollYContext.Provider>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, overflow: 'hidden' },
  conteudo: {
    padding: espaco.tela,
    paddingBottom: 30,
    gap: espaco.entreCards,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  cabecalho: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 6, marginBottom: 4 },
  subtitulo: { color: cores.textoSuave, fontSize: 13, fontWeight: '600' },
  titulo: { color: cores.texto, fontSize: 30, fontWeight: '800', letterSpacing: -0.6, marginTop: 2 },
  barra: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: ALTURA_BARRA,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: cores.fundo + 'ee',
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
  },
  barraTitulo: { color: cores.texto, fontSize: 16, fontWeight: '800' },
  barraPonto: { width: 7, height: 7, borderRadius: 4 },
});
