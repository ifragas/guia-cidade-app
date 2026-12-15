
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  FlatList,
  Dimensions,
  Share,
  Platform,
  ActionSheetIOS,
  Linking,
  StatusBar,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Image } from 'expo-image';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { getFavoritos, toggleFavorito } from '../utils/FavoritosHelper';
import { useThemeColors } from '../utils/ThemeContext';
import { isAbertoAgora } from '../utils/ScheduleHelper';
import api from '../services/api';
import { useCity } from '../context/CityContext';
import OfflineMapCard from '../components/OfflineMapCard';
import SkeletonOverlay from '../components/SkeletonOverlay';
import { obterCache } from '../services/cacheService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const TIME_ZONE = 'America/Sao_Paulo';

const DIAS_SEMANA_LABELS = [
  { id: 'segunda', label: 'Segunda-feira' },
  { id: 'terca', label: 'Terça-feira' },
  { id: 'quarta', label: 'Quarta-feira' },
  { id: 'quinta', label: 'Quinta-feira' },
  { id: 'sexta', label: 'Sexta-feira' },
  { id: 'sabado', label: 'Sábado' },
  { id: 'domingo', label: 'Domingo' },
];

const valorVerdadeiro = (valor) => {
  return valor === true || (
    typeof valor === 'string' &&
    valor.trim().toLowerCase() === 'true'
  );
};

const normalizarHorariosObjeto = (horarios) => {
  if (!horarios) return null;

  let resultado = horarios;

  if (typeof resultado === 'string') {
    try {
      resultado = JSON.parse(resultado);
    } catch {
      return null;
    }
  }

  if (
    !resultado ||
    typeof resultado !== 'object' ||
    Array.isArray(resultado)
  ) {
    return null;
  }

  return resultado;
};

const normalizarIntervalosDoDia = (informacaoDia) => {
  if (!informacaoDia) return [];

  const intervalos = Array.isArray(informacaoDia)
    ? informacaoDia
    : [informacaoDia];

  return intervalos.filter((intervalo) => {
    if (!intervalo || typeof intervalo !== 'object') {
      return false;
    }

    if (
      intervalo.ativo === false ||
      (
        typeof intervalo.ativo === 'string' &&
        intervalo.ativo.toLowerCase() === 'false'
      )
    ) {
      return false;
    }

    return (
      typeof intervalo.abertura === 'string' &&
      intervalo.abertura.trim() !== '' &&
      typeof intervalo.fecho === 'string' &&
      intervalo.fecho.trim() !== ''
    );
  });
};

const normalizarProgramacao = (programacao) => {
  if (!programacao) return [];

  let resultado = programacao;

  if (typeof resultado === 'string') {
    try {
      resultado = JSON.parse(resultado);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(resultado)) return [];

  return resultado
    .filter((periodo) => periodo?.inicio && periodo?.fim)
    .sort(
      (a, b) =>
        new Date(a.inicio).getTime() -
        new Date(b.inicio).getTime()
    );
};

const formatarDataProgramacao = (iso) => {
  if (!iso) return '';

  const data = new Date(iso);

  if (Number.isNaN(data.getTime())) return '';

  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(data);
};

const formatarHoraProgramacao = (iso) => {
  if (!iso) return '';

  const data = new Date(iso);

  if (Number.isNaN(data.getTime())) return '';

  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(data);
};

const formatarTelefoneBR = (numero) => {
  if (!numero) return '';

  const cleaned = String(numero).replace(/\D/g, '');

  if (cleaned.length === 11) {
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7)}`;
  } else if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 6)}-${cleaned.slice(6)}`;
  }

  return cleaned;
};

const getIconeServico = (tipoServico) => {
  const icones = {
    saude: 'hospital',
    seguranca: 'police-badge',
    combustivel: 'gas-station',
    mercado: 'shopping',
    automotivo: 'wrench',
    publico: 'city',
    farmacia: 'pharmacy',
    banco: 'bank',
  };

  return icones[tipoServico] || 'information';
};

export default function DetalhesScreen({ route, navigation }) {
  const initialItem = route.params || {};
  const { id } = initialItem;

  const [item, setItem] = useState(initialItem);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isFavorito, setIsFavorito] = useState(false);
  const [isMapInteracting, setIsMapInteracting] = useState(false);

  const flatListRef = useRef(null);

  const { t } = useTranslation();
  const { colors, isDark } = useThemeColors();
  const { cidadeAtual } = useCity();

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDetalhesCompletos() {
      if (!id) {
        setLoading(false);
        return;
      }

      try {
        let rotaTipo = 'pontos-turisticos';
        const tipoAtual = initialItem.tipo;

        if (tipoAtual) {
          const tLower = tipoAtual.toLowerCase();

          if (
            tLower.includes('restaurante') ||
            tLower.includes('gastronomia')
          ) {
            rotaTipo = 'restaurantes';
          } else if (
            tLower.includes('acomodacao') ||
            tLower.includes('hotel') ||
            tLower.includes('hospedagem')
          ) {
            rotaTipo = 'acomodacoes';
          } else if (
            tLower === 'servicos' ||
            tLower.includes('serviço')
          ) {
            rotaTipo = 'servicos';
          } else if (tLower.includes('evento')) {
            rotaTipo = 'eventos';
          }
        }

        let itemEncontrado = null;

        if (cidadeAtual?.slug) {
          const cacheKey = `cidade_${cidadeAtual.slug}`;
          const dadosCache = await obterCache(cacheKey);

          if (dadosCache && dadosCache[rotaTipo]) {
            console.log(`📴 [Detalhes] Buscando no cache: ${id}`);

            itemEncontrado = dadosCache[rotaTipo].find(
              (el) => String(el.id) === String(id)
            );
          }
        }

        if (!itemEncontrado) {
          console.log(
            `🌐 [Detalhes] Cache não tem o item, buscando na API: ${id}`
          );

          const slugCidade = cidadeAtual?.slug || null;
          const lista = await api.get(`/${rotaTipo}`, slugCidade);

          if (Array.isArray(lista)) {
            itemEncontrado = lista.find(
              (el) => String(el.id) === String(id)
            );
          }
        }

        if (itemEncontrado) {
          console.log(
            '✅ [Detalhes] Item encontrado:',
            itemEncontrado.nome || itemEncontrado.titulo
          );

          setItem((prev) => ({
            ...prev,
            ...itemEncontrado,
          }));
        } else {
          console.warn('⚠️ [Detalhes] Item não encontrado:', id);
        }
      } catch (error) {
        console.error(
          '❌ Erro ao buscar detalhes:',
          error.message
        );
      } finally {
        setLoading(false);
      }
    }

    fetchDetalhesCompletos();
  }, [id, cidadeAtual?.slug]);

  const {
    nome,
    titulo,
    descricao,
    endereco,
    horario,
    recorrenciaDescricao,
    recorrencia,
    programacao,
    horarios,
    sempreAberto,
    whatsapp,
    redesSociais,
    linkExterno,
    imagem,
    imagens,
    tipo,
    latitude,
    longitude,
    coordenadas,
    tipoServico,
    funcionamento24h,
    telefone,
    gratuito,
    preco,
    dataInicio,
    dataFim,
    proximaOcorrencia,
  } = item;

  const displayNome = nome || titulo || 'Detalhes';

  const isServico = tipo?.toLowerCase() === 'servicos';
  const isEvento = tipo?.toLowerCase().includes('evento');

  const programacaoNormalizada = useMemo(
    () => normalizarProgramacao(programacao),
    [programacao]
  );

  const possuiProgramacaoDiaria =
    isEvento &&
    (!recorrencia || recorrencia === 'nenhuma') &&
    programacaoNormalizada.length > 0;

  const is24h =
    valorVerdadeiro(funcionamento24h) ||
    valorVerdadeiro(sempreAberto);

  const ehSempreAberto =
    is24h ||
    (
      typeof horario === 'string' &&
      horario.toLowerCase().includes('sempre')
    );

  const horariosNormalizados = useMemo(
    () => normalizarHorariosObjeto(horarios),
    [horarios]
  );

  const hasHorariosObj =
    !!horariosNormalizados &&
    DIAS_SEMANA_LABELS.some((dia) =>
      normalizarIntervalosDoDia(
        horariosNormalizados[dia.id]
      ).length > 0
    );

  let lat = latitude;
  let lng = longitude;

  if (
    coordenadas &&
    typeof coordenadas === 'string' &&
    coordenadas.includes(',')
  ) {
    const parts = coordenadas.split(',');

    if (parts.length === 2) {
      lat = parts[0].trim();
      lng = parts[1].trim();
    }
  }

  const parsedLat = parseFloat(lat);
  const parsedLng = parseFloat(lng);

  const hasValidCoords =
    !isNaN(parsedLat) && !isNaN(parsedLng);

  const imageList =
    Array.isArray(imagens) && imagens.length > 0
      ? imagens
      : [imagem];

  const estaAberto =
    item.acontecendoAgora !== undefined
      ? item.acontecendoAgora
      : isAbertoAgora(item);

  const whatsappList = useMemo(() => {
    if (typeof whatsapp === 'string' && whatsapp.trim()) {
      return [whatsapp];
    }

    if (Array.isArray(whatsapp)) {
      return whatsapp.filter(Boolean);
    }

    return [];
  }, [whatsapp]);

  useEffect(() => {
    async function checkFavorito() {
      if (!id) return;

      const favs = await getFavoritos();

      if (favs.includes(String(id))) {
        setIsFavorito(true);
      }
    }

    checkFavorito();
  }, [id]);

  const handleToggleFavorito = async () => {
    if (!id) return;

    const atualizados = await toggleFavorito(String(id));

    setIsFavorito(atualizados.includes(String(id)));
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Confira ${displayNome} no Guia Turístico! ${
          endereco ? 'Endereço: ' + endereco : ''
        }`,
      });
    } catch (error) {
      Alert.alert(
        t('error', 'Erro'),
        'Não foi possível partilhar o local.'
      );
    }
  };

  const handleScroll = (event) => {
    const slide = Math.round(
      event.nativeEvent.contentOffset.x / SCREEN_WIDTH
    );

    if (
      slide !== activeIndex &&
      slide >= 0 &&
      slide < imageList.length
    ) {
      setActiveIndex(slide);
    }
  };

  const scrollToIndex = (index) => {
    if (index >= 0 && index < imageList.length) {
      flatListRef.current?.scrollToIndex({
        index,
        animated: true,
      });

      setActiveIndex(index);
    }
  };

  const abrirTelefone = async (numero) => {
    if (!numero) return;

    const cleanNum = String(numero).replace(/\D/g, '');

    try {
      const supported = await Linking.canOpenURL(`tel:${cleanNum}`);

      if (supported) {
        await Linking.openURL(`tel:${cleanNum}`);
      } else {
        Alert.alert(
          t('error', 'Erro'),
          'Não foi possível abrir o discador.'
        );
      }
    } catch (err) {
      Alert.alert(
        t('error', 'Erro'),
        'Erro ao abrir o discador.'
      );
    }
  };

  const abrirWhatsapp = async (numero) => {
    const cleanNum = String(numero).replace(/\D/g, '');

    try {
      const supported = await Linking.canOpenURL(
        `https://wa.me/55${cleanNum}`
      );

      if (supported) {
        await Linking.openURL(
          `https://wa.me/55${cleanNum}`
        );
      } else {
        Alert.alert(
          t('error', 'Erro'),
          'Não foi possível abrir o WhatsApp.'
        );
      }
    } catch (err) {
      Alert.alert(
        t('error', 'Erro'),
        'Erro ao abrir WhatsApp.'
      );
    }
  };

  const abrirLinkExterno = async (urlLink) => {
    if (!urlLink) return;

    let targetUrl = urlLink.trim();

    if (
      !targetUrl.startsWith('http://') &&
      !targetUrl.startsWith('https://')
    ) {
      targetUrl = `https://${targetUrl}`;
    }

    try {
      await Linking.openURL(targetUrl);
    } catch (err) {
      Alert.alert(
        t('error', 'Erro'),
        'Não foi possível abrir o link.'
      );
    }
  };

  const abrirRedeSocial = async (url) => {
    if (!url) return;

    let targetUrl = url.trim();

    if (
      !targetUrl.startsWith('http://') &&
      !targetUrl.startsWith('https://')
    ) {
      targetUrl = `https://${targetUrl}`;
    }

    try {
      await Linking.openURL(targetUrl);
    } catch (err) {
      Alert.alert(
        t('error', 'Erro'),
        'Não foi possível abrir o link.'
      );
    }
  };

  const abrirNoMapa = () => {
    if (!hasValidCoords) {
      Alert.alert(
        t('locationUnavailable', 'Localização indisponível')
      );
      return;
    }

    const label = encodeURIComponent(displayNome || 'Local');

    const opcoes = [
      {
        label: 'Google Maps',
        url:
          Platform.OS === 'ios'
            ? `comgooglemaps://?q=${parsedLat},${parsedLng}&center=${parsedLat},${parsedLng}`
            : `geo:${parsedLat},${parsedLng}?q=${parsedLat},${parsedLng}(${label})`,
        fallbackUrl: `https://www.google.com/maps/search/?api=1&query=${parsedLat},${parsedLng}`,
      },
      {
        label: 'Waze',
        url: `waze://?ll=${parsedLat},${parsedLng}&navigate=yes`,
        fallbackUrl: `https://waze.com/ul?ll=${parsedLat},${parsedLng}&navigate=yes`,
      },
    ];

    if (Platform.OS === 'ios') {
      opcoes.unshift({
        label: 'Apple Maps',
        url: `maps://?q=${label}&ll=${parsedLat},${parsedLng}`,
        fallbackUrl: `maps://?q=${label}&ll=${parsedLat},${parsedLng}`,
      });
    }

    const executarAbertura = async (url, fallbackUrl) => {
      try {
        const supported = await Linking.canOpenURL(url);

        if (supported) {
          await Linking.openURL(url);
        } else {
          await Linking.openURL(fallbackUrl);
        }
      } catch (err) {
        await Linking.openURL(fallbackUrl);
      }
    };

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: [
            ...opcoes.map((o) => o.label),
            'Cancelar',
          ],
          cancelButtonIndex: opcoes.length,
          title: 'Como deseja navegar?',
          message: `Escolha o app para traçar a rota até ${displayNome}`,
        },
        (buttonIndex) => {
          if (buttonIndex < opcoes.length) {
            const escolha = opcoes[buttonIndex];

            executarAbertura(
              escolha.url,
              escolha.fallbackUrl
            );
          }
        }
      );
    } else {
      Alert.alert(
        'Como deseja navegar?',
        `Escolha o app para traçar a rota até ${displayNome}`,
        [
          ...opcoes.map((opcao) => ({
            text: opcao.label,
            onPress: () =>
              executarAbertura(
                opcao.url,
                opcao.fallbackUrl
              ),
          })),
          {
            text: 'Cancelar',
            style: 'cancel',
          },
        ],
        { cancelable: true }
      );
    }
  };

  const hasRedesSociais =
    redesSociais &&
    (
      redesSociais.instagram ||
      redesSociais.facebook ||
      redesSociais.tiktok
    );

  const formatarPeriodoEvento = () => {
    if (!dataInicio) return 'Data não especificada';

    const diasSemana = [
      'Domingo',
      'Segunda-feira',
      'Terça-feira',
      'Quarta-feira',
      'Quinta-feira',
      'Sexta-feira',
      'Sábado',
    ];

    const dtInicio = new Date(
      dataInicio.includes('T')
        ? dataInicio
        : dataInicio + 'T00:00:00'
    );

    const diaSemanaInicio = diasSemana[dtInicio.getDay()];
    const dataInicioStr = dtInicio.toLocaleDateString('pt-BR');

    const horaInicioStr = dtInicio.toLocaleTimeString(
      'pt-BR',
      {
        hour: '2-digit',
        minute: '2-digit',
      }
    );

    if (dataFim && dataFim !== dataInicio) {
      const dtFim = new Date(
        dataFim.includes('T')
          ? dataFim
          : dataFim + 'T23:59:59'
      );

      const diaSemanaFim = diasSemana[dtFim.getDay()];
      const dataFimStr = dtFim.toLocaleDateString('pt-BR');

      const horaFimStr = dtFim.toLocaleTimeString(
        'pt-BR',
        {
          hour: '2-digit',
          minute: '2-digit',
        }
      );

      const exibirHoraInicio =
        horaInicioStr !== '00:00'
          ? ` às ${horaInicioStr}`
          : '';

      const exibirHoraFim =
        horaFimStr !== '00:00' && horaFimStr !== '23:59'
          ? ` às ${horaFimStr}`
          : '';

      return `Inicia ${diaSemanaInicio}, ${dataInicioStr}${exibirHoraInicio} e encerra em ${diaSemanaFim}, ${dataFimStr}${exibirHoraFim}`;
    }

    if (proximaOcorrencia && proximaOcorrencia.inicio) {
      const hInicio = new Date(
        proximaOcorrencia.inicio
      ).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      });

      const hFim = proximaOcorrencia.fim
        ? new Date(
            proximaOcorrencia.fim
          ).toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : '';

      return `${diaSemanaInicio}, ${dataInicioStr} das ${hInicio} às ${hFim}`;
    }

    return `${diaSemanaInicio}, ${dataInicioStr}`;
  };

  let displayHorario = 'Horário não informado';

  if (isEvento) {
    if (
      recorrenciaDescricao &&
      recorrenciaDescricao !== 'Evento único'
    ) {
      displayHorario = `${recorrenciaDescricao} (Válido de ${formatarPeriodoEvento()})`;
    } else {
      displayHorario = formatarPeriodoEvento();
    }
  } else {
    if (ehSempreAberto) {
      displayHorario = 'Sempre aberto';
    } else if (
      typeof horario === 'string' &&
      horario.trim() !== ''
    ) {
      displayHorario = horario;
    }
  }

  return (
    <View
      style={[
        styles.mainWrapper,
        { backgroundColor: colors.background },
      ]}
    >
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle="light-content"
      />

      {loading && (
        <SkeletonOverlay visible={true} type="details" />
      )}

      <ScrollView
        style={{ flex: 1, opacity: loading ? 0 : 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 5 }}
        scrollEnabled={!isMapInteracting}
        nestedScrollEnabled={true}
        overScrollMode="never"
        bounces={false}
        scrollEventThrottle={16}
        removeClippedSubviews={true}
      >
        <View style={styles.carouselContainer}>
          <FlatList
            ref={flatListRef}
            data={imageList}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(_, index) => index.toString()}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            renderItem={({ item: imgUri }) => (
              <Image
                source={{
                  uri:
                    imgUri ||
                    'https://images.unsplash.com/photo-1432821596592-e2c18b78144f',
                }}
                style={styles.carouselImage}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            )}
          />

          <TouchableOpacity
            style={styles.floatingBackButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.8}
          >
            <Ionicons
              name="arrow-back"
              size={20}
              color="#fff"
            />
          </TouchableOpacity>

          <View style={styles.floatingActionsRow}>
            <TouchableOpacity
              style={styles.floatingActionButton}
              onPress={handleShare}
              activeOpacity={0.8}
            >
              <Ionicons
                name="share-social-outline"
                size={18}
                color="#fff"
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.floatingActionButton}
              onPress={handleToggleFavorito}
              activeOpacity={0.8}
            >
              <Ionicons
                name={isFavorito ? 'heart' : 'heart-outline'}
                size={18}
                color={isFavorito ? '#ff3b30' : '#fff'}
              />
            </TouchableOpacity>
          </View>

          {imageList.length > 1 && activeIndex > 0 && (
            <TouchableOpacity
              style={[styles.arrowButton, { left: 14 }]}
              onPress={() => scrollToIndex(activeIndex - 1)}
            >
              <Ionicons
                name="chevron-back"
                size={20}
                color="#FFF"
              />
            </TouchableOpacity>
          )}

          {imageList.length > 1 &&
            activeIndex < imageList.length - 1 && (
              <TouchableOpacity
                style={[styles.arrowButton, { right: 14 }]}
                onPress={() => scrollToIndex(activeIndex + 1)}
              >
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color="#FFF"
                />
              </TouchableOpacity>
            )}

          {imageList.length > 1 && (
            <View style={styles.paginationContainer}>
              {imageList.map((_, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.dot,
                    activeIndex === idx
                      ? styles.activeDot
                      : styles.inactiveDot,
                  ]}
                />
              ))}
            </View>
          )}
        </View>

        <View
          style={[
            styles.sheetContentContainer,
            { backgroundColor: colors.background },
          ]}
        >
          <View style={styles.headerTitleRow}>
            <View style={styles.typeBadge}>
              <Text style={styles.typeBadgeText}>
                {tipo || 'Atração'}
              </Text>
            </View>

            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: estaAberto
                    ? 'rgba(16, 185, 129, 0.15)'
                    : 'rgba(225, 29, 72, 0.15)',
                  borderColor: estaAberto
                    ? '#10b981'
                    : '#e11d48',
                },
              ]}
            >
              <Text
                style={{
                  color: estaAberto ? '#10b981' : '#e11d48',
                  fontWeight: 'bold',
                  fontSize: 11,
                }}
              >
                {isEvento
                  ? estaAberto
                    ? '● Acontecendo Agora'
                    : '● Em Breve'
                  : ehSempreAberto
                    ? '● Sempre Aberto'
                    : estaAberto
                      ? '● Aberto Agora'
                      : '● Fechado'}
              </Text>
            </View>
          </View>

          <Text
            style={[
              styles.titulo,
              { color: colors.textPrimary },
            ]}
          >
            {displayNome}
          </Text>

          {isServico && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
                marginBottom: 16,
              }}
            >
              {is24h && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: '#dc2626',
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 8,
                  }}
                >
                  <Ionicons
                    name="time"
                    size={14}
                    color="#fff"
                  />

                  <Text
                    style={{
                      color: '#fff',
                      fontSize: 12,
                      fontWeight: 'bold',
                      marginLeft: 4,
                    }}
                  >
                    24 HORAS
                  </Text>
                </View>
              )}

              {tipoServico && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: isDark
                      ? '#334155'
                      : '#f1f5f9',
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 8,
                  }}
                >
                  <MaterialCommunityIcons
                    name={getIconeServico(tipoServico)}
                    size={18}
                    color={isDark ? '#94a3b8' : '#475569'}
                  />

                  <Text
                    style={{
                      color: isDark ? '#cbd5e1' : '#334155',
                      fontSize: 14,
                      fontWeight: '600',
                      marginLeft: 6,
                      textTransform: 'capitalize',
                    }}
                  >
                    {tipoServico}
                  </Text>
                </View>
              )}
            </View>
          )}

          {isEvento && (
            <View style={styles.secao}>
              <Text
                style={[
                  styles.secaoTitulo,
                  { color: colors.textPrimary },
                ]}
              >
                Ingresso / Valor
              </Text>

              <View
                style={[
                  styles.infoRow,
                  {
                    backgroundColor: isDark
                      ? '#1e1e1e'
                      : '#f8fafc',
                    padding: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="ticket-outline"
                  size={18}
                  color="#10b981"
                  style={{ marginRight: 8 }}
                />

                <Text
                  style={[
                    styles.texto,
                    {
                      color: colors.textPrimary,
                      fontWeight: '600',
                      flex: 1,
                    },
                  ]}
                >
                  {gratuito
                    ? 'Gratuito'
                    : preco
                      ? `R$ ${preco}`
                      : 'Valor não informado'}
                </Text>
              </View>
            </View>
          )}

          <View style={styles.secao}>
            <Text
              style={[
                styles.secaoTitulo,
                { color: colors.textPrimary },
              ]}
            >
              {isEvento
                ? 'Data e Horário'
                : t('schedule', 'Horário de Funcionamento')}
            </Text>

            {possuiProgramacaoDiaria ? (
              <View style={styles.horariosListaContainer}>
                {programacaoNormalizada.map((periodo, index) => (
                  <View
                    key={`programacao-${index}`}
                    style={[
                      styles.horarioRowItem,
                      {
                        backgroundColor:
                          colors.cardBackground ||
                          (isDark ? '#1e1e1e' : '#f8fafc'),
                        borderWidth: 1,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        marginBottom: 6,
                      }}
                    >
                      <Ionicons
                        name="calendar-outline"
                        size={16}
                        color="#0ea5e9"
                        style={{ marginRight: 8 }}
                      />

                      <Text
                        style={[
                          styles.horarioDiaLabel,
                          {
                            color: colors.textPrimary,
                            textTransform: 'capitalize',
                            flex: 1,
                          },
                        ]}
                      >
                        {formatarDataProgramacao(periodo.inicio)}
                      </Text>
                    </View>

                    <View style={styles.intervaloItem}>
                      <Ionicons
                        name="time-outline"
                        size={15}
                        color="#10b981"
                      />

                      <Text style={styles.horarioHorasText}>
                        {formatarHoraProgramacao(periodo.inicio)}
                        {' às '}
                        {formatarHoraProgramacao(periodo.fim)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : ehSempreAberto ? (
              <View
                style={[
                  styles.sempreAbertoBox,
                  {
                    backgroundColor: isDark
                      ? '#1e1e1e'
                      : '#f9fafb',
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="time-outline"
                  size={18}
                  color="#10b981"
                />

                <Text
                  style={[
                    styles.sempreAbertoText,
                    { color: colors.textSecondary },
                  ]}
                >
                  Este local possui acesso livre a qualquer momento,
                  sem restrição de horários.
                </Text>
              </View>
            ) : hasHorariosObj ? (
              <View style={styles.horariosListaContainer}>
                {DIAS_SEMANA_LABELS.map((dia) => {
                  const intervalos = normalizarIntervalosDoDia(
                    horariosNormalizados[dia.id]
                  );

                  return (
                    <View
                      key={dia.id}
                      style={[
                        styles.horarioRowItem,
                        {
                          backgroundColor:
                            colors.cardBackground ||
                            (isDark ? '#1e1e1e' : '#f8fafc'),
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.horarioDiaLabel,
                          { color: colors.textPrimary },
                        ]}
                      >
                        {dia.label}
                      </Text>

                      {intervalos.length > 0 ? (
                        <View style={styles.intervalosContainer}>
                          {intervalos.map((intervalo, index) => (
                            <View
                              key={`${dia.id}-${index}`}
                              style={styles.intervaloItem}
                            >
                              <Ionicons
                                name="time-outline"
                                size={14}
                                color="#10b981"
                              />

                              <Text style={styles.horarioHorasText}>
                                {intervalo.abertura} às {intervalo.fecho}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : (
                        <Text style={styles.horarioFechadoText}>
                          Fechado
                        </Text>
                      )}
                    </View>
                  );
                })}
              </View>
            ) : (
              <View
                style={[
                  styles.infoRow,
                  {
                    backgroundColor: isDark
                      ? '#1e1e1e'
                      : '#f8fafc',
                    padding: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="calendar-outline"
                  size={18}
                  color="#10b981"
                  style={{ marginRight: 8 }}
                />

                <Text
                  style={[
                    styles.texto,
                    {
                      color: colors.textPrimary,
                      flex: 1,
                      lineHeight: 20,
                    },
                  ]}
                >
                  {displayHorario}
                </Text>
              </View>
            )}
          </View>

          {telefone && String(telefone).trim() !== '' && (
            <View style={styles.secao}>
              <Text
                style={[
                  styles.secaoTitulo,
                  { color: colors.textPrimary },
                ]}
              >
                Ligar (Telefone Fixo)
              </Text>

              <TouchableOpacity
                style={[
                  styles.infoRowLink,
                  { borderColor: colors.border },
                ]}
                onPress={() => abrirTelefone(telefone)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="call-outline"
                  size={18}
                  color="#10b981"
                  style={{ marginRight: 8 }}
                />

                <Text
                  style={[
                    styles.textoLink,
                    { color: '#10b981', flex: 1 },
                  ]}
                >
                  {formatarTelefoneBR(telefone)}
                </Text>

                <Ionicons
                  name="call"
                  size={16}
                  color="#10b981"
                />
              </TouchableOpacity>
            </View>
          )}

          {linkExterno && String(linkExterno).trim() !== '' && (
            <View style={styles.secao}>
              <Text
                style={[
                  styles.secaoTitulo,
                  { color: colors.textPrimary },
                ]}
              >
                Link Externo / Mais Informações
              </Text>

              <TouchableOpacity
                style={[
                  styles.infoRowLink,
                  {
                    backgroundColor: isDark
                      ? '#1e1e1e'
                      : '#f8fafc',
                    borderColor: colors.border,
                  },
                ]}
                onPress={() => abrirLinkExterno(linkExterno)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="globe-outline"
                  size={18}
                  color="#10b981"
                  style={{ marginRight: 8 }}
                />

                <Text
                  style={[
                    styles.textoLink,
                    { color: '#10b981', flex: 1 },
                  ]}
                  numberOfLines={1}
                >
                  {linkExterno}
                </Text>

                <Ionicons
                  name="open-outline"
                  size={16}
                  color="#10b981"
                  style={{ marginLeft: 4 }}
                />
              </TouchableOpacity>
            </View>
          )}

          {whatsappList.length > 0 && (
            <View style={styles.secao}>
              <Text
                style={[
                  styles.secaoTitulo,
                  { color: colors.textPrimary },
                ]}
              >
                WhatsApp
              </Text>

              <View style={styles.whatsappContainer}>
                {whatsappList.map((num, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.btnWhatsapp}
                    onPress={() => abrirWhatsapp(num)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="logo-whatsapp"
                      size={18}
                      color="#fff"
                    />

                    <Text style={styles.btnWhatsappText}>
                      {formatarTelefoneBR(num)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {hasRedesSociais && (
            <View style={styles.secao}>
              <Text
                style={[
                  styles.secaoTitulo,
                  { color: colors.textPrimary },
                ]}
              >
                Redes Sociais
              </Text>

              <View style={styles.redesContainer}>
                {redesSociais.instagram && (
                  <TouchableOpacity
                    style={[
                      styles.btnRedeSocial,
                      { backgroundColor: '#e1306c' },
                    ]}
                    onPress={() =>
                      abrirRedeSocial(redesSociais.instagram)
                    }
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="logo-instagram"
                      size={18}
                      color="#fff"
                    />

                    <Text style={styles.btnRedeText}>
                      Instagram
                    </Text>
                  </TouchableOpacity>
                )}

                {redesSociais.facebook && (
                  <TouchableOpacity
                    style={[
                      styles.btnRedeSocial,
                      { backgroundColor: '#1877f2' },
                    ]}
                    onPress={() =>
                      abrirRedeSocial(redesSociais.facebook)
                    }
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="logo-facebook"
                      size={18}
                      color="#fff"
                    />

                    <Text style={styles.btnRedeText}>
                      Facebook
                    </Text>
                  </TouchableOpacity>
                )}

                {redesSociais.tiktok && (
                  <TouchableOpacity
                    style={[
                      styles.btnRedeSocial,
                      { backgroundColor: '#000000' },
                    ]}
                    onPress={() =>
                      abrirRedeSocial(redesSociais.tiktok)
                    }
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="logo-tiktok"
                      size={18}
                      color="#fff"
                    />

                    <Text style={styles.btnRedeText}>
                      TikTok
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          <View style={styles.secao}>
            <Text
              style={[
                styles.secaoTitulo,
                { color: colors.textPrimary },
              ]}
            >
              {t('description', 'Descrição')}
            </Text>

            <Text
              style={[
                styles.texto,
                { color: colors.textSecondary },
              ]}
            >
              {descricao || 'Descrição não disponível.'}
            </Text>
          </View>

          {endereco && (
            <View style={styles.secao}>
              <Text
                style={[
                  styles.secaoTitulo,
                  { color: colors.textPrimary },
                ]}
              >
                {t('address', 'Endereço')}
              </Text>

              <View style={styles.infoRow}>
                <Ionicons
                  name="location-outline"
                  size={16}
                  color={colors.textSecondary}
                  style={{ marginRight: 6 }}
                />

                <Text
                  style={[
                    styles.texto,
                    {
                      color: colors.textSecondary,
                      flex: 1,
                    },
                  ]}
                >
                  {endereco}
                </Text>
              </View>
            </View>
          )}

          <OfflineMapCard
            latitude={lat}
            longitude={lng}
            nome={displayNome}
            endereco={endereco}
            isDark={isDark}
          />

          {hasValidCoords && (
            <TouchableOpacity
              style={styles.botaoMapaEstilizado}
              onPress={abrirNoMapa}
              activeOpacity={0.85}
            >
              <Ionicons
                name="map"
                size={18}
                color="#fff"
                style={{ marginRight: 8 }}
              />

              <Text style={styles.botaoMapaTexto}>
                📍 {t('openInMaps', 'Ver rota no mapa')}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  mainWrapper: {
    flex: 1,
  },

  carouselContainer: {
    width: SCREEN_WIDTH,
    height: 310,
    position: 'relative',
  },

  carouselImage: {
    width: SCREEN_WIDTH,
    height: 310,
  },

  floatingBackButton: {
    position: 'absolute',
    top: 48,
    left: 20,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },

  floatingActionsRow: {
    position: 'absolute',
    top: 48,
    right: 20,
    flexDirection: 'row',
    gap: 10,
    zIndex: 10,
  },

  floatingActionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  arrowButton: {
    position: 'absolute',
    top: '45%',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 18,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },

  paginationContainer: {
    position: 'absolute',
    bottom: 35,
    flexDirection: 'row',
    alignSelf: 'center',
    zIndex: 10,
  },

  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginHorizontal: 3,
  },

  activeDot: {
    backgroundColor: '#FFF',
    width: 16,
  },

  inactiveDot: {
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },

  sheetContentContainer: {
    flex: 1,
    marginTop: -28,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 20,
    paddingTop: 24,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },

  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },

  typeBadge: {
    backgroundColor: 'rgba(0, 102, 204, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },

  typeBadgeText: {
    color: '#0066cc',
    fontSize: 12,
    fontWeight: 'bold',
  },

  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },

  titulo: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
    lineHeight: 30,
  },

  secao: {
    marginBottom: 20,
  },

  secaoTitulo: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  infoRowLink: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },

  textoLink: {
    fontSize: 13,
    fontWeight: '600',
  },

  texto: {
    fontSize: 14,
    lineHeight: 20,
  },

  whatsappContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  btnWhatsapp: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#25D366',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    gap: 6,
  },

  btnWhatsappText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 13,
  },

  redesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  btnRedeSocial: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    gap: 6,
  },

  btnRedeText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 13,
  },

  sempreAbertoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },

  sempreAbertoText: {
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },

  horariosListaContainer: {
    gap: 8,
  },

  horarioRowItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    gap: 8,
  },

  horarioDiaLabel: {
    fontSize: 14,
    fontWeight: '700',
  },

  intervalosContainer: {
    gap: 7,
  },

  intervaloItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  horarioHorasText: {
    fontSize: 13,
    color: '#10b981',
    fontWeight: '600',
  },

  horarioFechadoText: {
    fontSize: 13,
    color: '#e11d48',
    fontWeight: '600',
  },

  botaoMapaEstilizado: {
    backgroundColor: '#0066cc',
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 100,
    elevation: 4,
    shadowColor: '#0066cc',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },

  botaoMapaTexto: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
});
