# Guía de Configuración, Ejecución y Pruebas — Taller Mecánico

## 1. Configuración de variables de entorno (`.env`)

Antes de ejecutar el proyecto, crea el archivo `classicmodels-web/.env` a partir de la plantilla `classicmodels-web/.env.example`:

```bash
cd classicmodels-web
cp .env.example .env
```

Edita `classicmodels-web/.env` con los siguientes valores:

```env
PORT=4000
ADMIN_PASSWORD=tu_clave_admin
MECANICO_PASSWORD=tu_clave_mecanico
# true para conectar a Google Cloud Firestore, false para modo desconectado
USE_FIREBASE=true
```

### Credenciales de Firebase (`serviceAccountKey.json`)
- Si `USE_FIREBASE=true`, coloca el archivo privado `serviceAccountKey.json` dentro de `classicmodels-web/`.
- Tanto `.env` como `*serviceAccountKey*.json` están excluidos en `.gitignore` para evitar filtrar credenciales en GitHub.
- Si solo deseas ejecutar las pruebas unitarias o E2E sin conexión a Firestore, puedes usar `USE_FIREBASE=false`.

---

## 2. Instalación y ejecución del proyecto

```bash
cd classicmodels-web
npm install
npm start
```

El servidor quedará disponible en `http://127.0.0.1:4000`.

---

## 3. Pruebas unitarias y cobertura (Jest)

Las pruebas unitarias se encuentran en `classicmodels-web/test/` y cubren más del **90%** del backend.

```bash
cd classicmodels-web

# Ejecutar solo las pruebas unitarias
npm test

# Ejecutar pruebas unitarias con reporte de cobertura
npm run test:coverage
```

### Cómo tomar capturas de la cobertura unitaria
1. Tras ejecutar `npm run test:coverage`, toma captura de la tabla resumen en la terminal.
2. Para el reporte visual detallado, abre en tu navegador el archivo:
   ```
   classicmodels-web/coverage/lcov-report/index.html
   ```

---

## 4. Pruebas E2E de frontend (Playwright)

Las pruebas funcionales del frontend están en `classicmodels-web/tests/frontend.spec.js` y se ejecutan en **Chromium** y **Firefox** según `playwright.config.js`.

```bash
cd classicmodels-web

# Ejecutar toda la suite E2E (Chromium y Firefox)
npm run test:e2e

# Ejecutar en modo visual (viendo el navegador)
node ./node_modules/@playwright/test/cli.js test --headed

# Ejecutar solo en Chromium
node ./node_modules/@playwright/test/cli.js test --project=chromium
```

### Cómo abrir el reporte HTML y tomar capturas de pantalla
1. **Reporte HTML de Playwright** (ideal para capturas de resultados y trazas):
   ```bash
   node ./node_modules/@playwright/test/cli.js show-report
   ```
   El reporte también se guarda en `classicmodels-web/playwright-report/index.html`.
2. **Capturas automáticas**:
   - Por configuración (`screenshot: 'only-on-failure'`), Playwright guarda capturas automáticamente en `classicmodels-web/test-results/` cuando una prueba falla.
   - Si deseas forzar capturas en todas las pruebas (incluso cuando pasan), puedes usar el modo `--headed` o `--ui`:
     ```bash
     node ./node_modules/@playwright/test/cli.js test --ui
     ```
   - En la vista `--ui` puedes recorrer cada paso de cada prueba con su captura en tiempo real.
