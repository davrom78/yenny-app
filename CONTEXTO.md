# CONTEXTO — App1000 (App de llamadas de Yenny)

DR Company California · creado el 12/09/2026. Se actualiza en cada chat, con entradas fechadas.

## Qué es
App de llamadas para Yenny (telemarketer). Le muestra una persona a la vez, con su guion. Ella marca por Easify (grupo App1000) y guarda qué pasó. Cuando agenda, la cita va al calendario.

## Piezas
| Pieza | Dónde |
|---|---|
| Pantalla (lo que ve Yenny) | GitHub Pages: https://davrom78.github.io/yenny-app/ (repo `davrom78/yenny-app`, `index.html`) |
| URL del servidor | `config.js` → `YENNY_API_URL` (…/exec) |
| Servidor | Apps Script pegado a la hoja. Copia en este repo: `servidor/Codigo.gs` |
| Hoja | "Yenny 1000 - piloto 20" — https://docs.google.com/spreadsheets/d/1oP30i80m24iHZma-ub1XjSzf9L9--7yoCaZuH3B5lew/edit |
| Pestañas | `Piloto` (una fila por persona) · `Llamadas` (registro de cada llamada, nunca se borra) |
| Calendarios | Citas → calendario principal de drcompanycalifornia. "Volver a llamar" → calendario aparte "Llamadas Yenny" |
| Link para Yenny | URL de la pantalla + `?k=clave` (en la hoja: menú App Yenny → Ver link para Yenny) |

`servidor/Yenny-v5-viejo.html` es la pantalla vieja de cuando el script la mostraba (v5). Ya no se usa; se guarda solo de respaldo.

## Columnas de Piloto
id, nombre, apellido, telefono, otros_telefonos, direccion, ciudad, zip, cuenta, prioridad, cliente_desde, referida_de, ultima_visita, por_que_la_llamas, todo_lo_que_compro, producto_gancho, lee_esto_tal_cual, si_no_pega, gancho_corto, no_lo_menciones, mejor_hora (U), intentos, ultima_llamada, resultado, volver_el, fecha_cita, hora_cita, tipo_vivienda, apto, quien_recibe, notas (AE), frase_proxima_vez, dato_durable, cumple_mes, cumple_dia, grupo_easify, hora_volver, evento_volver, seguidos_sin_contestar, descansa_hasta, cita_para, evento_cita, fecha_agendada, resultado_visita, fecha_visita, compro, total_venta.

- `notas` = historial, lo más nuevo arriba. Cada guardado deja una línea: `MM/DD/AAAA h:mm AM · Etiqueta · detalle · Cita para X MM/DD/AAAA HH:MM · nota`.
- `resultado_visita`, `fecha_visita`, `compro` y `total_venta` las escribe **App Referido** (`visitaApp1000_`), no este script.

## Reglas que ya están en el código
- Resultados que sacan de la cola: agendo, no_interesa, numero_malo, no_llamar.
- 5 "No contestó" seguidos → descansa 7 días.
- Citas: primero 4 por día para Amalia y después para David. Invitados: Amalia + Yenny, o dr.davidroman + Yenny.
- El apartamento no va en la ubicación del evento, solo en la descripción.
- Seguridad: sin la clave `k` no se lee ni se guarda nada. "Cambiar la clave del link" corta el acceso.

## Cómo publicar cambios del servidor
1. Abrir la hoja → Extensiones → Apps Script → pegar `servidor/Codigo.gs` completo → Guardar.
2. Implementar → Gestionar implementaciones → ✏️ → Versión: **Nueva versión** → Implementar. La URL /exec no cambia.
3. Probar: abrir la URL /exec, que debe responder con `"version": 7` (o la que toque).

## Historial
- **12/09/2026 — v7.** El aviso "Su última cita fue a las…" salía de `mejor_hora`, un texto fijo de visitas viejas. Ahora sale de la cita más reciente del historial (`horaUltimaCita_`) y muestra la hora y la fecha. Si no hay citas en el historial, queda `mejor_hora`. Antes, a mano: Carlos Tuchin (Y0196, fila 170) → 5:30 pm y Eulalia Anselmo (Y0141, fila 121) → 6:30 pm. Se guardó el código en el repo y se creó este CONTEXTO.
- Nota: config.js usa la URL que termina en …Be3ZJrZfcdYzekevQ/exec. Hay otra anotada que termina en …GbAAeJpg/exec; falta que David confirme cuál está activa.
