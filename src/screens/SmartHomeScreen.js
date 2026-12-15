
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';

import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';

import { useCity } from '../context/CityContext';
import { calcularDistancia } from '../utils/LocationHelper';
import { obterCache } from '../services/cacheService';
import api from '../services/api';
import useConnectivity from '../hooks/useConnectivity';
import OfflineBanner from '../components/OfflineBanner';
import LocationCard from '../components/LocationCard';

const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const MAP_LIB_URL = 'https://unpkg.com/maplibre-gl@3.6.2/dist/maplibre-gl.js';
const MAP_CSS_URL = 'https://unpkg.com/maplibre-gl@3.6.2/dist/maplibre-gl.css';

const DEFAULT_REGION = {
  latitude: -29.6419,
  longitude: -50.4503,
};

// Distância máxima para considerar dois locais como
// pertencentes ao mesmo endereço.
const SPIDERFY_DISTANCE_METERS = 20;

const CATEGORY_STYLES = {
  turismo: '#0ea5e9',
  gastronomia: '#f59e0b',
  hospedagem: '#8b5cf6',
  servicos: '#10b981',
  evento: '#6366f1',
};

const CATEGORY_ICONS = {
  turismo: 'location',
  gastronomia: 'restaurant',
  hospedagem: 'bed',
  servicos: 'business',
  evento: 'calendar',
};

const SERVICOS_SUBICONS = {
  saude: 'medkit',
  seguranca: 'police',
  combustivel: 'car-sport',
  mercado: 'cart',
  automotivo: 'construct',
  publico: 'briefcase',
  farmacia: 'pill',
  banco: 'cash',
};

const CATEGORIAS_FILTRO = [
  { id: 'todos', label: 'Todos', icone: 'apps' },
  { id: 'turismo', label: 'Turismo', icone: 'location' },
  { id: 'gastronomia', label: 'Restaurantes', icone: 'restaurant' },
  { id: 'hospedagem', label: 'Acomodações', icone: 'bed' },
  { id: 'servicos', label: 'Serviços', icone: 'business' },
  { id: 'evento', label: 'Eventos', icone: 'calendar' },
];

// ======================================================
// ÍCONES SVG
// ======================================================

function obterSVGIcone(nome) {
  const d = {
    location:
      '<path d="M24 5C15.7 5 9 11.7 9 20c0 10.5 15 27 15 27s15-16.5 15-27C39 11.7 32.3 5 24 5Z" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><circle cx="24" cy="20" r="5" fill="#fff"/>',

    restaurant:
      '<path d="M14 7v13M8 7v8c0 4 3 6 6 6s6-2 6-6V7M14 21v22" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M34 7v36M34 7c-7 5-8 15-8 21h8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',

    bed:
      '<path d="M7 39V12M7 31h34v8M41 23v16M7 23h34" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M12 23v-6c0-3 2-5 5-5h5c3 0 5 2 5 5v6" fill="none" stroke="#fff" stroke-width="4"/>',

    business:
      '<path d="M9 43V9h30v34M5 43h38M17 17h4M27 17h4M17 26h4M27 26h4M20 43V34h8v9" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',

    calendar:
      '<rect x="7" y="10" width="34" height="31" rx="4" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M16 6v7M32 6v7M7 19h34" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="17" cy="27" r="2.2" fill="#fff"/><circle cx="24" cy="27" r="2.2" fill="#fff"/><circle cx="31" cy="27" r="2.2" fill="#fff"/><circle cx="17" cy="34" r="2.2" fill="#fff"/><circle cx="24" cy="34" r="2.2" fill="#fff"/>',

    medkit:
      '<rect x="6" y="15" width="36" height="28" rx="4" fill="none" stroke="#fff" stroke-width="4"/><path d="M17 15V9h14v6M24 21v16M16 29h16" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',

    police:
      '<path d="M11 15l13-6 13 6-3 6H14l-3-6Z" fill="none" stroke="#fff" stroke-width="3.8" stroke-linejoin="round"/><circle cx="24" cy="14" r="1.8" fill="#fff"/><path d="M16 21v3a8 8 0 0 0 16 0v-3" fill="none" stroke="#fff" stroke-width="3.8" stroke-linecap="round"/><path d="M10 42c1.5-6 6.5-9 14-9s12.5 3 14 9" fill="none" stroke="#fff" stroke-width="3.8" stroke-linecap="round"/>',

    'car-sport':
      '<path d="m8 28 4-11c1-3 3-5 6-5h12c3 0 5 2 6 5l4 11v11H8Z" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M12 28h24M15 36h1M33 36h1M14 22h20" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',

    cart:
      '<path d="M6 9h5l5 25h22l5-18H13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="19" cy="41" r="3" fill="#fff"/><circle cx="35" cy="41" r="3" fill="#fff"/>',

    construct:
      '<path d="m13 8 9 9-5 5-9-9 5-5ZM29 26l5-5 10 10-5 5-10-10ZM20 22 8 34l7 7 12-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',

    briefcase:
      '<rect x="6" y="16" width="36" height="26" rx="4" fill="none" stroke="#fff" stroke-width="4"/><path d="M17 16v-6h14v6M6 27h36M21 27v5h6v-5" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>',

    pill:
      '<path d="M13 39a10 10 0 0 1 0-14l12-12a10 10 0 0 1 14 14L27 39a10 10 0 0 1-14 0Z" fill="none" stroke="#fff" stroke-width="4"/><path d="m18 20 14 14" fill="none" stroke="#fff" stroke-width="4"/>',

    cash:
      '<rect x="5" y="12" width="38" height="28" rx="4" fill="none" stroke="#fff" stroke-width="4"/><circle cx="24" cy="26" r="7" fill="none" stroke="#fff" stroke-width="4"/><path d="M10 18h2M36 34h2" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',

    'information-circle':
      '<circle cx="24" cy="24" r="18" fill="none" stroke="#fff" stroke-width="4"/><path d="M24 22v12M24 15v1" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">${d[nome] || d['information-circle']}</svg>`;
}

// ======================================================
// PIN PERSONALIZADO
// ======================================================

function obterSVGPin(nome, cor) {
  const svgIcone = obterSVGIcone(nome);

  const conteudoIcone = svgIcone
    .replace(/^.*?<svg[^>]*>/s, '')
    .replace(/<\/svg>\s*$/, '');

  return `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="64"
      height="76"
      viewBox="0 0 64 76"
    >
      <path
        d="
          M32 3
          C15.98 3 3 15.98 3 32
          C3 48 20.5 65.5 29.1 72.5
          C30.8 73.9 33.2 73.9 34.9 72.5
          C43.5 65.5 61 48 61 32
          C61 15.98 48.02 3 32 3
          Z
        "
        fill="${cor}"
        stroke="#FFFFFF"
        stroke-width="3"
        stroke-linejoin="round"
      />

      <g transform="translate(12 12) scale(0.83)">
        ${conteudoIcone}
      </g>
    </svg>
  `;
}

// ======================================================
// DISTÂNCIA ENTRE COORDENADAS
// ======================================================

function calcularDistanciaMetros(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const rad = valor => valor * Math.PI / 180;

  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) *
    Math.cos(rad(lat2)) *
    Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(
    Math.sqrt(a),
    Math.sqrt(1 - a)
  );

  return R * c;
}

// ======================================================
// CONSTRUÇÃO DO MAPA
// ======================================================

function criarHTMLMapa(pontos, centro) {
  const pontosProcessados = pontos.map((ponto, index) => {
    let iconName =
      CATEGORY_ICONS[ponto.categoriaKey] ||
      'information-circle';

    const pinColor =
      CATEGORY_STYLES[ponto.categoriaKey] ||
      '#10b981';

    if (ponto.categoriaKey === 'servicos') {
      const subTipo = String(
        ponto.tipoServico || ''
      ).toLowerCase().trim();

      const chave = Object.keys(SERVICOS_SUBICONS).find(
        k => subTipo.includes(k)
      );

      iconName =
        SERVICOS_SUBICONS[subTipo] ||
        (chave ? SERVICOS_SUBICONS[chave] : 'business');
    }

    return {
      index,
      id: ponto.id,
      nome: ponto.nome || ponto.titulo || 'Local',
      lat: Number(ponto.lat),
      lng: Number(ponto.lng),
      cor: pinColor,
      icone: iconName,
      prioridade: ponto.categoriaKey === 'evento' ? 10 : 0,
      pinId: `pin-${iconName}-${pinColor.replace('#', '')}`,
    };
  });

  const pontosJSON = JSON.stringify(
    pontosProcessados
  ).replace(/</g, '\\u003c');

  const iconesUnicos = [
    ...new Map(
      pontosProcessados.map(p => [
        p.pinId,
        {
          id: p.pinId,
          icone: p.icone,
          cor: p.cor,
        },
      ])
    ).values(),
  ];

  const pinsSVGJSON = JSON.stringify(
    Object.fromEntries(
      iconesUnicos.map(pin => [
        pin.id,
        obterSVGPin(pin.icone, pin.cor),
      ])
    )
  ).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>

<meta
  name="viewport"
  content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no"
/>

<link href="${MAP_CSS_URL}" rel="stylesheet"/>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body, #map {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #e8edf2;
}

.user-pin {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #2563eb;
  border: 4px solid white;
  box-shadow: 0 2px 8px rgba(0,0,0,0.4);
}

/* =========================================
   MARCADORES DE ENDEREÇOS COMPARTILHADOS
========================================= */

.marcador-compartilhado {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 4.5px;
  padding: 0 3px;
  width: max-content;
  pointer-events: auto;
  white-space: nowrap;
}

.marcador-compartilhado button {
  width: 24px;
  height: 28.5px;
  min-width: 24px;
  min-height: 28.5px;
  padding: 0;
  margin: 0;
  border: none;
  outline: none;
  background: transparent;
  cursor: pointer;
  pointer-events: auto;
  display: block;
  flex-shrink: 0;
  -webkit-tap-highlight-color: transparent;
}

.marcador-compartilhado button:active {
  opacity: 0.75;
}

.marcador-compartilhado button svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.marcador-compartilhado .map-pin-item {
  pointer-events: auto;
}

.maplibregl-ctrl-group {
  border-radius: 12px !important;
  overflow: hidden;
}

.maplibregl-ctrl-attrib {
  font-size: 9px !important;
}
</style>
</head>

<body>
<div id="map"></div>

<script src="${MAP_LIB_URL}"><\/script>

<script>
const PONTOS = ${pontosJSON};

const CENTRO = [
  ${centro.longitude},
  ${centro.latitude}
];

const PINS_SVG = ${pinsSVGJSON};

let map = null;
let userMarker = null;

const marcadoresCompartilhados = [];

// Envia mensagens para o React Native.
function enviarMensagem(d) {
  if (
    window.ReactNativeWebView &&
    window.ReactNativeWebView.postMessage
  ) {
    window.ReactNativeWebView.postMessage(
      JSON.stringify(d)
    );
  }
}

// ======================================================
// SINCRONIZAÇÃO DO TAMANHO DOS PINS COM O ZOOM
// ======================================================

// Mantém os mesmos níveis de escala utilizados
// na propriedade icon-size da camada MapLibre.
function calcularEscalaPin(zoom) {
  const niveis = [
    [3, 0.55],
    [6, 0.65],
    [9, 0.75],
    [12, 0.85],
    [15, 0.95],
    [18, 1.05]
  ];

  if (zoom <= niveis[0][0]) {
    return niveis[0][1];
  }

  if (zoom >= niveis[niveis.length - 1][0]) {
    return niveis[niveis.length - 1][1];
  }

  for (let i = 0; i < niveis.length - 1; i++) {
    const zoomInicial = niveis[i][0];
    const escalaInicial = niveis[i][1];

    const zoomFinal = niveis[i + 1][0];
    const escalaFinal = niveis[i + 1][1];

    if (zoom >= zoomInicial && zoom <= zoomFinal) {
      const progresso =
        (zoom - zoomInicial) / (zoomFinal - zoomInicial);

      return escalaInicial +
        (escalaFinal - escalaInicial) * progresso;
    }
  }

  return 0.75;
}

// Redimensiona os pins HTML conforme o zoom atual.
// O tamanho base de 32 x 38 corresponde ao tamanho
// visual do SVG registrado no MapLibre com pixelRatio: 2.
function atualizarEscalaMarcadoresCompartilhados() {
  if (!map) return;

  const escala = calcularEscalaPin(map.getZoom());

  const largura = 32 * escala;
  const altura = 38 * escala;
  const espacamento = 6 * escala;
  const preenchimento = 4 * escala;

  document
    .querySelectorAll('.marcador-compartilhado')
    .forEach(container => {
      container.style.gap =
        String(espacamento) + 'px';

      container.style.padding =
        '0 ' + String(preenchimento) + 'px';

      container.querySelectorAll('button').forEach(botao => {
        botao.style.width =
          String(largura) + 'px';

        botao.style.height =
          String(altura) + 'px';

        botao.style.minWidth =
          String(largura) + 'px';

        botao.style.minHeight =
          String(altura) + 'px';
      });
    });
}

// Registra cada pin SVG no MapLibre.
function carregarImagemSVG(nome, svg) {
  return new Promise((resolve, reject) => {
    const img = new Image();

    img.onload = () => {
      try {
        if (!map.hasImage(nome)) {
          map.addImage(nome, img, {
            pixelRatio: 2
          });
        }

        resolve();
      } catch (e) {
        reject(e);
      }
    };

    img.onerror = () => {
      reject(
        new Error('Falha ao carregar pin: ' + nome)
      );
    };

    img.src =
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(svg);
  });
}

// Carrega os modelos de pins necessários.
async function registrarPins() {
  await Promise.all(
    Object.keys(PINS_SVG).map(nome =>
      carregarImagemSVG(nome, PINS_SVG[nome])
    )
  );
}

// ======================================================
// AGRUPAMENTO POR ENDEREÇO
// ======================================================

function calcularDistanciaMetros(lat1, lng1, lat2, lng2) {
  const R = 6371000;

  const rad = valor => valor * Math.PI / 180;

  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) *
    Math.cos(rad(lat2)) *
    Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(
    Math.sqrt(a),
    Math.sqrt(1 - a)
  );

  return R * c;
}

// Agrupa os locais que compartilham o mesmo endereço.
function agruparPontosProximos(pontos) {
  const grupos = [];

  pontos.forEach(ponto => {
    if (
      !Number.isFinite(ponto.lat) ||
      !Number.isFinite(ponto.lng) ||
      ponto.lat < -90 ||
      ponto.lat > 90 ||
      ponto.lng < -180 ||
      ponto.lng > 180
    ) {
      return;
    }

    let grupoEncontrado = null;

    for (const grupo of grupos) {
      const distancia = calcularDistanciaMetros(
        ponto.lat,
        ponto.lng,
        grupo.centroLat,
        grupo.centroLng
      );

      if (distancia <= ${SPIDERFY_DISTANCE_METERS}) {
        grupoEncontrado = grupo;
        break;
      }
    }

    if (grupoEncontrado) {
      grupoEncontrado.pontos.push(ponto);

      const total = grupoEncontrado.pontos.length;

      grupoEncontrado.centroLat =
        grupoEncontrado.pontos.reduce(
          (soma, p) => soma + p.lat,
          0
        ) / total;

      grupoEncontrado.centroLng =
        grupoEncontrado.pontos.reduce(
          (soma, p) => soma + p.lng,
          0
        ) / total;

    } else {
      grupos.push({
        pontos: [ponto],
        centroLat: ponto.lat,
        centroLng: ponto.lng
      });
    }
  });

  return grupos;
}

// ======================================================
// GEOJSON DOS LOCAIS INDIVIDUAIS
// ======================================================

function criarGeoJSON(grupos) {
  const features = [];

  grupos.forEach(grupo => {
    // Locais únicos continuam como pins normais.
    if (grupo.pontos.length !== 1) {
      return;
    }

    const p = grupo.pontos[0];

    features.push({
      type: 'Feature',

      geometry: {
        type: 'Point',
        coordinates: [p.lng, p.lat]
      },

      properties: {
        index: p.index,
        id: String(p.id || ''),
        nome: p.nome,
        pinId: p.pinId,
        prioridade: p.prioridade
      }
    });
  });

  features.sort((a, b) => {
    return (
      Number(a.properties.prioridade || 0) -
      Number(b.properties.prioridade || 0)
    );
  });

  return {
    type: 'FeatureCollection',
    features
  };
}

// ======================================================
// MARCADORES HTML PARA ENDEREÇOS COMPARTILHADOS
// ======================================================

function criarMarcadoresCompartilhados(grupos) {
  grupos.forEach(grupo => {
    if (grupo.pontos.length <= 1) {
      return;
    }

    // Container que representa o endereço compartilhado.
    const container = document.createElement('div');

    container.className = 'marcador-compartilhado';

    // Cada local terá seu próprio botão e seu próprio pin.
    grupo.pontos.forEach(ponto => {
      const botao = document.createElement('button');

      botao.type = 'button';
      botao.className = 'map-pin-item';

      botao.setAttribute(
        'aria-label',
        ponto.nome || 'Abrir local'
      );

      botao.title = ponto.nome || 'Abrir local';

      // Insere o SVG original do pin.
      botao.innerHTML = PINS_SVG[ponto.pinId];

      // O tamanho é controlado pelo CSS e pela
      // função de sincronização do zoom.
      const svg = botao.querySelector('svg');

      if (svg) {
        svg.setAttribute('width', '64');
        svg.setAttribute('height', '76');
      }

      // Clique independente para cada local.
      botao.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();

        enviarMensagem({
          type: 'pointPress',
          index: ponto.index
        });
      });

      container.appendChild(botao);
    });

    // O ponto de ancoragem continua sendo o endereço original.
    const marcador = new maplibregl.Marker({
      element: container,
      anchor: 'bottom'
    })
      .setLngLat([
        grupo.centroLng,
        grupo.centroLat
      ])
      .addTo(map);

    marcadoresCompartilhados.push(marcador);
  });

  // Aplica imediatamente o tamanho correspondente ao zoom atual.
  atualizarEscalaMarcadoresCompartilhados();
}

// ======================================================
// CAMADAS DOS PONTOS
// ======================================================

function criarCamadasPontos(grupos) {
  const geoJSON = criarGeoJSON(grupos);

  map.addSource('pontos-turismo', {
    type: 'geojson',
    data: geoJSON
  });

  map.addLayer({
    id: 'pins-icones',
    type: 'symbol',
    source: 'pontos-turismo',

    layout: {
      'icon-image': ['get', 'pinId'],

      'symbol-sort-key': ['get', 'prioridade'],

      'icon-size': [
        'interpolate',
        ['linear'],
        ['zoom'],
        3, 0.55,
        6, 0.65,
        9, 0.75,
        12, 0.85,
        15, 0.95,
        18, 1.05
      ],

      'icon-anchor': 'bottom',

      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-padding': 0
    },

    paint: {
      'icon-opacity': 1
    }
  });

  // Clique nos pins individuais da camada MapLibre.
  map.on('click', 'pins-icones', e => {
    const f =
      e.features && e.features.length
        ? e.features[0]
        : null;

    if (
      f &&
      Number.isInteger(Number(f.properties.index))
    ) {
      enviarMensagem({
        type: 'pointPress',
        index: Number(f.properties.index)
      });
    }
  });

  map.on('mouseenter', 'pins-icones', () => {
    map.getCanvas().style.cursor = 'pointer';
  });

  map.on('mouseleave', 'pins-icones', () => {
    map.getCanvas().style.cursor = '';
  });

  // Cria os marcadores HTML para os endereços compartilhados.
  criarMarcadoresCompartilhados(grupos);

  // Sincroniza os pins agrupados continuamente com o zoom.
  // A mesma interpolação é usada na camada nativa MapLibre.
  map.on('zoom', atualizarEscalaMarcadoresCompartilhados);

  // Garante o tamanho correto depois da criação das camadas.
  atualizarEscalaMarcadoresCompartilhados();

  const gruposCompartilhados = grupos.filter(
    grupo => grupo.pontos.length > 1
  );

  const totalEventos = PONTOS.filter(
    p => p.prioridade === 10
  ).length;

  enviarMensagem({
    type: 'pontosCarregados',
    totalPontos: PONTOS.length,
    totalEventos,
    pontosEmEnderecosCompartilhados:
      gruposCompartilhados.length
  });
}

// ======================================================
// LOCALIZAÇÃO DO USUÁRIO
// ======================================================

window.atualizarLocalUsuario = function(
  lat,
  lng,
  centralizar
) {
  if (
    !map ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    return;
  }

  if (!userMarker) {
    const el = document.createElement('div');

    el.className = 'user-pin';

    userMarker = new maplibregl.Marker({
      element: el,
      anchor: 'center'
    })
      .setLngLat([lng, lat])
      .addTo(map);

  } else {
    userMarker.setLngLat([lng, lat]);
  }

  if (centralizar) {
    map.flyTo({
      center: [lng, lat],
      zoom: 15,
      duration: 1000
    });
  }
};

// Centraliza o mapa no usuário.
window.centralizarUsuario = function(lat, lng) {
  window.atualizarLocalUsuario(lat, lng, true);
};

// ======================================================
// INICIALIZAÇÃO DO MAPA
// ======================================================

async function iniciarMapa() {
  try {
    if (!window.maplibregl) {
      throw new Error('MapLibre não carregada.');
    }

    map = new maplibregl.Map({
      container: 'map',
      style: '${MAP_STYLE_URL}',
      center: CENTRO,
      zoom: PONTOS.length > 0 ? 13 : 10,
      attributionControl: true,
      renderWorldCopies: false
    });

    map.addControl(
      new maplibregl.NavigationControl(),
      'top-right'
    );

    map.on('load', async () => {
      try {
        await registrarPins();

        const grupos = agruparPontosProximos(PONTOS);

        criarCamadasPontos(grupos);

        enviarMensagem({
          type: 'mapReady',
          totalPontos: PONTOS.length,
          totalEventos: PONTOS.filter(
            p => p.prioridade === 10
          ).length
        });

      } catch (e) {
        console.error('[MAPA] Erro:', e);

        enviarMensagem({
          type: 'mapError',
          message: e.message
        });
      }
    });

    map.on('error', e => {
      console.error(
        '[MAPLIBRE]',
        e.error || e
      );
    });

  } catch (e) {
    console.error('[MAPLIBRE]', e.message);

    enviarMensagem({
      type: 'mapError',
      message: e.message
    });
  }
}

iniciarMapa();
<\/script>
</body>
</html>`;
}

// ======================================================
// TELA PRINCIPAL
// ======================================================

export default function SmartHomeScreen({ navigation }) {
  const {
    cidadeAtual,
    trocarCidade,
  } = useCity();

  const webViewRef = useRef(null);

  const [pontos, setPontos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [mapReady, setMapReady] = useState(false);
  const [filtroAtivo, setFiltroAtivo] = useState('todos');

  const { isConnected } = useConnectivity();

  const insets = useSafeAreaInsets();
  const OFFLINE_OFFSET = 52;

  // ====================================================
  // CARREGAMENTO DOS DADOS
  // ====================================================

  useEffect(() => {
    let ativo = true;

    const carregarTudo = async () => {
      if (!cidadeAtual?.slug) return;

      setLoading(true);
      setMapReady(false);
      setSelectedPoint(null);

      try {
        const cacheKey = `cidade_${cidadeAtual.slug}`;

        const dadosCache = await obterCache(cacheKey);

        let turismoData = [];
        let restaurantesData = [];
        let acomodacoesData = [];
        let servicosData = [];
        let eventosData = [];

        if (dadosCache) {
          console.log(
            `📴 [Mapa] Usando cache para: ${cidadeAtual.slug}`
          );

          turismoData =
            dadosCache.pontosTuristicos || [];

          restaurantesData =
            dadosCache.restaurantes || [];

          acomodacoesData =
            dadosCache.acomodacoes || [];

          servicosData =
            dadosCache.servicos || [];

          eventosData =
            dadosCache.eventos || [];

        } else {
          console.log(
            `🌐 [Mapa] Cache vazio, buscando online: ${cidadeAtual.slug}`
          );

          const [
            turismo,
            restaurantes,
            acomodacoes,
            servicos,
            eventos,
          ] = await Promise.allSettled([
            api.get('/pontos-turisticos', cidadeAtual.slug),
            api.get('/restaurantes', cidadeAtual.slug),
            api.get('/acomodacoes', cidadeAtual.slug),
            api.get('/servicos', cidadeAtual.slug),
            api.get('/eventos', cidadeAtual.slug),
          ]);

          turismoData =
            turismo.status === 'fulfilled'
              ? turismo.value
              : [];

          restaurantesData =
            restaurantes.status === 'fulfilled'
              ? restaurantes.value
              : [];

          acomodacoesData =
            acomodacoes.status === 'fulfilled'
              ? acomodacoes.value
              : [];

          servicosData =
            servicos.status === 'fulfilled'
              ? servicos.value
              : [];

          eventosData =
            eventos.status === 'fulfilled'
              ? eventos.value
              : [];

          if (turismo.status === 'rejected') {
            console.error('[Mapa] Erro ao carregar turismo:', turismo.reason);
          }

          if (restaurantes.status === 'rejected') {
            console.error('[Mapa] Erro ao carregar restaurantes:', restaurantes.reason);
          }

          if (acomodacoes.status === 'rejected') {
            console.error('[Mapa] Erro ao carregar acomodações:', acomodacoes.reason);
          }

          if (servicos.status === 'rejected') {
            console.error('[Mapa] Erro ao carregar serviços:', servicos.reason);
          }

          if (eventos.status === 'rejected') {
            console.error('[Mapa] Erro ao carregar eventos:', eventos.reason);
          }
        }

        const lista = [];

        const adicionar = (items, categoriaKey, label) => {
          if (Array.isArray(items)) {
            let adicionados = 0;
            let ignorados = 0;

            items.forEach(item => {
              const lat = parseFloat(item.latitude);
              const lng = parseFloat(item.longitude);

              if (
                !isNaN(lat) &&
                !isNaN(lng) &&
                lat >= -90 &&
                lat <= 90 &&
                lng >= -180 &&
                lng <= 180
              ) {
                lista.push({
                  ...item,
                  categoriaKey,
                  categoriaLabel: label,
                  categoriaColor:
                    CATEGORY_STYLES[categoriaKey],
                  lat,
                  lng,
                });

                adicionados++;

              } else {
                ignorados++;

                if (categoriaKey === 'evento') {
                  console.warn(
                    '[Mapa] Evento sem coordenadas válidas:',
                    item.nome || item.titulo || item.id,
                    {
                      latitude: item.latitude,
                      longitude: item.longitude,
                    }
                  );
                }
              }
            });

            console.log(
              `✅ [${label}] Carregados: ${adicionados}, Ignorados: ${ignorados}`
            );
          } else {
            console.warn(
              `[Mapa] Os dados de ${label} não vieram em formato de lista:`,
              items
            );
          }
        };

        adicionar(
          turismoData,
          'turismo',
          'Turismo'
        );

        adicionar(
          restaurantesData,
          'gastronomia',
          'Restaurantes'
        );

        adicionar(
          acomodacoesData,
          'hospedagem',
          'Acomodações'
        );

        adicionar(
          servicosData,
          'servicos',
          'Serviços'
        );

        adicionar(
          eventosData,
          'evento',
          'Eventos'
        );

        if (!ativo) return;

        const totalEventos = lista.filter(
          p => p.categoriaKey === 'evento'
        ).length;

        console.log(
          `[Mapa] Total geral: ${lista.length} | Eventos: ${totalEventos}`
        );

        setPontos(lista);

      } catch (error) {
        console.error(
          'Erro ao carregar dados:',
          error
        );

        if (!isConnected) {
          Alert.alert(
            'Offline',
            'Não há conexão e nenhum dado em cache para esta cidade.'
          );
        }

      } finally {
        if (ativo) {
          setLoading(false);
        }
      }
    };

    carregarTudo();

    return () => {
      ativo = false;
    };
  }, [cidadeAtual?.slug]);

  // ====================================================
  // LOCALIZAÇÃO DO USUÁRIO
  // ====================================================

  useEffect(() => {
    let ativo = true;

    const obterLocalizacao = async () => {
      try {
        const {
          status,
        } = await Location.requestForegroundPermissionsAsync();

        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({});

          if (ativo) {
            setUserLocation({
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            });
          }
        }

      } catch (error) {
        console.log(
          'GPS indisponível:',
          error
        );
      }
    };

    obterLocalizacao();

    return () => {
      ativo = false;
    };
  }, []);

  // ====================================================
  // FILTROS
  // ====================================================

  const pontosFiltrados = useMemo(() => {
    if (filtroAtivo === 'todos') {
      return pontos;
    }

    return pontos.filter(
      p => p.categoriaKey === filtroAtivo
    );
  }, [pontos, filtroAtivo]);

  // ====================================================
  // CENTRO DO MAPA
  // ====================================================

  const centroInicial = useMemo(
    () =>
      pontosFiltrados.length > 0
        ? {
            latitude: pontosFiltrados[0].lat,
            longitude: pontosFiltrados[0].lng,
          }
        : DEFAULT_REGION,
    [pontosFiltrados]
  );

  // ====================================================
  // HTML DO MAPA
  // ====================================================

  const htmlMapa = useMemo(
    () => criarHTMLMapa(
      pontosFiltrados,
      centroInicial
    ),
    [pontosFiltrados, centroInicial]
  );

  // ====================================================
  // MENSAGENS DA WEBVIEW
  // ====================================================

  const handleWebViewMessage = (event) => {
    try {
      const mensagem = JSON.parse(
        event.nativeEvent.data
      );

      if (mensagem.type === 'mapReady') {
        setMapReady(true);

        console.log(
          `[Mapa] Pins no mapa: ${mensagem.totalPontos} | Eventos: ${mensagem.totalEventos}`
        );

        if (userLocation) {
          webViewRef.current?.injectJavaScript(
            `window.atualizarLocalUsuario(${userLocation.latitude}, ${userLocation.longitude}, false); true;`
          );
        }

      } else if (
        mensagem.type === 'pointPress' &&
        typeof mensagem.index === 'number'
      ) {
        const ponto =
          pontosFiltrados[mensagem.index];

        if (ponto) {
          setSelectedPoint(ponto);
        }

      } else if (mensagem.type === 'pontosCarregados') {
        console.log(
          `[Mapa] GeoJSON: ${mensagem.totalPontos} pontos | ${mensagem.totalEventos} eventos | Grupos compartilhados: ${mensagem.pontosEmEnderecosCompartilhados || 0}`
        );

      } else if (mensagem.type === 'mapError') {
        console.error(
          '[MAPA] Erro recebido da WebView:',
          mensagem.message
        );
      }

    } catch (error) {
      console.error(
        'Erro ao interpretar mensagem do mapa:',
        error
      );
    }
  };

  // Atualiza o marcador do usuário quando necessário.
  useEffect(() => {
    if (mapReady && userLocation) {
      webViewRef.current?.injectJavaScript(
        `window.atualizarLocalUsuario(${userLocation.latitude}, ${userLocation.longitude}, false); true;`
      );
    }
  }, [userLocation, mapReady]);

  // ====================================================
  // DISTÂNCIA DO LOCAL SELECIONADO
  // ====================================================

  const selectedPointData = useMemo(() => {
    if (!selectedPoint) return null;

    let distancia = null;

    if (userLocation) {
      const d = calcularDistancia(
        userLocation.latitude,
        userLocation.longitude,
        selectedPoint.lat,
        selectedPoint.lng
      );

      if (d) {
        const num = parseFloat(d);

        distancia =
          num < 1
            ? `${Math.round(num * 1000)} m`
            : `${num.toFixed(1)} km`;
      }
    }

    return {
      ...selectedPoint,
      distancia,
    };

  }, [selectedPoint, userLocation]);

  // ====================================================
  // TROCAR CIDADE
  // ====================================================

  const handleTrocarCidade = () => {
    setSelectedPoint(null);
    setMapReady(false);
    trocarCidade();
  };

  // ====================================================
  // CENTRALIZAR NO USUÁRIO
  // ====================================================

  const voltarParaMim = () => {
    if (!userLocation) {
      return Alert.alert(
        'Localização',
        'Não foi possível obter sua localização atual.'
      );
    }

    if (mapReady) {
      webViewRef.current?.injectJavaScript(
        `window.centralizarUsuario(${userLocation.latitude}, ${userLocation.longitude}); true;`
      );
    }
  };

  // ====================================================
  // CARREGAMENTO
  // ====================================================

  if (loading) {
    return (
      <View
        style={[
          styles.loadingContainer,
          {
            backgroundColor:
              cidadeAtual?.corPrimaria || '#0B2D6B',
          },
        ]}
      >
        <ActivityIndicator
          size="large"
          color="#fff"
        />

        <Text style={styles.loadingText}>
          Preparando mapa de {cidadeAtual?.nome}...
        </Text>
      </View>
    );
  }

  // ====================================================
  // INTERFACE
  // ====================================================

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        style={styles.map}
        source={{ html: htmlMapa }}
        originWhitelist={['*']}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        scrollEnabled={false}
        onMessage={handleWebViewMessage}
        androidLayerType="hardware"
        mixedContentMode="never"
      />

      <OfflineBanner visible={!isConnected} />

      {/* CABEÇALHO */}
      <View
        style={[
          styles.header,
          {
            top: isConnected
              ? insets.top + 8
              : insets.top + 8 + OFFLINE_OFFSET,
          },
        ]}
      >
        <LinearGradient
          colors={['#0B2D6B', '#071B42']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerCard}
        >
          <View
            style={[
              styles.headerDot,
              {
                backgroundColor:
                  cidadeAtual?.corPrimaria || '#22c55e',
              },
            ]}
          />

          <View style={styles.headerTextContainer}>
            <Text
              style={styles.headerCity}
              numberOfLines={1}
            >
              {cidadeAtual?.nome}
            </Text>

            <Text
              style={styles.headerCount}
              numberOfLines={1}
            >
              {pontosFiltrados.length > 0
                ? `${pontosFiltrados.length} lugares`
                : 'Em breve'}

              {!isConnected && ' (offline)'}
            </Text>
          </View>

          {isConnected && (
            <TouchableOpacity
              style={styles.swapButton}
              onPress={handleTrocarCidade}
              activeOpacity={0.7}
            >
              <Ionicons
                name="swap-horizontal"
                size={16}
                color="#fff"
              />

              <Text style={styles.swapButtonText}>
                Trocar
              </Text>
            </TouchableOpacity>
          )}
        </LinearGradient>
      </View>

      {/* FILTROS */}
      <View
        style={[
          styles.filterContainer,
          {
            top: isConnected
              ? 118
              : 118 + OFFLINE_OFFSET,
          },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {CATEGORIAS_FILTRO.map((cat) => {
            const isActive =
              filtroAtivo === cat.id;

            return (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.filterChip,
                  isActive && styles.filterChipActive,
                ]}
                onPress={() => setFiltroAtivo(cat.id)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={cat.icone}
                  size={16}
                  color={isActive ? '#0f172a' : '#fff'}
                  style={{ marginRight: 6 }}
                />

                <Text
                  style={[
                    styles.filterText,
                    isActive && styles.filterTextActive,
                  ]}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* LOCALIZAÇÃO DO USUÁRIO */}
      <TouchableOpacity
        style={styles.fabButton}
        onPress={voltarParaMim}
        activeOpacity={0.8}
      >
        <Ionicons
          name="locate"
          size={22}
          color="#fff"
        />
      </TouchableOpacity>

      {/* CARD DO LOCAL SELECIONADO */}
      <LocationCard
        item={selectedPointData}
        isVisible={!!selectedPoint}
        onClose={() => setSelectedPoint(null)}
        onSeeDetails={() => {
          if (!selectedPoint) return;

          navigation.navigate('Detalhes', {
            id: selectedPoint.id,
            nome:
              selectedPoint.nome ||
              selectedPoint.titulo,
            titulo: selectedPoint.titulo,
            descricao: selectedPoint.descricao,
            endereco: selectedPoint.endereco,
            imagem:
              selectedPoint.imagem ||
              selectedPoint.imagens?.[0],
            imagens: selectedPoint.imagens,
            tipo: selectedPoint.categoriaLabel,
            latitude: selectedPoint.lat,
            longitude: selectedPoint.lng,
            whatsapp: selectedPoint.whatsapp,
            telefone: selectedPoint.telefone,
            horarios: selectedPoint.horarios,
            sempreAberto: selectedPoint.sempreAberto,
            linkExterno: selectedPoint.linkExterno,
            dataInicio: selectedPoint.dataInicio,
            dataFim: selectedPoint.dataFim,
            proximaOcorrencia:
              selectedPoint.proximaOcorrencia,
            gratuito: selectedPoint.gratuito,
            preco: selectedPoint.preco,
            recorrenciaDescricao:
              selectedPoint.recorrenciaDescricao,
            funcionamento24h:
              selectedPoint.funcionamento24h,
            tipoServico: selectedPoint.tipoServico,
            redesSociais: selectedPoint.redesSociais,
          });
        }}
      />
    </View>
  );
}

// ======================================================
// ESTILOS
// ======================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#e8edf2',
  },

  map: {
    ...StyleSheet.absoluteFillObject,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingText: {
    marginTop: 14,
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },

  header: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 100,
  },

  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 18,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: {
      width: 0,
      height: 6,
    },
    elevation: 8,
  },

  headerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },

  headerTextContainer: {
    flex: 1,
    marginLeft: 10,
    marginRight: 10,
  },

  headerCity: {
    fontSize: 17,
    fontWeight: '800',
    color: '#fff',
  },

  headerCount: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 2,
  },

  swapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },

  swapButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },

  filterContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 90,
    paddingHorizontal: 16,
  },

  filterScroll: {
    gap: 10,
    paddingVertical: 4,
  },

  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11,45,107,0.55)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    flexShrink: 0,
  },

  filterChipActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },

  filterText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
  },

  filterTextActive: {
    color: '#0f172a',
  },

  fabButton: {
    position: 'absolute',
    right: 16,
    bottom: 110,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#0B2D6B',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    elevation: 8,
    zIndex: 80,
  },
});
