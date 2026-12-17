# Análisis de alertas de OWASP ZAP

Escaneo inicial sobre el código original: **9 alertas** (1 alta, 3 medias, 2 bajas, 3 informativas).

## Tabla resumen

| # | Alerta | Riesgo | CWE | Decisión |
|---|--------|--------|-----|----------|
| 1 | Ruta Transversal (Path Traversal) | Alto | 22 | Falso positivo |
| 2 | CSP: Failure to Define Directive with No Fallback | Medio | 693 | Corregida |
| 3 | Cabecera CSP no configurada | Medio | 693 | Corregida |
| 4 | Falta de cabecera Anti-Clickjacking | Medio | 1021 | Corregida |
| 5 | Falta encabezado X-Content-Type-Options | Bajo | 693 | Corregida |
| 6 | Divulgación de Marcas de Tiempo Unix | Bajo | 497 | Falso positivo |
| 7 | Aplicación Web Moderna | Informativo | - | Sin acción |
| 8 | Divulgación de información: comentarios sospechosos | Informativo | 615 | Sin acción |
| 9 | User Agent Fuzzer | Informativo | - | Sin acción |

Clasificación: 2 falsos positivos, 4 corregidas, 3 informativas.

---

## Falsos positivos

### 1. Ruta Transversal (Alto, CWE 22)

- **Qué es:** ataque que usa `../` en un parámetro para salir de una carpeta y leer archivos del servidor.
- **Qué vio ZAP:** envió el número `1799887766` como teléfono. Es un teléfono válido de 10 dígitos, la API lo aceptó y ZAP lo interpretó como ataque exitoso.
- **Por qué es falso positivo:**
  - El código nunca usa ese dato para abrir archivos.
  - ZAP marcó la confianza como **baja**.
  - No había evidencia real.

### 6. Divulgación de Marcas de Tiempo Unix (Bajo, CWE 497)

- **Qué es:** una marca de tiempo Unix es una fecha escrita como segundos desde el 1 de enero de 1970.
- **Qué vio ZAP:** el número `1712345678`, que creyó una fecha del servidor.
- **Por qué es falso positivo:** ese número es la **cédula de un cliente**.

---

## Alertas corregidas

### 3. Cabecera CSP no configurada (Medio, CWE 693, 2 instancias)

La página principal no enviaba ninguna CSP, así que el navegador aceptaba scripts de cualquier origen.

### 2. CSP: Failure to Define Directive with No Fallback (Medio, CWE 693, sistémica)

Directivas como `frame-ancestors` y `form-action` no heredan el respaldo `default-src`: si no se escriben, quedan abiertas. La página 404 de Express enviaba una CSP incompleta.

**Corrección (alertas 2 y 3):** middleware que envía una CSP completa en todas las respuestas, y página 404 propia en lugar de la de Express.

### 4. Falta de cabecera Anti-Clickjacking (Medio, CWE 1021)

- **Riesgo:** otro sitio podría mostrar la aplicación en un marco invisible sobre un botón falso, y el usuario haría clic (por ejemplo, en Borrar) sin saberlo.
- **Corrección:** `X-Frame-Options: DENY` y la directiva `frame-ancestors 'none'`.

### 5. Falta encabezado X-Content-Type-Options (Bajo, CWE 693)

- **Riesgo:** sin la cabecera, el navegador puede adivinar el tipo MIME (MIME sniffing) y tratar un texto como script.
- **Corrección:** `X-Content-Type-Options: nosniff`.

---

## Alertas informativas (sin acción)

| Alerta | Explicación |
|--------|-------------|
| Aplicación Web Moderna | La página usa mucho JavaScript; ZAP sugiere usar el AJAX Spider, que ya se usó. |
| Comentarios sospechosos (CWE 615) | Un comentario en el código contiene la palabra `select`. Se revisó y no revela datos sensibles. |
| User Agent Fuzzer | ZAP se hizo pasar por distintos navegadores y celulares; la respuesta no cambió. |

---

## Alerta nueva en el escaneo posterior

### XSS persistente en respuesta JSON (Bajo, CWE 79)

- **Qué pasó:** ZAP guardó `<script>alert(1)</script>` en las observaciones de una orden y la API lo devolvió sin modificar.
- **No fue causada por las correcciones:** se probó en el código original y ocurría igual; en el primer escaneo ZAP no llegó a detectarlo.
- **Mitigaciones actuales:** la interfaz muestra ese campo como texto (no lo ejecuta) y la nueva CSP bloquea scripts dentro de la página.
- **Recomendación:** validar ese campo en la API (ver `correcciones.md`).
