import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useClima } from '../../context/ClimaContext';
import { bandeira, buscarClima, ClimaCompleto, Local } from '../../services/clima';
import { cores, raio } from '../../theme';
import { corDaTemperatura, descreverTempo, horaLocal } from '../../utils/tempo';
import { Card } from '../ui/Card';
import { PrevisaoDias, PrevisaoHoras } from './Previsao';

interface Props {
  local: Local;
  /** Se já tiver o clima carregado (ex.: o do local do usuário), não busca de novo. */
  clima?: ClimaCompleto | null;
  onFechar?: () => void;
}

/** Cartão completo de uma cidade: agora, próximas 24 h e 7 dias. */
export function ClimaDetalhe({ local, clima: climaInicial, onFechar }: Props) {
  const { ehFavorita, adicionarFavorita, removerFavorita } = useClima();
  const [clima, setClima] = useState<ClimaCompleto | null>(climaInicial ?? null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (climaInicial) return;
    let cancelado = false;
    buscarClima(local.latitude, local.longitude)
      .then((c) => !cancelado && setClima(c))
      .catch((e: Error) => !cancelado && setErro(e.message));
    return () => {
      cancelado = true;
    };
  }, [local.latitude, local.longitude, climaInicial]);

  const dados = climaInicial ?? clima;
  const favorita = ehFavorita(local.id);
  const tempo = dados ? descreverTempo(dados.atual.codigo, dados.atual.dia) : null;
  const cor = dados ? corDaTemperatura(dados.atual.temperatura) : cores.textoSuave;

  return (
    <Card>
      <View style={styles.topo}>
        <View style={{ flex: 1 }}>
          <Text style={styles.nome}>
            {bandeira(local.codigoPais)} {local.nome}
          </Text>
          <Text style={styles.sub}>
            {[local.regiao, local.pais].filter(Boolean).join(', ')}
            {dados ? ` · ${horaLocal(dados.atual.utcOffset)} local` : ''}
          </Text>
        </View>
        {local.id !== 'aqui' && (
          <Pressable
            onPress={() => (favorita ? removerFavorita(local.id) : adicionarFavorita(local))}
            hitSlop={10}
            accessibilityLabel={favorita ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          >
            <MaterialCommunityIcons
              name={favorita ? 'star' : 'star-outline'}
              size={24}
              color={favorita ? cores.aviso : cores.textoSuave}
            />
          </Pressable>
        )}
        {onFechar && (
          <Pressable onPress={onFechar} hitSlop={10} accessibilityLabel="Fechar" style={{ marginLeft: 12 }}>
            <MaterialCommunityIcons name="close" size={22} color={cores.textoSuave} />
          </Pressable>
        )}
      </View>

      {!dados ? (
        <View style={styles.carregando}>
          {erro ? <Text style={styles.erro}>{erro}</Text> : <ActivityIndicator color={cores.textoSuave} />}
        </View>
      ) : (
        <>
          <View style={styles.agora}>
            <MaterialCommunityIcons name={tempo!.icone} size={56} color={cor} />
            <View>
              <Text style={[styles.temp, { color: cor }]}>
                {Math.round(dados.atual.temperatura)}
                <Text style={styles.unidade}>°C</Text>
              </Text>
              <Text style={styles.descricao}>{tempo!.texto}</Text>
            </View>
          </View>

          <View style={styles.detalhes}>
            <Detalhe icone="thermometer" rotulo="Sensação" valor={`${Math.round(dados.atual.sensacao)}°`} />
            <Detalhe icone="water-percent" rotulo="Umidade" valor={`${Math.round(dados.atual.umidade)}%`} />
            <Detalhe icone="weather-windy" rotulo="Vento" valor={`${Math.round(dados.atual.vento)} km/h`} />
            <Detalhe
              icone="arrow-up-down"
              rotulo="Hoje"
              valor={dados.dias[0] ? `${Math.round(dados.dias[0].min)}°/${Math.round(dados.dias[0].max)}°` : '--'}
            />
          </View>

          <Text style={styles.secao}>Próximas 24 horas</Text>
          <PrevisaoHoras horas={dados.horas} />

          <Text style={styles.secao}>Próximos 7 dias</Text>
          <PrevisaoDias dias={dados.dias} />
        </>
      )}
    </Card>
  );
}

function Detalhe({
  icone,
  rotulo,
  valor,
}: {
  icone: keyof typeof MaterialCommunityIcons.glyphMap;
  rotulo: string;
  valor: string;
}) {
  return (
    <View style={styles.detalhe}>
      <MaterialCommunityIcons name={icone} size={16} color={cores.textoSuave} />
      <Text style={styles.detalheRotulo}>{rotulo}</Text>
      <Text style={styles.detalheValor}>{valor}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'flex-start' },
  nome: { color: cores.texto, fontSize: 20, fontWeight: '800' },
  sub: { color: cores.textoSuave, fontSize: 12, marginTop: 2 },
  carregando: { paddingVertical: 30, alignItems: 'center' },
  erro: { color: cores.alerta, fontSize: 13 },
  agora: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 14 },
  temp: { fontSize: 52, fontWeight: '800', letterSpacing: -1.5 },
  unidade: { fontSize: 22, fontWeight: '600', letterSpacing: 0 },
  descricao: { color: cores.texto, fontSize: 15, fontWeight: '600', marginTop: -4 },
  detalhes: { flexDirection: 'row', gap: 8 },
  detalhe: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 10,
    borderRadius: raio.pequeno,
    backgroundColor: cores.fundo + '88',
  },
  detalheRotulo: { color: cores.textoFraco, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  detalheValor: { color: cores.texto, fontSize: 13, fontWeight: '800' },
  secao: {
    color: cores.textoSuave,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginTop: 18,
    marginBottom: 8,
  },
});
