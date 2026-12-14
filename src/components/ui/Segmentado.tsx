import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';

import { cores, raio } from '../../theme';

interface Opcao<T extends string> {
  valor: T;
  rotulo: string;
}

interface Props<T extends string> {
  opcoes: Opcao<T>[];
  valor: T;
  onChange: (valor: T) => void;
}

/** Botões lado a lado em que só um fica selecionado (tipo "abas" pequenas). */
export function Segmentado<T extends string>({ opcoes, valor, onChange }: Props<T>) {
  return (
    <View style={styles.grupo}>
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(o.valor);
            }}
            style={[styles.botao, ativo && styles.botaoAtivo]}
            accessibilityRole="button"
            accessibilityState={{ selected: ativo }}
          >
            <Text style={[styles.texto, ativo && styles.textoAtivo]}>{o.rotulo}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grupo: {
    flexDirection: 'row',
    backgroundColor: cores.fundo,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.pequeno + 2,
    padding: 3,
    gap: 3,
  },
  botao: { flex: 1, paddingVertical: 9, borderRadius: raio.pequeno, alignItems: 'center' },
  botaoAtivo: { backgroundColor: cores.cardClaro },
  texto: { color: cores.textoSuave, fontSize: 12, fontWeight: '600' },
  textoAtivo: { color: cores.texto },
});
