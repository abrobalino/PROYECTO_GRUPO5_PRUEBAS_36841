# Correcciones de seguridad aplicadas

## Cambios realizados

| Cambio | Alertas que resuelve |
|--------|----------------------|
| Middleware de Express que envía una **CSP completa** en todas las respuestas | CSP no configurada; CSP: Failure to Define Directive with No Fallback |
| Página **404 propia** (reemplaza la de Express, que enviaba una CSP incompleta) | CSP: Failure to Define Directive with No Fallback |
| `X-Frame-Options: DENY` y `frame-ancestors 'none'` | Falta de cabecera Anti-Clickjacking |
| `X-Content-Type-Options: nosniff` | Falta encabezado X-Content-Type-Options |

> Un **middleware** es una función de Express que se ejecuta antes de cada respuesta.

### Ejemplo de referencia (ajusta al código real del proyecto)

```js
// Ejemplo ilustrativo: adapta las directivas a los recursos que carga tu aplicación
app.use((req, res, next) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; frame-ancestors 'none'; form-action 'self'"
  );
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
```

## Verificación

1. Se repitió el escaneo con la **misma configuración**: mismas peticiones de Postman, los dos spiders y más de 9.000 ataques.
2. En las capturas del escaneo posterior se ven las nuevas cabeceras: `Content-Security-Policy`, `X-Frame-Options: DENY` y `X-Content-Type-Options: nosniff`.
3. Resultado: de **9 a 6 alertas**; las de riesgo medio bajaron de **3 a 0**.
4. Las correcciones no rompieron nada:
   - Playwright: 16 ejecuciones aprobadas (8 pruebas × Chromium y Firefox).
   - Jest: 89 pruebas aprobadas en 8 suites.

## Alertas que permanecen

| Alerta | Riesgo | Motivo |
|--------|--------|--------|
| Ruta Transversal | Alto | Falso positivo (era un teléfono válido) |
| Divulgación de Marcas de Tiempo Unix | Bajo | Falso positivo (era una cédula) |
| XSS persistente en JSON | Bajo | Ya existía; pendiente de validación en la API |
| Aplicación Web Moderna | Informativo | Solo aviso |
| Comentarios sospechosos | Informativo | Solo aviso |
| User Agent Fuzzer | Informativo | Solo aviso |

## Recomendaciones pendientes

- [ ] Validar los datos en la API, por ejemplo rechazar etiquetas HTML en el campo de observaciones de las órdenes.
- [ ] Exigir el token en todas las rutas de la API.
