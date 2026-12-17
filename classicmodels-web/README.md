# Pruebas de seguridad con OWASP ZAP

Pruebas de seguridad del **Sistema gestor de un taller automotriz** (Node.js + Express + Firebase).

OWASP ZAP (Zed Attack Proxy) es una herramienta gratuita de OWASP que simula a un atacante para encontrar fallas antes de que lo haga uno real.

## Metodología

Se escaneó primero el código original (**antes**), se corrigieron los hallazgos y se repitió el escaneo con la misma configuración (**después**).

| Paso | Descripción |
|------|-------------|
| 1. Proxy | ZAP actúa como intermediario. Se enviaron por él las peticiones de la colección de Postman, para que conociera también los `POST`, `PUT` y `DELETE` de la API. |
| 2. Modo de prueba | El servidor corrió en modo de prueba: **lee Firebase pero no escribe en él** (los cambios quedan solo en memoria). Así no se dañan los datos reales. |
| 3. Spider tradicional | Sigue los enlaces del HTML. Encontró **24 URLs**. |
| 4. AJAX Spider | Abre un navegador real (Firefox headless) y ejecuta el JavaScript. Encontró **14 páginas**, entre ellas el inicio de sesión. |
| 5. Escaneo activo | Más de **9.000 ataques** (inyecciones SQL, scripts, rutas falsas). No se encontraron inyecciones. |

## Resultados resumidos

| Riesgo | Antes | Después |
|--------|:-----:|:-------:|
| Alto (falso positivo) | 1 | 1 |
| Medio | 3 | 0 |
| Bajo | 2 | 2 |
| Informativo | 3 | 3 |
| **Total** | **9** | **6** |

- Se eliminaron **todas** las alertas de riesgo medio.
- Las 6 alertas restantes: 2 falsos positivos, 3 informativas y 1 XSS persistente de riesgo bajo (ya existía en el código original; en el primer escaneo ZAP no llegó a detectarlo).

## Archivos

- [`alertas.md`](./alertas.md): análisis de cada alerta (qué significa, decisión, corrección).
- [`correcciones.md`](./correcciones.md): correcciones aplicadas, verificación y recomendaciones.
- [`resultados.json`](./resultados.json): datos estructurados del antes y el después.

## Glosario rápido

| Término | Significado |
|---------|-------------|
| CSP | Content Security Policy: cabecera que indica desde dónde se pueden cargar scripts y estilos. |
| CWE | Common Weakness Enumeration: catálogo mundial de tipos de debilidades, cada uno con número. |
| Falso positivo | Alerta de un problema que no existe. |
| Proxy | Intermediario por el que pasa todo el tráfico. |
| Spider | Recorre la aplicación siguiendo enlaces para mapear sus páginas. |
| Escaneo activo | ZAP envía ataques reales contra la aplicación. |
