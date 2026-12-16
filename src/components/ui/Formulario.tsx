import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, TextInput, TextInputProps, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { cores, raio } from '../../theme';

type Icone = keyof typeof MaterialCommunityIcons.glyphMap;

/** Campo de texto com rótulo. */
export function Campo({ rotulo, mono, ...props }: TextInputProps & { rotulo: string; mono?: boolean }) {
  return (
    <View style={styles.campo}>
      <Text style={styles.campoRotulo}>{rotulo}</Text>
      <TextInput
        placeholderTextColor={cores.textoFraco}
        autoCorrect={false}
        {...props}
        style={[styles.input, mono && styles.mono, props.style]}
      />
    </View>
  );
}

/** Botão padrão. variante: primario (cheio), secundario (contorno) ou perigo (vermelho). */
export function Botao({
  titulo,
  icone,
  onPress,
  variante = 'secundario',
  carregando,
  desativado,
  cor,
}: {
  titulo: string;
  icone?: Icone;
  onPress: () => void;
  variante?: 'primario' | 'secundario' | 'perigo';
  carregando?: boolean;
  desativado?: boolean;
  cor?: string;
}) {
  const fundo = variante === 'primario' ? (cor ?? cores.destaque) : variante === 'perigo' ? cores.alerta + '12' : cores.cardClaro;
  const corTexto = variante === 'primario' ? '#0b0f14' : variante === 'perigo' ? cores.alerta : cores.texto;
  return (
    <Pressable
      onPress={onPress}
      disabled={desativado || carregando}
      style={({ pressed }) => [
        styles.botao,
        { backgroundColor: fundo },
        variante !== 'primario' && { borderWidth: 1, borderColor: variante === 'perigo' ? cores.alerta + '66' : cores.borda },
        pressed && { opacity: 0.8 },
        (desativado || carregando) && { opacity: 0.4 },
      ]}
      accessibilityRole="button"
    >
      {carregando ? (
        <ActivityIndicator color={corTexto} size="small" />
      ) : icone ? (
        <MaterialCommunityIcons name={icone} size={18} color={corTexto} />
      ) : null}
      <Text style={[styles.botaoTexto, { color: corTexto }]}>{titulo}</Text>
    </Pressable>
  );
}

/** Linha com texto à esquerda e um interruptor à direita. */
export function LinhaSwitch({
  titulo,
  descricao,
  valor,
  onChange,
}: {
  titulo: string;
  descricao?: string;
  valor: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.linhaSwitch}>
      <View style={{ flex: 1 }}>
        <Text style={styles.titulo}>{titulo}</Text>
        {descricao ? <Text style={styles.descricao}>{descricao}</Text> : null}
      </View>
      <Switch value={valor} onValueChange={onChange} trackColor={{ true: cores.ok, false: cores.cardClaro }} thumbColor="#fff" />
    </View>
  );
}

/** Texto de ajuda pequeno. */
export function Ajuda({ children, cor }: { children: ReactNode; cor?: string }) {
  return <Text style={[styles.ajuda, cor ? { color: cor } : null]}>{children}</Text>;
}

export function Divisor() {
  return <View style={styles.divisor} />;
}

const styles = StyleSheet.create({
  campo: { marginBottom: 12 },
  campoRotulo: { color: cores.textoSuave, fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: {
    backgroundColor: cores.fundo,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.pequeno,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: cores.texto,
    fontSize: 14,
  },
  mono: { fontFamily: 'monospace', fontSize: 13 },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: raio.pequeno + 4,
  },
  botaoTexto: { fontSize: 14, fontWeight: '800' },
  linhaSwitch: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  titulo: { color: cores.texto, fontSize: 15, fontWeight: '600' },
  descricao: { color: cores.textoSuave, fontSize: 12, marginTop: 2, lineHeight: 17 },
  ajuda: { color: cores.textoSuave, fontSize: 12, lineHeight: 17, marginTop: 8 },
  divisor: { height: 1, backgroundColor: cores.borda, marginVertical: 4 },
});
