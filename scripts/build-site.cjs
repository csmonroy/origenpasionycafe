/* Genera versiones inglesas estáticas: no se necesita JavaScript para leerlas. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const dictionary = JSON.parse(fs.readFileSync(path.join(root, 'content/en.json'), 'utf8'));
const privacyNotice = fs.readFileSync(path.join(__dirname, 'privacy-notice.js'), 'utf8').trim();
const origin = 'https://origenpasionycafe.com';
const pages = [
  { file: 'index.html', enFile: 'en/index.html', es: '/', en: '/en/', business: false,
    titles: ['Café de especialidad y experiencias de café en Bogotá | Origen', 'Specialty coffee and coffee experiences in Bogotá | Origen'],
    descriptions: ['Café de tostión reciente desde $25.000 COP por 250 g. Descubre catas de café y cursos de preparación en Bogotá. Consulta por WhatsApp con Origen, Pasión y Café.', 'Recently roasted coffee from COP $25,000 per 250 g. Explore guided coffee tastings and brewing classes in Bogotá. Enquire via WhatsApp at Origen, Pasión y Café.'] },
  { file: 'empresas/index.html', enFile: 'en/business/index.html', es: '/empresas/', en: '/en/business/', business: true,
    titles: ['Barra de café para eventos en Bogotá | Origen, Pasión y Café', 'Coffee bar for events in Bogotá | Origen, Pasión y Café'],
    descriptions: ['Cotiza una barra de café para eventos corporativos y asambleas en Bogotá. También ofrecemos café verde, café por volumen y tostión de microlotes desde 1 kg.', 'Request a coffee bar quote for corporate events and condominium meetings in Bogotá. We also offer green coffee, bulk roasted coffee and microlot roasting from 1 kg.'] },
  { file: 'privacidad/index.html', enFile: 'en/privacy/index.html', es: '/privacidad/', en: '/en/privacy/', kind: 'privacy',
    titles: ['Privacidad | Origen, Pasión y Café','Privacy | Origen, Pasión y Café'],
    descriptions: ['Cómo usamos los datos de contacto y la medición opcional del sitio de Origen, Pasión y Café.','How Origen, Pasión y Café uses contact information and optional website analytics.'] }
];
// Una sola definición por segmento: mismos nombres, orden y destinos en todas sus páginas.
const navigation = {
  people: [['/#top', 'Inicio'], ['/#tienda', 'Café para casa'], ['/#experiencias', 'Catas y cursos'], ['/#nosotros', 'Nuestra esencia'], ['/#reservar', 'Consultar'], ['/#preguntas', 'Preguntas']],
  business: [['/empresas/#top', 'Inicio'], ['/empresas/#barra', 'Eventos'], ['/empresas/#cafe-negocio', 'Café para tu negocio'], ['/empresas/#tostion', 'Tostión'], ['/empresas/#cotizar', 'Cotizar'], ['/empresas/#preguntas', 'Preguntas']]
};
function languageControl(page, english) {
  const chevron='<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>';
  const check='<svg class="language-check" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 8 3 3 7-7"/></svg>';
  return `<nav class="language-switch" aria-label="${english?'Language':'Idioma'}"><details class="language-picker"><summary class="language-trigger" aria-label="${english?'Current language: English. Change language':'Idioma actual: español. Cambiar idioma'}"><span>${english?'EN':'ES'}</span>${chevron}</summary><div class="language-options"><a href="${page.es}" lang="es" hreflang="es"${english?'':' aria-current="page"'}><span>Español</span>${english?'':check}</a><a href="${page.en}" lang="en" hreflang="en"${english?' aria-current="page"':''}><span>English</span>${english?check:''}</a></div></details></nav>`;
}
function sharedNavigation(html, page) {
  html = html.replace(/<nav class="language-switch"[\s\S]*?<\/nav>/, languageControl(page, false));
  const fallback = `<noscript id="navigation-fallback"><style>
    [data-privacy-settings], .form > label, .form > select, .form > input, .form > textarea, .form > details,
    .form > .form-field, .form > .form-row, .form > .selection-status, .form > .form-note { display: none; }
    @media (min-width: 1051px) {
      .site-header .header-inner > .nav { flex: 1 1 auto; min-width: 0; }
      .site-header .nav-list { flex-wrap: wrap; }
    }
    @media (max-width: 1050px) {
      html { --anchor-offset: 12px; }
      .site-header { position: static; }
      .site-header .header-inner { flex-wrap: wrap; }
      .site-header .nav { width: 100%; order: 5; }
      .site-header .nav-toggle { display: none !important; }
      html .site-header .nav-list { display: flex; position: static; flex-flow: row wrap; gap: 0 16px; padding: 0; }
      .site-header .nav-list a { padding: 8px 0; }
    }
  </style></noscript>`;
  html = html.replace(/<noscript id="navigation-fallback">[\s\S]*?<\/noscript>\s*/, '');
  html = html.replace('</head>', fallback + '\n</head>');
  const items = navigation[page.business ? 'business' : 'people'];
  const links = items.map(([href,label]) => `<a href="${href}">${label}</a>`);
  html = html.replace(/<ul class="nav-list" id="nav-list">[\s\S]*?<\/ul>/, `<ul class="nav-list" id="nav-list">${links.map(link=>'<li>'+link+'</li>').join('')}</ul>`);
  const switchLink = page.business ? '<a href="/">Para personas</a>' : '<a href="/empresas/">Para empresas y eventos</a>';
  const socialLinks = [
    ['Instagram', 'https://www.instagram.com/origenpasionycafe/'],
    ['Facebook', 'https://www.facebook.com/OrigenPasionyCafeCo/'],
    ['TikTok', 'https://www.tiktok.com/@origenpasionycafe']
  ].map(([label, href]) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`);
  const footer = `<footer class="site-footer" id="pie">
    <div class="container footer-main">
      <div class="footer-contact">
        <h2>Contacto en Bogotá</h2>
        <div class="footer-channels"><a href="tel:+573012669975">+57 301 266 9975</a><a href="mailto:contacto@origenpasionycafe.com">Escríbenos por correo</a></div>
        <nav class="footer-social" aria-label="Redes sociales">${socialLinks.join('')}</nav>
      </div>
      <nav class="footer-explore" aria-label="Navegación al pie">
        <h2>Explorar</h2>
        <div class="footer-links">${links.join('')}<a href="/catalogo.pdf" type="application/pdf" target="_blank" rel="noopener noreferrer" aria-label="Ver catálogo en PDF (se abre en otra pestaña)">Catálogo (PDF)</a>${switchLink}</div>
      </nav>
    </div>
    <div class="container footer-bottom">
      <div class="footer-signature"><a href="${items[0][0]}" aria-label="Origen, Pasión y Café — Volver al inicio"><img src="/img/logo-web-240.webp?v=1fc2a154" width="240" height="120" loading="lazy" alt="Origen, Pasión y Café" class="footer-logo"></a><span>© 2026 Origen, Pasión y Café</span></div>
      <div class="footer-preferences"><a href="/privacidad/">Privacidad</a><button class="privacy-settings" type="button" data-privacy-settings>Preferencias de privacidad</button></div>
    </div>
  </footer>`;
  return html.replace(/<footer class="site-footer"(?: id="pie")?>[\s\S]*?<\/footer>/, footer);
}
function translate(html) {
  // Traduce texto y atributos accesibles; conserva IDs y valores internos del formulario.
  const chunks = html.split(/(<[^>]*>)/g);
  let skip = false;
  return chunks.map(chunk => {
    if (chunk.startsWith('<')) {
      if (/^<(script|style)\b/.test(chunk)) skip = true;
      if (/^<\/(script|style)>/.test(chunk)) skip = false;
      return chunk.replace(/(alt|aria-label|placeholder)="([^"]*)"/g, (all,key,value) => `${key}="${dictionary[value] || value}"`);
    }
    if (skip || !chunk.trim()) return chunk;
    const key = chunk.trim();
    if (key.endsWith('| Origen, Pasión y Café') || key.endsWith('| Origen')) return chunk;
    if (!(key in dictionary)) throw new Error('Falta traducción: '+key);
    return chunk.replace(key, dictionary[key]);
  }).join('');
}
function metadata(html, page, english) {
  const i = english ? 1 : 0, url = origin + (english ? page.en : page.es), lang = english ? 'en' : 'es-CO';
  // Same-document links retain the current selection when the locale URL has a query.
  html = html.replaceAll('href="' + (english ? page.en : page.es) + '#', 'href="#');
  html = html.replace(/<html lang="[^"]+">/, `<html lang="${lang}">`)
    .replace(/<title>.*?<\/title>/, `<title>${page.titles[i]}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${page.descriptions[i]}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`)
    .replace(/\s*<link rel="alternate" hreflang="[^"]+" href="[^"]+">/g, '');
  html = html.replace('</title>', `</title>\n  <link rel="alternate" hreflang="es" href="${origin+page.es}">\n  <link rel="alternate" hreflang="en" href="${origin+page.en}">\n  <link rel="alternate" hreflang="x-default" href="${origin+page.es}">`);
  for (const [key,value] of Object.entries({'og:title':page.titles[i], 'og:description':page.descriptions[i], 'og:url':url, 'og:locale':english?'en_US':'es_CO', 'og:image:alt':english?'Origen, Pasión y Café — specialty coffee in Bogotá':'Origen, Pasión y Café — café de especialidad en Bogotá', 'twitter:title':page.titles[i], 'twitter:description':page.descriptions[i]})) {
    html = html.replace(new RegExp(`(<meta (?:property|name)="${key}" content=")[^"]*(">)`), (_,before,after) => before+value+after);
  }
  const org = {'@type':'Organization','@id':origin+'/#organization',name:'Origen, Pasión y Café',url:origin+'/',logo:origin+'/img/logo.png',telephone:'+573012669975',email:'contacto@origenpasionycafe.com',areaServed:{'@type':'City',name:'Bogotá'},sameAs:['https://www.facebook.com/OrigenPasionyCafeCo/','https://www.instagram.com/origenpasionycafe/','https://www.tiktok.com/@origenpasionycafe']};
  const web = {'@type':'WebSite','@id':origin+'/#website',url:origin+'/',name:org.name,inLanguage:['es-CO','en'],publisher:{'@id':org['@id']}};
  const content = {'@type':'WebPage','@id':url+'#webpage',url,name:page.titles[i],description:page.descriptions[i],inLanguage:lang,isPartOf:{'@id':web['@id']},about:{'@id':org['@id']}};
  const services = [];
  if (page.business) {
    const esNames=['Barra de café para eventos','Café en verde','Café tostado por volumen','Tostión de microlotes'];
    const enNames=['Coffee bar for events','Green coffee','Bulk roasted coffee','Microlot roasting'];
    const ids=['barra','verde','volumen','tostion'];
    content.mainEntity={'@type':'ItemList',itemListElement:esNames.map((name,j)=>({'@type':'ListItem',position:j+1,item:{'@type':'Service',name:english?enNames[j]:name,url:url+'#'+ids[j],provider:{'@id':org['@id']},areaServed:{'@type':'City',name:'Bogotá'}}}))};
  } else if (page.kind !== 'privacy') {
    const products=[['Castillo Lavado','castillo-lavado',25000,'kraft'],['Bourbon Rosado','bourbon-rosado',40000,'transparente'],['Bourbon Sidra','bourbon-sidra',40000,'transparente']];
    content.mainEntity={'@type':'ItemList',itemListElement:products.map(([name,id,price,pack],j)=>({'@type':'ListItem',position:j+1,item:{'@type':'Product','@id':url+'#product-'+id,name:name+' · 250 g',url:url+'#'+id,image:origin+'/img/'+id+'-'+pack+'-1254.webp',description:english?'Recently roasted specialty coffee. 250 g bag.':'Café de especialidad de tostión reciente. Bolsa de 250 g.',brand:{'@type':'Brand',name:org.name},weight:{'@type':'QuantitativeValue',value:250,unitCode:'GRM'},offers:{'@type':'Offer',price,priceCurrency:'COP',url:url+'#'+id,seller:{'@id':org['@id']}}}}))};
    const experiences = [
      ['cata','Cata de café de especialidad','Specialty coffee tasting','2 horas, para 4–6 personas. Desde $80.000 COP por persona.','2 hours, for 4–6 people. From COP $80,000 per person.'],
      ['curso-metodos','Curso de métodos','Brewing methods class','2–3 horas, para 1–4 personas. Desde $160.000 COP.','2–3 hours, for 1–4 people. From COP $160,000.'],
      ['experiencia-personalizada','Experiencia personalizada','Personalised experience','2–4 horas, para 1–4 personas. Desde $220.000 COP.','2–4 hours, for 1–4 people. From COP $220,000.']
    ];
    for (const [id,esName,enName,esDescription,enDescription] of experiences) {
      const serviceUrl = url + '#' + id;
      services.push({'@type':'Service','@id':serviceUrl,url:serviceUrl,name:english?enName:esName,description:english?enDescription:esDescription,provider:{'@id':org['@id']},areaServed:{'@type':'City',name:'Bogotá'}});
    }
    content.about = [{'@id':org['@id']},...services.map(service=>({'@id':service['@id']}))];
  }
  const schema = {'@context':'https://schema.org','@graph':[org,web,content,...services]};
  html = html.replace(/(<section id="privacy-panel"[\s\S]*?<\/section>)/, (_, panel) =>
    panel + '\n  <script id="privacy-init">\n' + privacyNotice + '\n  </script>');
  return html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, '<script type="application/ld+json">\n'+JSON.stringify(schema,null,2)+'\n  </script>');
}
for (const page of pages) {
  const source = fs.readFileSync(path.join(root,page.file),'utf8').replace(/\s*<script id="privacy-init">[\s\S]*?<\/script>/, '');
  let spanish = sharedNavigation(source, page);
  if (page.es === '/') {
    spanish = spanish.replace(/(<div class="brew-drawing" data-illustration="(\/img\/v60-origen\.svg)"[^>]*>)[\s\S]*?(<\/div>)/, (_, open, source, close) =>
      open + '\n' + fs.readFileSync(path.join(root, source.slice(1)), 'utf8').trim() + '\n      ' + close);
  }
  const english = translate(spanish)
    .replace(/href="(\/[^"\s]*)"/g,(all,href)=>{
      const [pathname,...fragment]=href.split('#');
      const target=pages.find(candidate=>candidate.es===pathname);
      return target ? `href="${target.en}${fragment.length?'#'+fragment.join('#'):''}"` : all;
    })
    .replace(/<nav class="language-switch"[\s\S]*?<\/nav>/, languageControl(page, true))
    .replace(/href="https:\/\/wa.me\/573012669975\?text=[^"]+"/g,()=> {
      const message = page.business ? 'Hello, I’d like a quote for coffee services for my organisation or event.' : 'Hello, I’d like to ask about coffee and experiences at Origen, Pasión y Café.';
      return 'href="https://wa.me/573012669975?text='+encodeURIComponent(message)+'"';
    });
  fs.mkdirSync(path.dirname(path.join(root,page.enFile)),{recursive:true});
  fs.writeFileSync(path.join(root,page.enFile),metadata(english,page,true));
  fs.writeFileSync(path.join(root,page.file),metadata(spanish,page,false));
}
fs.writeFileSync(path.join(root,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+pages.filter(p=>p.kind!=='privacy').flatMap(p=>[p.es,p.en]).map(url=>'  <url><loc>'+origin+url+'</loc></url>').join('\n')+'\n</urlset>\n');
console.log(`${pages.length*2} páginas estáticas y sitemap generados.`);
