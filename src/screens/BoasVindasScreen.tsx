import { useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { BackgroundGlow } from '../components/efeitos/BackgroundGlow';
import { useAjustes } from '../context/AjustesContext';
import { useClima } from '../context/ClimaContext';
import { cores, raio } from '../theme';
import { Fonte } from '../types';

type Icone = keyof typeof MaterialCommunityIcons.glyphMap;

/**
 * Boas-vindas (aparece só na primeira vez):
 *   1. o que é o app
 *   2. onde você está (para o clima real)
 *   3. como quer começar (ESP32 ou demonstração)
 */
export function BoasVindasScreen({ onConcluir }: { onConcluir: () => void }) {
  const [passo, setPasso] = useState(0);
  const [scrollY] = useState(() => new Animated.Value(0));
  const { atualizar } = useAjustes();
  const { local, localizar, localizando, erro } = useClima();

  const cores3 = [cores.temperatura, cores.umidade, cores.ok];

  const comecar = (fonte: Fonte) => {
    atualizar({ fonte });
    onConcluir();
  };

  return (
    <View style={styles.tela}>
      <BackgroundGlow cor={cores3[passo]} scrollY={scrollY} />

      <View style={styles.conteudo}>
        <View style={styles.pontos}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.ponto, i === passo && { backgroundColor: cores3[passo], width: 22 }]} />
          ))}
        </View>

        {passo === 0 && (
          <View style={styles.passo}>
            <View style={[styles.iconeGrande, { backgroundColor: cores.temperatura + '22' }]}>
              <MaterialCommunityIcons name="home-thermometer" size={54} color={cores.temperatura} />
            </View>
            <Text style={styles.titulo}>Bem-vindo ao IOT Temperatura</Text>
            <Text style={styles.texto}>
              Acompanhe a temperatura e a umidade de cada cômodo em tempo real, receba alertas, controle o ventilador e compare
              com o clima de qualquer lugar do mundo.
            </Text>
            <View style={styles.lista}>
              <Item icone="chip" texto="ESP32 + sensor DHT22 (real ou no simulador Wokwi)" />
              <Item icone="access-point" texto="Comunicação em tempo real por MQTT" />
              <Item icone="earth" texto="Clima real do mundo todo, sem cadastro" />
            </View>
          </View>
        )}

        {passo === 1 && (
          <View style={styles.passo}>
            <View style={[styles.iconeGrande, { backgroundColor: cores.umidade + '22' }]}>
              <MaterialCommunityIcons name="map-marker-radius" size={54} color={cores.umidade} />
            </View>
            <Text style={styles.titulo}>Onde você está?</Text>
            <Text style={styles.texto}>
              Usamos sua localização só para buscar o clima real da sua cidade e comparar com a sua casa. Se preferir não permitir
              o GPS, estimamos a cidade pela sua conexão.
            </Text>
            {local ? (
              <View style={styles.localOk}>
                <MaterialCommunityIcons name="check-circle" size={22} color={cores.ok} />
                <Text style={styles.localOkTexto}>
                  {local.nome}
                  {local.pais ? `, ${local.pais}` : ''}
                </Text>
              </View>
            ) : (
              <Pressable style={[styles.botao, { backgroundColor: cores.umidade }]} onPress={localizar} disabled={localizando}>
                {localizando ? (
                  <ActivityIndicator color="#0b0f14" />
                ) : (
                  <MaterialCommunityIcons name="crosshairs-gps" size={20} color="#0b0f14" />
                )}
                <Text style={styles.botaoTexto}>Usar minha localização</Text>
              </Pressable>
            )}
            {erro ? <Text style={styles.erro}>{erro}</Text> : null}
          </View>
        )}

        {passo === 2 && (
          <View style={styles.passo}>
            <View style={[styles.iconeGrande, { backgroundColor: cores.ok + '22' }]}>
              <MaterialCommunityIcons name="rocket-launch-outline" size={54} color={cores.ok} />
            </View>
            <Text style={styles.titulo}>Como quer começar?</Text>
            <Opcao
              icone="chip"
              titulo="Tenho um ESP32 ou o Wokwi"
              texto="Mostra os dados reais recebidos pelo MQTT."
              onPress={() => comecar('ao-vivo')}
            />
            <Opcao
              icone="play-circle-outline"
              titulo="Só quero ver funcionando"
              texto="Modo demonstração: a temperatura sobe até o crítico. Mude depois em Ajustes."
              onPress={() => comecar('demo-calor')}
            />
          </View>
        )}

        <View style={styles.rodape}>
          {passo > 0 ? (
            <Pressable onPress={() => setPasso(passo - 1)} hitSlop={10}>
              <Text style={styles.voltar}>Voltar</Text>
            </Pressable>
          ) : (
            <Pressable onPress={onConcluir} hitSlop={10}>
              <Text style={styles.voltar}>Pular</Text>
            </Pressable>
          )}
          {passo < 2 && (
            <Pressable style={[styles.proximo, { backgroundColor: cores3[passo] }]} onPress={() => setPasso(passo + 1)}>
              <Text style={styles.proximoTexto}>{passo === 1 && !local ? 'Agora não' : 'Continuar'}</Text>
              <MaterialCommunityIcons name="arrow-right" size={18} color="#0b0f14" />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

function Item({ icone, texto }: { icone: Icone; texto: string }) {
  return (
    <View style={styles.item}>
      <MaterialCommunityIcons name={icone} size={20} color={cores.texto} />
      <Text style={styles.itemTexto}>{texto}</Text>
    </View>
  );
}

function Opcao({ icone, titulo, texto, onPress }: { icone: Icone; titulo: string; texto: string; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [styles.opcao, pressed && { opacity: 0.8 }]} onPress={onPress}>
      <MaterialCommunityIcons name={icone} size={28} color={cores.ok} />
      <View style={{ flex: 1 }}>
        <Text style={styles.opcaoTitulo}>{titulo}</Text>
        <Text style={styles.opcaoTexto}>{texto}</Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={22} color={cores.textoSuave} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo, overflow: 'hidden' },
  conteudo: { flex: 1, padding: 24, justifyContent: 'space-between', maxWidth: 520, width: '100%', alignSelf: 'center' },
  pontos: { flexDirection: 'row', gap: 6, justifyContent: 'center', marginTop: 10 },
  ponto: { width: 8, height: 8, borderRadius: 4, backgroundColor: cores.borda },
  passo: { gap: 16 },
  iconeGrande: { width: 96, height: 96, borderRadius: 30, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  titulo: { color: cores.texto, fontSize: 28, fontWeight: '800', textAlign: 'center', letterSpacing: -0.5 },
  texto: { color: cores.textoSuave, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  lista: { gap: 10, marginTop: 6 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: cores.card,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.pequeno + 2,
    padding: 14,
  },
  itemTexto: { color: cores.texto, fontSize: 14, flex: 1 },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: raio.pequeno + 4,
    paddingVertical: 15,
  },
  botaoTexto: { color: '#0b0f14', fontSize: 16, fontWeight: '800' },
  localOk: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: cores.ok + '17',
    borderColor: cores.ok + '55',
    borderWidth: 1,
    borderRadius: raio.pequeno + 4,
    paddingVertical: 15,
  },
  localOkTexto: { color: cores.texto, fontSize: 16, fontWeight: '800' },
  erro: { color: cores.alerta, fontSize: 13, textAlign: 'center' },
  opcao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: cores.card,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.card,
    padding: 18,
  },
  opcaoTitulo: { color: cores.texto, fontSize: 16, fontWeight: '800' },
  opcaoTexto: { color: cores.textoSuave, fontSize: 13, marginTop: 3, lineHeight: 18 },
  rodape: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  voltar: { color: cores.textoSuave, fontSize: 15, fontWeight: '700' },
  proximo: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 13 },
  proximoTexto: { color: '#0b0f14', fontSize: 15, fontWeight: '800' },
});
