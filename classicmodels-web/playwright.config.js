// Importación de utilidades principales de configuración y perfiles de dispositivos
//ALEJANDROROBALINO
const { defineConfig, devices } = require('@playwright/test');
//commits
module.exports = defineConfig({
    // Carpeta donde se alojan los archivos de pruebas funcionales
    testDir: './test',
    testMatch: /.*\.spec\.js/,

    // Tiempo máximo permitido para la ejecución de cada prueba (30 segundos)
    timeout: 30000,

    // Configuración global compartida por todos los proyectos/navegadores
    use: {
        // URL base de la aplicación local (permite usar rutas relativas como '/')
        baseURL: 'http://127.0.0.1:4000',
        // Guardar captura de pantalla automáticamente solo cuando ocurre un fallo
        screenshot: 'only-on-failure',
        // Conservar archivo de traza completa solo en pruebas fallidas para depuración
        trace: 'retain-on-failure'
    },

    // Reportes generados al finalizar la ejecución: lista en consola y reporte HTML
    reporter: [
        ['list'],
        ['html', { open: 'never' }]
    ],

    // Navegadores donde se ejecutará la misma suite de pruebas (multi-navegador)
    projects: [
        {
            name: 'chromium',
            use: {
                ...devices['Desktop Chrome']
            }
        },
        {
            name: 'firefox',
            use: {
                ...devices['Desktop Firefox']
            }
        }
    ],

    // Levantamiento automático del servidor HTTP antes de iniciar las pruebas
    webServer: {
        command: 'node server.js',
        url: 'http://127.0.0.1:4000',
        // Reutiliza el servidor si ya se encuentra en ejecución en el puerto 4000
        reuseExistingServer: true
    }
});
