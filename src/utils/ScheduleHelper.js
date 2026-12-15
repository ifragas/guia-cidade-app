
const DIAS_SEMANA_MAP = {
  0: 'domingo',
  1: 'segunda',
  2: 'terca',
  3: 'quarta',
  4: 'quinta',
  5: 'sexta',
  6: 'sabado',
};

const ORDEM_DIAS = [
  'domingo',
  'segunda',
  'terca',
  'quarta',
  'quinta',
  'sexta',
  'sabado',
];

/**
 * Converte um horário HH:mm em minutos desde a meia-noite.
 * Retorna null quando o horário é inválido.
 */
const converterHorarioParaMinutos = (horario) => {
  if (typeof horario !== 'string') return null;

  const resultado = horario.trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);

  if (!resultado) return null;

  return Number(resultado[1]) * 60 + Number(resultado[2]);
};

/**
 * Verifica se um valor representa verdadeiro.
 * Aceita booleanos e strings.
 */
const valorVerdadeiro = (valor) => {
  return valor === true || (
    typeof valor === 'string' &&
    valor.trim().toLowerCase() === 'true'
  );
};

/**
 * Obtém o nome do dia da semana a partir de uma data.
 */
const obterDia = (data) => DIAS_SEMANA_MAP[data.getDay()];

/**
 * Obtém o dia anterior na semana.
 */
const obterDiaAnterior = (dia) => {
  const indice = ORDEM_DIAS.indexOf(dia);

  if (indice === -1) return null;

  return ORDEM_DIAS[(indice + 6) % 7];
};

/**
 * Normaliza os horários de um dia.
 *
 * Formato novo:
 * [
 *   { abertura: '08:00', fecho: '11:30' },
 *   { abertura: '13:00', fecho: '18:00' }
 * ]
 *
 * Também aceita intervalos com propriedades adicionais,
 * como periodo, ativo etc.
 *
 * Formato antigo:
 * { ativo: true, abertura: '08:00', fecho: '18:00' }
 */
const obterIntervalosDoDia = (informacaoDia) => {
  if (!informacaoDia) return [];

  // Novo formato: lista de intervalos.
  if (Array.isArray(informacaoDia)) {
    return informacaoDia.filter((intervalo) => {
      if (!intervalo || typeof intervalo !== 'object') {
        return false;
      }

      if (intervalo.ativo === false) {
        return false;
      }

      return (
        converterHorarioParaMinutos(intervalo.abertura) !== null &&
        converterHorarioParaMinutos(intervalo.fecho) !== null
      );
    });
  }

  // Formato antigo: um único intervalo por dia.
  if (typeof informacaoDia === 'object') {
    if (informacaoDia.ativo === false) return [];

    if (
      converterHorarioParaMinutos(informacaoDia.abertura) !== null &&
      converterHorarioParaMinutos(informacaoDia.fecho) !== null
    ) {
      return [informacaoDia];
    }
  }

  return [];
};

/**
 * Verifica se um horário está dentro de um intervalo.
 *
 * Intervalos normais:
 * 08:00 às 18:00
 *
 * Intervalos que atravessam a meia-noite:
 * 19:00 às 02:00
 *
 * Importante:
 * Quando o intervalo atravessa a meia-noite,
 * considera somente o período a partir da abertura
 * no dia em que foi cadastrado.
 * A continuidade após a meia-noite é verificada
 * separadamente pelo dia anterior.
 */
const estaDentroDoIntervalo = (minutosAtuais, intervalo) => {
  const abertura = converterHorarioParaMinutos(intervalo.abertura);
  const fechamento = converterHorarioParaMinutos(intervalo.fecho);

  if (abertura === null || fechamento === null) {
    return false;
  }

  // Intervalo normal, dentro do mesmo dia.
  if (fechamento > abertura) {
    return minutosAtuais >= abertura && minutosAtuais < fechamento;
  }

  // Intervalo que atravessa a meia-noite.
  if (fechamento < abertura) {
    return minutosAtuais >= abertura;
  }

  // Abertura e fechamento iguais não significam 24 horas.
  return false;
};

/**
 * Trata horários antigos em texto livre.
 *
 * Exemplos:
 * "08:00 às 18:00"
 * "08h às 12h e 13h às 18h"
 * "Funcionamento 24 horas"
 */
const verificarHorarioTexto = (texto) => {
  if (typeof texto !== 'string') return false;

  const textoNormalizado = texto.toLowerCase();

  if (
    textoNormalizado.includes('24h') ||
    textoNormalizado.includes('24 horas') ||
    textoNormalizado.includes('24 hs')
  ) {
    return true;
  }

  const correspondencias = [
    ...textoNormalizado.matchAll(/(\d{1,2})(?::|h)(\d{2})?/g),
  ];

  if (correspondencias.length < 2) {
    return false;
  }

  const formatarHorario = (correspondencia) => {
    const hora = Number(correspondencia[1]);
    const minuto = Number(correspondencia[2] || 0);

    if (
      hora < 0 ||
      hora > 23 ||
      minuto < 0 ||
      minuto > 59
    ) {
      return null;
    }

    return `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`;
  };

  const agora = new Date();
  const minutosAtuais = agora.getHours() * 60 + agora.getMinutes();

  // Verifica os pares de horários encontrados no texto.
  for (let i = 0; i + 1 < correspondencias.length; i += 2) {
    const abertura = formatarHorario(correspondencias[i]);
    const fecho = formatarHorario(correspondencias[i + 1]);

    if (!abertura || !fecho) continue;

    if (
      estaDentroDoIntervalo(minutosAtuais, {
        abertura,
        fecho,
      })
    ) {
      return true;
    }
  }

  return false;
};

/**
 * Verifica se o estabelecimento está aberto agora.
 *
 * Compatível com:
 * - sempreAberto
 * - funcionamento24h
 * - is24h
 * - valores booleanos e strings 'true'
 * - novo formato com vários intervalos por dia
 * - formato antigo com abertura e fecho diretamente no dia
 * - horários recebidos como JSON em texto
 * - formato legado em texto livre
 * - intervalos que atravessam a meia-noite
 */
export const isAbertoAgora = (itemData) => {
  if (!itemData) return false;

  // Permite receber tanto o item completo quanto somente o campo horarios.
  const itemCompleto =
    typeof itemData === 'object' && !Array.isArray(itemData)
      ? itemData
      : null;

  // Funcionamento permanente.
  if (
    itemCompleto &&
    (
      valorVerdadeiro(itemCompleto.sempreAberto) ||
      valorVerdadeiro(itemCompleto.funcionamento24h) ||
      valorVerdadeiro(itemCompleto.is24h)
    )
  ) {
    return true;
  }

  let horariosData =
    itemCompleto && itemCompleto.horarios
      ? itemCompleto.horarios
      : itemData;

  if (!horariosData) return false;

  // Caso os horários cheguem como JSON em texto.
  if (typeof horariosData === 'string') {
    const texto = horariosData.trim();

    try {
      horariosData = JSON.parse(texto);
    } catch {
      // Se não for JSON, trata como texto livre.
      return verificarHorarioTexto(texto);
    }
  }

  // Formato legado em texto livre.
  if (typeof horariosData === 'string') {
    return verificarHorarioTexto(horariosData);
  }

  // A partir daqui, esperamos um objeto com os dias da semana.
  if (
    !horariosData ||
    typeof horariosData !== 'object' ||
    Array.isArray(horariosData)
  ) {
    return false;
  }

  const agora = new Date();

  const diaAtual = obterDia(agora);
  const diaAnterior = obterDiaAnterior(diaAtual);

  const minutosAtuais =
    agora.getHours() * 60 + agora.getMinutes();

  // 1. Verifica todos os intervalos cadastrados para hoje.
  const intervalosHoje = obterIntervalosDoDia(
    horariosData[diaAtual]
  );

  const abertoHoje = intervalosHoje.some((intervalo) =>
    estaDentroDoIntervalo(minutosAtuais, intervalo)
  );

  if (abertoHoje) return true;

  // 2. Verifica se algum intervalo de ontem atravessou
  // a meia-noite e continua em funcionamento hoje.
  if (diaAnterior) {
    const intervalosOntem = obterIntervalosDoDia(
      horariosData[diaAnterior]
    );

    const abertoDesdeOntem = intervalosOntem.some((intervalo) => {
      const abertura = converterHorarioParaMinutos(
        intervalo.abertura
      );

      const fechamento = converterHorarioParaMinutos(
        intervalo.fecho
      );

      if (abertura === null || fechamento === null) {
        return false;
      }

      // Só considera intervalos que atravessam a meia-noite.
      return (
        fechamento < abertura &&
        minutosAtuais < fechamento
      );
    });

    if (abertoDesdeOntem) return true;
  }

  return false;
};
