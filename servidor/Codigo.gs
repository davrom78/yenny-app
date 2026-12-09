/**
 * APP YENNY 1000 — Llamadas desde el celular (piloto 20)
 * DR Company California · versión 7 · 12/09/2026
 * (v7: el aviso "Su última cita fue a las…" sale de la cita más reciente del historial,
 *      no del texto fijo de mejor_hora, que venía de visitas viejas.)
 * (v3: historial de cada llamada siempre, opciones de buzón y "Le mandé texto")
 * (v4: 5 "No contestó" seguidos = descansa 1 semana)
 * (v5: cita para Amalia o David, 4 por día para Amalia, evento en el calendario principal)
 * (v6: la pantalla vive aparte en https://davrom78.github.io/yenny-app/ (GitHub Pages).
 *      Este script ya NO muestra pantalla: solo guarda y entrega datos (JSON).
 *      Sin inicio de sesión de Google = no más error de "varias cuentas".
 *      Toda la lógica de la v5 queda igual.)
 *
 * Lee y escribe SOLO en la hoja "Yenny 1000 - piloto 20":
 *   pestaña Piloto   = una fila por persona (tarjeta + resultado)
 *   pestaña Llamadas = registro de cada llamada (nunca se borra)
 * Calendario aparte "Llamadas Yenny" (en drcompanycalifornia, NO el principal):
 *   cada "Volver a llamar" con fecha crea un evento e invita a Yenny.
 *
 * PUBLICAR (v6, una sola vez)
 *   Implementar -> Nueva implementación -> tipo: Aplicación web
 *     Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario   (NO "con cuenta de Google")
 *   La URL que termina en /exec va en config.js de la pantalla (GitHub Pages).
 *   Cambios después: Implementar -> Gestionar implementaciones -> lápiz -> Versión: Nueva versión
 *     -> Implementar. La URL /exec no cambia.
 * SEGURIDAD: sin la clave (k) no se lee ni se guarda nada. "Cambiar la clave del link" corta el acceso.
 */

var HOJA = 'Piloto';
var LOG = 'Llamadas';
var PROP_CLAVE = 'CLAVE_YENNY';
var PROP_CORREO = 'CORREO_YENNY';      // lo escribe Yenny en la app (botón "Mi correo")
var PROP_CAL = 'CAL_LLAMADAS_YENNY';   // id del calendario aparte
var NOMBRE_CAL = 'Llamadas Yenny';
var ZONA = 'America/Los_Angeles';
var VERSION = 7;
// Hoja "Yenny 1000 - piloto 20" (por si el script no la encuentra como hoja activa).
var SHEET_ID = '1oP30i80m24iHZma-ub1XjSzf9L9--7yoCaZuH3B5lew';
// Dirección de la pantalla de Yenny (GitHub Pages, repo davrom78/yenny-app). Link para Yenny = esta + ?k=clave.
var URL_PANTALLA = 'https://davrom78.github.io/yenny-app/';

// Lo que abre el botón "Llamar con Easify". Si en el iPhone abre la web en vez de
// la app, se cambia aquí (sin tocar nada más).
var EASIFY_URL = 'https://console.easify.app/';

// Estos resultados sacan a la persona de la cola (ya no se le vuelve a llamar).
var CERRADOS = ['agendo', 'no_interesa', 'numero_malo', 'no_llamar'];

// Cómo se lee cada resultado en el historial.
var ETIQUETAS = { agendo: 'Agendó cita', no_contesto: 'No contestó', seguimiento: 'Volver a llamar',
  contesto: 'Contestó, nada más', no_interesa: 'No le interesa', numero_malo: 'Número malo',
  no_llamar: 'Pidió que no llamemos', cancelo: 'Canceló la cita' };

// Columnas que la versión 2 agrega sola si faltan.
var COLS_NUEVAS = ['hora_volver', 'evento_volver', 'seguidos_sin_contestar', 'descansa_hasta',
  'cita_para', 'evento_cita', 'fecha_agendada'];

// Citas (v5, reglas de David 12/05/2026): primero 4 por día para Amalia, luego para David.
// Todas van al calendario PRINCIPAL de drcompanycalifornia (la cuenta dueña de este script).
// Amalia: se invita a Amalia y a Yenny (NO a dr.davidroman). David: se invita a dr.davidroman y a Yenny.
var CITAS_AMALIA_POR_DIA = 4;
var CORREO_AMALIA = 'amalialases@gmail.com';
var CORREO_DAVID = 'dr.davidroman@gmail.com';

// Regla de David (12/05/2026): 5 "No contestó" seguidos = descansa 1 semana y luego vuelve.
var MAX_SEGUIDOS = 5;
var DIAS_DESCANSO = 7;

// ------------------------------------------------------------ menú y acceso

function onOpen() {
  SpreadsheetApp.getUi().createMenu('App Yenny')
    .addItem('Ver link para Yenny', 'verLinkYenny')
    .addItem('Cambiar la clave del link', 'cambiarClave')
    .addSeparator()
    .addItem('Preparar calendario Llamadas Yenny', 'prepararCalendario')
    .addToUi();
}

function props_() { return PropertiesService.getScriptProperties(); }

function clave_() {
  var c = props_().getProperty(PROP_CLAVE);
  if (!c) { c = Utilities.getUuid().replace(/-/g, ''); props_().setProperty(PROP_CLAVE, c); }
  return c;
}

function cambiarClave() {
  props_().deleteProperty(PROP_CLAVE);
  clave_();
  verLinkYenny();
}

function verLinkYenny() {
  var ui = SpreadsheetApp.getUi();
  var exec = '(ver config.js de la pantalla)';
  ui.alert('LINK PARA YENNY\n\n' + URL_PANTALLA + '?k=' + clave_() +
    '\n\nMándaselo por WhatsApp. Que lo abra en Safari y lo agregue a la pantalla de inicio' +
    ' (Compartir -> Agregar a inicio). No necesita cuenta de Google.' +
    '\nQuien no tenga este link no entra.' +
    '\nPara quitarle el acceso: "Cambiar la clave del link".' +
    '\n\nServidor (va en config.js de la pantalla):\n' + exec);
}

/** Solo entra quien trae la clave correcta. Ya no depende de la cuenta de Google. */
function autorizado_(k) {
  k = String(k || '');
  return k.length > 0 && k === clave_();
}

/** La hoja de datos (el script está pegado a ella). Sin openById para no pedir permisos nuevos. */
function libro_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Abrir la URL /exec en el navegador solo dice si el servidor está vivo. No muestra datos. */
function doGet(e) {
  return json_({ ok: true, app: 'yenny-llamadas', version: VERSION, pantalla: URL_PANTALLA });
}

/**
 * Todo lo que pide la pantalla llega aquí como texto JSON: {accion, k, ...}.
 * (Se manda como text/plain para que el navegador no pida permiso extra; igual que garantías.)
 */
function doPost(e) {
  var p;
  try { p = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (x) { return json_({ error: 'Pedido mal armado.' }); }
  if (!autorizado_(p.k)) return json_({ error: 'Este link ya no sirve. Pídele el nuevo a David.', codigo: 'clave' });
  try {
    switch (String(p.accion || '')) {
      case 'inicio':
        var r = apiLista(p.k);
        if (r && r.ok) r.correo = props_().getProperty(PROP_CORREO) || '';
        return json_(r);
      case 'lista': return json_(apiLista(p.k));
      case 'verCorreo': return json_(apiVerCorreo(p.k));
      case 'guardarCorreo': return json_(apiGuardarCorreo(p.k, p.correo));
      case 'guardar': return json_(apiGuardar(p));
      case 'ping': return json_({ ok: true, version: VERSION });
      default: return json_({ error: 'Acción desconocida.' });
    }
  } catch (err) {
    return json_({ error: err.message });
  }
}

// ------------------------------------------------------------ calendario aparte

/** Busca (o crea una sola vez) el calendario "Llamadas Yenny". Nunca usa el principal. */
function calendario_() {
  var id = props_().getProperty(PROP_CAL);
  var cal = id ? CalendarApp.getCalendarById(id) : null;
  if (!cal) {
    var ya = CalendarApp.getCalendarsByName(NOMBRE_CAL);
    cal = ya.length ? ya[0] : CalendarApp.createCalendar(NOMBRE_CAL, { timeZone: ZONA });
    props_().setProperty(PROP_CAL, cal.getId());
  }
  return cal;
}

/** Menú: crea el calendario y pide el permiso de Calendar (una sola vez). */
function prepararCalendario() {
  var cal = calendario_();
  var sh = libro_().getSheetByName(HOJA);
  COLS_NUEVAS.forEach(function (c) { asegurarCol_(sh, c); });
  var correo = props_().getProperty(PROP_CORREO) || '(Yenny aún no lo escribe en la app)';
  SpreadsheetApp.getUi().alert('Calendario listo: "' + cal.getName() + '"\n\n' +
    'Correo de Yenny para las invitaciones: ' + correo + '\n\n' +
    'Cada vez que Yenny guarde "Volver a llamar" con fecha, se crea el evento ahí y a ella le llega la invitación.');
}

/**
 * Crea (o reemplaza) el evento de "volver a llamar".
 * Sin hora = evento de todo el día. Con hora = 15 minutos a esa hora, aviso 10 min antes.
 * Invita a Yenny si ya escribió su correo.
 */
function eventoVolver_(datos, fechaISO, hora, idViejo) {
  var cal = calendario_();
  if (idViejo) { try { var v = cal.getEventById(idViejo); if (v) v.deleteEvent(); } catch (e) {} }
  var correo = props_().getProperty(PROP_CORREO) || '';
  var titulo = '📞 Llamar: ' + datos.nombre + ' (' + datos.id + ')';
  var desc = (datos.citaPrev ? 'Canceló su cita: ' + datos.citaPrev + '\n\n' : '') +
    '📍 ' + (datos.direccion || '') + ', ' + datos.ciudad + ', CA ' + datos.zip +
    (datos.apto ? '\n#️⃣ ' + datos.apto : '') + '\n☎️ ' + datos.tel +
    (datos.frase ? '\n\nDile: ' + datos.frase : '') +
    (datos.nota ? '\n\nÚltima nota: ' + datos.nota : '') +
    '\n\nBúscala en la app con el botón Buscar: ' + datos.id;
  var op = { description: desc };
  if (correo) { op.guests = correo; op.sendInvites = true; }
  var ev;
  if (hora) {
    var ini = Utilities.parseDate(fechaISO + ' ' + hora, ZONA, 'yyyy-MM-dd HH:mm');
    ev = cal.createEvent(titulo, ini, new Date(ini.getTime() + 15 * 60000), op);
    try { ev.addPopupReminder(10); } catch (e) {}
  } else {
    ev = cal.createAllDayEvent(titulo, Utilities.parseDate(fechaISO + ' 12:00', ZONA, 'yyyy-MM-dd HH:mm'), op);
  }
  return ev.getId();
}

/**
 * Evento de la CITA en el calendario principal de drcompanycalifornia (1 hora).
 * Reemplaza el evento viejo si la cita se reagenda.
 */
function eventoCita_(datos, para, fechaISO, hora, idViejo) {
  var cal = CalendarApp.getDefaultCalendar();
  if (idViejo) { try { var v = cal.getEventById(idViejo); if (v) v.deleteEvent(); } catch (e) {} }
  var yenny = props_().getProperty(PROP_CORREO) || '';
  var invitados = [para === 'Amalia' ? CORREO_AMALIA : CORREO_DAVID];
  if (yenny) invitados.push(yenny);
  var titulo = (para === 'Amalia' ? '✅ AMALIA: ' : '✅ DAVID: ') + datos.nombre + ' (' + datos.id + ')';
  // El apto NO va en la ubicación: Maps a veces cambia la dirección si se le agrega. Solo en la descripción.
  var dir = datos.direccion + ', ' + datos.ciudad + ', CA ' + datos.zip;
  var lineas = [
    '📍 ' + dir,
    datos.apto ? '#️⃣ ' + datos.apto : null,
    '☎️ ' + datos.tel + (datos.otros ? ' · Otros: ' + datos.otros : ''),
    datos.durable ? '⚠️ ' + datos.durable : null,
    '',
    'Vivienda: ' + (datos.vivienda || '—') + ' · Recibe: ' + (datos.recibe || '—'),
    datos.cuenta ? 'Cuenta: ' + datos.cuenta : null,
    '',
    'Productos: ' + (datos.compro || '—'),
    'Por qué la llamamos: ' + (datos.porque || '—'),
    datos.ref ? 'Referida de: ' + datos.ref : null,
    datos.ultVisita ? 'Última visita: ' + datos.ultVisita : null,
    '',
    'Historial de llamadas:',
    datos.historial || '—',
    '',
    'Agendó: Yenny · App1000 ' + datos.id
  ];
  var desc = lineas.filter(function (l) { return l !== null; }).join('\n');
  var ini = Utilities.parseDate(fechaISO + ' ' + hora, ZONA, 'yyyy-MM-dd HH:mm');
  var ev = cal.createEvent(titulo, ini, new Date(ini.getTime() + 60 * 60000),
    { description: desc, location: dir, guests: invitados.join(','), sendInvites: true });
  return ev.getId();
}

/** Cuántas citas para Amalia agendó Yenny hoy (zona de California). */
function citasAmaliaHoy_(d, ix) {
  if (ix.cita_para === undefined || ix.fecha_agendada === undefined) return 0;
  var hoy = Utilities.formatDate(new Date(), ZONA, 'MM/dd/yyyy'), n = 0;
  for (var r = 1; r < d.length; r++) {
    if (d[r][ix.cita_para] === 'Amalia' && d[r][ix.fecha_agendada] === hoy) n++;
  }
  return n;
}

/** Borra el evento viejo si la persona ya no necesita "volver a llamar". */
function borrarEvento_(idViejo) {
  if (!idViejo) return;
  try { var v = calendario_().getEventById(idViejo); if (v) v.deleteEvent(); } catch (e) {}
}

// ------------------------------------------------------------ correo de Yenny

function apiVerCorreo(k) {
  if (!autorizado_(k)) return { error: 'Este link ya no sirve.' };
  return { ok: true, correo: props_().getProperty(PROP_CORREO) || '' };
}

function apiGuardarCorreo(k, correo) {
  if (!autorizado_(k)) return { error: 'Este link ya no sirve.' };
  correo = String(correo || '').trim().toLowerCase();
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return { error: 'Ese correo no se ve bien.' };
  if (correo) props_().setProperty(PROP_CORREO, correo); else props_().deleteProperty(PROP_CORREO);
  return { ok: true, correo: correo };
}

// ------------------------------------------------------------ utilidades

function idx_(enc) { var m = {}; enc.forEach(function (h, i) { m[String(h).trim()] = i; }); return m; }

/** Si a la hoja le falta una columna, la agrega al final (como texto). */
function asegurarCol_(sh, nombre) {
  var enc = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  if (enc.indexOf(nombre) >= 0) return;
  var c = sh.getLastColumn() + 1;
  if (c > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), c - sh.getMaxColumns());
  sh.getRange(1, c, sh.getMaxRows(), 1).setNumberFormat('@');
  sh.getRange(1, c).setValue(nombre).setFontWeight('bold');
}

function telE164_(t) {
  var n = String(t || '').replace(/[^0-9]/g, '');
  if (n.length === 10) n = '1' + n;
  return n ? '+' + n : '';
}

function hoyTxt_() { return Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd'); }

/** "2026-12-09" (calendario del celular) -> "12/09/2026" (formato de David). */
function aUS_(s) {
  var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? (m[2] + '/' + m[3] + '/' + m[1]) : String(s || '');
}

/** "12/09/2026" -> "2026-12-09", para comparar fechas. */
function aISO_(s) {
  var m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? (m[3] + '-' + m[1] + '-' + m[2]) : '';
}

/**
 * v7: hora de la última cita. Busca en el historial (lo más nuevo arriba) la primera
 * "Cita para X MM/DD/YYYY HH:MM". Si no hay, deja el texto de mejor_hora como estaba.
 */
function horaUltimaCita_(notas, mejorHora) {
  var m = String(notas || '').match(/Cita para (Amalia|David) (\d{2})\/(\d{2})\/\d{4} (\d{2}):(\d{2})/);
  if (!m) return mejorHora;
  var h = Number(m[4]), mi = m[5];
  var txt = ((h % 12) || 12) + (mi === '00' ? '' : ':' + mi) + (h < 12 ? ' am' : ' pm');
  return 'Su última cita fue a las ' + txt + ' (' + m[2] + '/' + m[3] + ')';
}

// ------------------------------------------------------------ datos

/**
 * Toda la lista. La página arma la cola y el buscador con esto.
 * Orden de la cola: primero a quien le toca "volver a llamar" hoy (o ya se pasó),
 * por hora; después los demás en el orden de la hoja.
 */
function apiLista(k) {
  if (!autorizado_(k)) return { error: 'Este link ya no sirve. Pídele el nuevo a David.' };
  try {
    var sh = libro_().getSheetByName(HOJA);
    var d = sh.getDataRange().getDisplayValues();
    var ix = idx_(d[0]);
    var hoy = hoyTxt_();
    var out = [];
    for (var r = 1; r < d.length; r++) {
      var f = d[r];
      if (!f[ix.id]) continue;
      var g = function (c) { return ix[c] === undefined ? '' : f[ix[c]]; };
      var res = g('resultado');
      var ult = aISO_(g('ultima_llamada'));
      var vol = aISO_(g('volver_el'));
      var enCola = true, leToca = false;
      var desc = aISO_(g('descansa_hasta'));
      if (CERRADOS.indexOf(res) >= 0) enCola = false;
      else if (desc && desc > hoy) enCola = false;     // descansando 1 semana
      else if ((res === 'seguimiento' || res === 'cancelo') && vol) {
        if (vol > hoy) enCola = false;
        else leToca = true;                            // hoy o ya se pasó: sale primero
      }
      else if (ult === hoy) enCola = false;            // ya se le llamó hoy
      out.push({
        fila: r + 1, id: g('id'),
        nombre: (g('nombre') + ' ' + g('apellido')).trim(),
        tel: telE164_(g('telefono')), otros: g('otros_telefonos'),
        direccion: g('direccion'), ciudad: g('ciudad'), zip: g('zip'),
        cuenta: g('cuenta'), prioridad: g('prioridad'), desde: g('cliente_desde'),
        ref: g('referida_de'), ultVisita: g('ultima_visita'),
        porque: g('por_que_la_llamas'), compro: g('todo_lo_que_compro'),
        prod: g('producto_gancho'), lee: g('lee_esto_tal_cual'), nopega: g('si_no_pega'),
        nomenc: g('no_lo_menciones'), hora: horaUltimaCita_(g('notas'), g('mejor_hora')),
        intentos: g('intentos'), ultLlamada: g('ultima_llamada'), resultado: res,
        volver: g('volver_el'), horaVolver: g('hora_volver'), leToca: leToca,
        seguidos: g('seguidos_sin_contestar'), descansa: (desc && desc > hoy) ? g('descansa_hasta') : '',
        notas: g('notas'), frase: g('frase_proxima_vez'),
        cita: g('evento_cita') ? (g('cita_para') + ' ' + g('fecha_cita') + ' ' + g('hora_cita')).trim() : '',
        citaPara: g('cita_para'), vivienda: g('tipo_vivienda'), apto: g('apto'), recibe: g('quien_recibe'),
        durable: g('dato_durable'), cMes: g('cumple_mes'), cDia: g('cumple_dia'),
        enCola: enCola, orden: r
      });
    }
    out.sort(function (a, b) {
      if (a.leToca !== b.leToca) return a.leToca ? -1 : 1;
      if (a.leToca) {
        var ka = aISO_(a.volver) + (a.horaVolver || '99:99'), kb = aISO_(b.volver) + (b.horaVolver || '99:99');
        if (ka !== kb) return ka < kb ? -1 : 1;
      }
      return a.orden - b.orden;
    });
    return { ok: true, lista: out, citasAmaliaHoy: citasAmaliaHoy_(d, ix), maxAmalia: CITAS_AMALIA_POR_DIA };
  } catch (e) {
    return { error: e.message };
  }
}

/**
 * Guarda UNA llamada.
 * p = {k, id, resultado, detalle, texto, notas, volver_el, hora_volver, fecha_cita, hora_cita,
 *      tipo_vivienda, apto, quien_recibe, frase, durable, cumple_mes, cumple_dia}
 */
function apiGuardar(p) {
  if (!autorizado_(p && p.k)) return { error: 'Este link ya no sirve. Pídele el nuevo a David.' };
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var ss = libro_();
    var sh = ss.getSheetByName(HOJA);
    COLS_NUEVAS.forEach(function (c) { asegurarCol_(sh, c); });
    var d = sh.getDataRange().getDisplayValues();
    var ix = idx_(d[0]);
    var fila = -1;
    for (var r = 1; r < d.length; r++) if (d[r][ix.id] === String(p.id)) { fila = r; break; }
    if (fila < 0) return { error: 'No encuentro a esa persona en la hoja.' };

    var res = String(p.resultado || '').trim();
    if (!res) return { error: 'Falta decir qué pasó.' };

    var ahora = new Date();
    var ahoraTxt = Utilities.formatDate(ahora, ZONA, 'MM/dd/yyyy h:mm a');
    var fechaTxt = Utilities.formatDate(ahora, ZONA, 'MM/dd/yyyy');
    var notaNueva = String(p.notas || '').trim();
    // HISTORIAL: cada guardado deja SIEMPRE una línea, aunque no haya nota. Lo más nuevo arriba.
    // Regla 5 seguidos: cuenta los "No contestó" seguidos; si contesta (cualquier otro resultado) vuelve a 0.
    var seguidos = (res === 'no_contesto') ? (Number(ix.seguidos_sin_contestar === undefined ? 0 : d[fila][ix.seguidos_sin_contestar]) || 0) + 1 : 0;
    var descansaHasta = '';
    if (seguidos >= MAX_SEGUIDOS) {
      descansaHasta = Utilities.formatDate(new Date(ahora.getTime() + DIAS_DESCANSO * 86400000), ZONA, 'MM/dd/yyyy');
      seguidos = 0;
    }

    var etiqueta = (res === 'agendo' && p.cambio) ? 'Cambió la cita' : (ETIQUETAS[res] || res);
    var partes = [ahoraTxt, etiqueta];
    if (String(p.detalle || '').trim()) partes.push(String(p.detalle).trim());
    if (p.texto) partes.push('Le mandé texto');
    if (descansaHasta) partes.push(MAX_SEGUIDOS + ' sin contestar seguidos: descansa hasta ' + descansaHasta);
    if ((res === 'seguimiento' || res === 'cancelo') && p.volver_el) partes.push('Volver el ' + aUS_(p.volver_el) + (p.hora_volver ? ' ' + p.hora_volver : ''));
    if (res === 'agendo' && p.fecha_cita) partes.push('Cita para ' + (p.cita_para === 'David' ? 'David' : 'Amalia') +
      ' ' + aUS_(p.fecha_cita) + ' ' + String(p.hora_cita || ''));
    if (notaNueva) partes.push(notaNueva);
    var previas = d[fila][ix.notas] || '';
    var notas = partes.join(' · ') + (previas ? '\n' + previas : '');

    var poner = function (col, val) {
      if (ix[col] === undefined) return;
      sh.getRange(fila + 1, ix[col] + 1).setNumberFormat('@').setValue(val);
    };
    poner('intentos', String((Number(d[fila][ix.intentos]) || 0) + 1));
    poner('ultima_llamada', fechaTxt);
    poner('resultado', res);
    poner('notas', notas);
    poner('seguidos_sin_contestar', String(seguidos));
    poner('descansa_hasta', descansaHasta);
    if (String(p.frase || '').trim()) poner('frase_proxima_vez', String(p.frase).trim());
    if (String(p.durable || '').trim()) {
      var prevD = d[fila][ix.dato_durable] || '';
      poner('dato_durable', (prevD ? prevD + ' ' : '') + String(p.durable).trim());
    }
    if (p.cumple_mes) poner('cumple_mes', String(p.cumple_mes));
    if (p.cumple_dia) poner('cumple_dia', String(p.cumple_dia));

    var avisoCita = '';
    if (res === 'cancelo') {                          // llamó para cancelar: fuera la cita (a Amalia/David les llega el aviso)
      var idCan = ix.evento_cita === undefined ? '' : d[fila][ix.evento_cita];
      if (idCan) { try { var ev0 = CalendarApp.getDefaultCalendar().getEventById(idCan); if (ev0) ev0.deleteEvent(); avisoCita = 'cancelada'; } catch (e) { avisoCita = 'error_cancelar: ' + e.message; } }
      ['evento_cita', 'fecha_cita', 'hora_cita', 'cita_para'].forEach(function (k) { poner(k, ''); });
    }
    if (res === 'agendo') {
      var para = (p.cita_para === 'David') ? 'David' : 'Amalia';
      poner('fecha_cita', aUS_(p.fecha_cita));
      poner('hora_cita', String(p.hora_cita || ''));
      poner('tipo_vivienda', String(p.tipo_vivienda || ''));
      poner('apto', String(p.apto || ''));
      poner('quien_recibe', String(p.quien_recibe || ''));
      poner('cita_para', para);
      poner('fecha_agendada', fechaTxt);
      var g2 = function (c) { return ix[c] === undefined ? '' : d[fila][ix[c]]; };
      var dirN = String(p.nueva_dir || '').trim(), ciuN = String(p.nueva_ciudad || '').trim(), zipN = String(p.nueva_zip || '').trim();
      if (dirN) {                                   // se mudó: la dirección nueva queda en la hoja y en la cita
        poner('direccion', dirN); poner('ciudad', ciuN); poner('zip', zipN);
      }
      try {
        var idCita = eventoCita_({
          id: String(p.id), nombre: (g2('nombre') + ' ' + g2('apellido')).trim(),
          direccion: dirN || g2('direccion'), ciudad: dirN ? ciuN : g2('ciudad'), zip: dirN ? zipN : g2('zip'),
          tel: telE164_(g2('telefono')), otros: g2('otros_telefonos'), cuenta: g2('cuenta'),
          vivienda: String(p.tipo_vivienda || ''), apto: String(p.apto || ''), recibe: String(p.quien_recibe || ''),
          compro: g2('todo_lo_que_compro'), porque: g2('por_que_la_llamas'), ref: g2('referida_de'),
          ultVisita: g2('ultima_visita'), durable: g2('dato_durable'), historial: notas
        }, para, p.fecha_cita, String(p.hora_cita || ''), g2('evento_cita'));
        poner('evento_cita', idCita);
        avisoCita = 'ok_' + para;
      } catch (e) {
        avisoCita = 'error_cita: ' + e.message;
      }
    }

    // Volver a llamar: fecha + hora en la hoja y evento en el calendario aparte.
    var nombre = (d[fila][ix.nombre] + ' ' + d[fila][ix.apellido]).trim();
    var eventoViejo = d[fila][ix.evento_volver] || '';
    var avisoCal = '';
    if ((res === 'seguimiento' || res === 'cancelo') && p.volver_el) {
      poner('volver_el', aUS_(p.volver_el));
      poner('hora_volver', String(p.hora_volver || ''));
      try {
        var idEv = eventoVolver_({
          id: String(p.id), nombre: nombre, tel: telE164_(d[fila][ix.telefono]),
          ciudad: d[fila][ix.ciudad], zip: d[fila][ix.zip],
          direccion: d[fila][ix.direccion], apto: ix.apto === undefined ? '' : d[fila][ix.apto],
          citaPrev: (res === 'cancelo' && ix.cita_para !== undefined && d[fila][ix.cita_para]) ?
            (d[fila][ix.cita_para] + ' ' + d[fila][ix.fecha_cita] + ' ' + d[fila][ix.hora_cita]).trim() : '',
          frase: String(p.frase || '').trim() || d[fila][ix.frase_proxima_vez] || '',
          nota: notaNueva
        }, p.volver_el, String(p.hora_volver || ''), eventoViejo);
        poner('evento_volver', idEv);
        avisoCal = props_().getProperty(PROP_CORREO) ? 'en_calendario' : 'sin_correo';
      } catch (e) {
        avisoCal = 'error_calendario: ' + e.message;
      }
    } else if (eventoViejo && CERRADOS.indexOf(res) >= 0) {
      borrarEvento_(eventoViejo);                      // agendó o ya no se llama: fuera el recordatorio
      poner('evento_volver', '');
      poner('volver_el', '');
      poner('hora_volver', '');
    }

    var notaLog = [String(p.detalle || '').trim(), p.texto ? 'Le mandé texto' : '', notaNueva].filter(String).join(' · ');
    ss.getSheetByName(LOG).appendRow([ahoraTxt, String(p.id), nombre, telE164_(d[fila][ix.telefono]), etiqueta, notaLog,
      aUS_(p.volver_el) + (p.hora_volver ? ' ' + p.hora_volver : ''), aUS_(p.fecha_cita), String(p.hora_cita || ''),
      (p.cumple_mes ? p.cumple_mes + '/' + (p.cumple_dia || '') : ''), 'Yenny']);

    return { ok: true, resultado: res, cita: res === 'agendo', calendario: avisoCal, historial: notas,
      seguidos: seguidos, descansa: descansaHasta, citaCal: avisoCita };
  } catch (e) {
    return { error: e.message };
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
