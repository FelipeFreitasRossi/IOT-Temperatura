import { interpretarLeitura, interpretarStatus } from '../mensagens';

describe('interpretarLeitura (mensagens do tópico .../dados)', () => {
  it('formato completo do ESP32', () => {
    expect(interpretarLeitura('{"temperatura":24.5,"umidade":60,"simulado":true,"alvo":34,"ventilador":true}')).toEqual({
      temperatura: 24.5,
      umidade: 60,
      simulado: true,
      alvo: 34,
      ventilador: true,
    });
  });
  it('formato antigo (só temperatura e umidade) continua funcionando', () => {
    expect(interpretarLeitura('{"temperatura":22,"umidade":50}')).toMatchObject({ temperatura: 22, simulado: false, alvo: null });
  });
  it('ignora lixo', () => {
    expect(interpretarLeitura('não é json')).toBeNull();
    expect(interpretarLeitura('{"temperatura":"abc","umidade":50}')).toBeNull();
  });
});

describe('interpretarStatus (mensagens do tópico .../status)', () => {
  it('online com ventilador e confirmação', () => {
    const st = interpretarStatus(
      '{"online":true,"modo":"celular","alvo":34,"ack_id":123,"ventilador":{"ligado":true,"modo":"auto","setpoint":26,"histerese":1}}',
    );
    expect(st).toMatchObject({ online: true, modo: 'celular', ackId: 123, ventilador: { ligado: true, modo: 'auto' } });
  });
  it('last will (offline)', () => {
    expect(interpretarStatus('{"online":false}')?.online).toBe(false);
  });
});
