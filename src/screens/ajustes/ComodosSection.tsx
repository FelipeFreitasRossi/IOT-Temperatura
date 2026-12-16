import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Card } from '../../components/ui/Card';
import { Ajuda, Botao, Campo } from '../../components/ui/Formulario';
import { topicoParaComodo } from '../../config/padroes';
import { useAjustes } from '../../context/AjustesContext';
import { cores, raio } from '../../theme';
import { Comodo } from '../../types';

/** Lista de cômodos (um ESP32 em cada): escolher, editar, adicionar e remover. */
export function ComodosSection() {
  const { ajustes, atualizar } = useAjustes();
  const [editando, setEditando] = useState<Comodo | null>(null);
  const [novoNome, setNovoNome] = useState('');

  const adicionar = () => {
    const nome = novoNome.trim();
    if (!nome) return;
    const id = `${Date.now().toString(36)}`;
    const comodo: Comodo = { id, nome, topico: topicoParaComodo(nome) };
    atualizar({ comodos: [...ajustes.comodos, comodo], comodoAtivo: id });
    setNovoNome('');
  };

  const salvarEdicao = () => {
    if (!editando) return;
    const nome = editando.nome.trim() || 'Cômodo';
    const topico = editando.topico.trim() || topicoParaComodo(nome);
    atualizar({ comodos: ajustes.comodos.map((c) => (c.id === editando.id ? { ...editando, nome, topico } : c)) });
    setEditando(null);
  };

  const remover = (id: string) => {
    if (ajustes.comodos.length <= 1) return;
    const comodos = ajustes.comodos.filter((c) => c.id !== id);
    atualizar({ comodos, comodoAtivo: ajustes.comodoAtivo === id ? comodos[0].id : ajustes.comodoAtivo });
    setEditando(null);
  };

  return (
    <Card titulo={`Cômodos (${ajustes.comodos.length})`}>
      {ajustes.comodos.map((c) => {
        const ativo = c.id === ajustes.comodoAtivo;
        if (editando?.id === c.id) {
          return (
            <View key={c.id} style={styles.edicao}>
              <Campo rotulo="Nome" value={editando.nome} onChangeText={(nome) => setEditando({ ...editando, nome })} />
              <Campo
                rotulo="Tópico de dados (igual ao TOPICO_DADOS do ESP32)"
                mono
                autoCapitalize="none"
                value={editando.topico}
                onChangeText={(topico) => setEditando({ ...editando, topico })}
              />
              <View style={styles.acoes}>
                <View style={{ flex: 1 }}>
                  <Botao titulo="Salvar" icone="check" variante="primario" onPress={salvarEdicao} />
                </View>
                <View style={{ flex: 1 }}>
                  <Botao titulo="Cancelar" onPress={() => setEditando(null)} />
                </View>
              </View>
              {ajustes.comodos.length > 1 && (
                <View style={{ marginTop: 8 }}>
                  <Botao titulo="Remover cômodo" icone="trash-can-outline" variante="perigo" onPress={() => remover(c.id)} />
                </View>
              )}
            </View>
          );
        }
        return (
          <Pressable
            key={c.id}
            onPress={() => atualizar({ comodoAtivo: c.id })}
            style={[styles.item, ativo && styles.itemAtivo]}
            accessibilityRole="button"
          >
            <MaterialCommunityIcons
              name={ativo ? 'radiobox-marked' : 'radiobox-blank'}
              size={20}
              color={ativo ? cores.destaque : cores.textoFraco}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.nome}>{c.nome}</Text>
              <Text style={styles.topico} numberOfLines={1}>
                {c.topico}
              </Text>
            </View>
            <Pressable onPress={() => setEditando(c)} hitSlop={10} accessibilityLabel={`Editar ${c.nome}`}>
              <MaterialCommunityIcons name="pencil-outline" size={18} color={cores.textoSuave} />
            </Pressable>
          </Pressable>
        );
      })}

      <View style={styles.novo}>
        <View style={{ flex: 1 }}>
          <Campo
            rotulo="Adicionar cômodo"
            placeholder="Ex.: Quarto, Estufa, Servidor"
            value={novoNome}
            onChangeText={setNovoNome}
            onSubmitEditing={adicionar}
          />
        </View>
        <View style={{ marginTop: 6 }}>
          <Botao titulo="Adicionar" icone="plus" onPress={adicionar} desativado={!novoNome.trim()} />
        </View>
      </View>
      {novoNome.trim() ? <Ajuda>Tópico que será usado: {topicoParaComodo(novoNome)}</Ajuda> : null}
      {!ajustes.comodos.some((c) => c.topico === topicoParaComodo('Lá fora')) ? (
        <View style={{ marginTop: 10 }}>
          <Botao
            titulo="Adicionar “Lá fora” (clima real)"
            icone="weather-partly-cloudy"
            onPress={() => {
              const comodo: Comodo = { id: 'la-fora', nome: 'Lá fora', topico: topicoParaComodo('Lá fora') };
              atualizar({ comodos: [...ajustes.comodos, comodo] });
            }}
          />
          <Ajuda>Recebe a temperatura real da sua cidade pelo sensor virtual: rode “npm run sensor-clima” no computador.</Ajuda>
        </View>
      ) : null}
      <Ajuda>
        Cada cômodo é um ESP32. No sketch.ino dele, use o mesmo tópico em TOPICO_DADOS (e troque “dados” por “comandos” e “status”
        nos outros dois).
      </Ajuda>
    </Card>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: raio.pequeno,
    borderWidth: 1,
    borderColor: 'transparent',
    marginBottom: 6,
  },
  itemAtivo: { borderColor: cores.destaque + '66', backgroundColor: cores.destaque + '12' },
  nome: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  topico: { color: cores.textoFraco, fontSize: 11, fontFamily: 'monospace', marginTop: 2 },
  edicao: {
    padding: 12,
    borderRadius: raio.pequeno,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.fundo + '88',
    marginBottom: 8,
  },
  acoes: { flexDirection: 'row', gap: 8 },
  novo: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
});
