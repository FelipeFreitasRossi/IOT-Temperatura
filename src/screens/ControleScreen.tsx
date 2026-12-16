import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { ComodoSelector } from '../components/ComodoSelector';
import { ConexaoCard } from '../components/ConexaoCard';
import { VentiladorCard } from '../components/VentiladorCard';
import { ScreenScaffold } from '../components/efeitos/ScreenScaffold';
import { StatusBadge } from '../components/StatusBadge';
import { Card } from '../components/ui/Card';
import { SIMULACAO, topicoDeComandos } from '../config/padroes';
import { useFaixasAtivas } from '../context/AjustesContext';
import { useSensor } from '../context/SensorContext';
import { cores, raio } from '../theme';
import { Comando } from '../types';
import { classificarTemperatura } from '../utils/classificacao';
import { descreverComando, formatarHora, formatarNumero } from '../utils/estatisticas';

/**
 * Aba Controle: o app ENVIA comandos ao ESP32 pelo MQTT.
 * - "Simular": o ESP32 passa a reportar a temperatura escolhida aqui (subindo/descendo aos poucos)
 * - "Sensor real": o ESP32 volta a usar o DHT22
 * - As faixas dos Ajustes são enviadas para os LEDs do ESP32
 */
export function ControleScreen() {
  const { comodo, status, emDemonstracao, podeEnviar, enviarComando, comandosEnviados, faixasSincronizadasEm } = useSensor();
  const { faixas, agendamento } = useFaixasAtivas();

  const [alvo, setAlvo] = useState(34);
  const [aviso, setAviso] = useState<string | null>(null);
  const info = classificarTemperatura(alvo, faixas);

  const atalhos = [
    { rotulo: 'Frio', valor: faixas.idealMin - 4 },
    { rotulo: 'Ideal', valor: Math.round((faixas.idealMin + faixas.idealMax) / 2) },
    { rotulo: 'Atenção', valor: Math.round((faixas.idealMax + faixas.critica) / 2) },
    { rotulo: 'Crítico', valor: faixas.critica + 4 },
  ];

  const enviar = (comando: Comando, mensagem: string) => {
    const ok = enviarComando(comando);
    Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(
      () => {},
    );
    setAviso(ok ? mensagem : 'Não foi possível enviar: o app não está conectado ao broker.');
  };

  return (
    <ScreenScaffold
      subtitulo={`Comandos para o ESP32 · ${comodo.nome}`}
      titulo="Controle"
      direita={<StatusBadge status={status} demo={emDemonstracao} />}
      corFundo={info.cor}
    >
      {!podeEnviar ? (
        <View style={styles.bloqueio}>
          <MaterialCommunityIcons name="lan-disconnect" size={20} color={cores.aviso} />
          <Text style={styles.bloqueioTexto}>
            {emDemonstracao
              ? 'Você está no modo demonstração. Em Ajustes, escolha "Ao vivo" para controlar o ESP32.'
              : 'Sem conexão com o broker MQTT. Aguarde conectar para enviar comandos.'}
          </Text>
        </View>
      ) : null}

      <ComodoSelector />

      {/* Diagnóstico: app ↔ broker ↔ ESP32 */}
      <ConexaoCard />

      {/* Ventilador (relé) e termostato */}
      <VentiladorCard />

      {/* Simulador de temperatura */}
      <Card titulo="Simular temperatura">
        <View style={styles.alvoLinha}>
          <Text style={[styles.alvoValor, { color: info.cor }]}>
            {formatarNumero(alvo)}
            <Text style={styles.alvoUnidade}>°C</Text>
          </Text>
          <View style={[styles.alvoPilula, { backgroundColor: info.cor + '22', borderColor: info.cor + '66' }]}>
            <MaterialCommunityIcons name={info.icone} size={14} color={info.cor} />
            <Text style={[styles.alvoPilulaTexto, { color: info.cor }]}>{info.titulo}</Text>
          </View>
        </View>

        <Slider
          style={styles.slider}
          minimumValue={SIMULACAO.MIN}
          maximumValue={SIMULACAO.MAX}
          step={SIMULACAO.PASSO}
          value={alvo}
          onValueChange={setAlvo}
          minimumTrackTintColor={info.cor}
          maximumTrackTintColor={cores.cardClaro}
          thumbTintColor="#ffffff"
        />
        <View style={styles.escala}>
          <Text style={styles.escalaTexto}>{SIMULACAO.MIN} °C</Text>
          <Text style={styles.escalaTexto}>{SIMULACAO.MAX} °C</Text>
        </View>

        <View style={styles.atalhos}>
          {atalhos.map((a) => {
            const cor = classificarTemperatura(a.valor, faixas).cor;
            const ativo = a.valor === alvo;
            return (
              <Pressable
                key={a.rotulo}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setAlvo(a.valor);
                }}
                style={[
                  styles.atalho,
                  { borderColor: cor + (ativo ? 'cc' : '44'), backgroundColor: cor + (ativo ? '2a' : '10') },
                ]}
              >
                <Text style={[styles.atalhoRotulo, { color: cor }]}>{a.rotulo}</Text>
                <Text style={styles.atalhoValor}>{a.valor}°</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          disabled={!podeEnviar}
          onPress={() =>
            enviar({ acao: 'simular', temperatura: alvo }, `Comando enviado: levar a temperatura até ${formatarNumero(alvo)} °C.`)
          }
          style={({ pressed }) => [
            styles.botao,
            { backgroundColor: info.cor },
            pressed && { opacity: 0.85 },
            !podeEnviar && styles.desativado,
          ]}
        >
          <MaterialCommunityIcons name="send" size={18} color="#0b0f14" />
          <Text style={styles.botaoTexto}>Enviar para o ESP32</Text>
        </Pressable>
        <Pressable
          disabled={!podeEnviar}
          onPress={() => enviar({ acao: 'parar_simulacao' }, 'Comando enviado: voltar ao sensor real.')}
          style={({ pressed }) => [styles.botaoSecundario, pressed && { opacity: 0.7 }, !podeEnviar && styles.desativado]}
        >
          <MaterialCommunityIcons name="thermometer" size={18} color={cores.texto} />
          <Text style={styles.botaoSecundarioTexto}>Voltar ao sensor real</Text>
        </Pressable>

        {aviso ? <Text style={styles.aviso}>{aviso}</Text> : null}
        {comandosEnviados[0] && comandosEnviados[0].comando.acao !== 'faixas' ? (
          <Text style={[styles.aviso, { color: comandosEnviados[0].confirmadoEm ? cores.ok : cores.textoSuave }]}>
            {comandosEnviados[0].confirmadoEm
              ? '✓ O ESP32 recebeu! Veja o LCD e os LEDs no Wokwi.'
              : '⏳ Aguardando o ESP32 confirmar…'}
          </Text>
        ) : null}
      </Card>

      {/* Faixas sincronizadas */}
      <Card titulo="Faixas nos LEDs do ESP32">
        <View style={styles.faixas}>
          {[
            { rotulo: 'Ideal', valor: `${faixas.idealMin}–${faixas.idealMax}°`, cor: cores.ok },
            { rotulo: 'Atenção', valor: `${faixas.idealMax}–${faixas.critica}°`, cor: cores.aviso },
            { rotulo: 'Crítico', valor: `>${faixas.critica}°`, cor: cores.alerta },
          ].map((f) => (
            <View key={f.rotulo} style={styles.faixa}>
              <View style={[styles.led, { backgroundColor: f.cor, shadowColor: f.cor }]} />
              <Text style={styles.faixaRotulo}>{f.rotulo}</Text>
              <Text style={styles.faixaValor}>{f.valor}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.ajuda}>
          {faixasSincronizadasEm
            ? `✓ Enviadas ao ESP32 às ${formatarHora(faixasSincronizadasEm)}${agendamento ? ` (agendamento "${agendamento.nome}")` : ''}. Mude em Ajustes e elas são reenviadas sozinhas.`
            : 'Ainda não enviadas. Elas vão automaticamente quando o app conectar no modo Ao vivo.'}
        </Text>
        <Pressable
          disabled={!podeEnviar}
          onPress={() => enviar({ acao: 'faixas', ...faixas }, 'Faixas enviadas ao ESP32.')}
          style={({ pressed }) => [styles.botaoSecundario, pressed && { opacity: 0.7 }, !podeEnviar && styles.desativado]}
        >
          <MaterialCommunityIcons name="sync" size={18} color={cores.texto} />
          <Text style={styles.botaoSecundarioTexto}>Reenviar faixas agora</Text>
        </Pressable>
      </Card>

      {/* Registro */}
      <Card titulo="Comandos enviados">
        {comandosEnviados.length === 0 ? (
          <Text style={styles.ajuda}>Nenhum comando enviado ainda.</Text>
        ) : (
          comandosEnviados.slice(0, 6).map((c, i) => (
            <View key={`${c.id}-${i}`} style={styles.logLinha}>
              <MaterialCommunityIcons name={iconeComando(c.comando)} size={16} color={cores.textoSuave} />
              <Text style={styles.logTexto}>{descreverComando(c.comando)}</Text>
              <MaterialCommunityIcons
                name={c.confirmadoEm ? 'check-all' : 'clock-outline'}
                size={16}
                color={c.confirmadoEm ? cores.ok : cores.textoFraco}
              />
              <Text style={styles.logHora}>{formatarHora(c.em)}</Text>
            </View>
          ))
        )}
        <Text style={styles.ajuda}>✓✓ = o ESP32 confirmou que recebeu</Text>
        <Text style={[styles.ajuda, styles.mono, { marginTop: 4 }]}>Tópico: {topicoDeComandos(comodo.topico)}</Text>
      </Card>
    </ScreenScaffold>
  );
}

function iconeComando(c: Comando): 'thermometer-chevron-up' | 'thermometer' | 'tune-variant' {
  if (c.acao === 'simular') return 'thermometer-chevron-up';
  if (c.acao === 'parar_simulacao') return 'thermometer';
  return 'tune-variant';
}

const styles = StyleSheet.create({
  bloqueio: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: cores.aviso + '66',
    backgroundColor: cores.aviso + '14',
    borderRadius: raio.card,
    padding: 14,
  },
  bloqueioTexto: { flex: 1, color: cores.texto, fontSize: 13, lineHeight: 18 },
  estado: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  estadoIcone: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  estadoTitulo: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  estadoSub: { color: cores.textoSuave, fontSize: 13, marginTop: 2, fontVariant: ['tabular-nums'] },
  alvoLinha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  alvoValor: { fontSize: 52, fontWeight: '800', letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  alvoUnidade: { fontSize: 22, fontWeight: '600', letterSpacing: 0 },
  alvoPilula: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  alvoPilulaTexto: { fontSize: 12, fontWeight: '800' },
  slider: { width: '100%', height: 40, marginTop: 6 },
  escala: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 },
  escalaTexto: { color: cores.textoFraco, fontSize: 11, fontWeight: '600' },
  atalhos: { flexDirection: 'row', gap: 8, marginTop: 14 },
  atalho: { flex: 1, borderWidth: 1, borderRadius: raio.pequeno, paddingVertical: 8, alignItems: 'center' },
  atalhoRotulo: { fontSize: 11, fontWeight: '800' },
  atalhoValor: { color: cores.texto, fontSize: 15, fontWeight: '700', marginTop: 2 },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: raio.pequeno + 4,
    marginTop: 16,
  },
  botaoTexto: { color: '#0b0f14', fontSize: 15, fontWeight: '800' },
  botaoSecundario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: raio.pequeno + 4,
    marginTop: 10,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.cardClaro,
  },
  botaoSecundarioTexto: { color: cores.texto, fontSize: 14, fontWeight: '700' },
  desativado: { opacity: 0.35 },
  aviso: { color: cores.textoSuave, fontSize: 12, marginTop: 10, textAlign: 'center' },
  faixas: { flexDirection: 'row', gap: 8 },
  faixa: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: raio.pequeno,
    backgroundColor: cores.fundo + '88',
    borderWidth: 1,
    borderColor: cores.borda,
  },
  led: {
    width: 14,
    height: 14,
    borderRadius: 7,
    shadowOpacity: 0.9,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  faixaRotulo: { color: cores.textoSuave, fontSize: 12, fontWeight: '700' },
  faixaValor: { color: cores.texto, fontSize: 14, fontWeight: '800' },
  ajuda: { color: cores.textoSuave, fontSize: 12, lineHeight: 17, marginTop: 10 },
  mono: { fontFamily: 'monospace', fontSize: 11 },
  logLinha: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  logTexto: { flex: 1, color: cores.texto, fontSize: 13 },
  logHora: { color: cores.textoFraco, fontSize: 12, fontVariant: ['tabular-nums'] },
});
