const socket = io();
let miUsuario = '';
let miSala = '';
let misCartas = [];
let miEnvido = 0;
let turnoActual = '';
let manoActiva = false;

let localStream = null;
let peerConnection = null;
let microfonoActivo = false;
const rtcConfig = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

// --- NAIPES ESPAÑOLES (BARAJA CLÁSICA): PALOS, PINTAS Y FIGURAS ---
// Los símbolos de los palos viven en el sprite SVG de index.html (#ico-oro, #ico-copa, #ico-espada, #ico-basto).
const PALOS_NAIPE = {
  oro: { nombre: 'ORO', acento: '#b45309', luz: '#fdf0c7' },
  copa: { nombre: 'COPA', acento: '#b91c1c', luz: '#fde4dd' },
  espada: { nombre: 'ESPADA', acento: '#1d4ed8', luz: '#dfeafa' },
  basto: { nombre: 'BASTO', acento: '#4d7c0f', luz: '#ecf3d2' }
};

const FIGURAS_NAIPE = {
  oro: { tunica: '#e0a106', clara: '#fde68a', oscura: '#9a6508', capa: '#b91c1c', capaOsc: '#7f1d1d', fondo: '#fbf0cf' },
  copa: { tunica: '#c81e1e', clara: '#fca5a5', oscura: '#7f1d1d', capa: '#15803d', capaOsc: '#14532d', fondo: '#fbe9d9' },
  espada: { tunica: '#2563eb', clara: '#93c5fd', oscura: '#1e3a8a', capa: '#b91c1c', capaOsc: '#7f1d1d', fondo: '#e6eefb' },
  basto: { tunica: '#4d7c0f', clara: '#bef264', oscura: '#365314', capa: '#b45309', capaOsc: '#78350f', fondo: '#f1f2da' }
};

function obtenerIconoPalo(palo, x, y, escala = 1, rotacion = 0) {
  return `<g transform="translate(${x}, ${y}) rotate(${rotacion}) scale(${escala})">
    <use href="#ico-${palo}" x="-20" y="-20" width="40" height="40"/>
  </g>`;
}

function pipCarta(palo, x, y, escala = 1, rotacion = 0) {
  return `<use href="#ico-${palo}" x="-20" y="-20" width="40" height="40" transform="translate(${x},${y}) rotate(${rotacion}) scale(${escala})"/>`;
}

function esquinaCarta(palo, numero) {
  const bloque = `
    <text x="10.4" y="17.4" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="14.2" font-weight="900" fill="#24160d">${numero}</text>
    <use href="#ico-${palo}" x="4.2" y="19.4" width="12.4" height="12.4"/>`;
  return `${bloque}<g transform="translate(96,138) rotate(180)">${bloque}</g>`;
}

function fondoFigura(palo) {
  const c = FIGURAS_NAIPE[palo];
  const p = PALOS_NAIPE[palo];
  return `
    <rect x="6.3" y="6.3" width="83.4" height="125.4" rx="3.2" fill="${c.fondo}"/>
    <path d="M17.5 124 V46 Q17.5 24 48 16.5 Q78.5 24 78.5 46 V124 Z" fill="#fffaf0" opacity="0.62"/>
    <path d="M17.5 124 V46 Q17.5 24 48 16.5 Q78.5 24 78.5 46 V124" fill="none" stroke="${p.acento}" stroke-width="0.9" opacity="0.6"/>
    <path d="M21 123 V47 Q21 26.5 48 20 Q75 26.5 75 47 V123" fill="none" stroke="#c8962e" stroke-width="0.7" opacity="0.8" stroke-dasharray="2.2 2"/>
    <g fill="${p.acento}" opacity="0.32">
      <path d="M26.5 34 l1.7 2.6 -1.7 2.6 -1.7 -2.6 Z"/>
      <path d="M69.5 34 l1.7 2.6 -1.7 2.6 -1.7 -2.6 Z"/>
      <circle cx="48" cy="23.3" r="1.1"/>
      <path d="M24.5 47 l1.3 2 -1.3 2 -1.3 -2 Z"/>
      <path d="M71.5 47 l1.3 2 -1.3 2 -1.3 -2 Z"/>
    </g>
    <ellipse cx="48" cy="124.3" rx="32" ry="4" fill="${p.acento}" opacity="0.16"/>`;
}

function cintaAs(palo) {
  const p = PALOS_NAIPE[palo];
  return `
    <g>
      <path d="M17 108.8 L26 107.6 L26 116.4 L17 119.2 L20 114.2 Z" fill="${p.acento}" stroke="#2b1a0d" stroke-width="0.8" stroke-linejoin="round"/>
      <path d="M79 108.8 L70 107.6 L70 116.4 L79 119.2 L76 114.2 Z" fill="${p.acento}" stroke="#2b1a0d" stroke-width="0.8" stroke-linejoin="round"/>
      <path d="M23.5 105.8 Q48 111 72.5 105.8 L74 113.8 Q48 119.2 22 113.8 Z" fill="url(#g-oro-fig)" stroke="#5b3608" stroke-width="0.95" stroke-linejoin="round"/>
      <path d="M25 107.6 Q48 112.4 71 107.6" fill="none" stroke="#fff7cc" stroke-width="0.6" opacity="0.75"/>
      <text x="48" y="115" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="6.5" font-weight="900" letter-spacing="1.3" fill="#4a2607">${p.nombre}</text>
    </g>`;
}

function medallonAs(palo) {
  const p = PALOS_NAIPE[palo];
  return `
    <circle cx="48" cy="62.5" r="36" fill="${p.luz}" opacity="0.9"/>
    <circle cx="48" cy="62.5" r="33.5" fill="none" stroke="${p.acento}" stroke-width="0.7" opacity="0.55" stroke-dasharray="1.6 2.4"/>
    <circle cx="48" cy="62.5" r="29.5" fill="none" stroke="#c8962e" stroke-width="0.6" opacity="0.6"/>`;
}

function arteAs(palo) {
  const base = medallonAs(palo);
  const destellos = `
    <g fill="#eab308" stroke="#7c4a08" stroke-width="0.4">
      <path d="M24 34 l1.4 3 3 1.4 -3 1.4 -1.4 3 -1.4 -3 -3 -1.4 3 -1.4 Z"/>
      <path d="M72 34 l1.4 3 3 1.4 -3 1.4 -1.4 3 -1.4 -3 -3 -1.4 3 -1.4 Z"/>
      <path d="M22 86 l1.1 2.4 2.4 1.1 -2.4 1.1 -1.1 2.4 -1.1 -2.4 -2.4 -1.1 2.4 -1.1 Z"/>
      <path d="M74 86 l1.1 2.4 2.4 1.1 -2.4 1.1 -1.1 2.4 -1.1 -2.4 -2.4 -1.1 2.4 -1.1 Z"/>
    </g>`;
  if (palo === 'oro') {
    return `${base}${destellos}
      <use href="#ico-oro" x="-20" y="-20" width="40" height="40" transform="translate(48,62.5) scale(1.95)"/>
      ${cintaAs(palo)}`;
  }
  if (palo === 'copa') {
    return `${base}${destellos}
      <use href="#ico-copa" x="-20" y="-20" width="40" height="40" transform="translate(48,61.5) scale(2.02)"/>
      ${cintaAs(palo)}`;
  }
  if (palo === 'espada') {
    return `${base}
      <g fill="#c8962e" opacity="0.8">
        <path d="M24.5 52 l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6 Z"/>
        <path d="M71.5 52 l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6 Z"/>
        <path d="M24.5 78 l1.2 2.6 2.6 1.2 -2.6 1.2 -1.2 2.6 -1.2 -2.6 -2.6 -1.2 2.6 -1.2 Z"/>
        <path d="M71.5 78 l1.2 2.6 2.6 1.2 -2.6 1.2 -1.2 2.6 -1.2 -2.6 -2.6 -1.2 2.6 -1.2 Z"/>
      </g>
      <use href="#ico-espada" x="-20" y="-20" width="40" height="40" transform="translate(48,61.5) scale(2.12)"/>
      ${cintaAs(palo)}`;
  }
  return `${base}${destellos}
    <use href="#ico-basto" x="-20" y="-20" width="40" height="40" transform="translate(48,62) rotate(-22) scale(2.04)"/>
    ${cintaAs(palo)}`;
}

function artePips(numero, palo) {
  const rotCentro = (palo === 'espada' || palo === 'basto') ? 90 : 0;
  const disenos = {
    2: [[48, 39, 0.62, 0], [48, 99, 0.62, 180]],
    3: [[48, 32, 0.56, 0], [48, 69, 0.56, 0], [48, 106, 0.56, 180]],
    4: [[31, 38, 0.58, 0], [65, 38, 0.58, 0], [31, 100, 0.58, 180], [65, 100, 0.58, 180]],
    5: [[31.5, 33, 0.54, 0], [64.5, 33, 0.54, 0], [48, 69, 0.54, rotCentro], [31.5, 105, 0.54, 180], [64.5, 105, 0.54, 180]],
    6: [[31.5, 31, 0.5, 0], [64.5, 31, 0.5, 0], [31.5, 69, 0.5, 0], [64.5, 69, 0.5, 0], [31.5, 107, 0.5, 180], [64.5, 107, 0.5, 180]],
    7: [[31.5, 27.5, 0.44, 0], [64.5, 27.5, 0.44, 0], [48, 48, 0.44, rotCentro], [31.5, 68.5, 0.44, 0], [64.5, 68.5, 0.44, 0], [31.5, 109.5, 0.44, 180], [64.5, 109.5, 0.44, 180]]
  };
  const items = disenos[numero] || [[48, 69, 0.55, 0]];
  return items.map(([x, y, e, rot]) => pipCarta(palo, x, y, e, rot)).join('');
}

// 12 = REY: monarca coronado con capa, cetro y el emblema de su palo
function arteRey(palo) {
  const c = FIGURAS_NAIPE[palo];
  const p = PALOS_NAIPE[palo];
  const oro = '#f2c14e', oroLuz = '#fde68a', oroOsc = '#a16207';
  const piel = '#f2c48d', pielOsc = '#d99a62', tinta = '#38220f', pelo = '#6b3a16';
  return `
    ${fondoFigura(palo)}

    <!-- Capa real -->
    <path d="M36 49 C27 58 22 78 18 111 L31 119 L37 80 Z" fill="${c.capa}" stroke="${tinta}" stroke-width="1.25" stroke-linejoin="round"/>
    <path d="M60 49 C69 58 74 78 78 111 L65 119 L59 80 Z" fill="${c.capa}" stroke="${tinta}" stroke-width="1.25" stroke-linejoin="round"/>
    <path d="M33.5 56 C27.5 68 24.5 86 22 105" fill="none" stroke="${oroLuz}" stroke-width="1.1" opacity="0.85"/>
    <path d="M62.5 56 C68.5 68 71.5 86 74 105" fill="none" stroke="${oroLuz}" stroke-width="1.1" opacity="0.85"/>
    <path d="M22 108 L25 110 M29 110.5 L32.5 112.5 M68 110.5 L64.5 112.5 M74 108 L71 110" stroke="${oro}" stroke-width="1.2" opacity="0.85"/>

    <!-- Zapatos -->
    <path d="M34.5 120 Q34 125.8 28 127.4 Q24.2 128.2 24.7 125.5 Q28.5 124.3 29.5 119.5 Z" fill="#5b3416" stroke="${tinta}" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M61.5 120 Q62 125.8 68 127.4 Q71.8 128.2 71.3 125.5 Q67.5 124.3 66.5 119.5 Z" fill="#5b3416" stroke="${tinta}" stroke-width="1.1" stroke-linejoin="round"/>

    <!-- Falda / túnica -->
    <path d="M37 75.5 L59 75.5 L68.2 116 Q48 125.5 27.8 116 Z" fill="${c.tunica}" stroke="${tinta}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M38.8 79 L33.6 116.5 Q36.5 120 39.8 120.5 L43.2 79.5 Z" fill="${c.oscura}" opacity="0.45"/>
    <path d="M57.2 79 L62.4 116.5 Q59.5 120 56.2 120.5 L52.8 79.5 Z" fill="${c.oscura}" opacity="0.45"/>
    <path d="M44.2 76.5 L51.8 76.5 L55 121.5 L41 121.5 Z" fill="${c.clara}" stroke="${oroOsc}" stroke-width="0.9" stroke-linejoin="round"/>
    <path d="M45.8 77.5 L50.2 77.5 L52.7 120.5 L43.3 120.5 Z" fill="none" stroke="${oro}" stroke-width="1"/>
    <use href="#ico-${palo}" x="44.9" y="85.6" width="6.2" height="6.2"/>
    <path d="M48 97.2 l2 3 -2 3 -2 -3 Z" fill="${oro}" stroke="${oroOsc}" stroke-width="0.5"/>
    <use href="#ico-${palo}" x="44.9" y="105.2" width="6.2" height="6.2"/>

    <!-- Borde inferior de la túnica -->
    <path d="M29.5 111.2 Q48 119.6 66.5 111.2 L68.3 117.5 Q48 126.5 27.7 117.5 Z" fill="url(#g-oro-fig)" stroke="${tinta}" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M31 114.9 Q48 123 65 114.9" fill="none" stroke="${c.capa}" stroke-width="1.8" stroke-dasharray="2.4 2.1"/>
    <path d="M33.2 111.9 Q48 118.8 62.8 111.9" fill="none" stroke="#fff3c4" stroke-width="0.65" opacity="0.8"/>

    <!-- Torso -->
    <path d="M37.5 48 Q48 44.2 58.5 48 L60.7 76.8 Q48 81 35.3 76.8 Z" fill="${c.tunica}" stroke="${tinta}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M53.5 47.2 Q56.3 47.5 58.5 48 L60.7 76.8 Q57.8 78.4 54.5 79.1 Z" fill="${c.oscura}" opacity="0.32"/>
    <line x1="48" y1="51.5" x2="48" y2="74.5" stroke="${oro}" stroke-width="1.15"/>
    <circle cx="48" cy="55.2" r="1.25" fill="${oroLuz}" stroke="${oroOsc}" stroke-width="0.55"/>
    <circle cx="48" cy="61.2" r="1.25" fill="${oroLuz}" stroke="${oroOsc}" stroke-width="0.55"/>
    <circle cx="48" cy="67.2" r="1.25" fill="${oroLuz}" stroke="${oroOsc}" stroke-width="0.55"/>

    <!-- Cinturón -->
    <path d="M35.2 72.8 Q48 77 60.8 72.8 L61.3 77.8 Q48 82 34.7 77.8 Z" fill="#5b3416" stroke="${tinta}" stroke-width="1"/>
    <rect x="44.2" y="74.2" width="7.6" height="6" rx="1.2" fill="url(#g-oro-fig)" stroke="${tinta}" stroke-width="0.9"/>
    <rect x="46.2" y="76" width="3.6" height="2.4" rx="0.5" fill="${c.capa}" stroke="${tinta}" stroke-width="0.5"/>

    <!-- Brazo derecho (izquierda del espectador) sosteniendo el palo -->
    <path d="M31.5 53.5 Q26 61 24.3 67.8 L29.7 71.2 Q32 64 36.8 58 Z" fill="${c.tunica}" stroke="${tinta}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M23.5 66.2 L30 70.7 L28.3 74 L21.7 69.5 Z" fill="url(#g-oro-fig)" stroke="${tinta}" stroke-width="0.9" stroke-linejoin="round"/>
    <circle cx="24" cy="73.4" r="3.3" fill="${piel}" stroke="${tinta}" stroke-width="1"/>

    <!-- Brazo izquierdo (derecha del espectador) y cetro -->
    <line x1="73.6" y1="79" x2="76.4" y2="40" stroke="${oroOsc}" stroke-width="3.2" stroke-linecap="round"/>
    <line x1="73.6" y1="79" x2="76.4" y2="40" stroke="${oro}" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="76.7" cy="37.8" r="3.4" fill="url(#g-oro-fig)" stroke="${tinta}" stroke-width="1"/>
    <path d="M76.6 30.8 L78.4 33.6 L76.6 36.4 L74.8 33.6 Z" fill="${oroLuz}" stroke="${tinta}" stroke-width="0.8" stroke-linejoin="round"/>
    <circle cx="76.6" cy="33.6" r="0.9" fill="${c.capa}"/>
    <path d="M64.5 55.5 Q69.5 57.5 72.2 62.5 L68.2 67.5 Q64.5 62.5 59 59.5 Z" fill="${c.tunica}" stroke="${tinta}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M68.8 61 L73.7 65.2 L71.6 68.3 L66.7 64 Z" fill="url(#g-oro-fig)" stroke="${tinta}" stroke-width="0.9" stroke-linejoin="round"/>
    <circle cx="72.4" cy="66.4" r="3.3" fill="${piel}" stroke="${tinta}" stroke-width="1"/>

    <!-- Emblema del palo en la mano -->
    <circle cx="21.5" cy="74.5" r="13.5" fill="${p.luz}" opacity="0.8"/>
    <circle cx="21.5" cy="74.5" r="13.5" fill="none" stroke="${oro}" stroke-width="0.6" stroke-dasharray="1.5 2"/>
    <use href="#ico-${palo}" x="-20" y="-20" width="40" height="40" transform="translate(21.5,74.5) scale(0.6)"/>

    <!-- Hombros abullonados -->
    <ellipse cx="34.6" cy="52.3" rx="6.6" ry="6" fill="${c.capa}" stroke="${tinta}" stroke-width="1.2"/>
    <path d="M30 50 L34.2 54.2 M32.2 47.4 L36.6 51.6 M36.2 48.2 L39.2 51.2" stroke="${c.clara}" stroke-width="1.2" stroke-linecap="round"/>
    <ellipse cx="61.4" cy="52.3" rx="6.6" ry="6" fill="${c.capa}" stroke="${tinta}" stroke-width="1.2"/>
    <path d="M66 50 L61.8 54.2 M63.8 47.4 L59.4 51.6 M59.8 48.2 L56.8 51.2" stroke="${c.clara}" stroke-width="1.2" stroke-linecap="round"/>

    <!-- Cuello y cabello -->
    <rect x="44.6" y="41.2" width="6.8" height="7.2" rx="2" fill="${pielOsc}" stroke="${tinta}" stroke-width="1"/>
    <path d="M40.6 30.5 Q38.4 37 40.2 43.5 L43.6 42.2 L43 34 Z M55.4 30.5 Q57.6 37 55.8 43.5 L52.4 42.2 L53 34 Z" fill="${pelo}" stroke="${tinta}" stroke-width="0.9" stroke-linejoin="round"/>

    <!-- Rostro y barba -->
    <ellipse cx="48" cy="35" rx="6.6" ry="8" fill="${piel}" stroke="${tinta}" stroke-width="1.2"/>
    <circle cx="41.2" cy="35.5" r="1.7" fill="${piel}" stroke="${tinta}" stroke-width="0.9"/>
    <circle cx="54.8" cy="35.5" r="1.7" fill="${piel}" stroke="${tinta}" stroke-width="0.9"/>
    <circle cx="43.8" cy="37.2" r="1.4" fill="#e07a6a" opacity="0.3"/>
    <circle cx="52.2" cy="37.2" r="1.4" fill="#e07a6a" opacity="0.3"/>
    <path d="M41.2 37.2 Q41.6 45 48 49.4 Q54.4 45 54.8 37.2 Q52.4 41.4 48 41.4 Q43.6 41.4 41.2 37.2 Z" fill="${pelo}" stroke="${tinta}" stroke-width="1" stroke-linejoin="round"/>
    <path d="M43.4 43 Q45.6 45.6 48 45.2 M52.6 43 Q50.4 45.6 48 45.2 M45.4 47.2 Q48 49 50.6 47.2" fill="none" stroke="#3f200c" stroke-width="0.6" opacity="0.65" stroke-linecap="round"/>
    <path d="M43.9 40.2 Q48 38.2 52.1 40.2 Q50 42.2 48 40.8 Q46 42.2 43.9 40.2 Z" fill="${pelo}" stroke="${tinta}" stroke-width="0.65" stroke-linejoin="round"/>
    <circle cx="45.2" cy="33.8" r="0.95" fill="#24130a"/>
    <circle cx="50.8" cy="33.8" r="0.95" fill="#24130a"/>
    <circle cx="44.9" cy="33.5" r="0.3" fill="#fff" opacity="0.8"/>
    <circle cx="50.5" cy="33.5" r="0.3" fill="#fff" opacity="0.8"/>
    <path d="M43.5 31.8 Q45 31 46.6 31.5 M49.4 31.5 Q51 31 52.5 31.8" fill="none" stroke="${pelo}" stroke-width="0.85" stroke-linecap="round"/>
    <path d="M48 33.8 V36.1 Q47.2 37 46.4 36.5 M48 36.1 Q48.8 36.8 49.6 36.3" fill="none" stroke="#9c6537" stroke-width="0.7" stroke-linecap="round"/>
    <path d="M41.8 30.8 Q43 27 48 26.6 Q53 27 54.2 30.8 Q52.2 28.5 48 28.5 Q43.8 28.5 41.8 30.8 Z" fill="${pelo}" stroke="${tinta}" stroke-width="0.75"/>

    <!-- Corona -->
    <path d="M39.7 25.2 L38.1 17.5 L43.2 21.1 L45.7 15.4 L48.4 20.2 L51 15.4 L53.6 21.1 L58.7 17.5 L57.1 25.2 Z" fill="url(#g-oro-fig)" stroke="${tinta}" stroke-width="1.1" stroke-linejoin="round"/>
    <rect x="39" y="23.9" width="18.8" height="4.4" rx="1.4" fill="url(#g-oro-fig)" stroke="${tinta}" stroke-width="1.1"/>
    <path d="M40.5 25.2 H56.3" stroke="#fff3c4" stroke-width="0.75" opacity="0.85"/>
    <circle cx="42.1" cy="22.2" r="1.15" fill="#dc2626" stroke="${tinta}" stroke-width="0.45"/>
    <circle cx="48.4" cy="21.9" r="1.3" fill="#2563eb" stroke="${tinta}" stroke-width="0.45"/>
    <circle cx="54.7" cy="22.2" r="1.15" fill="#dc2626" stroke="${tinta}" stroke-width="0.45"/>
    <circle cx="38.2" cy="17.3" r="1.05" fill="#fff7d6" stroke="${oroOsc}" stroke-width="0.55"/>
    <circle cx="45.7" cy="15.1" r="1.1" fill="#fff7d6" stroke="${oroOsc}" stroke-width="0.55"/>
    <circle cx="51" cy="15.1" r="1.1" fill="#fff7d6" stroke="${oroOsc}" stroke-width="0.55"/>
    <circle cx="58.6" cy="17.3" r="1.05" fill="#fff7d6" stroke="${oroOsc}" stroke-width="0.55"/>

    <!-- Collar de armiño -->
    <path d="M34 45.2 Q41 48.2 48 51.8 Q55 48.2 62 45.2 L59.6 53.4 Q54.8 58.4 48 59.6 Q41.2 58.4 36.4 53.4 Z" fill="#fffdf7" stroke="${tinta}" stroke-width="1.15" stroke-linejoin="round"/>
    <path d="M39.4 49.8 l1 1.4 M43.8 54.6 l.9 1.2 M52.3 55 l-.8 1.2 M57.2 50.2 l-.9 1.3 M48 53.4 l1.1 1 M41.5 52 l.8.7 M54.5 52.2 l-.8.7" fill="none" stroke="#2a1b10" stroke-width="1" stroke-linecap="round"/>
  `;
}

// 11 = CABALLO: jinete empenachado sobre un corcel, con el emblema en alto
function arteCaballo(palo) {
  const c = FIGURAS_NAIPE[palo];
  const p = PALOS_NAIPE[palo];
  const oro = '#f2c14e', oroLuz = '#fde68a', oroOsc = '#a16207';
  const piel = '#f2c48d', pielOsc = '#d99a62', tinta = '#38220f';
  return `
    ${fondoFigura(palo)}

    <!-- Cola del caballo -->
    <path d="M68.5 67 C77 66.5 83 75 82.5 84 C82.2 92 86 97 84 105 C81 100.5 78 96.5 78.2 88.5 C78.4 81.5 75 77.5 68 76 Z" fill="#4a2a12" stroke="#2a1508" stroke-width="1.15" stroke-linejoin="round"/>
    <path d="M72 70.5 C77.5 72.5 80 79.5 79.8 87 C79.6 93 82 97 82.3 101" fill="none" stroke="#7c4a22" stroke-width="1" opacity="0.85" stroke-linecap="round"/>

    <!-- Pata trasera lejana -->
    <path d="M54.5 80 L62 80 L63.2 93 L61.3 102 L60.3 116.5 L55 116.5 L55.7 101.5 L53 93 Z" fill="#7a4420" stroke="#2a1508" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M54.9 115.8 H60 L61.3 122 C61.6 123.7 60.3 124.9 58.6 124.9 H54.2 C52.7 124.9 51.9 123.6 52.6 122.2 Z" fill="#2f1b0d" stroke="#1f1108" stroke-width="0.9"/>

    <!-- Cuello -->
    <path d="M27.5 49 C31 46.5 35.5 48 37.8 52 L41 62 L39 83 L28 83 C25.8 72 25.5 60 27.5 49 Z" fill="#9a5b2e" stroke="#2a1508" stroke-width="1.25" stroke-linejoin="round"/>

    <!-- Cabeza del caballo -->
    <path d="M29.8 46.8 L31 40.9 L33.8 46.2 Z" fill="#7a4420" stroke="#2a1508" stroke-width="1" stroke-linejoin="round"/>
    <path d="M25 46.8 L24.4 39.6 L29.2 44.6 Z" fill="#9a5b2e" stroke="#2a1508" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M25.7 45 L25.4 41.6 L27.6 44.4 Z" fill="#5c3417"/>
    <path d="M27.5 45.5 C25 43.8 21.8 45.2 19.8 48.2 L13.5 55.2 C11.8 57 11.6 59.6 13.2 61.2 C14.8 62.8 17.6 62.5 19.6 61 L25.5 56.8 C28 55.5 29.8 52.5 29.4 49.5 Z" fill="#9a5b2e" stroke="#2a1508" stroke-width="1.25" stroke-linejoin="round"/>
    <path d="M17.2 52.2 Q20.2 48.8 24.4 48.6" fill="none" stroke="#c98952" stroke-width="1.2" opacity="0.7" stroke-linecap="round"/>
    <path d="M25 45.6 Q21.8 43.2 18.6 45.8 Q21.8 45.2 24.2 47.6 Z" fill="#4a2a12" stroke="#2a1508" stroke-width="0.8" stroke-linejoin="round"/>
    <circle cx="21.8" cy="52" r="1.15" fill="#1b0e05"/>
    <circle cx="21.45" cy="51.65" r="0.36" fill="#fff"/>
    <path d="M20 50.2 Q21.8 49.2 23.6 50.4" fill="none" stroke="#2a1508" stroke-width="0.65" stroke-linecap="round"/>
    <ellipse cx="13.9" cy="58.1" rx="0.85" ry="0.6" transform="rotate(-35 13.9 58.1)" fill="#3a1f0c"/>
    <path d="M14.2 61.1 Q16.6 61.8 18.5 60.3" fill="none" stroke="#2a1508" stroke-width="0.7" stroke-linecap="round"/>
    <path d="M14.9 54.8 L20.2 61.3 M20.3 50.2 L24.6 58.9" fill="none" stroke="#b91c1c" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M19.6 49.2 Q22.8 47.8 26.4 49.8" fill="none" stroke="#b91c1c" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="17.6" cy="58" r="1" fill="${oro}" stroke="#4a2607" stroke-width="0.5"/>
    <circle cx="22.4" cy="54.5" r="0.9" fill="${oro}" stroke="#4a2607" stroke-width="0.5"/>

    <!-- Riendas -->
    <path d="M17.4 59.4 C24 66.5 31.5 66.8 38.5 65" fill="none" stroke="#4a2607" stroke-width="1.25" stroke-linecap="round"/>

    <!-- Crin -->
    <path d="M28.6 44.6 C31.5 43.2 34.4 45.4 35.2 48.4 C37 47.8 38.7 49.8 38.9 52.4 C40.6 52.2 42 54.2 41.6 56.7 C43.2 57.2 44 59.2 43.4 61.8 L37.8 59.2 C36.4 54.2 33.2 49.4 28.6 46 Z" fill="#4a2a12" stroke="#2a1508" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M31.5 46.2 Q34.5 49.8 36 54.8 M35.2 48.6 Q37.6 52.2 38.3 56.2" fill="none" stroke="#7c4a22" stroke-width="0.7" opacity="0.8" stroke-linecap="round"/>

    <!-- Patas delanteras -->
    <path d="M36 79 L41.6 79 L42.2 95 L40.8 111 L40.5 117.5 L34.3 117.5 L35.3 110 L34.3 95 Z" fill="#9a5b2e" stroke="#2a1508" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M34.2 116.8 H40.5 L42 122.8 C42.2 124.7 40.8 125.8 39 125.8 H34 C32.3 125.8 31.4 124.4 32 122.9 Z" fill="#3b2313" stroke="#1f1108" stroke-width="1"/>
    <path d="M38.8 82 L39.3 95 L38.2 110" fill="none" stroke="#c98952" stroke-width="1" opacity="0.65" stroke-linecap="round"/>

    <path d="M36.5 77 C33.4 80 31 85.5 29.5 90.8 C29 93.2 30 95.4 32 96.4 L33.5 103.4 L37.8 102.6 L36.8 94.4 C36 91.4 36.3 87.8 38.2 83.5 L41 79 Z" fill="#9a5b2e" stroke="#2a1508" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M33.4 102.6 L37.6 102 L39.5 107.6 C39.8 109.3 38.4 110.2 36.8 110 L31.8 109.1 C30.2 108.8 29.9 107.3 31.2 106.3 Z" fill="#3b2313" stroke="#1f1108" stroke-width="1"/>
    <path d="M34.6 82.5 Q32.6 88 31.8 92.2" fill="none" stroke="#c98952" stroke-width="1" opacity="0.65" stroke-linecap="round"/>

    <!-- Pata trasera cercana -->
    <path d="M59.5 77 C64.5 75 69.8 77.8 71 83 C72.2 88.2 71.4 92.5 70 96.5 L68.4 105.5 L69.6 116 L64.4 116.8 L63.2 104.5 L61 96.2 C58.6 90.2 57.8 83 59.5 77 Z" fill="#9a5b2e" stroke="#2a1508" stroke-width="1.25" stroke-linejoin="round"/>
    <path d="M64.4 115.7 H69.7 L71.3 122 C71.6 123.8 70.3 125 68.5 125 H64 C62.4 125 61.7 123.6 62.4 122.2 Z" fill="#3b2313" stroke="#1f1108" stroke-width="1"/>
    <path d="M67 82 Q68.8 88 67.6 96" fill="none" stroke="#c98952" stroke-width="1.1" opacity="0.65" stroke-linecap="round"/>

    <!-- Cuerpo del caballo -->
    <path d="M32.5 63.5 C38.5 59 50 58 58 60.5 C65.5 62 71 66.5 71 74 C71 82 65.5 86.5 58 86.5 C51 86.5 46.8 84.5 41.8 83 C37 81.8 31.8 77.5 31 71.5 Z" fill="#9a5b2e" stroke="#2a1508" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M35.5 66 C42 62.2 53 62 61.5 65" fill="none" stroke="#c98952" stroke-width="1.6" opacity="0.6" stroke-linecap="round"/>
    <path d="M34.5 77.5 C39 80.5 44.5 81.5 49 82.2" fill="none" stroke="#6f3c1b" stroke-width="1.4" opacity="0.5" stroke-linecap="round"/>

    <!-- Manta y montura -->
    <path d="M46.2 63 C51.2 60.3 59.3 60.3 64.8 63.5 L66.3 81.2 C60.5 84.3 51 84.3 45 81.2 Z" fill="${c.capa}" stroke="${tinta}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M47 64.1 C52 61.5 58.6 61.5 64 64.4" fill="none" stroke="${oroLuz}" stroke-width="1" opacity="0.9"/>
    <path d="M46 78.5 C51.5 82 59.8 82 65.3 78.8" fill="none" stroke="${oro}" stroke-width="1.6"/>
    <use href="#ico-${palo}" x="58.6" y="66.4" width="6" height="6"/>
    <path d="M47.3 62.2 C49.8 59.2 56.8 58.8 61.6 61.8 L62.8 65.8 C57.8 63.2 52 63.3 48 66.2 Z" fill="#5b3416" stroke="${tinta}" stroke-width="1.05" stroke-linejoin="round"/>
    <path d="M48.6 62.6 C51.5 60.2 56.5 60 60.5 62.2" fill="none" stroke="#9a6a3a" stroke-width="0.8" opacity="0.9" stroke-linecap="round"/>

    <!-- Pierna y bota del jinete -->
    <path d="M51.5 67 Q45.8 77 43.6 89" fill="none" stroke="#5b3416" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M42.6 75 L46.8 77.2 L45.2 88 L44.8 93.8 L40.2 93.4 L41 86 Z" fill="#5b3416" stroke="${tinta}" stroke-width="1.15" stroke-linejoin="round"/>
    <path d="M40.6 92.4 H44.9 L46.8 96.6 C47.3 97.8 46.3 99 44.8 99 H39.8 C38.6 99 38 97.6 38.9 96.6 Z" fill="#2f1b0d" stroke="#1f1108" stroke-width="0.9"/>
    <path d="M41 93 C43 99.3 48.7 98.4 48 92.4" fill="none" stroke="${oro}" stroke-width="1.45" stroke-linecap="round"/>
    <path d="M53.5 67 C50 67.5 46 70.4 42.4 74.4 L44.8 79.2 C48.5 76.8 52.8 74.8 57 74.6 Z" fill="${c.capa}" stroke="${tinta}" stroke-width="1.2" stroke-linejoin="round"/>

    <!-- Torso del jinete -->
    <path d="M49.3 50.2 C52.4 47.4 58.6 47.7 61.3 50.8 L61.9 63.6 C60.6 70 57.2 73.6 52.6 73.1 C49.2 72.6 47.2 68.6 47.6 63.6 Z" fill="${c.tunica}" stroke="${tinta}" stroke-width="1.25" stroke-linejoin="round"/>
    <path d="M57.5 48.4 Q59.6 49.2 61.3 50.8 L61.9 63.6 Q60.8 68.5 58.5 71.2 Z" fill="${c.oscura}" opacity="0.32"/>
    <path d="M54.8 51.2 L52.5 63.5" fill="none" stroke="${oro}" stroke-width="1.05"/>
    <circle cx="54.2" cy="54.6" r="1.05" fill="${oroLuz}" stroke="${oroOsc}" stroke-width="0.5"/>
    <circle cx="53.6" cy="58.4" r="1.05" fill="${oroLuz}" stroke="${oroOsc}" stroke-width="0.5"/>
    <path d="M48 62.6 Q55 66.2 61.9 62.9 L61.8 66.3 Q55 69.6 47.8 66 Z" fill="#5b3416" stroke="${tinta}" stroke-width="0.95"/>
    <rect x="52.6" y="62.9" width="5.2" height="4.1" rx="0.9" fill="${oro}" stroke="${tinta}" stroke-width="0.7"/>

    <!-- Brazo lejano en alto -->
    <ellipse cx="59.2" cy="51.8" rx="4.3" ry="4.5" fill="${c.capa}" stroke="${tinta}" stroke-width="1.1"/>
    <path d="M57 50.8 C61 51.2 64.8 53.2 67.2 56 L72 48.8 L67.8 45.8 L64 50.8 L59.5 48.8 Z" fill="${c.tunica}" stroke="${tinta}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M68 45.6 L72.3 48.5 L71 50.4 L66.8 47.5 Z" fill="url(#g-oro-fig)" stroke="${tinta}" stroke-width="0.85" stroke-linejoin="round"/>
    <circle cx="71.6" cy="47.4" r="2.7" fill="${piel}" stroke="${tinta}" stroke-width="1"/>

    <!-- Cuello, collar y cabeza del jinete -->
    <rect x="52.6" y="44.2" width="5.8" height="5.8" rx="1.8" fill="${pielOsc}" stroke="${tinta}" stroke-width="1"/>
    <path d="M51.2 47.6 Q55.4 51.8 60 47.9 L58.7 52.6 Q55.5 55.6 52.1 52.8 Z" fill="#fffdf7" stroke="${tinta}" stroke-width="1" stroke-linejoin="round"/>
    <path d="M49.2 38.4 Q48.4 33 52 30.2 Q56.4 28.2 60.2 31.2 Q62.6 34.2 61.8 39.6 L60.2 43 L58 41 Q60 35.5 56 33.5 Q52 33 50.4 38.6 Z" fill="#6b3a16" stroke="${tinta}" stroke-width="0.9" stroke-linejoin="round"/>
    <circle cx="61" cy="40.2" r="1.5" fill="${piel}" stroke="${tinta}" stroke-width="0.85"/>
    <ellipse cx="55.3" cy="39.8" rx="5.8" ry="6.9" fill="${piel}" stroke="${tinta}" stroke-width="1.15"/>
    <circle cx="52.6" cy="42" r="1.2" fill="#e07a6a" opacity="0.28"/>
    <circle cx="58" cy="42" r="1.2" fill="#e07a6a" opacity="0.28"/>
    <path d="M49.8 37.6 Q50.2 32.4 55.8 31.2 Q60.2 31.6 61.2 36.2 Q58.5 33.8 55 34.2 Q51.5 34.6 49.8 37.6 Z" fill="#6b3a16" stroke="${tinta}" stroke-width="0.8" stroke-linejoin="round"/>
    <circle cx="53.2" cy="39.6" r="0.85" fill="#24130a"/>
    <circle cx="57.3" cy="39.6" r="0.85" fill="#24130a"/>
    <circle cx="53" cy="39.35" r="0.26" fill="#fff" opacity="0.85"/>
    <circle cx="57.1" cy="39.35" r="0.26" fill="#fff" opacity="0.85"/>
    <path d="M51.9 38.1 Q53.2 37.5 54.5 38 M56.1 38 Q57.4 37.5 58.7 38.1" fill="none" stroke="#4a2a12" stroke-width="0.7" stroke-linecap="round"/>
    <path d="M55.2 39.8 V41.6 Q54.7 42.2 54.1 41.9 M55.2 41.6 Q55.8 42.2 56.4 41.8" fill="none" stroke="#9c6537" stroke-width="0.65" stroke-linecap="round"/>
    <path d="M53.9 43.2 Q55.4 44.3 57 43.2" fill="none" stroke="#8c3b2c" stroke-width="0.75" stroke-linecap="round"/>

    <!-- Sombrero con penacho -->
    <path d="M43.5 35.2 C45 31.2 52 29.4 59.5 30.4 C64.2 31 67.2 32.6 67.8 34.8 C63.5 37.8 52 38.6 43.5 35.2 Z" fill="${c.capa}" stroke="${tinta}" stroke-width="1.15" stroke-linejoin="round"/>
    <path d="M49.5 32 C49.8 26.5 51.5 24.5 55.5 24.2 C59.8 24 61.6 26.6 62 32 Z" fill="${c.capaOsc || c.capa}" stroke="${tinta}" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M49.7 30.6 Q56 32.6 61.9 30.6 L62 32.5 Q56 34.6 49.6 32.4 Z" fill="url(#g-oro-fig)" stroke="${tinta}" stroke-width="0.65"/>
    <circle cx="52.2" cy="31.8" r="1.25" fill="${oroLuz}" stroke="${tinta}" stroke-width="0.55"/>
    <path d="M61 28.5 C64 21 70 15.8 78.5 16 C76.2 19.8 76.8 22.5 79.5 25 C74.5 23.6 70 24.5 66.2 28.5 Z" fill="${c.clara}" stroke="${tinta}" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M62.5 27.2 C66.5 22 71.8 19 77.2 17.8" fill="none" stroke="${c.tunica}" stroke-width="0.9" stroke-linecap="round"/>
    <path d="M66.4 24.4 l2.2 .5 M69.4 22.2 l2.2 .3 M72.4 20.4 l1.9 .1" fill="none" stroke="${c.tunica}" stroke-width="0.6" opacity="0.8" stroke-linecap="round"/>

    <!-- Emblema en alto -->
    <circle cx="78" cy="41" r="11.8" fill="${p.luz}" opacity="0.85"/>
    <circle cx="78" cy="41" r="11.8" fill="none" stroke="${oro}" stroke-width="0.55" stroke-dasharray="1.4 2"/>
    <use href="#ico-${palo}" x="-20" y="-20" width="40" height="40" transform="translate(78,41) scale(0.5)"/>

    <!-- Brazo cercano con las riendas -->
    <path d="M52 51.5 C48.5 52 45.5 55 43 58.5 L39 62.5 L42.2 66.2 L47 61 C49.5 59.5 52.5 57.5 55 55.5 Z" fill="${c.tunica}" stroke="${tinta}" stroke-width="1.2" stroke-linejoin="round"/>
    <ellipse cx="51.6" cy="53" rx="4.8" ry="4.6" fill="${c.capa}" stroke="${tinta}" stroke-width="1.1"/>
    <path d="M48.4 51 L51.6 54.2 M50 49 L53.2 52.2" stroke="${c.clara}" stroke-width="1.05" stroke-linecap="round"/>
    <path d="M39.2 62.1 L42.7 65.8 L40.6 68 L37 64.2 Z" fill="url(#g-oro-fig)" stroke="${tinta}" stroke-width="0.85" stroke-linejoin="round"/>
    <circle cx="38.2" cy="65.7" r="2.8" fill="${piel}" stroke="${tinta}" stroke-width="1"/>
  `;
}

function obtenerSVGNaipesEspanol(numero, palo) {
  const paloOk = PALOS_NAIPE[palo] ? palo : 'oro';
  const p = PALOS_NAIPE[paloOk];
  let arte = '';
  if (numero === 1) arte = arteAs(paloOk);
  else if (numero === 11) arte = arteCaballo(paloOk);
  else if (numero === 12) arte = arteRey(paloOk);
  else arte = artePips(numero, paloOk);

  return `<svg viewBox="0 0 96 138" class="naipe-svg" role="img" aria-label="${numero} de ${p.nombre.toLowerCase()}" xmlns="http://www.w3.org/2000/svg">
    <rect x="1" y="1" width="94" height="136" rx="7" fill="url(#g-papel)" stroke="#241a12" stroke-width="1.5"/>
    <rect x="2" y="2" width="92" height="134" rx="6" fill="none" stroke="${p.acento}" stroke-width="0.75" opacity="0.55"/>
    <rect x="4.6" y="4.6" width="86.8" height="128.8" rx="4.6" fill="none" stroke="#4a3423" stroke-width="0.7"/>
    <rect x="6.2" y="6.2" width="83.6" height="125.6" rx="3.4" fill="none" stroke="${p.acento}" stroke-width="0.4" opacity="0.5"/>
    ${arte}
    ${esquinaCarta(paloOk, numero)}
  </svg>`;
}

function crearElementoCartaHTML(carta) {
  return `<div class="naipe-borde-exterior pinta-${carta.palo}">
    <div class="naipe-centro">
      ${obtenerSVGNaipesEspanol(carta.numero, carta.palo)}
    </div>
  </div>`;
}

// --- RENDERIZADO DE FÓSFOROS (ESTILO ANOTADOR DE TRUCO) ---
function crearSVGCajaFosforos(cantidad) {
  const fosforo = (x1, y1, x2, y2, hx, hy) => `
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fde68a" stroke-width="3.6" stroke-linecap="round"/>
    <circle cx="${hx}" cy="${hy}" r="2.7" fill="#dc2626"/>
  `;

  let trazos = '';
  if (cantidad >= 1) trazos += fosforo(8, 10, 8, 42, 8, 9);
  if (cantidad >= 2) trazos += fosforo(12, 8, 42, 8, 43, 8);
  if (cantidad >= 3) trazos += fosforo(44, 12, 44, 42, 44, 43);
  if (cantidad >= 4) trazos += fosforo(40, 44, 10, 44, 9, 44);
  if (cantidad >= 5) trazos += fosforo(13, 39, 39, 13, 40, 12);

  return `<svg viewBox="0 0 52 52" class="caja-fosforos-svg">${trazos}</svg>`;
}

function renderizarMarcadorFosforos(puntosEquipos) {
  [1, 2].forEach(eq => {
    const pts = Math.min(30, Math.max(0, puntosEquipos[eq] || 0));
    const subtituloEl = document.getElementById(`estado-eq${eq}`);
    const contenedorEl = document.getElementById(`fosforos-eq${eq}`);
    if (!subtituloEl || !contenedorEl) return;

    const esBuenas = pts > 15;
    const ptsTramo = esBuenas ? pts - 15 : pts;

    subtituloEl.textContent = esBuenas ? `${ptsTramo} BUENAS (${pts})` : `${pts} MALAS`;
    subtituloEl.className = `anotador-subtitulo ${esBuenas ? 'buenas' : 'malas'}`;

    let htmlCajas = '';
    for (let bloque = 0; bloque < 3; bloque++) {
      const cantEnBloque = Math.max(0, Math.min(5, ptsTramo - bloque * 5));
      htmlCajas += `<div class="caja-fosforo-slot">${crearSVGCajaFosforos(cantEnBloque)}</div>`;
    }
    contenedorEl.innerHTML = htmlCajas;
  });
}

async function autenticar(tipo) {
  const usuario = document.getElementById('auth-usuario').value.trim();
  const clave = document.getElementById('auth-clave').value.trim();
  const sala = document.getElementById('auth-sala').value.trim() || 'mesa1';
  const maxJugadores = document.getElementById('auth-modo').value;
  const errorLbl = document.getElementById('auth-error');

  try {
    const res = await fetch(`/api/${tipo}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, clave })
    });
    const data = await res.json();

    if (!res.ok) {
      errorLbl.textContent = data.error;
      return;
    }

    miUsuario = data.usuario;
    miSala = sala;

    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('game-screen').classList.remove('hidden');
    document.getElementById('lbl-usuario').textContent = miUsuario;
    document.getElementById('lbl-sala').textContent = miSala;

    renderizarMarcadorFosforos({ 1: 0, 2: 0 });
    socket.emit('unirse_sala', { salaId: miSala, usuario: miUsuario, maxJugadores });
  } catch (err) {
    errorLbl.textContent = 'Error de conexión con el servidor.';
  }
}

const ROTACIONES_PILA = [-5, 1, 6];

function buscarPila(usuario) {
  return [...document.querySelectorAll('#cartas-mesa .pila-jugador')]
    .find(p => p.dataset.usuario === usuario) || null;
}

function crearPila(usuario, equipo) {
  const pila = document.createElement('div');
  pila.className = 'pila-jugador';
  pila.dataset.usuario = usuario;

  const tag = document.createElement('span');
  tag.className = `tag-jugador tag-eq-${equipo}`;
  tag.textContent = `${usuario} (Eq.${equipo})`;

  const zona = document.createElement('div');
  zona.className = 'pila-cartas';

  pila.appendChild(tag);
  pila.appendChild(zona);
  document.getElementById('cartas-mesa').appendChild(pila);
  return pila;
}

function sincronizarPilas(jugadores) {
  const nombres = new Set(jugadores.map(j => j.usuario));
  document.querySelectorAll('#cartas-mesa .pila-jugador').forEach(p => {
    if (!nombres.has(p.dataset.usuario)) p.remove();
  });
  jugadores.forEach(j => {
    const pila = buscarPila(j.usuario) || crearPila(j.usuario, j.equipo);
    const tag = pila.querySelector('.tag-jugador');
    tag.className = `tag-jugador tag-eq-${j.equipo}`;
    tag.textContent = `${j.usuario} (Eq.${j.equipo})`;
    pila.classList.toggle('turno-activo', j.usuario === turnoActual);
  });
}

function renderizarRondas(rondas) {
  document.querySelectorAll('#marcador-rondas .ronda-chip').forEach((chip, i) => {
    const r = rondas[i];
    chip.className = 'ronda-chip';
    if (r === 'parda') chip.classList.add('ronda-parda');
    else if (r) chip.classList.add(`ronda-eq-${r}`);
    else if (manoActiva && i === rondas.length) chip.classList.add('actual');
  });
}

function mostrarAviso(texto) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = texto;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}

socket.on('aviso_juego', mostrarAviso);

socket.on('estado_sala', ({ jugadores, puntosEquipos, maxJugadores, turnoActual: turno, manoActiva: activa, rondas }) => {
  turnoActual = turno || '';
  manoActiva = !!activa;

  renderizarMarcadorFosforos(puntosEquipos || { 1: 0, 2: 0 });

  const listaDiv = document.getElementById('lista-jugadores');
  listaDiv.innerHTML = jugadores.map(j =>
    `<span class="badge-equipo eq-${j.equipo}">Eq.${j.equipo}: ${j.usuario}</span>`
  ).join(' ') + ` <small>(${jugadores.length}/${maxJugadores})</small>`;

  const turnoDiv = document.getElementById('turno-indicador');
  const esMiTurno = turnoActual && turnoActual === miUsuario;
  turnoDiv.classList.toggle('mi-turno', !!esMiTurno);
  if (!turnoActual) turnoDiv.textContent = 'Esperando inicio de mano';
  else if (esMiTurno) turnoDiv.textContent = '¡Es tu turno! Elegí una carta';
  else turnoDiv.textContent = `Turno actual: ${turnoActual}`;

  sincronizarPilas(jugadores);
  renderizarRondas(rondas || []);
  renderizarMisCartas();
});

function agregarBot() {
  socket.emit('agregar_bot', miSala);
}

function quitarBots() {
  socket.emit('quitar_bots', miSala);
}

function repartirCartas() {
  socket.emit('repartir', miSala);
}

function irseAlMazo() {
  if (!manoActiva) {
    mostrarAviso('No hay una mano en juego.');
    return;
  }
  if (!confirm('¿Seguro que querés irte al mazo? Le das los puntos al equipo rival.')) return;
  socket.emit('irse_al_mazo');
}

socket.on('tus_cartas', (payload) => {
  if (Array.isArray(payload)) {
    misCartas = payload;
    miEnvido = 0;
  } else {
    misCartas = payload.cartas || [];
    miEnvido = payload.envido ?? 0;
  }
  document.getElementById('mi-envido-valor').textContent = misCartas.length ? `${miEnvido} pts` : '--';
  renderizarMisCartas();
});

socket.on('limpiar_mesa', () => {
  document.querySelectorAll('#cartas-mesa .pila-cartas').forEach(z => { z.innerHTML = ''; });
  limpiarCantos();
  const senasCont = document.getElementById('senas-recibidas');
  if (senasCont) senasCont.innerHTML = '';
});

function renderizarMisCartas() {
  const contenedor = document.getElementById('mis-cartas');
  contenedor.innerHTML = '';
  const miTurno = turnoActual === miUsuario;

  misCartas.forEach((carta, index) => {
    const div = document.createElement('div');
    div.className = `carta-espanola palo-${carta.palo}${miTurno ? '' : ' bloqueada'}`;
    div.innerHTML = crearElementoCartaHTML(carta);
    div.onclick = () => tirarCarta(index);
    contenedor.appendChild(div);
  });
}

function tirarCarta(index) {
  if (turnoActual !== miUsuario) {
    mostrarAviso(turnoActual ? `No es tu turno, juega ${turnoActual}.` : 'Todavía no empezó la mano.');
    return;
  }
  const carta = misCartas.splice(index, 1)[0];
  if (!carta) return;
  renderizarMisCartas();
  socket.emit('tirar_carta', { salaId: miSala, carta });
}

socket.on('carta_tirada', ({ usuario, equipo, carta }) => {
  const pila = buscarPila(usuario) || crearPila(usuario, equipo);
  const zona = pila.querySelector('.pila-cartas');
  const i = zona.children.length;

  const el = document.createElement('div');
  el.className = `carta-espanola carta-en-pila palo-${carta.palo}`;
  el.style.left = `${i * 34}px`;
  el.style.top = `${i * 8}px`;
  el.style.zIndex = i + 1;
  el.style.setProperty('--rot', `${ROTACIONES_PILA[i % ROTACIONES_PILA.length]}deg`);
  el.innerHTML = crearElementoCartaHTML(carta);
  zona.appendChild(el);
});

// --- SEÑAS PRIVADAS DE EQUIPO (INCLUYENDO BOTS) ---
function enviarSena(senaId, texto) {
  if (!miSala || !miUsuario) return;
  socket.emit('hacer_sena', { salaId: miSala, senaId, texto });
  mostrarToastSena({ de: miUsuario, texto, esBot: false, propia: true });
}

function mostrarToastSena({ de, texto, esBot, propia = false }) {
  const cont = document.getElementById('senas-recibidas');
  if (!cont) return;

  const badge = document.createElement('div');
  badge.className = `sena-item ${esBot ? 'sena-bot' : ''} ${propia ? 'sena-propia' : ''}`;
  const origen = propia ? 'Vos' : `${de}${esBot ? ' 🤖' : ''}`;
  badge.innerHTML = `<span class="sena-de">${origen}:</span> <strong>${texto}</strong>`;
  cont.prepend(badge);

  while (cont.children.length > 3) {
    cont.lastChild.remove();
  }

  setTimeout(() => badge.classList.add('sena-saliendo'), 5200);
  setTimeout(() => badge.remove(), 6000);
}

socket.on('sena_equipo', (payload) => {
  if (payload.de === miUsuario) return;
  mostrarToastSena({ de: payload.de, texto: payload.texto, esBot: payload.esBot, propia: false });
});

function cantar(canto) {
  socket.emit('cantar', { salaId: miSala, usuario: miUsuario, canto });
}

function cantarMisTantos() {
  socket.emit('cantar_envido_puntos', { salaId: miSala, usuario: miUsuario });
}

function resolverEnvido() {
  socket.emit('resolver_envido', miSala);
}

const DURACION_CANTO = 5;

function limpiarCantos() {
  const cont = document.getElementById('cantos-container');
  cont.querySelectorAll('.canto-banner').forEach(b => clearInterval(b._timer));
  cont.innerHTML = '';
}

function claseCanto(texto) {
  const t = texto.toUpperCase();
  if (t.includes('MAZO')) return 'canto-mazo';
  if (t.includes('NO QUIERO')) return 'canto-no';
  if (t.includes('QUIERO')) return 'canto-si';
  return '';
}

function mostrarCanto(texto) {
  const cont = document.getElementById('cantos-container');
  const banner = document.createElement('div');
  banner.className = `canto-banner ${claseCanto(texto)}`;

  const spanTexto = document.createElement('span');
  spanTexto.className = 'canto-texto';
  spanTexto.textContent = texto;

  const contador = document.createElement('span');
  contador.className = 'canto-contador';
  contador.textContent = DURACION_CANTO;

  const barra = document.createElement('span');
  barra.className = 'canto-barra';
  barra.style.animationDuration = `${DURACION_CANTO}s`;

  banner.append(spanTexto, contador, barra);
  cont.appendChild(banner);

  while (cont.children.length > 3) {
    clearInterval(cont.firstChild._timer);
    cont.firstChild.remove();
  }

  let restante = DURACION_CANTO;
  banner._timer = setInterval(() => {
    restante--;
    if (restante <= 0) {
      clearInterval(banner._timer);
      banner.remove();
    } else {
      contador.textContent = restante;
    }
  }, 1000);
}

socket.on('canto_anunciado', ({ usuario, canto }) => {
  const limpio = String(canto).replace(/[¡!]/g, '');
  mostrarCanto(`${usuario}: ¡${limpio}!`);
});

function modificarPuntoEquipo(equipo, cantidad) {
  socket.emit('sumar_punto_equipo', { salaId: miSala, equipo, cantidad });
}

// --- BITÁCORA / CHAT DE TEXTO (SE BORRA AUTOMÁTICAMENTE A LOS 10 SEGUNDOS) ---
function enviarChat(e) {
  e.preventDefault();
  const input = document.getElementById('chat-input');
  const texto = input.value.trim();
  if (!texto) return;
  socket.emit('chat_enviar', { salaId: miSala, usuario: miUsuario, texto });
  input.value = '';
}

socket.on('chat_mensaje', ({ usuario, texto }) => {
  const caja = document.getElementById('chat-mensajes');
  const div = document.createElement('div');
  if (usuario === 'Sistema' || usuario === 'Árbitro' || usuario === 'Bot' || usuario === 'Envido' || usuario === 'Canto') {
    div.className = 'msg-sistema msg-efimero';
    div.textContent = `[${usuario}] ${texto}`;
  } else {
    div.className = 'msg msg-efimero';
    div.innerHTML = `<strong>${usuario}:</strong> ${texto}`;
  }
  caja.appendChild(div);
  caja.scrollTop = caja.scrollHeight;

  setTimeout(() => div.classList.add('msg-saliendo'), 9200);
  setTimeout(() => div.remove(), 10000);
});

// --- CHAT DE VOZ ---
async function toggleVoz() {
  const btn = document.getElementById('btn-voz');
  const estado = document.getElementById('voz-estado');

  if (!microfonoActivo) {
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      microfonoActivo = true;
      btn.textContent = '🎙️ Silenciar Micrófono';
      btn.className = 'btn-voz-on';
      estado.textContent = 'Micrófono activo y transmitiendo';
      iniciarConexionVoz(true);
    } catch (err) {
      alert('No se pudo acceder al micrófono. Verificá los permisos del navegador.');
    }
  } else {
    localStream.getTracks().forEach(track => track.stop());
    microfonoActivo = false;
    btn.textContent = '🔇 Activar Micrófono';
    btn.className = 'btn-voz-off';
    estado.textContent = 'Micrófono silenciado';
  }
}

function crearPeerConnection() {
  peerConnection = new RTCPeerConnection(rtcConfig);

  if (localStream) {
    localStream.getTracks().forEach(track => peerConnection.addTrack(track, localStream));
  }

  peerConnection.ontrack = (event) => {
    const audioRemoto = document.getElementById('audio-remoto');
    audioRemoto.srcObject = event.streams[0];
    document.getElementById('voz-estado').textContent = '🔊 Audio conectado';
  };

  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit('webrtc_signal', { salaId: miSala, signal: { candidate: event.candidate } });
    }
  };
}

async function iniciarConexionVoz(esIniciador) {
  crearPeerConnection();
  if (esIniciador) {
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    socket.emit('webrtc_signal', { salaId: miSala, signal: { sdp: peerConnection.localDescription } });
  }
}

socket.on('webrtc_nuevo_par', () => {
  if (microfonoActivo) iniciarConexionVoz(true);
});

socket.on('webrtc_signal', async (signal) => {
  if (!peerConnection) crearPeerConnection();

  if (signal.sdp) {
    await peerConnection.setRemoteDescription(new RTCSessionDescription(signal.sdp));
    if (signal.sdp.type === 'offer') {
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);
      socket.emit('webrtc_signal', { salaId: miSala, signal: { sdp: peerConnection.localDescription } });
    }
  } else if (signal.candidate) {
    await peerConnection.addIceCandidate(new RTCIceCandidate(signal.candidate));
  }
});
