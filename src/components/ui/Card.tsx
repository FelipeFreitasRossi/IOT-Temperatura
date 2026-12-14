import { ReactNode } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { cores, raio } from '../../theme';

interface Props {
  titulo?: string;
  direita?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Cartão padrão do app: fundo escuro, borda suave e título opcional. */
export function Card({ titulo, direita, children, style }: Props) {
  return (
    <View style={[styles.card, style]}>
      {(titulo || direita) && (
        <View style={styles.cabecalho}>
          {titulo ? <Text style={styles.titulo}>{titulo}</Text> : <View />}
          {direita}
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: cores.card,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.card,
    padding: 18,
  },
  cabecalho: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  titulo: {
    color: cores.textoSuave,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
});
