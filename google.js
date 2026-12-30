/* =========================================================================
   ALIPRO — Etiqueta de Google (Ads + Analytics 4)
   Cuenta de Google Ads: 566-735-6580 (Alipro)  ·  Etiqueta AW-18410046768
   Propiedad GA4: "ALIPRO - www.alipro.com.ar"  ·  ID de medición G-90KXVQMVSG
   (flujo web "ALIPRO Web", ID 15501944732, zona horaria Buenos Aires, ARS)

   Qué hace este archivo:
     1) Carga gtag.js con la etiqueta de Google Ads (AW-…). Eso sola ya
        registra la visita, guarda el gclid en cookie propia (_gcl_aw) y
        alimenta el remarketing.
     2) Se engancha a window.metaEvento (definido en meta.js, que se carga
        ANTES que este archivo) y traduce dos eventos a conversiones de Google:
           Lead    → "Cotización enviada"   (conversión principal)
           Contact → "Clic a WhatsApp"      (conversión secundaria)
        Así no hay que tocar cotizar.js ni ninguna página: el mismo llamado
        que ya alimenta a Meta alimenta también a Google.
     3) Manda conversiones mejoradas (email y teléfono hasheados por gtag)
        para que Google atribuya aunque falten cookies.
     4) Configura la propiedad de Google Analytics 4 sobre el MISMO gtag.js
        (page_view automático + medición mejorada) y traduce los eventos:
           Lead        → generate_lead (value + moneda ARS + lead_grado A/B/C)
           Contact     → contacto_whatsapp
           ViewContent → ver_primer_lote

   Regla de oro (igual que meta.js): medir nunca puede romper la página ni
   el envío del formulario. Todo va dentro de try/catch.
   ========================================================================= */
(function () {
  'use strict';

  var ADS_ID        = 'AW-18410046768';               /* Etiqueta de Google Ads */
  var LABEL_LEAD    = 'ngx1CMH_1-ccELCKzMpE';          /* Cotización enviada    */
  var LABEL_CONTACT = 'fArFCMT_1-ccELCKzMpE';       /* Clic a WhatsApp       */
  var GA4_ID        = 'G-90KXVQMVSG';                  /* Propiedad GA4 "ALIPRO - www.alipro.com.ar" */

  /* Si todavía no se completaron los IDs, no cargar nada. */
  if (ADS_ID.indexOf('__') !== -1) return;

  /* ---------------- 1) gtag.js (snippet oficial de Google) --------------- */
  try {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ADS_ID;
    var insertar = function () {
      var primero = document.getElementsByTagName('script')[0];
      primero.parentNode.insertBefore(s, primero);
    };
    /* Espera a que cargue la página (ver alCargarTodo en meta.js); dataLayer guarda todo mientras tanto. */
    if (typeof window.alCargarTodo === 'function') window.alCargarTodo(insertar); else insertar();
    gtag('js', new Date());
    gtag('config', ADS_ID, { allow_enhanced_conversions: true });
    gtag('config', GA4_ID);   /* Google Analytics 4: dispara page_view en cada pagina */
  } catch (e) {}

  /* ---------------- 2) Teléfono a E.164 (+549…) para conversiones mejoradas */
  /* Misma regla que api/capi.js: saca el 0 inicial y el 15 entre código de
     área y número, y antepone 549. "011 15 4444-5555" → +5491144445555 */
  function telefonoE164(t) {
    try {
      var d = String(t || '').replace(/\D/g, '');
      if (!d) return '';
      if (d.indexOf('549') === 0 && d.length >= 12) return '+' + d;
      if (d.indexOf('54') === 0 && d.length >= 11) return '+549' + d.slice(2);
      if (d.charAt(0) === '0') d = d.slice(1);
      d = d.replace(/^(\d{2,4})15(\d{6,8})$/, '$1$2');
      return '+549' + d;
    } catch (e) { return ''; }
  }

  /* ---------------- 3) Conversión hacia Google ---------------------------- */
  function conversion(label, datos, persona, id) {
    try {
      if (typeof gtag !== 'function') return;
      if (persona && (persona.email || persona.whatsapp)) {
        var ud = {};
        if (persona.email)    ud.email = String(persona.email).trim().toLowerCase();
        if (persona.whatsapp) ud.phone_number = telefonoE164(persona.whatsapp);
        gtag('set', 'user_data', ud);
      }
      var p = { send_to: ADS_ID + '/' + label, transaction_id: id };
      if (datos && typeof datos.value === 'number') { p.value = datos.value; p.currency = 'ARS'; }
      gtag('event', 'conversion', p);
    } catch (e) {}
  }

  /* ---------------- 3 bis) Evento hacia Google Analytics 4 ---------------- */
  function ga4(nombre, params) {
    try {
      if (typeof gtag !== 'function') return;
      var p = params || {};
      p.send_to = GA4_ID;          /* que no se mezcle con la etiqueta de Ads */
      gtag('event', nombre, p);
    } catch (e) {}
  }

  /* ---------------- 4) Enganche a metaEvento ------------------------------ */
  /* meta.js define window.metaEvento y devuelve el event_id. Lo envolvemos:
     primero corre lo de Meta tal cual, después avisamos a Google con el
     mismo id como transaction_id (dedupe si el usuario reenvía). */
  try {
    var original = window.metaEvento;
    if (typeof original === 'function') {
      window.metaEvento = function (nombre, datos, persona) {
        var id = original(nombre, datos, persona);
        if (nombre === 'Lead') {
          conversion(LABEL_LEAD, datos, persona, id);
          var p = { transaction_id: id, currency: 'ARS' };
          if (datos && typeof datos.value === 'number') p.value = datos.value;
          if (datos && datos.content_category) p.lead_grado = datos.content_category;
          ga4('generate_lead', p);
        }
        if (nombre === 'Contact') {
          conversion(LABEL_CONTACT, datos, null, id);
          ga4('contacto_whatsapp', { transaction_id: id });
        }
        if (nombre === 'ViewContent') ga4('ver_primer_lote', { transaction_id: id });
        return id;
      };
    }
  } catch (e) {}
})();
