import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Card } from '../../components/ui/Card';
import { Ajuda, Botao, Campo, Divisor } from '../../components/ui/Formulario';
import { Segmentado } from '../../components/ui/Segmentado';
import { useAjustes } from '../../context/AjustesContext';
import { useApi } from '../../context/ApiContext';
import { cores } from '../../theme';

/**
 * Servidor (backend) e conta do usuário.
 * Com o backend: histórico longo (1h/24h/7d), CSV e notificações push com o app fechado.
 */
export function ServidorSection() {
  const { ajustes, atualizar } = useAjustes();
  const api = useApi();
  const [url, setUrl] = useState(ajustes.servidorUrl);

  const [teste, setTeste] = useState<{ ok: boolean; mensagem: string } | null>(null);
  const [testando, setTestando] = useState(false);

  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const testar = async () => {
    atualizar({ servidorUrl: url.trim() });
    setTestando(true);
    setTeste(await api.testarServidor(url));
    setTestando(false);
  };

  const enviar = async () => {
    setErro(null);
    setEnviando(true);
    try {
      if (modo === 'entrar') await api.entrar(email.trim(), senha);
      else await api.registrar(nome.trim(), email.trim(), senha);
      setSenha('');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Card titulo="Servidor e conta">
      <Campo
        rotulo="Endereço do backend"
        mono
        autoCapitalize="none"
        keyboardType="url"
        placeholder="http://192.168.0.10:3000"
        value={url}
        onChangeText={setUrl}
        onEndEditing={() => atualizar({ servidorUrl: url.trim() })}
      />
      <Botao titulo="Testar conexão" icone="lan-connect" onPress={testar} carregando={testando} desativado={!url.trim()} />
      {teste ? <Ajuda cor={teste.ok ? cores.ok : cores.alerta}>{teste.mensagem}</Ajuda> : null}
      <Ajuda>
        Rode o backend no computador (pasta backend, “npm run dev”) e use o IP do computador na rede Wi-Fi. Sem servidor, o app
        continua funcionando só com o MQTT.
      </Ajuda>

      {api.configurado && (
        <>
          <Divisor />
          {api.usuario ? (
            <View>
              <View style={styles.usuario}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarTexto}>{api.usuario.nome.slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.nome}>{api.usuario.nome}</Text>
                  <Text style={styles.email}>{api.usuario.email}</Text>
                </View>
              </View>
              <View style={styles.push}>
                <MaterialCommunityIcons
                  name={api.push.estado === 'registrado' ? 'bell-ring-outline' : 'bell-off-outline'}
                  size={18}
                  color={api.push.estado === 'registrado' ? cores.ok : cores.textoSuave}
                />
                <Text style={styles.pushTexto}>
                  {api.push.estado === 'registrado' ? 'Notificações push ativas. ' : 'Push: '}
                  {api.push.mensagem || 'verificando…'}
                </Text>
              </View>
              <Botao titulo="Sair da conta" icone="logout" onPress={api.sair} />
            </View>
          ) : (
            <View>
              <Text style={styles.tituloConta}>Conta</Text>
              <Segmentado
                opcoes={[
                  { valor: 'entrar', rotulo: 'Entrar' },
                  { valor: 'criar', rotulo: 'Criar conta' },
                ]}
                valor={modo}
                onChange={setModo}
              />
              <View style={{ height: 12 }} />
              {modo === 'criar' && <Campo rotulo="Nome" placeholder="Seu nome" value={nome} onChangeText={setNome} />}
              <Campo
                rotulo="E-mail"
                placeholder="voce@email.com"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
              <Campo
                rotulo="Senha (mín. 6 caracteres)"
                placeholder="••••••"
                secureTextEntry
                value={senha}
                onChangeText={setSenha}
                onSubmitEditing={enviar}
              />
              <Botao
                titulo={modo === 'entrar' ? 'Entrar' : 'Criar conta'}
                icone="account-check-outline"
                variante="primario"
                carregando={enviando}
                desativado={!email || senha.length < 6 || (modo === 'criar' && !nome)}
                onPress={enviar}
              />
              {erro ? <Ajuda cor={cores.alerta}>{erro}</Ajuda> : null}
            </View>
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  usuario: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 8 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: cores.destaque + '33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTexto: { color: cores.destaque, fontSize: 18, fontWeight: '800' },
  nome: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  email: { color: cores.textoSuave, fontSize: 12 },
  push: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginBottom: 12 },
  pushTexto: { color: cores.textoSuave, fontSize: 12, flex: 1, lineHeight: 17 },
  tituloConta: { color: cores.texto, fontSize: 15, fontWeight: '700', marginVertical: 8 },
});
