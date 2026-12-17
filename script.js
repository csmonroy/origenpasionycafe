const isEnglish = document.documentElement?.lang === 'en';
const text = (es, en) => isEnglish ? en : es;
const serviceNames = { 'Cata de café de especialidad': 'Specialty coffee tasting', 'Curso de métodos': 'Brewing methods class', 'Experiencia personalizada': 'Personalised experience', 'Barra de café para eventos': 'Coffee bar for events', 'Comprar café para casa': 'Coffee for home', 'Café en verde': 'Green coffee', 'Café tostado por volumen': 'Bulk roasted coffee', 'Tostión de microlotes': 'Microlot roasting' };
const serviceName = value => isEnglish ? serviceNames[value] || value : value;
const toggle = document.querySelector('.nav-toggle');
const menu = document.querySelector('.nav-list');
const languagePicker = document.querySelector('.language-picker');
if (languagePicker) {
  languagePicker.addEventListener('toggle', () => { if (languagePicker.open) closeMenu(); });
  languagePicker.addEventListener('keydown', event => {
    if (event.key === 'Escape' && languagePicker.open) {
      languagePicker.open = false;
      languagePicker.querySelector('summary').focus();
    }
  });
  languagePicker.addEventListener('focusout', event => {
    if (event.relatedTarget && !languagePicker.contains(event.relatedTarget)) languagePicker.open = false;
  });
  document.addEventListener('click', event => {
    if (!languagePicker.contains(event.target)) languagePicker.open = false;
  });
  languagePicker.querySelectorAll('a').forEach(link => link.addEventListener('click', () => { languagePicker.open = false; }));
}
const languageLinks = languagePicker ? [...languagePicker.querySelectorAll('a')].map(link => ({
  link, path: link.pathname
})) : [];
let readingAnchor = '';

function refreshLanguageLinks() {
  if (!languageLinks.length) return;
  const coffee = selectedCoffeePreset();
  const query = coffee ? '?coffee=' + encodeURIComponent(coffee) : '';
  const hash = readingAnchor ? '#' + readingAnchor : '';
  for (const { link, path } of languageLinks) {
    const href = path + query + hash;
    if (link.getAttribute('href') !== href) link.setAttribute('href', href);
  }
}
function closeMenu(returnFocus = false) {
  menu?.classList.remove('is-open');
  toggle?.setAttribute('aria-expanded', 'false');
  toggle?.setAttribute('aria-label', text('Abrir menú', 'Open menu'));
  if (returnFocus) toggle?.focus();
}
if (toggle && menu) {
  toggle.addEventListener('click', () => {
    if (languagePicker) languagePicker.open = false;
    const open = menu.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? text('Cerrar menú', 'Close menu') : text('Abrir menú', 'Open menu'));
  });
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => closeMenu()));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('is-open')) closeMenu(true);
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.nav')) closeMenu();
  });
  menu.addEventListener('focusout', event => {
    if (event.relatedTarget && !event.relatedTarget.closest('.nav')) closeMenu();
  });
  const desktop = window.matchMedia('(min-width: 1051px)');
  const inner = menu.closest('.header-inner');
  function fitMenu() {
    const active = document.activeElement;
    const wasCompact = inner.classList.contains('compact-nav');
    let compact = !desktop.matches;
    if (!compact) {
      // Measure the full row, including the logo, language switch and contact buttons.
      inner.classList.remove('compact-nav');
      compact = inner.scrollWidth > inner.clientWidth + 1;
    }
    inner.classList.toggle('compact-nav', compact);
    if (wasCompact === compact) return;
    closeMenu();
    if (compact && menu.contains(active)) toggle.focus();
    else if (!compact && active === toggle) menu.querySelector('a').focus();
  }
  fitMenu();
  if (desktop.addEventListener) desktop.addEventListener('change', fitMenu);
  else desktop.addListener(fitMenu);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(fitMenu);
    observer.observe(inner);
    observer.observe(inner.querySelector('.site-gateway'));
  } else window.addEventListener('resize', fitMenu);
  document.fonts?.ready.then(fitMenu);
}
const faq = document.querySelector('.faq-list');
if (faq && !('name' in document.createElement('details'))) {
  const questions = faq.querySelectorAll('details[name="faq"]');
  questions.forEach(question => question.addEventListener('toggle', () => {
    if (!question.open) return;
    questions.forEach(other => { if (other !== question && other.open) other.open = false; });
  }));
}
const WHATS_NUMBER = '573012669975';
const form = document.getElementById('reservation-form');
const tipo = document.getElementById('tipo');
const productField = document.getElementById('product-field');
const product = document.getElementById('producto');
const dateField = document.getElementById('date-field');
const quantityLabel = document.getElementById('quantity-label');
const quantity = document.getElementById('cantidad');
const waBtn = document.getElementById('waBtn');
const selectionStatus = document.getElementById('selection-status');
const presets = {
  cata: { service: 'Cata de café de especialidad' },
  curso_metodos: { service: 'Curso de métodos' },
  personalizada: { service: 'Experiencia personalizada' },
  castillo_lavado: { service: 'Comprar café para casa', product: 'Castillo Lavado' },
  bourbon_rosado: { service: 'Comprar café para casa', product: 'Bourbon Rosado' },
  bourbon_sidra: { service: 'Comprar café para casa', product: 'Bourbon Sidra' }
};
const coffeePresets = new Map(Object.entries(presets).filter(([, preset]) => preset.product));
function isCoffeeOrder() { return tipo?.value === 'Comprar café para casa'; }
function selectedCoffeePreset() {
  if (isCoffeeOrder()) {
    for (const [key, preset] of coffeePresets) {
      if (preset.product === product.value) return key;
    }
  }
  return '';
}
function buildMessageDetailed() {
  const coffee = isCoffeeOrder();
  const value = id => document.getElementById(id)?.value.trim() || '';
  return [
    coffee ? text('Hola, quiero pedir café con Origen, Pasión y Café.', 'Hello, I’d like to order coffee from Origen, Pasión y Café.') : text('Hola, quiero reservar con Origen, Pasión y Café.', 'Hello, I’d like to book an experience with Origen, Pasión y Café.'),
    text('Servicio: ', 'Service: ') + serviceName(value('tipo')),
    value('tipo') === 'Cata de café de especialidad' ? text('Precio de referencia: desde $80.000 COP por persona.', 'Indicative price: from COP $80,000 per person.') : '',
    coffee && value('producto') ? text('Café: ', 'Coffee: ') + value('producto') : '',
    coffee ? text('Presentación: bolsa de 250 g', 'Size: 250 g bag') : '',
    !coffee && value('fecha') ? text('Fecha tentativa: ', 'Tentative date: ') + value('fecha') : '',
    value('cantidad') ? (coffee ? text('Cantidad de bolsas: ', 'Number of bags: ') : text('Personas: ', 'People: ')) + value('cantidad') : '',
    value('comentario') ? text('Comentario: ', 'Comments: ') + value('comentario') : '',
    text('¿Me confirmas disponibilidad y valor total? Gracias.', 'Could you confirm availability and the total price? Thank you.')
  ].filter(Boolean).join('\n');
}
function makeWhatsUrl(message) {
  return 'https://wa.me/' + WHATS_NUMBER + '?text=' + encodeURIComponent(message);
}
function setWhatsLink() { if (waBtn) waBtn.href = makeWhatsUrl(buildMessageDetailed()); }
function updateForm() {
  const coffee = isCoffeeOrder();
  if (productField) productField.hidden = !coffee;
  if (dateField) dateField.hidden = coffee;
  if (quantityLabel) quantityLabel.textContent = coffee ? text('Cantidad de bolsas (opcional)', 'Number of bags (optional)') : text('Número de personas (opcional)', 'Number of people (optional)');
  if (quantity) quantity.placeholder = coffee ? text('Ej. 2 bolsas', 'E.g. 2 bags') : text('Ej. 4 personas', 'E.g. 4 people');
  if (selectionStatus) selectionStatus.textContent = text('Tu selección: ', 'Your selection: ') + (coffee && product?.value ? product.value : serviceName(tipo?.value || ''));
  setWhatsLink();
  refreshLanguageLinks();
}
document.querySelectorAll('[data-preset]').forEach(button => {
  button.addEventListener('click', () => {
    const preset = presets[button.getAttribute('data-preset')];
    if (!preset || !tipo) return;
    if (isCoffeeOrder() !== (preset.service === 'Comprar café para casa') && quantity) quantity.value = '';
    tipo.value = preset.service;
    if (product) product.value = preset.product || '';
    updateForm();
  });
});
if (form) {
  const preset = coffeePresets.get(new URLSearchParams(window.location.search).get('coffee'));
  if (preset) {
    tipo.value = preset.service;
    product.value = preset.product;
  }
  tipo?.addEventListener('change', () => {
    if (quantity) quantity.value = '';
    if (product) product.value = '';
    updateForm();
  });
  form.addEventListener('input', setWhatsLink);
  product?.addEventListener('change', updateForm);
  form.addEventListener('submit', event => {
    event.preventDefault();
    window.location.assign(makeWhatsUrl(buildMessageDetailed()));
  });
  updateForm();
}

const businessForm = document.getElementById('business-form');
if (businessForm) {
  const businessLink = document.getElementById('business-whatsapp');
  const businessService = document.getElementById('business-service');
  function updateBusinessLink() {
    const value = id => document.getElementById(id)?.value.trim() || '';
    const isEvent = ['Barra de café para eventos', 'Coffee bar for events'].includes(value('business-service'));
    const eventFields = document.getElementById('event-fields');
    if (eventFields) eventFields.hidden = !isEvent;
    const message = [
      text('Hola, me gustaría una propuesta de café para mi organización.', 'Hello, I’d like a coffee proposal for my organisation.'),
      text('Servicio: ', 'Service: ') + serviceName(value('business-service')),
      value('business-organization') ? text('Organización: ', 'Organisation: ') + value('business-organization') : '',
      isEvent && value('event-date') ? text('Fecha y horario: ', 'Date and time: ') + value('event-date') : '',
      isEvent && value('event-place') ? text('Lugar del evento: ', 'Event location: ') + value('event-place') : '',
      isEvent && value('event-guests') ? text('Asistentes: ', 'Attendees: ') + value('event-guests') : '',
      isEvent && value('event-duration') ? text('Duración del servicio: ', 'Service duration: ') + value('event-duration') : '',
      value('business-details') ? text('Detalles: ', 'Details: ') + value('business-details') : '',
      text('¿Podemos revisar disponibilidad, alcance y valor? Gracias.', 'Could we discuss availability, scope and pricing? Thank you.')
    ].filter(Boolean).join('\n');
    businessLink.href = makeWhatsUrl(message);
  }
  businessForm.addEventListener('input', updateBusinessLink);
  businessForm.addEventListener('change', updateBusinessLink);
  document.querySelectorAll('[data-business-preset]').forEach(link => link.addEventListener('click', () => {
    businessService.value = serviceName(link.getAttribute('data-business-preset'));
    updateBusinessLink();
  }));
  businessForm.addEventListener('submit', event => { event.preventDefault(); updateBusinessLink(); window.location.assign(businessLink.href); });
  updateBusinessLink();
}

if (languagePicker && menu) {
  const header = document.querySelector('.site-header');
  const main = document.querySelector('main');
  const chapters = [...document.querySelectorAll('main > section, .privacy-copy > h2[id], footer[id]')];
  const links = [...menu.querySelectorAll('a')].filter(link => link.pathname === location.pathname);
  let currentChapter;
  let editedForm;
  let frame = 0;

  function readPosition() {
    const headerBottom = header.getBoundingClientRect().bottom;
    const readingLine = headerBottom + Math.min(160, (window.innerHeight - headerBottom) * .25);
    let chapter = null;
    for (const candidate of chapters) {
      if (candidate.getBoundingClientRect().top > readingLine) break;
      chapter = candidate;
    }
    if (window.scrollY > 0 && Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight) {
      chapter = chapters[chapters.length - 1];
    }
    let anchor = chapter?.id || '';
    // A chosen card and a form can share a row with the start of their parent section.
    const target = document.getElementById(location.hash.slice(1));
    const detail = editedForm || (target?.matches('main article, main form, #servicios, #contacto') && target);
    if (detail) {
      const box = detail.getBoundingClientRect();
      if (box.top <= readingLine && box.bottom > headerBottom + 1) {
        chapter = detail.closest('section');
        anchor = detail.id;
      } else {
        editedForm = null;
      }
    }
    if (currentChapter !== chapter) {
      currentChapter = chapter;
      const id = chapter?.id || 'top';
      for (const link of links) {
        if (link.hash === '#' + id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }
    if (readingAnchor !== anchor) {
      readingAnchor = anchor;
      refreshLanguageLinks();
    }
  }

  function scheduleReading() {
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      readPosition();
    });
  }
  main.addEventListener('focusin', event => {
    editedForm = event.target.closest('form');
    scheduleReading();
  });
  window.addEventListener('scroll', scheduleReading, { passive: true });
  window.addEventListener('resize', scheduleReading);
  window.addEventListener('hashchange', scheduleReading);
  window.addEventListener('pageshow', scheduleReading);
  languagePicker.addEventListener('toggle', () => { if (languagePicker.open) readPosition(); });
  languagePicker.addEventListener('click', readPosition, true);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(scheduleReading);
    observer.observe(main);
    observer.observe(header);
  }
  readPosition();
}
