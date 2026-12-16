import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { cores } from '../theme';

export type Aba = 'painel' | 'mundo' | 'historico' | 'controle' | 'ajustes';

const ABAS: {
  id: Aba;
  rotulo: string;
  icone: keyof typeof MaterialCommunityIcons.glyphMap;
  iconeAtivo: keyof typeof MaterialCommunityIcons.glyphMap;
}[] = [
  { id: 'painel', rotulo: 'Painel', icone: 'view-dashboard-outline', iconeAtivo: 'view-dashboard' },
  { id: 'mundo', rotulo: 'Mundo', icone: 'earth', iconeAtivo: 'earth' },
  { id: 'historico', rotulo: 'Histórico', icone: 'chart-timeline-variant', iconeAtivo: 'chart-timeline-variant-shimmer' },
  { id: 'controle', rotulo: 'Controle', icone: 'remote', iconeAtivo: 'remote' },
  { id: 'ajustes', rotulo: 'Ajustes', icone: 'cog-outline', iconeAtivo: 'cog' },
];

interface Props {
  aba: Aba;
  onChange: (aba: Aba) => void;
  alerta?: boolean; // mostra uma bolinha vermelha no Painel quando estiver crítico
  margemInferior: number;
}

/** Barra de navegação inferior com 3 abas. */
export function TabBar({ aba, onChange, alerta, margemInferior }: Props) {
  return (
    <View style={[styles.barra, { paddingBottom: Math.max(margemInferior, 10) }]}>
      {ABAS.map((a) => {
        const ativa = a.id === aba;
        const cor = ativa ? cores.texto : cores.textoFraco;
        return (
          <Pressable
            key={a.id}
            style={styles.aba}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(a.id);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: ativa }}
          >
            <View style={[styles.iconeFundo, ativa && styles.iconeFundoAtivo]}>
              <MaterialCommunityIcons name={ativa ? a.iconeAtivo : a.icone} size={22} color={cor} />
              {alerta && a.id === 'painel' && <View style={styles.bolinha} />}
            </View>
            <Text style={[styles.rotulo, { color: cor }]}>{a.rotulo}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    backgroundColor: cores.cardSolido,
    borderTopWidth: 1,
    borderTopColor: cores.borda,
    paddingTop: 8,
  },
  aba: { flex: 1, alignItems: 'center', gap: 3 },
  iconeFundo: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 },
  iconeFundoAtivo: { backgroundColor: cores.cardClaro },
  rotulo: { fontSize: 10, fontWeight: '700' },
  bolinha: {
    position: 'absolute',
    top: 2,
    right: 12,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: cores.alerta,
    borderWidth: 2,
    borderColor: cores.cardSolido,
  },
});
