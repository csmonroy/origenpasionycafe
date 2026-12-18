const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const source = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

// Exercise the real script with isolated form fields, without external libraries.
function setup(language = 'es-CO', business = false, fileOverride, browser = {}) {
  const page = fs.readFileSync(path.join(root, fileOverride || (business ? (language === 'en' ? 'en/business/index.html' : 'empresas/index.html') : (language === 'en' ? 'en/index.html' : 'index.html'))), 'utf8');
  const fields = new Map();
  function element(value = '') {
    return {
      value, listeners: {},
      addEventListener(name, handler) { this.listeners[name] = handler; },
      fire(name, event = {}) { this.listeners[name]?.(event); }
    };
  }
  for (const [, id] of page.matchAll(/\bid="([^"]+)"/g)) fields.set(id, element());
  if (fields.has('tipo')) fields.get('tipo').value = 'Cata de café de especialidad';
  if (business) fields.get('business-service').value = language === 'en' ? 'Coffee bar for events' : 'Barra de café para eventos';
  const buttons = [...page.matchAll(/data-preset="([^"]+)"/g)].map(([, preset]) => ({
    ...element(), preset, getAttribute() { return preset; }
  }));
  const businessButtons = [...page.matchAll(/data-business-preset="([^"]+)"/g)].map(([, preset]) => ({ ...element(), preset, getAttribute() { return preset; } }));
  const context = vm.createContext({
    URL, URLSearchParams, ...browser.globals,
    document: {
      documentElement: {lang: language},
      querySelector: () => null,
      getElementById: id => fields.get(id),
      querySelectorAll: selector => ({ '[data-business-preset]': businessButtons, '[data-preset]': buttons })[selector] || [],
      ...browser.document
    },
    window: { location: { assign(url) { context.destination = url; } }, ...browser.window }
  });
  vm.runInContext(source, context);
  return {
    fields, context,
    choose(preset) { buttons.find(button => button.preset === preset).fire('click'); },
    chooseBusiness(preset) { businessButtons.find(button => button.preset === preset).fire('click'); },
    message() { return new URL(fields.get(business ? 'business-whatsapp' : 'waBtn').href).searchParams.get('text'); }
  };
}

test('all published presets select the correct service or coffee', () => {
  const s = setup();
  const expected = {
    cata: 'Cata de café de especialidad', curso_metodos: 'Curso de métodos',
    personalizada: 'Experiencia personalizada',
    castillo_lavado: 'Castillo Lavado', bourbon_rosado: 'Bourbon Rosado', bourbon_sidra: 'Bourbon Sidra'
  };
  for (const [, preset] of html.matchAll(/data-preset="([^"]+)"/g)) {
    assert.ok(expected[preset], 'Unknown HTML preset: ' + preset);
    s.choose(preset);
    assert.ok(s.message().includes(expected[preset]), 'Incorrect message for ' + preset);
    assert.equal(s.fields.get('product-field').hidden, !['castillo_lavado', 'bourbon_rosado', 'bourbon_sidra'].includes(preset));
  }
});

test('switching language restores a known coffee and follows subsequent manual choices', () => {
  for (const language of ['en', 'es-CO']) {
    const s = setup(language, false, undefined, { window: { location: { search: '?coffee=bourbon_sidra' } } });
    const selected = () => vm.runInContext('selectedCoffeePreset()', s.context);
    assert.equal(selected(), 'bourbon_sidra');
    assert.equal(s.fields.get('product-field').hidden, false);
    assert.match(s.message(), language === 'en' ? /Coffee: Bourbon Sidra/ : /Café: Bourbon Sidra/);
    s.fields.get('producto').value = 'Bourbon Rosado';
    s.fields.get('producto').fire('change');
    assert.equal(selected(), 'bourbon_rosado');
    s.fields.get('producto').value = '';
    s.fields.get('producto').fire('change');
    assert.equal(selected(), '');
    s.choose('castillo_lavado');
    assert.equal(selected(), 'castillo_lavado');
    s.choose('cata');
    assert.equal(selected(), '');
  }
  for (const unrelated of ['constructor', 'personalizada', 'unknown']) {
    const s = setup('es-CO', false, undefined, { window: { location: { search: '?coffee=' + unrelated } } });
    assert.equal(s.fields.get('tipo').value, 'Cata de café de especialidad');
    assert.equal(s.fields.get('product-field').hidden, true);
  }
});

function headerElement() {
  const classes = new Set(), attributes = new Map();
  return Object.assign(new EventTarget(), {
    classList: {
      add: name => classes.add(name),
      remove: name => classes.delete(name),
      contains: name => classes.has(name),
      toggle(name, on = !classes.has(name)) {
        if (on) classes.add(name);
        else classes.delete(name);
        return on;
      }
    },
    getAttribute: name => attributes.get(name),
    setAttribute: (name, value) => attributes.set(name, value)
  });
}

test('the header adapts to the loaded text and preserves keyboard navigation when resizing', async () => {
  const inner = headerElement(), menu = headerElement(), toggle = headerElement(), link = headerElement();
  let requiredWidth = 1230;
  inner.clientWidth = 1250;
  Object.defineProperty(inner, 'scrollWidth', {get() {
    return inner.classList.contains('compact-nav') ? inner.clientWidth : Math.max(inner.clientWidth, requiredWidth);
  }});
  menu.closest = () => inner;
  menu.querySelector = () => link;
  menu.querySelectorAll = () => [link];
  menu.contains = element => element === link;
  inner.querySelector = () => headerElement();
  let resize, fontsLoaded;
  const fonts = {ready: new Promise(resolve => { fontsLoaded = resolve; })};
  class ResizeObserver {
    constructor(callback) { resize = callback; }
    observe() {}
  }
  const desktop = Object.assign(new EventTarget(), {matches: true});
  const {context} = setup('es-CO', false, undefined, {
    globals: {ResizeObserver},
    window: {ResizeObserver, matchMedia: () => desktop, addEventListener() {}},
    document: {
      fonts, addEventListener() {},
      querySelector: selector => ({ '.nav-toggle': toggle, '.nav-list': menu, '.header-inner': inner })[selector]
    }
  });
  for (const element of [link, toggle]) element.focus = () => { context.document.activeElement = element; };
  assert.equal(inner.classList.contains('compact-nav'), false);

  link.focus();
  requiredWidth = 1310;
  fontsLoaded();
  await fonts.ready;
  assert.equal(inner.classList.contains('compact-nav'), true, 'the final font no longer fits in one row');
  assert.equal(context.document.activeElement, toggle);
  toggle.dispatchEvent(new Event('click'));
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  inner.clientWidth = 1280;
  resize();
  assert.equal(toggle.getAttribute('aria-expanded'), 'true', 'resizing within the same mode keeps the menu open');

  inner.clientWidth = 1380;
  resize();
  assert.equal(inner.classList.contains('compact-nav'), false);
  assert.equal(menu.classList.contains('is-open'), false);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(context.document.activeElement, link);

  desktop.matches = false;
  desktop.dispatchEvent(new Event('change'));
  assert.equal(inner.classList.contains('compact-nav'), true, 'narrow viewports use the compact menu');
});

test('older media query listeners still allow coffee selection and exclusive FAQ opening', () => {
  const menu = headerElement(), toggle = headerElement(), inner = headerElement(), faq = new EventTarget();
  inner.clientWidth = inner.scrollWidth = 1300;
  menu.closest = () => inner;
  menu.contains = () => false;
  menu.querySelectorAll = () => [];
  const questions = [new EventTarget(), new EventTarget()];
  faq.querySelectorAll = () => questions;
  let resizeListener;
  const s = setup('es-CO', false, undefined, {
    document: {
      querySelector: selector => ({ '.nav-toggle': toggle, '.nav-list': menu, '.faq-list': faq, '.header-inner': inner })[selector],
      createElement: () => ({}),
      addEventListener() {}
    },
    window: { addEventListener() {}, matchMedia: () => ({ matches: true, addListener(fn) { resizeListener = fn; } }) }
  });
  assert.equal(typeof resizeListener, 'function');
  s.choose('bourbon_rosado');
  assert.equal(s.fields.get('producto').value, 'Bourbon Rosado');
  questions[0].open = true;
  questions[1].open = true;
  questions[1].dispatchEvent(new Event('toggle'));
  assert.equal(questions[0].open, false);
  assert.equal(questions[1].open, true);
});

test('manual scrolling highlights the chapter and translates a visible form without rewriting history', () => {
  const initialURL = 'https://origenpasionycafe.com/#reservation-form';
  const location = new URL(initialURL);
  const history = {
    replaceState() { assert.fail('scroll changed a history entry'); },
    pushState() { assert.fail('scroll added a history entry'); }
  };
  const events = new EventTarget();
  const frames = [];
  let scrollY = 0;
  function region(id, top, height) {
    return Object.assign(new EventTarget(), {
      id,
      getBoundingClientRect: () => ({ top: top - scrollY, bottom: top + height - scrollY })
    });
  }
  function link(href) {
    const attributes = new Map([['href', href]]);
    const target = new URL(href, initialURL);
    return Object.assign(new EventTarget(), {
      pathname: target.pathname, hash: target.hash,
      getAttribute: key => attributes.get(key),
      setAttribute: (key, value) => attributes.set(key, value),
      removeAttribute: key => attributes.delete(key)
    });
  }
  const chapters = [
    region('', 64, 536), region('tienda', 600, 600), region('experiencias', 1200, 900),
    region('reservar', 2100, 900), region('preguntas', 3000, 600), region('pie', 3600, 350)
  ];
  const form = region('reservation-form', 2400, 400);
  form.matches = () => true;
  form.closest = () => chapters.find(chapter => chapter.id === 'reservar');
  const english = link('/en/');
  const navigation = ['top', 'tienda', 'experiencias', 'reservar', 'preguntas'].map(id => link('/#' + id));
  const picker = Object.assign(new EventTarget(), {querySelectorAll: () => [english]});
  const menu = {querySelectorAll: () => navigation};
  const header = {getBoundingClientRect: () => ({ bottom: 64 })};
  const main = new EventTarget();
  const {context} = setup('es-CO', false, undefined, {
    globals: {location, history, requestAnimationFrame: fn => frames.push(fn)},
    window: {location, history, innerHeight: 600, scrollY, addEventListener: events.addEventListener.bind(events)},
    document: {
      documentElement: {lang: 'es-CO', scrollHeight: 3950},
      addEventListener() {},
      getElementById: id => id === form.id ? form : chapters.find(chapter => chapter.id === id),
      querySelector: selector => ({'.language-picker': picker, '.nav-list': menu, '.site-header': header, main})[selector],
      querySelectorAll: selector => selector.includes('main > section') ? chapters : []
    }
  });
  function at(y, expectedMenu, expectedHref) {
    context.window.scrollY = scrollY = y;
    events.dispatchEvent(new Event('scroll'));
    while (frames.length) frames.shift()();
    const marked = navigation.filter(item => item.getAttribute('aria-current'));
    assert.deepEqual(marked.map(item => item.hash), expectedMenu ? [expectedMenu] : []);
    assert.equal(english.getAttribute('href'), expectedHref);
    assert.equal(location.href, initialURL);
  }
  at(1150, '#experiencias', '/en/#experiencias');
  at(2350, '#reservar', '/en/#reservation-form');
  at(3000, '#preguntas', '/en/#preguntas');
  at(3350, null, '/en/#pie');
  at(550, '#tienda', '/en/#tienda');
});

test('switching from a reservation to coffee omits its date and resets quantity', () => {
  const s = setup();
  s.fields.get('fecha').value = 'sábado';
  s.fields.get('cantidad').value = '4 personas';
  s.choose('bourbon_sidra');
  assert.equal(s.fields.get('date-field').hidden, true);
  assert.equal(s.fields.get('cantidad').value, '');
  assert.ok(!s.message().includes('sábado'));
  assert.ok(!s.message().includes('4 personas'));
  assert.ok(s.message().includes('Café: Bourbon Sidra'));
  assert.ok(s.message().includes('Presentación: bolsa de 250 g'));
});

test('choosing a product, experience or business service links directly to its focusable form in either language', () => {
  for (const [file, formId, attribute, count] of [
    ['index.html', 'reservation-form', 'data-preset', 6],
    ['en/index.html', 'reservation-form', 'data-preset', 6],
    ['empresas/index.html', 'business-form', 'data-business-preset', 4],
    ['en/business/index.html', 'business-form', 'data-business-preset', 4]
  ]) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const choices = [...page.matchAll(new RegExp('<a\\b[^>]* ' + attribute + '="[^"]+"[^>]*>', 'g'))];
    assert.equal(choices.length, count, file);
    for (const [choice] of choices) assert.ok(choice.includes('href="#' + formId + '"'), choice);
    const formTag = page.match(new RegExp('<form id="' + formId + '"[^>]*>'))[0];
    assert.match(formTag, /tabindex="-1"/);
  }
});

test('changing service clears the product and prevents stale coffee in reservations', () => {
  const s = setup();
  s.choose('castillo_lavado');
  s.fields.get('cantidad').value = '2';
  s.fields.get('tipo').value = 'Curso de métodos';
  s.fields.get('tipo').fire('change');
  assert.equal(s.fields.get('producto').value, '');
  assert.equal(s.fields.get('cantidad').value, '');
  assert.equal(s.fields.get('date-field').hidden, false);
  assert.ok(!s.message().includes('Castillo Lavado'));
  assert.ok(s.message().includes('Curso de métodos'));
});

test('WhatsApp safely round-trips accents, special characters and new lines', () => {
  const s = setup();
  s.choose('bourbon_rosado');
  const comment = '¿Café & más? + 50%\nMolido para V60';
  s.fields.get('comentario').value = comment;
  s.fields.get('cantidad').value = '2';
  s.fields.get('reservation-form').fire('input');
  assert.ok(s.message().includes(comment));
  assert.ok(s.message().includes('Cantidad de bolsas: 2'));
  const url = new URL(s.fields.get('waBtn').href);
  assert.equal(url.origin + url.pathname, 'https://wa.me/573012669975');
  assert.equal([...url.searchParams.keys()].length, 1);
});

test('all contact links have a usable no-JavaScript destination', () => {
  for (const id of ['waBtn', 'waFloat']) {
    const tag = html.match(new RegExp('<a[^>]*id="' + id + '"[^>]*>'))[0];
    assert.match(tag, /href="https:\/\/wa\.me\/573012669975\?text=.+?"/);
  }
  assert.doesNotMatch(source + html, /AOS\.|unpkg\.com|whatsapp:\/\//);
});

test('internal links, form labels and presets reference existing targets', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(ids.length, new Set(ids).size, 'Duplicate id');
  for (const [, id] of html.matchAll(/(?:href="#|\bfor=")([^"#]+)"/g)) assert.ok(ids.includes(id), id);
  assert.doesNotMatch(html, /href="#"/);
});

test('SEO metadata and sitemap agree on the canonical domain', () => {
  const canonical = 'https://origenpasionycafe.com/';
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /<title>.*café en Bogotá/);
  assert.match(html, /name="description" content="[^"]+"/);
  assert.ok(html.includes('rel="canonical" href="' + canonical + '"'));
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  for (const item of schema['@graph'].filter(item => ['Organization','WebSite','WebPage'].includes(item['@type']))) assert.equal(item.url, canonical);
  assert.ok(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').includes('<loc>' + canonical + '</loc>'));
  assert.ok(fs.readFileSync(path.join(root, 'robots.txt'), 'utf8').includes(canonical + 'sitemap.xml'));
  assert.ok(fs.existsSync(path.join(root, 'img/social-card.png')));
});

test('English booking and coffee messages use the selected language and retain product names', () => {
  const s = setup('en');
  s.fields.get('tipo').value = 'Curso de métodos';
  s.fields.get('tipo').fire('change');
  assert.match(s.message(), /Service: Brewing methods class/);
  assert.match(s.fields.get('selection-status').textContent, /Your selection: Brewing methods class/);
  s.choose('bourbon_rosado');
  s.fields.get('cantidad').value = '3';
  s.fields.get('reservation-form').fire('input');
  assert.match(s.message(), /Coffee: Bourbon Rosado/);
  assert.match(s.message(), /Number of bags: 3/);
  assert.doesNotMatch(s.message(), /Servicio:|Personas:|Hola,/);
});

test('business quote forms encode the selected service and details in both languages', () => {
  for (const language of ['es-CO', 'en']) {
    const s = setup(language, true);
    s.fields.get('business-service').value = language === 'en' ? 'Microlot roasting' : 'Tostión de microlotes';
    s.fields.get('business-organization').value = 'Café & compañía + 10%';
    s.fields.get('business-details').value = '2 kg\n¿Disponible?';
    s.fields.get('business-form').fire('input');
    assert.ok(s.message().includes(s.fields.get('business-service').value));
    assert.ok(s.message().includes('Café & compañía + 10%'));
    assert.ok(s.message().includes('2 kg\n¿Disponible?'));
    assert.equal(new URL(s.fields.get('business-whatsapp').href).pathname, '/573012669975');
  }
});

const routes = {'/':'index.html', '/empresas/':'empresas/index.html', '/en/':'en/index.html', '/en/business/':'en/business/index.html'};
test('every page has reciprocal language links, an independent canonical and a sitemap entry', () => {
  for (const [route,file] of Object.entries(routes)) {
    const page = fs.readFileSync(path.join(root,file),'utf8');
    assert.equal((page.match(/<h1\b/g)||[]).length,1,file);
    assert.ok(page.includes(`rel="canonical" href="https://origenpasionycafe.com${route}"`),file);
    assert.ok(page.includes(`<html lang="${route.startsWith('/en/')?'en':'es-CO'}">`),file);
    assert.ok(fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').includes(`<loc>https://origenpasionycafe.com${route}</loc>`));
    for(const [,lang,url] of page.matchAll(/rel="alternate" hreflang="([^"]+)" href="https:\/\/origenpasionycafe.com([^"]*)"/g)) {
      assert.ok(routes[url],`${file}: ${lang} destination`);
      const other=fs.readFileSync(path.join(root,routes[url]),'utf8');
      assert.ok(other.includes(`href="https://origenpasionycafe.com${route}"`),'Reciprocal language reference');
    }
    const graph=JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    assert.equal(graph.find(x=>x['@type']==='WebPage').url,'https://origenpasionycafe.com'+route);
  }
});

test('published internal routes, fragment targets and local images resolve on both audiences and languages', () => {
  for (const [route,file] of Object.entries(routes)) {
    const page = fs.readFileSync(path.join(root,file),'utf8');
    const ids=[...page.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
    assert.equal(ids.length,new Set(ids).size,file+' duplicate id');
    for (const [,href] of page.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|mailto:|tel:)/.test(href)) continue;
      const url=new URL(href,'https://origenpasionycafe.com'+route);
      const target=routes[url.pathname] || url.pathname.slice(1);
      assert.ok(fs.existsSync(path.join(root,target)),file+': '+href);
      if (url.hash) assert.ok(fs.readFileSync(path.join(root,target),'utf8').includes(`id="${url.hash.slice(1)}"`),file+': '+href);
    }
  }
});

test('coffee offers keep the advertised bag size and Colombian peso prices', () => {
  for (const file of ['index.html','en/index.html']) {
    const page=fs.readFileSync(path.join(root,file),'utf8');
    const graph=JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const items=graph.find(x=>x['@type']==='WebPage').mainEntity.itemListElement;
    assert.deepEqual(items.map(x=>x.item.offers.price),[25000,40000,40000]);
    for(const {item} of items) { assert.equal(item.weight.value,250); assert.equal(item.offers.priceCurrency,'COP'); assert.ok(page.includes(`id="${new URL(item.offers.url).hash.slice(1)}"`)); }
  }
});

test('social descriptions preserve currency and do not leak text outside head tags', () => {
  for (const file of Object.values(routes)) {
    const page=fs.readFileSync(path.join(root,file),'utf8');
    const description=page.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.equal(page.match(/<meta property="og:description" content="([^"]+)">/)[1],description);
    assert.equal(page.match(/<meta name="twitter:description" content="([^"]+)">/)[1],description);
    const head=page.match(/<head>([\s\S]*?)<\/head>/)[1].replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<style[^>]*>[\s\S]*?<\/style>/g,'').replace(/<title>[\s\S]*?<\/title>/g,'').replace(/<[^>]*>/g,'').trim();
    assert.equal(head,'',file+' has visible text in head');
  }
});

test('experience descriptions resolve to the integrated service cards in both languages', () => {
  for (const file of ['index.html','en/index.html']) {
    const page=fs.readFileSync(path.join(root,file),'utf8');
    const graph=JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const services=graph.filter(item=>item['@type']==='Service');
    assert.equal(services.length,3);
    for (const service of services) {
      const target=new URL(service.url);
      const destination=fs.readFileSync(path.join(root,routes[target.pathname]),'utf8');
      const detail=destination.match(new RegExp(`<article class="experience-card" id="${target.hash.slice(1)}"[^>]*>([\\s\\S]*?)</article>`));
      assert.ok(detail,service.url);
      assert.ok(detail[1].includes(service.name),service.name);
      assert.match(detail[1],/data-preset=/);
    }
    assert.match(services[0].description,/2 (horas|hours),.*4–6/);
    assert.doesNotMatch(JSON.stringify(graph),/aggregateRating|InStock|streetAddress/);
  }
});

test('each audience has identical primary navigation labels, order and destinations', () => {
  const groups=[['index.html','privacidad/index.html'],['en/index.html','en/privacy/index.html']];
  for(const group of groups){
    const menus = group.map(file => {
      const url = 'https://origenpasionycafe.com/' + file.replace('index.html', '');
      const list = fs.readFileSync(path.join(root,file),'utf8').match(/<ul class="nav-list" id="nav-list">([\s\S]*?)<\/ul>/)[1];
      return [...list.matchAll(/href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(([,href,label]) => [new URL(href, url).href, label]);
    });
    assert.deepEqual(menus[0], menus[1], group.join(', '));
  }
});

test('structured event enquiry includes all supplied details without sending a message', () => {
  for(const [language,file] of [['es-CO','empresas/index.html'],['en','en/business/index.html']]){
    const s=setup(language,true,file);
    s.fields.get('business-service').value='Barra de café para eventos';
    for(const [id,value] of [['event-date','15/12, 9:00'],['event-place','Bogotá & norte'],['event-guests','80'],['event-duration','3 h']]) s.fields.get(id).value=value;
    s.fields.get('business-form').fire('input');
    for(const value of ['15/12, 9:00','Bogotá & norte','80','3 h']) assert.ok(s.message().includes(value));
    assert.match(s.message(),language==='en'?/Service: Coffee bar for events/:/Servicio: Barra de café para eventos/);
    assert.equal(s.context.destination,undefined);
  }
});

test('tasting price is per person in visible content, structured data and enquiry in both languages', () => {
  for(const [language,file,unit] of [['es-CO','index.html','por persona'],['en','en/index.html','per person']]) {
    const page=fs.readFileSync(path.join(root,file),'utf8');
    const tasting=page.match(/<article class="experience-card" id="cata"[\s\S]*?<\/article>/)[0];
    assert.ok(tasting.includes(unit));
    const graph=JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    assert.ok(graph.find(item=>item['@type']==='Service'&&item.url.endsWith('#cata')).description.includes(unit));
    const s=setup(language);s.choose('cata');assert.ok(s.message().includes(unit));
    s.choose('curso_metodos');assert.ok(!s.message().includes('80.000')&&!s.message().includes('80,000'));
  }
});

test('responsive image candidates exist and declare their actual widths', () => {
  for (const file of Object.values(routes)) {
    const page=fs.readFileSync(path.join(root,file),'utf8');
    for (const [,srcset] of page.matchAll(/srcset="([^"]+)"/g)) {
      for (const candidate of srcset.split(',')) {
        const [src,width]=candidate.trim().split(/\s+/);
        if (src.startsWith('https:')) continue;
        const pathname=new URL(src,'https://origenpasionycafe.com').pathname;
        assert.ok(fs.existsSync(path.join(root,pathname.slice(1))),src);
        assert.match(width,/^\d+w$/);
        const explicitWidth=pathname.match(/-(\d+)\.webp$/)?.[1];
        if (explicitWidth) assert.equal(width,explicitWidth+'w');
      }
    }
  }
});

test('only two commercial pages per language are in the sitemap and menus stay within the audience', () => {
  const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
  assert.equal((sitemap.match(/<loc>/g)||[]).length,4);
  for(const [route,file] of Object.entries(routes)){
    const page=fs.readFileSync(path.join(root,file),'utf8');
    const nav=page.match(/<ul class="nav-list" id="nav-list">([\s\S]*?)<\/ul>/)[1];
    for(const [,href] of nav.matchAll(/href="([^"]+)"/g)) {
      const target = new URL(href, 'https://origenpasionycafe.com' + route + '?coffee=bourbon_sidra');
      assert.equal(target.pathname, route);
      assert.equal(target.search, '?coffee=bourbon_sidra', 'In-page navigation should keep the current document');
    }
    assert.doesNotMatch(page,/href="[^" ]*(?:experiencias-de-cafe|coffee-experiences|cafe-para-eventos|event-coffee)/);
    assert.equal((page.match(/<form /g)||[]).length,1);
  }
});

test('retired routes permanently redirect to the matching audience and existing section', () => {
  const rules=fs.readFileSync(path.join(root,'_redirects'),'utf8').split(/\r?\n/).filter(line=>line&&!line.startsWith('#'));
  assert.equal(rules.length,12);
  for(const rule of rules){
    const [from,to,status]=rule.split(/\s+/);assert.equal(status,'301');
    const target=new URL(to,'https://origenpasionycafe.com');assert.ok(routes[target.pathname]);
    const page=fs.readFileSync(path.join(root,routes[target.pathname]),'utf8');
    assert.ok(page.includes('id="'+target.hash.slice(1)+'"'));
    assert.ok(from.startsWith('/en/')===to.startsWith('/en/'));
    assert.ok(!sitemapHas(from));
  }
  function sitemapHas(route){return fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').includes('<loc>https://origenpasionycafe.com'+route+'</loc>');}
});

test('business service buttons select the right proposal and exclude stale event details', () => {
  for(const language of ['es-CO','en']){
    const s=setup(language,true);
    s.chooseBusiness('Barra de café para eventos');
    s.fields.get('event-date').value='date-only-for-event';
    s.fields.get('business-form').fire('input');
    assert.equal(s.fields.get('event-fields').hidden,false);
    assert.ok(s.message().includes('date-only-for-event'));
    for(const service of ['Café en verde','Café tostado por volumen','Tostión de microlotes']){
      s.chooseBusiness(service);
      assert.equal(s.fields.get('event-fields').hidden,true);
      assert.ok(!s.message().includes('date-only-for-event'));
      assert.ok(s.message().includes(s.fields.get('business-service').value));
      assert.equal(s.context.destination,undefined);
    }
  }
});
