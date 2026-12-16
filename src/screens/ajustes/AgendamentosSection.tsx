import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Card } from '../../components/ui/Card';
import { Ajuda, Botao, Campo, LinhaSwitch } from '../../components/ui/Formulario';
import { Stepper } from '../../components/ui/Stepper';
import { useAjustes, useFaixasAtivas } from '../../context/AjustesContext';
import { cores, raio } from '../../theme';
import { Agendamento } from '../../types';
import { formatarMinutos } from '../../utils/agendamentos';

/**
 * Agendamentos: períodos do dia com faixas próprias.
 * Ex.: "Noite, 22:00–06:00, ideal 19–23 °C, crítico acima de 27 °C".
 */
export function AgendamentosSection() {
  const { ajustes, atualizar } = useAjustes();
  const { agendamento: vigente } = useFaixasAtivas();
  const [aberto, setAberto] = useState<string | null>(null);

  const mudar = (id: string, parcial: Partial<Agendamento>) =>
    atualizar({ agendamentos: ajustes.agendamentos.map((a) => (a.id === id ? { ...a, ...parcial } : a)) });

  const adicionar = () => {
    const novo: Agendamento = {
      id: Date.now().toString(36),
      nome: 'Novo período',
      inicio: 12 * 60,
      fim: 18 * 60,
      faixas: { ...ajustes.faixas },
      ativo: true,
    };
    atualizar({ agendamentos: [...ajustes.agendamentos, novo] });
    setAberto(novo.id);
  };

  const remover = (id: string) => atualizar({ agendamentos: ajustes.agendamentos.filter((a) => a.id !== id) });

  return (
    <Card titulo="Agendamentos">
      <Ajuda>
        Em cada período, as faixas abaixo substituem as normais (no app e nos LEDs do ESP32).
        {vigente ? ` Agora vale: ${vigente.nome}.` : ' Agora valem as faixas normais.'}
      </Ajuda>

      {ajustes.agendamentos.map((a) => {
        const expandido = aberto === a.id;
        const emVigor = vigente?.id === a.id;
        return (
          <View key={a.id} style={[styles.item, emVigor && styles.itemVigente]}>
            <Pressable style={styles.cabecalho} onPress={() => setAberto(expandido ? null : a.id)}>
              <MaterialCommunityIcons
                name={a.nome.toLowerCase().includes('noite') ? 'weather-night' : 'clock-outline'}
                size={20}
                color={a.ativo ? cores.destaque : cores.textoFraco}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.nome, !a.ativo && { color: cores.textoFraco }]}>
                  {a.nome} {emVigor ? '· agora' : ''}
                </Text>
                <Text style={styles.resumo}>
                  {formatarMinutos(a.inicio)}–{formatarMinutos(a.fim)} · ideal {a.faixas.idealMin}–{a.faixas.idealMax}° · crítico
                  &gt;{a.faixas.critica}°
                </Text>
              </View>
              <MaterialCommunityIcons name={expandido ? 'chevron-up' : 'chevron-down'} size={20} color={cores.textoSuave} />
            </Pressable>

            {expandido && (
              <View style={styles.corpo}>
                <LinhaSwitch titulo="Ativo" valor={a.ativo} onChange={(ativo) => mudar(a.id, { ativo })} />
                <Campo rotulo="Nome" value={a.nome} onChangeText={(nome) => mudar(a.id, { nome })} />
                <Stepper
                  rotulo="Começa às"
                  valor={a.inicio / 60}
                  unidade="h"
                  min={0}
                  max={23.5}
                  passo={0.5}
                  formatar={(v) => formatarMinutos(v * 60)}
                  onChange={(v) => mudar(a.id, { inicio: Math.round(v * 60) })}
                />
                <Stepper
                  rotulo="Termina às"
                  valor={a.fim / 60}
                  unidade="h"
                  min={0}
                  max={23.5}
                  passo={0.5}
                  formatar={(v) => formatarMinutos(v * 60)}
                  onChange={(v) => mudar(a.id, { fim: Math.round(v * 60) })}
                />
                <Stepper
                  rotulo="Ideal a partir de"
                  valor={a.faixas.idealMin}
                  unidade="°C"
                  min={5}
                  max={a.faixas.idealMax - 1}
                  cor={cores.frio}
                  onChange={(v) => mudar(a.id, { faixas: { ...a.faixas, idealMin: v } })}
                />
                <Stepper
                  rotulo="Ideal até"
                  valor={a.faixas.idealMax}
                  unidade="°C"
                  min={a.faixas.idealMin + 1}
                  max={a.faixas.critica}
                  cor={cores.ok}
                  onChange={(v) => mudar(a.id, { faixas: { ...a.faixas, idealMax: v } })}
                />
                <Stepper
                  rotulo="Crítico acima de"
                  valor={a.faixas.critica}
                  unidade="°C"
                  min={a.faixas.idealMax}
                  max={50}
                  cor={cores.alerta}
                  onChange={(v) => mudar(a.id, { faixas: { ...a.faixas, critica: v } })}
                />
                <View style={{ marginTop: 8 }}>
                  <Botao titulo="Remover agendamento" icone="trash-can-outline" variante="perigo" onPress={() => remover(a.id)} />
                </View>
              </View>
            )}
          </View>
        );
      })}

      <View style={{ marginTop: 10 }}>
        <Botao titulo="Novo agendamento" icone="calendar-plus" onPress={adicionar} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  item: {
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: raio.pequeno,
    marginTop: 10,
    backgroundColor: cores.fundo + '66',
  },
  itemVigente: { borderColor: cores.destaque + '88' },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  nome: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  resumo: { color: cores.textoSuave, fontSize: 12, marginTop: 2 },
  corpo: { paddingHorizontal: 12, paddingBottom: 12 },
});
