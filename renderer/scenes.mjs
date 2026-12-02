const palette = {
  teal:  { dark: '#184c48', deep: '#447d73', mid: '#79a99e', light: '#b5d5ca', mist: '#e6f0eb' },
  blue:  { dark: '#264b68', deep: '#527e9d', mid: '#86acc4', light: '#b6d0df', mist: '#e5eff5' },
  sage:  { dark: '#3b503e', deep: '#6f8569', mid: '#93a78a', light: '#c0cdb3', mist: '#ebeee1' },
  amber: { dark: '#634721', deep: '#a2733f', mid: '#ca995c', light: '#e5c898', mist: '#f6ecdb' },
  lilac: { dark: '#493e65', deep: '#786696', mid: '#a698bd', light: '#d1c6df', mist: '#f0eaf4' },
  ink:   { dark: '#263a46', deep: '#4e6572', mid: '#7d939d', light: '#b5c5c9', mist: '#e8edef' },
  green: { dark: '#214b3c', deep: '#4b8166', mid: '#7cab90', light: '#b6d5bf', mist: '#e9f1ea' },
};

const boxSize = {
  'HA-10': [475, 487, 76],
  'OR-01': [243, 804, 37], 'OR-03': [396, 403, 43], 'OR-05': [366, 575, 38],
  'OR-06': [257, 723, 37], 'OR-07': [281, 751, 55], 'OR-08': [320, 601, 43], 'OR-09': [245, 699, 38],
  'BA-05': [638, 519, 85], 'BA-06': [542, 568, 76], 'BA-07': [490, 632, 62], 'BA-10': [565, 467, 80],
  'FA-01': [493, 500, 49], 'FA-02': [525, 483, 47], 'FA-03': [374, 457, 81], 'FA-04': [404, 376, 67],
  'FA-05': [706, 517, 119], 'FA-06': [564, 481, 59], 'FA-07': [267, 704, 41], 'FA-08': [653, 423, 63],
  'FA-09': [682, 381, 70], 'FA-10': [465, 431, 78],
  'HO-01': [259, 719, 48], 'HO-02': [671, 570, 109], 'HO-03': [691, 351, 51], 'HO-04': [630, 636, 61],
  'HO-05': [541, 384, 47], 'HO-06': [581, 618, 84], 'HO-08': [429, 549, 64], 'HO-09': [587, 408, 60],
  'ME-01': [698, 341, 52], 'ME-02': [657, 326, 50], 'ME-04': [583, 312, 45], 'ME-05': [558, 298, 42],
  'ME-06': [642, 402, 66], 'ME-09': [553, 366, 64], 'ME-14': [667, 412, 60], 'ME-15': [604, 365, 52],
  'ME-16': [748, 440, 70],
};

const selections = {
  skincare: ['IK-SK-02', 'IK-SK-01', 'IK-SK-03'],
  'sun-care': ['IK-SU-06', 'IK-SU-02', 'IK-SU-03-02'],
  'hair-scalp': ['IK-HA-02', 'IK-HA-05', 'IK-HA-03'],
  'vitamins-supplements': ['IK-VI-01', 'IK-VI-08', 'IK-VI-05'],
  'oral-care': ['IK-OR-01', 'IK-OR-04', 'IK-OR-02'],
  'mother-baby': ['IK-BA-03', 'IK-BA-01', 'IK-BA-02'],
  'first-aid': ['IK-FA-02', 'IK-FA-05', 'IK-FA-04'],
  'home-wellness': ['IK-HO-01', 'IK-HO-02', 'IK-HO-07'],
  medicines: ['IK-ME-03', 'IK-ME-01', 'IK-ME-02'],
};

const tones = {
  'IK-SU-03-01': ['#f4e0cc', '#d5a986', '#79563f'],
  'IK-SU-03-02': ['#dfb095', '#b9815f', '#624431'],
  'IK-SU-03-03': ['#bd896e', '#925e48', '#51382e'],
};

const round = number => +number.toFixed(3);
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const tag = (name, attributes, content) => '<' + name + Object.entries(attributes).map(([key, value]) =>
  ' ' + key + '="' + escape(value) + '"').join('') + (content === undefined ? '/>' : '>' + content + '</' + name + '>');
const rect = (x, y, width, height, fill, rx = 0, extra = {}) =>
  tag('rect', { x, y, width, height, rx, fill, ...extra });
const ellipse = (cx, cy, rx, ry, fill, extra = {}) => tag('ellipse', { cx, cy, rx, ry, fill, ...extra });
const path = (d, fill, extra = {}) => tag('path', { d, fill, ...extra });
const group = (content, attributes = {}) => tag('g', attributes, content);
const outline = { 'data-package-outline': '' };
const stops = rows => rows.map(([offset, color, opacity = 1]) =>
  tag('stop', { offset, 'stop-color': color, 'stop-opacity': opacity })).join('');

function mix(a, b, amount) {
  return '#' + [1, 3, 5].map(pos => {
    const from = parseInt(a.slice(pos, pos + 2), 16);
    const to = parseInt(b.slice(pos, pos + 2), 16);
    return Math.round(from + (to - from) * amount).toString(16).padStart(2, '0');
  }).join('');
}

function rng(key) {
  let state = [...key].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0, 5381);
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

class Drawing {
  defs = [];
  sequence = 0;

  define(name, attributes, children) {
    const id = 'paint' + ++this.sequence;
    this.defs.push(tag(name, { id, ...attributes }, children));
    return id;
  }

  linear(rows, axis = 'x') {
    const coords = { x: { x2: '100%', y2: 0 }, y: { x2: 0, y2: '100%' }, diagonal: { x2: '100%', y2: '100%' } };
    return 'url(#' + this.define('linearGradient', { x1: 0, y1: 0, ...coords[axis] }, stops(rows)) + ')';
  }

  radial(rows, attributes = {}) {
    return 'url(#' + this.define('radialGradient', attributes, stops(rows)) + ')';
  }

  clip(shape, content) {
    const id = this.define('clipPath', {}, shape);
    return group(content, { 'clip-path': 'url(#' + id + ')' });
  }

  svg(width, height, body) {
    return tag('svg', { xmlns: 'http://www.w3.org/2000/svg', width, height, viewBox: [0, 0, width, height].join(' ') },
      tag('defs', {}, this.defs.join('')) + body);
  }
}

function translated(content, x, y, scale = 1) {
  return group(content, { transform: 'translate(' + round(x) + ' ' + round(y) + ') scale(' + round(scale) + ')' });
}

function cylinder(drawing, color, gloss = 0.65) {
  return drawing.linear([
    [0, mix(color, '#283b39', .19)], [.038, mix(color, '#ffffff', .12)],
    [.19, mix(color, '#ffffff', .39 * gloss)], [.37, mix(color, '#ffffff', .21 * gloss)],
    [.65, color], [.88, mix(color, '#344640', .14)],
    [.98, mix(color, '#354740', .31)], [1, mix(color, '#344640', .22)],
  ]);
}

function curvedLight(drawing, shine) {
  return drawing.linear([
    [0, '#213b33', .18], [.09, '#213b33', .025], [.17, '#ffffff', shine],
    [.30, '#ffffff', shine * .42], [.58, '#ffffff', 0],
    [.86, '#20302c', .055], [1, '#182b28', .28],
  ]);
}

function paperLight(drawing) {
  return drawing.linear([[0, '#fffefa', .19], [.59, '#ffffff', 0], [1, '#273f38', .10]], 'diagonal');
}

function grain(drawing, w, h, opacity = .12) {
  if (!drawing.grainId) {
    const noise = drawing.define('filter', { x: 0, y: 0, width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB' },
      tag('feTurbulence', { type: 'fractalNoise', baseFrequency: .65, numOctaves: 2, seed: 13, stitchTiles: 'stitch' }) +
      tag('feColorMatrix', { type: 'saturate', values: 0 }));
    drawing.grainId = drawing.define('pattern', { width: 96, height: 96, patternUnits: 'userSpaceOnUse' },
      rect(0, 0, 96, 96, '#808080', 0, { filter: 'url(#' + noise + ')' }));
  }
  return rect(0, 0, w, h, 'url(#' + drawing.grainId + ')', 0,
    { opacity: drawing.productCard ? opacity * .38 : opacity, style: 'mix-blend-mode:soft-light;pointer-events:none' });
}

function line(x1, y1, x2, y2, stroke, width, opacity = 1) {
  return tag('line', { x1, y1, x2, y2, stroke, 'stroke-width': width, opacity, 'stroke-linecap': 'round' });
}

function section(drawing, x, y, w, h, color, rim = 0.08, ribs = false, stretch = false) {
  const edge = w * rim;
  const finish = cylinder(drawing, color, .82);
  const body = path('M ' + x + ' ' + y + ' Q ' + (x + w * .5) + ' ' + (y - edge * 1.9) + ' ' + (x + w) + ' ' + y +
    ' L ' + (x + w) + ' ' + (y + h - edge) + ' Q ' + (x + w * .5) + ' ' + (y + h + edge) + ' ' + x + ' ' + (y + h - edge) + ' Z', finish, outline);
  const grooves = ribs ? Array.from({ length: stretch ? 34 : 25 }, (_, i) => {
    const q = (i + 1) / (stretch ? 35 : 26);
    const crest = Math.sin(q * Math.PI) * edge;
    return line(x + w * q, y + crest + 4, x + w * q, y + h - edge + crest - 4, '#273832', 1.45, .16) +
      line(x + w * q + 1.8, y + crest + 4, x + w * q + 1.8, y + h - edge + crest - 4, '#ffffff', 1.05, .30);
  }).join('') : '';
  const top = ellipse(x + w * .5, y, w * .5, edge,
    drawing.linear([[0, mix(color, '#ffffff', .43)], [1, mix(color, '#ffffff', .10)]], 'diagonal'),
    { ...outline, stroke: mix(color, '#ffffff', .27), 'stroke-width': 1 });
  return body + grooves + top;
}

function studio(drawing, w, h, color = '#f5f7f6') {
  const light = drawing.radial([[0, '#ffffff', .88], [.71, '#ffffff', .48], [1, '#ffffff', 0]],
    { cx: '43%', cy: '34%', r: '74%' });
  const bounce = drawing.radial([[0, '#ffffff', .56], [1, '#ffffff', 0]],
    { cx: '50%', cy: '77%', r: '52%' });
  return rect(0, 0, w, h, color) + rect(0, 0, w, h, light) + rect(0, 0, w, h, bounce);
}

function shadow(drawing, x, y, width, softness = 1) {
  const ambient = drawing.radial([[0, '#40564d', .32], [.35, '#52665b', .19], [.68, '#617168', .08], [1, '#64766e', 0]]);
  const contact = drawing.radial([[0, '#243831', .49], [.52, '#36473f', .26], [.84, '#384840', .08], [1, '#384840', 0]]);
  const wide = width * (drawing.productCard ? .60 : .76);
  const offset = width * (drawing.productCard ? .11 : .14);
  return ellipse(x + offset, y + 10 * softness, wide, Math.max(28, width * .105) * softness, ambient, {
    transform: 'rotate(-4 ' + x + ' ' + y + ')',
  }) + ellipse(x + width * .021, y + 1, width * .55, Math.max(10, width * .035) * softness, contact);
}

function form(product) {
  const code = product.sku.slice(3);
  const volume = Number.parseFloat(product.facts.packSize.en) || 40;
  const pos = Number(code.slice(-2));
  const variation = rng(product.sku)();
  const clamp = (low, high, value) => Math.min(high, Math.max(low, value));
  const kind = product.media.packaging;
  if (kind === 'box') {
    const [w, h, depth] = boxSize[code] ?? [480, 510, 55];
    return { kind, w, h, depth, footprint: w + depth * .56, skew: .036 };
  }
  if (kind === 'tube') {
    const h = clamp(490, 805, 406 + Math.sqrt(volume) * 27.5 + variation * 27);
    const w = clamp(229, 402, 194 + Math.sqrt(volume) * 14 + (pos % 3) * 13);
    return { kind, w, h, footprint: w * .69, closure: volume < 55 || pos % 3 === 2 ? 'rib' : 'flip' };
  }
  if (kind === 'dropper') {
    const h = clamp(480, 614, 446 + Math.sqrt(volume) * 20);
    const w = clamp(233, 302, 202 + Math.sqrt(volume) * 12);
    return { kind, w, h, footprint: w };
  }
  if (kind === 'jar') {
    const large = volume >= 140;
    const w = large ? 440 + (pos % 3) * 20 : 378 + (pos % 3) * 18;
    const h = large ? 488 + (volume - 150) * .9 : 319 + (pos % 3) * 28;
    return { kind, w, h, footprint: w };
  }
  if (kind === 'bottle') {
    const syrup = product.productClass === 'medicine';
    const supplement = product.productClass === 'supplement';
    const flat = product.sku === 'IK-SU-06';
    const pump = ['IK-SK-09', 'IK-HA-05', 'IK-BA-01'].includes(product.sku);
    const h = flat ? 541 : syrup ? 629 + pos % 2 * 24 : supplement
      ? 500 + (pos % 4) * 26 + (volume > 30 ? 26 : 0)
      : clamp(579, 844, 550 + (volume - 100) * .86 + (pump ? 40 : 0));
    const w = flat ? 310 : syrup ? 337 : supplement
      ? (pos === 6 ? 385 : 306 + (pos % 4) * 19)
      : 288 + volume * .27 + (pos % 3) * 16;
    return { kind, w, h, footprint: w, closure: pump ? 'pump' : flat ? 'flat' : 'screw', flat, supplement, syrup };
  }
  if (kind === 'stick') {
    const h = volume < 8 ? 515 : 540;
    const w = volume < 8 ? 170 : 269;
    return { kind, w, h, footprint: w };
  }
  if (kind === 'spray') {
    const h = volume < 50 ? 533 : 743;
    const w = volume < 50 ? 252 : 284;
    return { kind, w, h, footprint: w, nasal: volume < 50 };
  }
  if (kind === 'pouch') {
    const [w, h] = ({ 'BA-02': [704, 422], 'BA-09': [668, 597], 'OR-10': [458, 581],
      'HO-07': [554, 450], 'ME-07': [414, 526] })[code] ?? [505, 540];
    return { kind, w, h, footprint: w * .94, wipes: code === 'BA-02', travel: code === 'HO-07' };
  }
  throw new Error('Unknown packaging for ' + product.sku + ': ' + kind);
}

function artDirection(product, variant) {
  const colors = palette[product.brand.accent];
  const rand = rng(product.sku);
  const number = Number(product.sku.slice(-2));
  const regulated = ['medicine', 'rx'].includes(product.productClass);
  const shade = tones[variant?.sku];
  const tint = mix(colors.mid,
    [colors.light, '#f8f7ed', colors.deep, '#bacbc1', '#e5ece5'][number % 5],
    .2 + rand() * .21);
  const surface = shade ? shade[0] : regulated ? '#f3f6ee' : [
    mix(colors.mist, '#ffffff', .42), colors.mist, mix(tint, colors.light, .45),
    mix(colors.mist, '#ffffff', .64), mix(colors.light, '#ffffff', .38),
  ][number % 5];
  const cap = shade ? mix(shade[0], '#f7eee3', .30) :
    [colors.dark, colors.light, colors.deep, colors.mist, mix(colors.deep, colors.dark, .23)][(number + 2) % 5];
  return {
    ...colors, surface, cap, shade, tint, rand, regulated, number,
    layout: (number + product.brand.key.length) % 4,
    ink: regulated ? colors.dark : mix(colors.dark, '#192825', .22),
  };
}

const rxText = { ar: '℞ يُصرف بوصفة طبية', en: 'Prescription only' };
const coldText = { ar: 'يُحفظ في الثلاجة 2–8°م', en: 'Store at 2–8°C' };
const numeral = '[0-9]+(?:[.,][0-9]+)?';
const unit = '(?:[%٪]|°[CFمف]|mcg|mg|mL|IU|g|L|ملغ|مل|وحدة|مغ|غ|لتر)(?![\\p{L}])';
const measurement = numeral + '(?:\\s*[–—-]\\s*' + numeral + ')?(?: *' + unit + ')?';
// Keep complete measurements together, including concentrations with a denominator.
const numericRun = new RegExp('((?:SPF +|pH *|[BD](?=[0-9]))?' + measurement +
  '(?: */ *(?:' + numeral + ' *)?' + unit + ')?)', 'gu');

function normalized(product, brand) {
  const facts = { ...product.facts };
  const fromSubtitle = (index) => Object.fromEntries(['ar', 'en'].map(lang =>
    [lang, product.subtitle?.[lang]?.split('|')[index]?.trim()]));
  facts.labelFact ??= fromSubtitle(0);
  facts.packSize ??= fromSubtitle(1);
  for (const field of [product.name, facts.labelFact, facts.packSize]) {
    if (!field.ar || !field.en) throw new Error('Missing bilingual label copy for ' + product.sku);
  }
  return { ...product, facts, brand,
    rx: product.productClass === 'rx' || product.tags?.includes('rx'),
    cold: product.tags?.includes('cold'),
  };
}

function lettering(value, { x, y, w, h, size, weight = 400, ink, align = 'left', lang = 'en', lines = 1, tracking = 0 }) {
  const attributes = {
    xmlns: 'http://www.w3.org/1999/xhtml', lang, dir: lang === 'ar' ? 'rtl' : 'ltr', 'data-fit': lines,
    style: 'font-family:Tajawal,Arial,sans-serif;font-size:' + size + 'px;font-weight:' + weight +
      ';color:' + ink + ';line-height:' + (lang === 'ar' ? '1.12' : '1.055') +
      ';letter-spacing:' + tracking + 'px;text-align:' + align + ';width:100%;margin:0;overflow-wrap:normal',
  };
  const text = lang === 'ar' ? value.split(numericRun).map((part, index) => {
    const copy = escape(part);
    if (index % 2 === 0) return copy;
    return tag('bdi', { dir: 'ltr' }, copy.replace(/[\u0600-\u06ff]+/g, word =>
      /\p{L}/u.test(word) ? tag('bdi', { dir: 'rtl' }, word) : word));
  }).join('') : escape(value);
  return tag('foreignObject', { x, y, width: w, height: h, overflow: 'visible' }, tag('div', attributes, text));
}

function brandMark(key, color) {
  const pieces = {
    clearline: path('M2 10A9 9 0 0 1 19 6L16.2 7.5A6 6 0 1 0 16.2 12.5L19 14A9 9 0 0 1 2 10Z M10 9H20V11H10Z', color),
    noorday: path('M1 15H21V17H1Z M4 13A7 7 0 0 1 18 13H15.6A4.6 4.6 0 0 0 6.4 13Z M10 2H12V5H10Z', color),
    rootform: path('M11 18V2M11 12C8 12 5 10 3 7M11 9C14 9 16 7 18 4M11 16C14 16 17 15 19 12', 'none',
      { stroke: color, 'stroke-width': 2.15, 'stroke-linecap': 'round' }),
    tidywell: path('M1.6 3H20.4V6H12.4V18H9.6V6H1.6Z M4.3 8H7V11H4.3Z M15 8H17.7V11H15Z', color),
    linora: path('M4 3H6.7V15.6H17V18H4Z M12 5H18V7H12Z M12 9H16V11H12Z', color),
    stillmark: path('M2 4H20V7H2Z M5 9.4H17V12.4H5Z M8 14.8H14V17.8H8Z', color),
    'ikseer-pharma': path('M9.6 2H12.4V18H9.6Z M11 2L20.5 10H16.4L11 5.4L5.6 10H1.5Z M11 13L16.2 18H12.5L11 16.6L9.5 18H5.8Z', color),
  };
  return pieces[key] ?? '';
}

function lockup(brand, x, y, width, size, ink) {
  const markScale = size / 20;
  const gap = 27 * markScale;
  return translated(brandMark(brand.key, ink), x, y + 2, markScale) +
    lettering(brand.name.en, { x: x + gap, y, w: width - gap, h: size * 1.15, size: size * 1.05, weight: 800, ink }) +
    lettering(brand.name.ar, { x: x + gap, y: y + size * 1.03, w: width - gap, h: size * 1.13, size: size * .84, weight: 700, ink, align: 'left', lang: 'ar' });
}

function copyPair(copy, x, y, w, h, size, ink, align = 'right') {
  const extra = copy.ar === copy.en;
  return lettering(copy.ar, { x, y, w, h: extra ? h : h * .55, size, ink, weight: 700, align, lang: 'ar' }) +
    (extra ? '' : lettering(copy.en, { x, y: y + h * .53, w, h: h * .46, size: size * .82, ink, align }));
}

function strength(fact) {
  return fact.en.match(/\d+(?:\.\d+)?\s*(?:mg(?:\s*\/\s*\d+\s*mL)?|mcg|IU|units\/mL|%)/i)?.[0];
}

const pictograms = {
  'HA-10': 'M14 30Q14 14 39 14H80Q109 14 109 32V38H14Z M27 38V49M45 38V51M63 38V51M81 38V51M99 38V48',
  'OR-01': 'M13 32H64Q76 32 83 24H113V34H88Q80 42 67 42H13Z M89 24V16M97 24V14M105 24V15',
  'OR-03': 'M39 13H86Q95 13 95 24V46H30V25Q30 13 39 13Z M30 28H95M55 21H67',
  'OR-05': 'M10 22H82M10 38H82M83 18L107 20V24L83 27Z M83 33L107 36V40L83 43Z',
  'OR-06': 'M13 39H62Q71 39 75 28Q82 13 100 13Q112 13 112 24Q112 43 94 45H13Z M83 26Q95 19 104 24',
  'OR-07': 'M19 38Q10 30 19 22H104Q118 30 104 38Z M31 23V37 M81 28V32M89 28V32M97 28V32',
  'OR-08': 'M15 21H75L86 14H108V27H89L78 30H15Z M15 40H75L86 33H108V46H89L78 49H15Z',
  'OR-09': 'M14 35H62Q76 35 81 24H109V34H86Q79 45 65 45H14Z M87 24V17M96 24V14M103 24V16 M21 40H45',
  'BA-05': 'M26 13H91L105 28V48H26Z M26 27H89L104 41M37 16V25M44 16V25M51 16V25',
  'BA-06': 'M31 38A25 25 0 1 1 78 42 M44 49A25 25 0 1 1 90 43 M55 50A20 20 0 1 0 91 34',
  'BA-07': 'M14 16H100V23H14Z M24 23V32M36 23V32M48 23V33M60 23V33M72 23V32M84 23V32 M18 43H76Q80 36 93 36Q105 36 105 46Q103 53 91 53Q82 53 77 48H18Z',
  'BA-10': 'M24 34L68 13L102 29L56 50Z M24 41L56 56L102 35 M24 48L56 63L102 42',
  'FA-01': 'M21 41L69 12Q75 8 80 13L86 24Q89 29 83 32L34 59Q27 62 24 57L18 48Q17 44 21 41Z M40 29L53 47M54 21L68 40',
  'FA-02': 'M26 34L68 13L101 29L58 52Z M26 41L58 58L101 35 M52 26L77 37M42 31L67 43M63 21L88 33',
  'FA-03': 'M24 33C24 18 84 18 84 33S24 47 24 33Z M24 33V45C24 59 84 59 84 45V33 M84 46H111V54H74',
  'FA-04': 'M24 31A34 20 0 1 1 92 31A34 20 0 1 1 24 31Z M46 31A12 7 0 1 1 70 31A12 7 0 1 1 46 31Z M36 47L30 56H84',
  'FA-05': 'M27 20H96Q102 20 102 27V48H21V27Q21 20 27 20Z M48 20V13H75V20 M21 32H102 M54 32V39H69V32',
  'FA-06': 'M24 22Q24 14 32 14H87Q94 14 94 22V47Q94 54 87 54H32Q24 54 24 47Z M32 24Q32 21 36 21H82Q86 21 86 25V43Q86 47 82 47H36Q32 47 32 43Z',
  'FA-07': 'M19 44A10 10 0 1 1 39 44A10 10 0 1 1 19 44Z M43 45A10 10 0 1 1 63 45A10 10 0 1 1 43 45Z M38 39L106 12Q102 21 56 36 M53 35L91 50',
  'FA-08': 'M18 23Q18 17 25 17H102Q109 17 109 23V44Q109 49 102 49H25Q18 49 18 44Z M32 32H95 M52 25L66 41M66 25L52 41',
  'FA-09': 'M44 53V42L32 30Q27 24 32 22Q36 20 44 27V12Q44 7 49 7Q54 7 54 12V23H60V8Q60 4 65 4Q69 4 69 8V25H75V12Q75 9 80 9Q84 9 84 14V29H89V21Q89 17 93 17Q98 17 98 22V36L88 49V53Z',
  'FA-10': 'M22 30C22 18 68 18 68 30S22 42 22 30Z M22 30V43C22 55 68 55 68 43V30 M70 26C77 16 111 19 111 30V43C110 53 79 54 70 46',
  'HO-01': 'M13 35L36 22H102Q112 22 112 30V34Q112 42 102 42H36Z M13 35H7 M79 27H99V36H79Z',
  'HO-02': 'M48 33Q48 9 73 9Q106 9 106 36V49H48Z M62 20H94V34H62Z M48 39C29 38 28 54 15 53 M15 37H35V53H15Z',
  'HO-03': 'M14 23H110V47H14Z M28 23V47M42 23V47M56 23V47M70 23V47M84 23V47M98 23V47',
  'HO-04': 'M25 20Q25 13 32 13H94Q101 13 101 20V49Q101 56 94 56H32Q25 56 25 49Z M48 19H79V31H48Z',
  'HO-05': 'M16 25Q22 16 40 20L59 24L85 20Q104 17 111 25Q119 34 105 46Q96 53 81 47L64 40L47 46Q30 53 20 42Q11 34 16 25Z',
  'HO-06': 'M48 14V8H79V14L75 21Q91 26 94 39V53Q94 56 90 56H37Q33 56 33 52V37Q36 25 52 21Z M46 38L79 38 M46 45L79 45',
  'HO-07': 'M22 23H103Q107 23 107 27V48H18V27Q18 23 22 23Z M18 32H107 M88 29H99V38H88Z',
  'HO-08': 'M34 23L91 15L98 37L41 49Z M44 22L50 47 M81 17L87 39 M59 30L81 26',
  'HO-09': 'M15 29Q26 18 59 22Q89 18 110 29V43Q85 53 61 48Q35 53 15 42Z M25 34Q32 29 59 32Q85 28 99 35',
};

function artMotif(drawing, product, style, x, y, w, h) {
  const { tint, shade, dark, deep, mist, layout } = style;
  const color = shade ? shade[1] : tint;
  if (shade) return rect(x, y + h * .71, w, h * .29,
    drawing.linear([[0, mix(color, '#ffffff', .13)], [1, shade[2]]], 'diagonal'));
  const edge = '#ffffff';
  const shapes = [
    path('M ' + x + ' ' + (y + h * .84) + ' Q ' + (x + w * .62) + ' ' + (y + h * .51) + ' ' +
      (x + w) + ' ' + (y + h * .68) + ' V ' + (y + h) + ' H ' + x + ' Z', color, { opacity: .84 }),
    rect(x, y + h * .75, w, h * .25, color) +
      rect(x, y + h * .75, w, h * .013, edge, 0, { opacity: .6 }),
    ellipse(x + w * .055, y + h * .92, w * .62, h * .26, color, { opacity: .67 }) +
      ellipse(x + w * .055, y + h * .92, w * .53, h * .22, 'none', { stroke: edge, 'stroke-width': 1.8, opacity: .6 }),
    path('M ' + (x + w * .64) + ' ' + (y + h) + ' L ' + (x + w) + ' ' + (y + h * .64) +
      ' V ' + (y + h) + ' Z', color) +
      path('M ' + x + ' ' + (y + h * .89) + ' H ' + (x + w) + ' V ' + (y + h) + ' H ' + x + ' Z', color, { opacity: .47 }),
  ];
  const illustration = pictograms[product.sku.slice(3)];
  if (illustration) {
    const trace = path(illustration, 'none', {
      stroke: dark, 'stroke-width': 1.35, opacity: .46, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    });
    return shapes[layout] + translated(trace, x + w * .087, y + h * .816, Math.min(w * .225 / 125, h * .125 / 64));
  }
  if (product.category === 'sun-care') {
    const radius = Math.min(w, h) * .12;
    return shapes[layout] + ellipse(x + w * .17, y + h * .81, radius, radius,
      'none', { stroke: dark, opacity: .25, 'stroke-width': 1.4 }) +
      ellipse(x + w * .17, y + h * .81, radius * .72, radius * .72,
        mist, { opacity: .38 });
  }
  if (product.category === 'hair-scalp') {
    const q = x + w * .11;
    const k = y + h * .83;
    return shapes[layout] + Array.from({ length: 4 }, (_, i) =>
      path('M ' + q + ' ' + (k + i * 5) + ' q ' + (w * .12) + ' ' + (-h * .10) + ' ' +
        (w * .29) + ' ' + (-h * .09), 'none', { stroke: deep, 'stroke-width': 1.3, opacity: .4 })).join('');
  }
  return shapes[layout];
}

function notice(text, x, y, w, h, color, ink) {
  const size = Math.min(h * .67, w * (text === coldText ? .041 : .054));
  const dividerSize = size * .75;
  const side = w * .085;
  return rect(x, y, w, h, color, h * .10) +
    lettering(text.en, { x: x + side * .5, y: y + h * .21, w: w * .43, h: h * .74, size: size * .89, weight: 700, ink }) +
    lettering('·', { x: x + w * .439, y: y + h * .245, w: w * .073, h: h * .75, size: dividerSize, weight: 800, ink, align: 'center' }) +
    lettering(text.ar, { x: x + w * .524, y: y + h * .19, w: w * .45, h: h * .77, size, weight: 700, ink, align: 'right', lang: 'ar' });
}

function stackedColdNotice(x, y, w, h) {
  const ink = '#173e4d';
  const inset = w * .035;
  const size = Math.min(h * .46, w * .078);
  return rect(x, y, w, h, '#d7e9ef', h * .105) +
    lettering(coldText.ar, { x: x + inset, y: y + h * .022, w: w - inset * 2,
      h: h * .53, size, weight: 700, ink, align: 'center', lang: 'ar' }) +
    lettering('· ' + coldText.en, { x: x + inset, y: y + h * .53, w: w - inset * 2,
      h: h * .46, size: size * .85, weight: 700, ink, align: 'center' });
}

function standardLabel(drawing, product, style, area, variant, decorate) {
  const { x, y, w, h } = area;
  const compact = h / w < .77;
  const inset = w * .081;
  const width = w - inset * 2;
  const maxX = x + inset;
  const nameSize = Math.min(h * (compact ? .18 : .126), w * .132, 57);
  const titleY = y + h * (compact ? .28 : .31);
  const titleH = h * (compact ? .205 : .21);
  const brandSize = Math.min(w * .088, h * (compact ? .096 : .104), 31);
  const factsSize = Math.min(w * .070, h * .088, 28);
  const englishSize = Math.min(nameSize * .59, 29);
  const body = decorate ? artMotif(drawing, product, style, x, y, w, h) : '';
  const position = style.layout === 2 ? 'center' : 'right';
  const labelFact = product.facts.labelFact;
  const size = product.facts.packSize;
  let output = body +
    lockup(product.brand, maxX, y + h * .085, width * .89, brandSize, style.ink) +
    lettering(product.name.ar, { x: maxX, y: titleY, w: width, h: titleH, size: nameSize, weight: 800, ink: style.ink, align: position, lang: 'ar', lines: 2 }) +
    lettering(product.name.en, { x: maxX, y: titleY + titleH + h * .018, w: width, h: h * .12,
      size: englishSize, weight: 700, ink: style.ink, align: position, lines: 2 });
  const factY = y + h * (product.cold ? .652 : .672);
  output += line(maxX, factY - h * .036, maxX + width, factY - h * .036, style.deep, 1, .48) +
    copyPair(labelFact, maxX, factY, width, h * .13, factsSize, style.ink, position);
  const bottomY = y + h * .849;
  if (product.cold) {
    const sizeFont = Math.min(w * .048, h * .048);
    output += stackedColdNotice(maxX, y + h * .792, width, h * .143) +
      lettering(size.en, { x: maxX, y: y + h * .941, w: width * .48,
        h: h * .057, size: sizeFont, ink: style.ink }) +
      lettering(size.ar, { x: maxX + width * .52, y: y + h * .941, w: width * .48, h: h * .057,
        size: sizeFont, weight: 700, ink: style.ink, align: 'right', lang: 'ar' });
  } else if (variant) {
    const dark = variant.sku.endsWith('03');
    const ink = dark ? '#fff9f2' : '#39281e';
    output += copyPair(variant.label, maxX, bottomY, width * .48, h * .122, factsSize, ink, 'left') +
      copyPair(size, maxX + width * .49, bottomY, width * .51, h * .122, factsSize * .93, ink);
  } else {
    output += copyPair(size, maxX, bottomY, width, h * .125, factsSize * .92, style.ink);
  }
  return output;
}

function medicineLabel(drawing, product, style, area) {
  const { x, y, w, h } = area;
  const wide = w / h > 1.37;
  const edge = w * (wide ? .046 : .079);
  const width = w - edge * 2;
  const left = x + edge;
  const nameSize = Math.min(w * .13, h * .178, 59);
  const active = strength(product.facts.labelFact);
  const bandH = h * .112;
  const bandY = y + h * (product.rx && product.cold ? .739 : .794);
  const base = wide ? h * .07 : h * .064;
  const yName = y + h * (wide ? .253 : .257);
  const titleH = h * (wide ? .177 : .209);
  const labelInk = style.ink;
  const graphic = drawing.linear([[0, style.mist], [1, mix(style.mid, '#ffffff', .20)]], 'y');
  const accent = [style.deep, style.mid, mix(style.deep, '#536b7b', .47), mix(style.deep, '#9d7254', .33)][style.number % 4];
  let output = rect(x, y, w, h, style.surface) +
    rect(x, y, w, h * .028, accent) +
    rect(x, y + h * .666, w, h * .334, graphic) +
    rect(x, y + h * .666, w, h * .012, accent, 0, { opacity: .68 }) +
    lockup(product.brand, left, y + base, width, Math.min(h * .095, w * .079, 30), labelInk);
  const nameX = wide && active ? left + width * .399 : left;
  const nameW = wide && active ? width * .601 : width;
  output += lettering(product.name.ar, { x: nameX, y: yName, w: nameW, h: titleH, size: nameSize, weight: 800,
    ink: labelInk, align: 'right', lang: 'ar', lines: 2 }) +
    lettering(product.name.en, { x: nameX, y: yName + titleH + h * .015, w: nameW, h: h * .102,
      size: Math.min(nameSize * .55, 26), weight: 700, ink: labelInk, align: 'right', lines: 2 });
  if (active) {
    output += lettering(active, { x: left, y: y + h * (wide ? .346 : .579), w: width * (wide ? .37 : 1), h: h * (wide ? .205 : .082),
      size: Math.min(h * (wide ? .191 : .110), w * .173, 70), weight: 800, ink: labelInk, align: wide ? 'left' : 'center' });
  }
  const factY = y + h * .688;
  const packWidth = width * .30;
  const sizeY = product.rx || product.cold ? y + h * .934 : y + h * .861;
  const factH = product.rx && product.cold ? h * .045 : h * .121;
  if (product.rx && product.cold) {
    const factFont = Math.min(h * .036, w * .041);
    output += lettering(product.facts.labelFact.en, { x: left, y: factY, w: width * .52, h: factH, size: factFont, ink: labelInk }) +
      lettering(product.facts.labelFact.ar, { x: left + width * .53, y: factY, w: width * .47, h: factH,
        size: factFont, weight: 700, ink: labelInk, align: 'right', lang: 'ar' });
  } else {
    output += copyPair(product.facts.labelFact, left, factY, width, factH,
      Math.min(h * .057, w * .057, 27), labelInk);
  }
  if (product.rx) output += notice(rxText, left, bandY, width, bandH, '#623b4c', '#fff9f9');
  if (product.cold) output += notice(coldText, left, product.rx ? bandY + bandH + h * .012 : bandY, width, h * .071, '#d7e9ef', '#173e4d');
  if (product.rx || product.cold) {
    const packSize = Math.min(w * .048, h * .051);
    output += lettering(product.facts.packSize.en, { x: left, y: sizeY, w: width * .5, h: h * .06, size: packSize, ink: labelInk }) +
      lettering(product.facts.packSize.ar, { x: left + width * .51, y: sizeY, w: width * .49, h: h * .06,
        size: packSize, weight: 700, ink: labelInk, lang: 'ar', align: 'right' });
  } else {
    output += copyPair(product.facts.packSize, left + width - packWidth, sizeY, packWidth, h * .112,
      Math.min(h * .061, w * .054, 29), labelInk);
  }
  return output;
}

function label(drawing, product, style, x, y, w, h, variant, decorate = true) {
  return style.regulated ? medicineLabel(drawing, product, style, { x, y, w, h }) :
    standardLabel(drawing, product, style, { x, y, w, h }, variant, decorate);
}

// Chromium shapes the RTL text. Measure with the actual loaded font before capture.
export async function settleType(svg) {
  document.querySelector('main').innerHTML = svg;
  await Promise.all([400, 700, 800].map(weight => document.fonts.load(weight + ' 26px Tajawal', 'عبوة Tajawal')));
  await document.fonts.ready;
  const issues = [];
  for (const element of document.querySelectorAll('[data-fit]')) {
    const parent = element.parentElement;
    const maxHeight = +parent.getAttribute('height');
    const maxWidth = +parent.getAttribute('width');
    const lines = Number(element.dataset.fit);
    const target = parseFloat(element.style.fontSize);
    let size = target;
    const overflows = () => {
      const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
      return element.offsetHeight > Math.min(maxHeight + .8, lines * lineHeight + .8) || element.scrollWidth > maxWidth + 1;
    };
    while (overflows() && size > Math.max(5, target * .28)) {
      size -= .45;
      element.style.fontSize = size + 'px';
    }
    if (overflows() || size < 5) issues.push(element.textContent);
  }
  const frame = document.querySelector('[data-product-frame]');
  let fill;
  if (frame) {
    const parts = Array.from(frame.querySelectorAll('[data-package-outline]'));
    const bounds = () => {
      const boxes = parts.map(part => part.getBoundingClientRect());
      return {
        left: Math.min(...boxes.map(box => box.left)), right: Math.max(...boxes.map(box => box.right)),
        top: Math.min(...boxes.map(box => box.top)), bottom: Math.max(...boxes.map(box => box.bottom)),
      };
    };
    const { left, right, top, bottom } = bounds();
    const canvas = frame.ownerSVGElement.viewBox.baseVal;
    const scale = .70 * Math.min(canvas.width / (right - left), canvas.height / (bottom - top));
    if (!Number.isFinite(scale) || scale <= 0) {
      issues.push('Missing package outline');
    } else {
      const x = (canvas.width - (left + right) * scale) * .5;
      const y = (canvas.height - (top + bottom) * scale) * .5;
      frame.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + scale + ')');
      const fitted = bounds();
      fill = Math.max((fitted.right - fitted.left) / canvas.width, (fitted.bottom - fitted.top) / canvas.height);
      if (fill < .65 || fill > .75 ||
          Math.abs(fitted.left + fitted.right - canvas.width) > 2 ||
          Math.abs(fitted.top + fitted.bottom - canvas.height) > 2) {
        issues.push('Uncentered package silhouette or fill outside 65–75%');
      }
    }
  }
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  return { issues, fill };
}

function surfaceLabel(drawing, product, style, area, variant) {
  const { x, y, w, h } = area;
  const rounding = Math.min(w, h) * .031;
  return drawing.clip(rect(x, y, w, h, '#fff', rounding),
    rect(x, y, w, h, style.surface) + label(drawing, product, style, x, y, w, h, variant) +
    rect(x, y, w, h, curvedLight(drawing, .10)));
}

function carton(drawing, product, style, geometry, variant) {
  const { w, h, depth, skew } = geometry;
  const right = depth * .56;
  const up = depth * .34;
  const topColor = mix(style.surface, '#ffffff', .32);
  const sideColor = mix(style.surface, style.deep, style.regulated ? .35 : .56);
  const darkEdge = mix(sideColor, '#253730', .23);
  const side = 'M ' + w + ' 0 L ' + (w + right) + ' ' + (-up) + ' V ' + (h - up) + ' L ' + w + ' ' + h + ' Z';
  const top = 'M 0 0 L ' + right + ' ' + (-up) + ' H ' + (w + right) + ' L ' + w + ' 0 Z';
  let craft = path(side, drawing.linear([[0, sideColor], [1, darkEdge]]), outline) +
    path(top, drawing.linear([[0, '#fafdfe'], [.5, topColor], [1, mix(topColor, style.deep, .16)]]), outline) +
    path('M ' + w + ' ' + (h * .77) + ' L ' + (w + right) + ' ' + (h * .77 - up) +
      ' V ' + (h - up - 4) + ' L ' + w + ' ' + (h - 4) + ' Z', style.deep, { opacity: .26 }) +
    line(right, -up, w + right, -up, '#ffffff', 1.15, .74) +
    line(w + right - 2, -up + 4, w + right - 2, h - up - 2, '#223a34', 1, .25) +
    line(w + 4, h - 9, w + right - 3, h - up - 9, '#fafcfb', .8, .24) +
    line(right + 5, -up + 3, w + right - 5, -up + 3, style.dark, .95, .17);
  craft += drawing.clip(rect(0, 0, w, h, '#fff', 1.9),
    rect(0, 0, w, h, style.surface, 0, outline) + label(drawing, product, style, 0, 0, w, h, variant) +
    rect(0, 0, w, h, paperLight(drawing)) + grain(drawing, w, h, .18) +
    line(1.1, 1, w, 1, '#ffffff', 1.9, .85) +
    line(1.3, 1.5, 1.3, h - .7, style.dark, 1.1, .16) +
    line(w - .7, 0, w - .7, h, '#ffffff', 1.2, .63) +
    line(1, h - 1.3, w - 1, h - 1.3, style.dark, 1.1, .18));
  return group(craft, { transform: 'matrix(1 ' + skew + ' 0 1 0 0)' });
}

function tube(drawing, product, style, geometry, variant) {
  const { w, h, closure } = geometry;
  const bodyH = h * .855;
  const capW = w * (closure === 'rib' ? .59 : .68);
  const tip = (w - capW) * .5;
  const start = w * .026;
  const topEdge = h * .032;
  const shape = 'M ' + start + ' ' + topEdge + ' Q ' + (w * .5) + ' ' + (topEdge + 5) + ' ' + (w - start) + ' ' + topEdge +
    ' C ' + (w + 1) + ' ' + (bodyH * .19) + ' ' + (w * .965) + ' ' + (bodyH * .44) + ' ' + (w * .925) + ' ' + (bodyH * .67) +
    ' Q ' + (w * .89) + ' ' + (bodyH * .88) + ' ' + (w - tip - 1) + ' ' + (bodyH * .994) +
    ' Q ' + (w * .50) + ' ' + (bodyH + w * .077) + ' ' + (tip + 1) + ' ' + (bodyH * .994) +
    ' Q ' + (w * .10) + ' ' + (bodyH * .87) + ' ' + (w * .067) + ' ' + (bodyH * .66) +
    ' C ' + (w * .039) + ' ' + (bodyH * .45) + ' -2 ' + (bodyH * .20) + ' ' + start + ' ' + topEdge + ' Z';
  const crimpColor = mix(style.surface, style.deep, .15);
  const crimpPath = 'M ' + (start + 1) + ' 2 Q ' + (w * .52) + ' -3 ' + (w - start - 1) + ' 3 ' +
    ' L ' + (w - start + 2) + ' ' + (topEdge + 4) + ' Q ' + (w * .52) + ' ' + (topEdge + 12) + ' ' +
    (start - 2) + ' ' + (topEdge + 3) + ' Z';
  const crimp = path(crimpPath, cylinder(drawing, crimpColor, .46), outline) + drawing.clip(path(crimpPath, '#fff'),
    Array.from({ length: Math.floor(w / 5.5) }, (_, i) =>
      line(5.5 * i + 2, 1, 5.5 * i + 2, topEdge + 11, style.dark, .85, .14)).join('') +
    line(start, 3.5, w - start, 3.5, '#ffffff', 2.1, .70) + line(0, topEdge - 1, w, topEdge - 1, '#ffffff', 1.3, .53));
  const inkX = w * .141;
  const inkY = h * .122;
  const inkW = w * .718;
  const inkH = h * .685;
  const decorationStart = variant ? inkY - h * .035 : inkY;
  const bleed = artMotif(drawing, product, style, 0, decorationStart, w, bodyH - decorationStart + 13);
  const printed = style.regulated ? surfaceLabel(drawing, product, style, { x: inkX, y: inkY, w: inkW, h: inkH }, variant) :
    bleed + label(drawing, product, style, inkX, inkY, inkW, inkH, variant, false);
  const plasticLight = drawing.linear([[0, '#ffffff', .27], [.30, '#ffffff', 0], [.78, '#ffffff', .11],
    [1, '#3a4a36', .14]], 'y');
  const shell = path(shape, cylinder(drawing, style.surface, .88), outline) +
    drawing.clip(path(shape, '#fff'), printed + rect(0, 0, w, bodyH + 24, curvedLight(drawing, .19)) +
      rect(0, 0, w, bodyH + 24, plasticLight) + grain(drawing, w, bodyH + 24, .095) +
      path('M ' + (w * .067) + ' 45 Q ' + (w * .039) + ' ' + (bodyH * .48) + ' ' + (w * .145) + ' ' + (bodyH * .82),
        'none', { stroke: '#fff', opacity: .20, 'stroke-width': 3.3 }));
  const cap = section(drawing, tip, bodyH - 4, capW, h - bodyH + 4, style.cap, .074, closure === 'rib') +
    path('M ' + (tip + 3) + ' ' + (h - capW * .11) + ' Q ' + (w / 2) + ' ' + (h + capW * .015) +
      ' ' + (w - tip - 3) + ' ' + (h - capW * .11), 'none', { stroke: '#263b32', 'stroke-width': 2.4, opacity: .23 });
  const flip = closure === 'flip' ? path('M ' + (w * .406) + ' ' + (h - 15) +
    ' Q ' + (w * .5) + ' ' + (h - 28) + ' ' + (w * .594) + ' ' + (h - 15), 'none',
  { stroke: '#35473f', 'stroke-width': 2, opacity: .29 }) : '';
  return cap + flip + shell + crimp;
}

function roundedBody(w, y, h, inset, shoulder, foot) {
  return 'M ' + inset + ' ' + y + ' Q ' + (w * .5) + ' ' + (y - shoulder * .38) + ' ' + (w - inset) + ' ' + y +
    ' C ' + (w - inset + shoulder * .52) + ' ' + (y + shoulder * .45) + ' ' + (w - 2) + ' ' + (y + shoulder * .56) + ' ' + w + ' ' + (y + shoulder) +
    ' L ' + w + ' ' + (h - foot * 1.3) + ' Q ' + (w - .3) + ' ' + (h - foot * .37) + ' ' + (w - foot) + ' ' + (h - foot * .2) +
    ' Q ' + (w * .5) + ' ' + (h + foot * .24) + ' ' + foot + ' ' + (h - foot * .2) +
    ' Q 0 ' + (h - foot * .37) + ' 0 ' + (h - foot * 1.3) + ' L 0 ' + (y + shoulder) +
    ' C 1 ' + (y + shoulder * .56) + ' ' + (inset - shoulder * .52) + ' ' + (y + shoulder * .45) + ' ' + inset + ' ' + y + ' Z';
}

function moldedBottle(drawing, product, style, geometry, variant) {
  const { w, h, closure, syrup, flat, supplement } = geometry;
  const tinted = syrup || product.sku === 'IK-SK-07' || product.sku === 'IK-OR-04' ||
    (supplement && [1, 4, 6, 9].includes(style.number));
  const glass = syrup ? '#764628' : tinted && supplement ? mix('#846031', style.deep, .28) :
    tinted ? mix(style.tint, style.deep, .35) : style.surface;
  const neckW = w * (flat ? .49 : supplement ? .822 : syrup ? .64 : .59);
  const neck = (w - neckW) * .5;
  const shoulder = h * (flat ? .089 : supplement ? .096 : .113);
  const cut = h * (closure === 'pump' ? .207 : supplement ? .177 : flat ? .134 : .156);
  const foot = w * (flat ? .087 : .067);
  const shape = roundedBody(w, cut, h, neck, shoulder, foot);
  const wrapY = cut + shoulder * .92;
  const wrapH = h - wrapY - h * .066;
  const wrapW = w * (tinted ? .95 : .974);
  const wrapX = (w - wrapW) * .5;
  const glassDepth = drawing.linear([[0, '#ffffff', .17], [.24, '#fffdf9', 0], [.82, '#ffffff', 0],
    [.96, tinted ? '#27271d' : '#4b6459', tinted ? .27 : .1], [1, '#f8fbf7', .24]], 'y');
  const stock = path(shape, cylinder(drawing, glass, tinted ? 1.69 : 1.05), outline);
  const shine = drawing.linear([[0, '#ffffff', 0], [.17, '#ffffff', .29], [.34, '#ffffff', 0],
    [.73, '#ffffff', 0], [1, '#ffffff', .17]]);
  const seam = path('M ' + foot + ' ' + (h - 11) + ' Q ' + (w * .5) + ' ' + (h + foot * .02) + ' ' +
    (w - foot) + ' ' + (h - 11), 'none', { stroke: tinted ? '#faf4df' : '#ffffff', 'stroke-width': 2.5, opacity: .48 });
  const clipped = drawing.clip(path(shape, '#fff'), rect(0, cut - 10, w, h - cut + 11, glassDepth) +
    rect(0, cut, w, h - cut, shine) +
    (tinted ? path('M 0 ' + (wrapY + 6) + ' Q ' + (w * .5) + ' ' + (wrapY + 15) + ' ' + w + ' ' + (wrapY + 6) +
      ' L ' + w + ' ' + h + ' H 0 Z', mix(glass, '#2e3426', .22), { opacity: .23 }) : '') +
    surfaceLabel(drawing, product, style, { x: wrapX, y: wrapY, w: wrapW, h: wrapH }, variant) + seam);
  let top;
  if (closure === 'pump') {
    const ringH = h * .093;
    const lift = cut - ringH + 3;
    const nozzle = 'M ' + (w * .295) + ' 17 C ' + (w * .39) + ' -5 ' + (w * .64) + ' -4 ' + (w * .675) + ' 8 ' +
      ' L ' + (w * .826) + ' 26 L ' + (w * .832) + ' 48 L ' + (w * .70) + ' 52 ' +
      ' L ' + (w * .635) + ' 38 Q ' + (w * .45) + ' 32 ' + (w * .294) + ' 38 Z';
    top = section(drawing, neck - 9, lift, neckW + 18, ringH + 7, style.cap, .074, true) +
      section(drawing, w * .408, 29, w * .183, lift - 12, mix(style.cap, '#ffffff', .38), .11) +
      path(nozzle, cylinder(drawing, style.cap, .91), outline) +
      path('M ' + w * .33 + ' 16 Q ' + w * .5 + ' 3 ' + w * .68 + ' 13 L ' + w * .81 +
        ' 29', 'none', { stroke: '#ffffff', 'stroke-width': 2.3, opacity: .45 }) +
      ellipse(w * .824, 43, 3.4, 4.5, '#253a32', { opacity: .57 });
  } else {
    const ringY = flat ? 11 : 13;
    top = section(drawing, neck + 3, ringY, neckW - 6, cut - ringY + 8, style.cap, flat ? .059 : .092, !flat) +
      line(neck + 5, cut - 8, w - neck - 5, cut - 8, '#2a3c33', 1.4, .25);
  }
  return stock + clipped + top;
}

function dropper(drawing, product, style, { w, h }, variant) {
  const cutoff = h * .346;
  const ringW = w * .648;
  const ringX = (w - ringW) / 2;
  const glass = product.cold ? '#795139' : style.number % 2 ? mix('#829275', style.deep, .35) : mix('#739c8e', style.deep, .38);
  const shoulder = h * .117;
  const shape = roundedBody(w, cutoff, h, ringX, shoulder, w * .08);
  const bulbW = w * .45;
  const bulbX = (w - bulbW) * .5;
  const bulbH = h * .237;
  const tip = 'M ' + bulbX + ' ' + bulbH + ' L ' + bulbX + ' ' + (bulbH * .62) +
    ' C ' + bulbX + ' ' + (-bulbH * .22) + ' ' + (bulbX + bulbW) + ' ' + (-bulbH * .22) + ' ' +
    (bulbX + bulbW) + ' ' + (bulbH * .62) + ' V ' + bulbH + ' Z';
  const rubber = mix(style.dark, '#202722', .56);
  const wrapping = { x: w * .037, y: cutoff + h * .086, w: w * .926, h: h * .518 };
  const body = path(shape, cylinder(drawing, glass, 1.62), outline) +
    drawing.clip(path(shape, '#fff'), surfaceLabel(drawing, product, style, wrapping, variant) +
      line(w * .105, cutoff + 10, w * .055, h - 17, '#ffffff', 3.5, .23) +
      path('M ' + w * .10 + ' ' + (h - 15) + ' Q ' + w * .5 + ' ' + (h + 1) + ' ' + w * .9 +
        ' ' + (h - 14), 'none', { stroke: '#fbf7e9', 'stroke-width': 3, opacity: .55 }));
  return body + path(tip, cylinder(drawing, rubber, 1.22), outline) +
    drawing.clip(path(tip, '#fff'), ellipse(w * .417, bulbH * .38, bulbW * .14, bulbH * .35,
      drawing.radial([[0, '#f6fbf6', .23], [1, '#f6fbf6', 0]]))) +
    section(drawing, ringX - 3, h * .207, ringW + 6, cutoff - h * .207 + 8, style.cap, .092, true);
}

function jar(drawing, product, style, { w, h }, variant) {
  const lidH = h * (h < 400 ? .273 : .232);
  const clear = style.number % 3 !== 0;
  const glass = clear ? mix(style.light, style.mid, .38) : style.surface;
  const lidColor = style.number % 3 === 0 ? style.dark : style.cap;
  const shape = roundedBody(w, lidH * .75, h, w * .023, w * .064, w * .068);
  const fill = path(shape, cylinder(drawing, glass, clear ? 1.38 : .85), outline);
  const labelArea = { x: w * .033, y: lidH + h * .028, w: w * .934, h: h - lidH - h * .106 };
  const base = drawing.clip(path(shape, '#fff'),
    surfaceLabel(drawing, product, style, labelArea, variant) +
    path('M ' + w * .037 + ' ' + (h - w * .069) +
      ' Q ' + w * .5 + ' ' + (h + w * .007) + ' ' + w * .963 + ' ' + (h - w * .069),
    'none', { stroke: '#fff', opacity: .57, 'stroke-width': clear ? 4 : 2.3 }) +
    path('M ' + w * .045 + ' ' + (h - w * .037) + ' Q ' + w * .5 + ' ' + (h + w * .006) +
      ' ' + w * .955 + ' ' + (h - w * .037), 'none', { stroke: style.dark, opacity: .16, 'stroke-width': 1.8 }));
  const lid = section(drawing, -2, 0, w + 4, lidH, lidColor, .073, style.number % 2 === 0, true);
  return fill + base + lid + path('M 1 ' + (lidH - w * .067) + ' Q ' + w * .5 + ' ' + (lidH + w * .067) +
    ' ' + (w - 1) + ' ' + (lidH - w * .067), 'none', { stroke: '#253b33', 'stroke-width': 2.1, opacity: .43 });
}

function stick(drawing, product, style, { w, h }, variant) {
  const tall = w < 200;
  const capH = h * (tall ? .33 : .282);
  const footH = h * (tall ? .082 : .094);
  const shape = roundedBody(w, capH - 17, h - footH * .50, w * .05, w * .095, w * .08);
  const base = section(drawing, -1, h - footH, w + 2, footH, style.cap, .071, true);
  const main = path(shape, cylinder(drawing, style.surface, 1.02), outline) +
    drawing.clip(path(shape, '#fff'), surfaceLabel(drawing, product, style,
      { x: w * .04, y: capH + 8, w: w * .92, h: h - capH - footH - 11 }, variant));
  return base + main + section(drawing, 0, 0, w, capH, style.cap, .086, false) +
    line(w * .17, capH - w * .096, w * .17, 24, '#ffffff', 3.2, .29);
}

function spray(drawing, product, style, { w, h, nasal }, variant) {
  const shelf = h * (nasal ? .327 : .253);
  const neckW = w * .72;
  const neck = (w - neckW) * .5;
  const shoulder = h * .080;
  const shape = roundedBody(w, shelf, h, neck, shoulder, w * .066);
  const wrap = { x: w * .035, y: shelf + shoulder, w: w * .93, h: h - shelf - shoulder - h * .052 };
  const bottle = path(shape, cylinder(drawing, style.surface, 1.09), outline) +
    drawing.clip(path(shape, '#fff'), surfaceLabel(drawing, product, style, wrap, variant));
  const collar = section(drawing, neck, shelf - h * .075, neckW, h * .09, style.cap, .079, true);
  const nozzleW = w * (nasal ? .31 : .49);
  const nozzleX = (w - nozzleW) / 2;
  const nozzleY = nasal ? h * .059 : h * .079;
  const nozzle = section(drawing, nozzleX, nozzleY, nozzleW, shelf - nozzleY - h * .06,
    mix(style.cap, '#ffffff', .79), nasal ? .17 : .099);
  const aperture = nasal ? ellipse(w / 2, nozzleY, 4, 1.9, style.dark) :
    ellipse(nozzleX + nozzleW * .69, nozzleY + h * .052, 5.6, 6.7, style.dark);
  const coverW = w * .79;
  const coverX = (w - coverW) / 2;
  const coverH = shelf - h * .07;
  const cover = section(drawing, coverX, 7, coverW, coverH - 6,
    mix(style.light, '#ffffff', .53), .074);
  return bottle + collar + nozzle + aperture + group(cover, { opacity: .51 }) +
    line(coverX + 3.5, 10, coverX + 3.5, coverH - 12, '#ffffff', 2.6, .78) +
    line(w - coverX - 4, 11, w - coverX - 4, coverH - 12, style.dark, .8, .26);
}

function pouch(drawing, product, style, { w, h, wipes, travel }, variant) {
  const q = w * .034;
  const shape = 'M ' + q + ' 6 Q ' + w * .52 + ' -8 ' + (w - q) + ' 5 ' +
    ' Q ' + (w + q * .18) + ' ' + h * .12 + ' ' + (w - q * .16) + ' ' + h * .28 +
    ' C ' + (w - q) + ' ' + h * .51 + ' ' + (w + q * .70) + ' ' + h * .71 + ' ' + (w - q * .15) + ' ' + h * .91 +
    ' Q ' + (w - q * 1.4) + ' ' + (h + 4) + ' ' + w * .60 + ' ' + (h - 1) +
    ' Q ' + w * .24 + ' ' + (h + 3) + ' ' + q + ' ' + (h - 9) +
    ' Q ' + (-q * .24) + ' ' + h * .87 + ' 0 ' + h * .73 +
    ' Q ' + q * .65 + ' ' + h * .49 + ' 1 ' + h * .29 + ' Q ' + (-q * .32) + ' ' + h * .12 + ' ' + q + ' 6 Z';
  const plastic = cylinder(drawing, style.surface, .89);
  const wrap = { x: w * (wipes ? .155 : .115), y: h * (wipes ? .252 : .14),
    w: w * (wipes ? .69 : .77), h: h * (wipes ? .65 : .81) };
  const seam = drawing.linear([[0, '#252d2b', .3], [.2, '#ffffff', .45], [.54, '#ffffff', .13], [1, '#29352d', .22]], 'y');
  const heat = rect(0, 3, w, h * .048, seam) +
    Array.from({ length: 5 }, (_, i) => line(0, 6 + i * h * .009, w, 6 + i * h * .009, '#fff', .9, .42)).join('') +
    path('M 0 ' + h * .928 + ' Q ' + w * .47 + ' ' + h * .987 + ' ' + w + ' ' + h * .922 +
      ' V ' + (h + 1) + ' H 0 Z', seam, { opacity: .71 });
  const wrinkles = Array.from({ length: 12 }, (_, i) => {
    const side = i % 2 === 0;
    const x = side ? q * .34 : w - q * .34;
    const y = h * (.07 + style.rand() * .87);
    const dx = w * (.038 + style.rand() * .098) * (side ? 1 : -1);
    return path('M ' + x + ' ' + y + ' q ' + dx * .41 + ' ' + (-h * .012) + ' ' + dx + ' ' + (h * .011),
      'none', { stroke: i % 3 ? '#fafdfa' : style.deep, 'stroke-width': i % 4 + .7, opacity: .19 });
  }).join('');
  const press = wipes ? rect(w * .345, h * .060, w * .31, h * .137,
    cylinder(drawing, style.cap, .61), h * .048, { stroke: mix(style.cap, '#263c37', .27), 'stroke-width': 1.8 }) +
    rect(w * .359, h * .071, w * .282, h * .103, 'none', h * .035, { stroke: '#ffffff', 'stroke-width': 2.25, opacity: .65 }) +
    rect(w * .469, h * .175, w * .062, h * .014, style.dark, 2, { opacity: .40 }) :
    travel ? line(q, h * .085, w - q, h * .085, style.deep, 6, .77) +
      line(q, h * .082, w - q, h * .082, '#ffffff', 1.7, .77) +
      rect(w * .855, h * .071, w * .082, h * .035, style.dark, 4) : '';
  return path(shape, plastic, outline) + drawing.clip(path(shape, '#fff'),
    (style.regulated ? '' : artMotif(drawing, product, style, 0, 0, w, h)) +
    (style.regulated ? surfaceLabel(drawing, product, style, wrap, variant) :
      label(drawing, product, style, wrap.x, wrap.y, wrap.w, wrap.h, variant, false)) +
    rect(0, 0, w, h, curvedLight(drawing, .18)) + heat + wrinkles +
    press + line(w - q, h * .19, w - q, h * .81, '#ffffff', 2.3, .45));
}

const models = { box: carton, tube, bottle: moldedBottle, dropper, jar, stick, spray, pouch };

function pack(drawing, item, center, bottom, scale = 1, secondary = false) {
  const { product, variant } = item;
  const style = artDirection(product, variant);
  const geometry = form(product);
  if (secondary) {
    const w = geometry.w * (geometry.kind === 'pouch' ? .95 : 1.2);
    const h = geometry.h * 1.095;
    const depth = w * .15;
    const companion = { w, h, depth, footprint: w + depth * .56, skew: .036 };
    const boxCenter = center - geometry.w * .48 * scale;
    const packCenter = center + w * .49 * scale;
    return shadow(drawing, boxCenter, bottom - 18 * scale, companion.footprint * scale) +
      translated(carton(drawing, product, style, companion), boxCenter - companion.footprint * scale / 2,
        bottom - (h + 21) * scale, scale) +
      shadow(drawing, packCenter, bottom + 37 * scale, geometry.footprint * scale) +
      translated(models[geometry.kind](drawing, product, style, geometry, variant), packCenter - geometry.w * scale / 2,
        bottom + (37 - geometry.h) * scale, scale);
  }
  const drift = geometry.kind === 'box' ? geometry.depth * .28 : 0;
  const bottomSlope = (geometry.skew ?? 0) * geometry.w;
  const x = center - (geometry.w * .5 + drift) * scale;
  const y = bottom - (geometry.h + bottomSlope * .48) * scale;
  return shadow(drawing, center, bottom + bottomSlope * .16 * scale, geometry.footprint * scale) +
    translated(models[geometry.kind](drawing, product, style, geometry, variant), x, y, scale);
}

function productScene(drawing, asset, { transparent = false } = {}) {
  drawing.productCard = true;
  const { media, productClass } = asset.product;
  const companion = productClass === 'medicine' && ['tube', 'pouch', 'spray'].includes(media.packaging);
  const backdrop = transparent ? '' : rect(0, 0, 1200, 1200, '#ffffff');
  return backdrop +
    group(pack(drawing, asset, 600, 850, 1, companion), { 'data-product-frame': '' });
}

const layouts = {
  skincare: [[334, 685, .79], [618, 704, .79], [895, 747, .77]],
  'sun-care': [[328, 690, .77], [609, 691, .77], [881, 736, .79]],
  'hair-scalp': [[323, 705, .76], [612, 690, .79], [874, 754, .72]],
  'vitamins-supplements': [[310, 700, .80], [623, 727, .76], [931, 704, .73]],
  'oral-care': [[327, 700, .73], [603, 701, .78], [874, 737, .75]],
  'mother-baby': [[322, 724, .78], [605, 690, .79], [855, 755, .62]],
  'first-aid': [[310, 697, .69], [646, 680, .72], [890, 762, .72]],
  'home-wellness': [[301, 722, .74], [626, 702, .73], [885, 764, .65]],
  medicines: [[310, 711, .78], [662, 630, .70], [822, 777, .68]],
};

function categoryScene(drawing, asset) {
  const brandTone = palette[asset.items[1].product.brand.accent];
  const surface = mix(brandTone.mist, '#f8f9f6', .3);
  const arrangement = layouts[asset.key];
  const order = ['first-aid', 'home-wellness', 'medicines'].includes(asset.key) ? [1, 0, 2] : [0, 1, 2];
  const groupShade = drawing.radial([[0, brandTone.deep, .11], [.58, brandTone.dark, .05], [1, brandTone.dark, 0]]);
  return studio(drawing, 1200, 900, surface) + ellipse(610, 716, 552, 94, groupShade) +
    order.map(index => pack(drawing, asset.items[index], ...arrangement[index])).join('');
}

function brandScene(drawing, { brand }) {
  const colors = palette[brand.accent];
  const size = brand.name.en.length > 14 ? 55 : 60;
  const mark = translated(brandMark(brand.key, colors.deep), 258.2, 146, 3.8);
  return rect(0, 0, 600, 600, '#ffffff') + mark +
    lettering(brand.name.ar, { x: 36, y: 238, w: 528, h: 95, size: 82, weight: 800, ink: colors.dark, align: 'center', lang: 'ar' }) +
    lettering(brand.name.en, { x: 28, y: 333, w: 544, h: 77, size, weight: 700, ink: colors.dark, align: 'center', tracking: .15 }) +
    line(279, 444, 321, 444, colors.mid, 2.8);
}

export function renderScene(asset, options) {
  const drawing = new Drawing();
  const paint = { product: productScene, category: categoryScene, brand: brandScene }[asset.kind];
  const body = paint(drawing, asset, options);
  return drawing.svg(asset.width, asset.height, body);
}

export function makeAssets(catalog) {
  const brands = new Map(catalog.brands.map(brand => [brand.key, brand]));
  const assets = [];
  const products = {};
  const variants = {};
  const categories = {};
  const brandPaths = {};
  function identifier(id) {
    if (typeof id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(id)) throw new Error('Invalid asset ID: ' + id);
    return id;
  }
  function productImage(product, variant) {
    const key = identifier(variant?.sku ?? product.sku);
    const file = variant ? key : 'front';
    const path = 'products/' + identifier(product.sku) + '/' + file + '.png';
    const asset = { kind: 'product', key, product, variant, width: 1200, height: 1200, path };
    assets.push(asset);
    return path;
  }
  for (const entry of catalog.products) {
    const product = normalized(entry, brands.get(entry.brand));
    products[product.sku] = productImage(product);
    for (const variant of product.variants?.values ?? []) {
      variants[identifier(variant.sku)] = product.sku === 'IK-SU-03'
        ? productImage(product, variant)
        : products[product.sku];
    }
  }
  const byKey = new Map(assets.map(asset => [asset.key, asset]));
  for (const category of catalog.categories) {
    const key = identifier(category.key);
    const path = 'categories/' + key + '.png';
    const items = selections[key].map(sku => byKey.get(sku));
    assets.push({ kind: 'category', key, path, category, items, width: 1200, height: 900 });
    categories[key] = path;
  }
  for (const brand of catalog.brands) {
    const key = identifier(brand.key);
    const path = 'brands/' + key + '.png';
    assets.push({ kind: 'brand', key, path, brand, width: 600, height: 600 });
    brandPaths[key] = path;
  }
  return { assets, manifest: { products, variants, categories, brands: brandPaths } };
}

export function reviewPage(catalog, assets) {
  const display = asset => {
    if (asset.kind === 'product') {
      const { name, media } = asset.product;
      const suffix = asset.variant ? ' · ' + asset.variant.label.en : '';
      return { caption: name.en + suffix, alt: media.alt.en + suffix };
    }
    const name = (asset.category ?? asset.brand).name.en;
    return { caption: name, alt: name + (asset.kind === 'brand' ? ' bilingual wordmark' : ' product arrangement') };
  };
  const tile = asset => {
    const { caption, alt } = display(asset);
    const figure = tag('img', {
      src: asset.path, alt, width: asset.width, height: asset.height, loading: 'lazy', decoding: 'async',
    });
    const text = tag('code', {}, escape(asset.key)) + tag('span', {}, escape(caption));
    return tag('a', { class: 'tile', href: asset.path, 'aria-label': asset.key + ' ' + caption },
      figure + tag('div', { class: 'caption' }, text));
  };
  const section = (id, title, list, className = '') =>
    tag('section', { id, class: className }, tag('h2', {}, escape(title)) +
      tag('div', { class: 'tiles' }, list.map(tile).join('')));
  const type = kind => assets.filter(asset => asset.kind === kind);
  const products = type('product');
  const categories = type('category');
  const brands = type('brand');
  const links = [...catalog.categories.map(entry => [entry.key, entry.name.en]), ['categories', 'Category art'], ['brands', 'Wordmarks']];
  const navigation = links.map(([key, name]) => tag('a', { href: '#' + key }, escape(name))).join('');
  const first = catalog.categories.map(category => section(category.key, category.name.en,
    products.filter(asset => asset.product.category === category.key))).join('');
  const figures = first + section('categories', 'Category art', categories, 'categories') + section('brands', 'Wordmarks', brands);
  return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Ikseer packshot contact sheet</title><style>' +
    '@font-face{font-family:Tajawal;src:url(renderer/fonts/Tajawal-Regular.ttf);font-weight:400}' +
    '@font-face{font-family:Tajawal;src:url(renderer/fonts/Tajawal-Bold.ttf);font-weight:700}' +
    '*{box-sizing:border-box}body{margin:0;background:#f5f7f6;color:#1b3731;font-family:Tajawal,Arial,sans-serif}' +
    'header,main{max-width:1420px;margin:auto;padding:0 32px}header{padding-top:52px;padding-bottom:20px}' +
    'h1{font-size:clamp(35px,5vw,63px);line-height:.97;margin:0 0 13px;letter-spacing:-.04em}' +
    'header p{font-size:18px;margin:0 0 23px;color:#4e645d}nav{display:flex;flex-wrap:wrap;gap:8px 16px}' +
    'nav a{color:#1e5145;text-underline-offset:4px;text-decoration-color:#8bab9e;font-weight:700}' +
    'section{padding:24px 0 30px;border-top:1px solid #d5e1dc;scroll-margin-top:16px}h2{font-size:27px;margin:0 0 14px}' +
    '.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(172px,100%),1fr));gap:14px}' +
    '.categories .tiles{grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr))}' +
    '.tile{display:block;background:white;border:1px solid #dce5e0;border-radius:9px;overflow:hidden;color:inherit;text-decoration:none}' +
    '.tile:hover{border-color:#6b9787}.tile:focus-visible{outline:2px solid #1e5145;outline-offset:3px}' +
    'img{display:block;width:100%;height:auto;border-bottom:1px solid #e7eeea;background:#fff}' +
    '.caption{padding:10px 11px 9px;display:grid;gap:3px}.caption code{color:#2c6355;font-size:12px}' +
    '.caption span{line-height:1.16;font-weight:700;font-size:15px}' +
    '@media(max-width:530px){header,main{padding-left:15px;padding-right:15px}.tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
    '</style></head><body><header><h1>Ikseer packshot contact sheet</h1><p>' +
    products.length + ' packshots · ' + categories.length + ' category images · ' + brands.length + ' wordmarks</p>' +
    tag('nav', { 'aria-label': 'Contact sheet sections' }, navigation) + '</header><main>' + figures + '</main></body></html>\n';
}
