import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Card } from '../../components/ui/Card';
import { Ajuda, Botao, Campo, LinhaSwitch } from '../../components/ui/Formulario';
import { BROKER_PADRAO } from '../../config/padroes';
import { useAjustes } from '../../context/AjustesContext';
import { useSensor } from '../../context/SensorContext';
import { cores } from '../../theme';
import { ConfigBroker } from '../../types';

/**
 * Broker MQTT: o público (padrão, sem senha) ou um privado, como o HiveMQ Cloud,
 * com usuário, senha e criptografia (TLS).
 */
export function BrokerSection() {
  const { ajustes, atualizar } = useAjustes();
  const { status, erro } = useSensor();
  // O formulário começa com o broker salvo (a tela de Ajustes recria esta seção quando ele muda)
  const [form, setForm] = useState<ConfigBroker>(ajustes.broker);

  const publico = ajustes.broker.host === BROKER_PADRAO.host && !ajustes.broker.usuario;
  const mudou = JSON.stringify(form) !== JSON.stringify(ajustes.broker);

  return (
    <Card titulo="Broker MQTT">
      <View style={styles.situacao}>
        <MaterialCommunityIcons
          name={publico ? 'lock-open-variant-outline' : 'lock-outline'}
          size={20}
          color={publico ? cores.aviso : cores.ok}
        />
        <Text style={[styles.situacaoTexto, { color: publico ? cores.aviso : cores.ok }]}>
          {publico ? 'Broker público: qualquer um com o tópico vê e controla' : 'Broker privado com senha'}
        </Text>
      </View>
      <Text style={styles.status}>
        Conexão: {status === 'conectado' ? '✓ conectado' : status}
        {erro && status !== 'conectado' ? ` · ${erro}` : ''}
      </Text>

      <Campo
        rotulo="Endereço (host)"
        mono
        autoCapitalize="none"
        value={form.host}
        onChangeText={(host) => setForm({ ...form, host: host.trim() })}
        placeholder="xxxxxxxx.s1.eu.hivemq.cloud"
      />
      <View style={styles.linha}>
        <View style={{ flex: 1 }}>
          <Campo
            rotulo="Porta WebSocket"
            keyboardType="number-pad"
            value={String(form.porta)}
            onChangeText={(p) => setForm({ ...form, porta: Number(p.replace(/\D/g, '')) || 0 })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Campo
            rotulo="Caminho"
            mono
            autoCapitalize="none"
            value={form.caminho}
            onChangeText={(caminho) => setForm({ ...form, caminho })}
          />
        </View>
      </View>
      <LinhaSwitch
        titulo="Conexão criptografada (TLS)"
        descricao="wss:// — obrigatório no HiveMQ Cloud"
        valor={form.tls}
        onChange={(tls) => setForm({ ...form, tls })}
      />
      <Campo
        rotulo="Usuário"
        autoCapitalize="none"
        value={form.usuario}
        onChangeText={(usuario) => setForm({ ...form, usuario })}
      />
      <Campo rotulo="Senha" secureTextEntry value={form.senha} onChangeText={(senha) => setForm({ ...form, senha })} />

      <View style={styles.linha}>
        <View style={{ flex: 1 }}>
          <Botao
            titulo="Aplicar"
            icone="check"
            variante="primario"
            desativado={!mudou || !form.host}
            onPress={() => atualizar({ broker: form })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Botao titulo="Usar o público" icone="restore" onPress={() => atualizar({ broker: BROKER_PADRAO })} />
        </View>
      </View>
      <Ajuda>
        HiveMQ Cloud (grátis): crie um cluster em console.hivemq.cloud, crie um usuário em “Access Management” e use aqui o host
        do cluster, porta 8884, caminho /mqtt e TLS ligado. No ESP32 e no backend use a porta 8883.
      </Ajuda>
    </Card>
  );
}

const styles = StyleSheet.create({
  situacao: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  situacaoTexto: { fontSize: 13, fontWeight: '700', flex: 1 },
  status: { color: cores.textoSuave, fontSize: 12, marginTop: 6, marginBottom: 12 },
  linha: { flexDirection: 'row', gap: 8 },
});
