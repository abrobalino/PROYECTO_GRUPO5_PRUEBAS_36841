// Importación de las utilidades de definición de pruebas y aserciones de Playwright
const { test, expect } = require('@playwright/test');

/**
 * Crea un estado inicial aislado en memoria para simular la API del taller.
 * Permite ejecutar todas las pruebas de forma determinista y sin modificar
 * los datos reales almacenados en Firestore.
 */
function crearEstadoInicial() {
    return {
        clientes: [
            {
                cedula: '1710034065',
                nombres: 'Carlos Perez',
                telefono: '0991112233',
                email: 'carlos@correo.com',
                direccion: 'Av. Amazonas 100'
            },
            {
                cedula: '1720045076',
                nombres: 'Ana Gomez',
                telefono: '0984445566',
                email: 'ana@correo.com',
                direccion: 'Av. Patria 200'
            }
        ],
        vehiculos: [
            {
                placa: 'PBA-1234',
                marca: 'Toyota',
                modelo: 'Corolla',
                anio: 2021,
                cedulaCliente: '1710034065',
                cliente: 'Carlos Perez'
            }
        ],
        servicios: [
            {
                codigo: 'SRV-001',
                nombre: 'Cambio de aceite',
                descripcion: 'Aceite sintetico 5W-30',
                precio: 45,
                duracion: 45
            },
            {
                codigo: 'SRV-002',
                nombre: 'Alineacion y balanceo',
                descripcion: 'Ajuste de direccion',
                precio: 30,
                duracion: 60
            }
        ],
        mecanicos: [
            {
                id: 1,
                nombres: 'Luis Torres',
                especialidad: 'Motor',
                usuario: 'ltorres',
                rol: 'MECANICO',
                activo: true
            },
            {
                id: 2,
                nombres: 'Maria Vega',
                especialidad: 'Electricidad',
                usuario: 'mvega',
                rol: 'ADMIN',
                activo: false
            }
        ],
        ordenes: [
            {
                numero: 101,
                fecha: '2026-09-10',
                placa: 'PBA-1234',
                vehiculo: 'Toyota Corolla',
                cedulaCliente: '1710034065',
                cliente: 'Carlos Perez',
                mecanicoId: 1,
                mecanico: 'Luis Torres',
                estado: 'PENDIENTE',
                observaciones: 'Revision general',
                detalle: [
                    { codigoServicio: 'SRV-001', nombre: 'Cambio de aceite', precio: 45, cantidad: 1 }
                ],
                total: 45
            },
            {
                numero: 102,
                fecha: '2026-09-12',
                placa: 'PBA-1234',
                vehiculo: 'Toyota Corolla',
                cedulaCliente: '1710034065',
                cliente: 'Carlos Perez',
                mecanicoId: 2,
                mecanico: 'Maria Vega',
                estado: 'EN PROCESO',
                observaciones: '',
                detalle: [
                    { codigoServicio: 'SRV-002', nombre: 'Alineacion y balanceo', precio: 30, cantidad: 2 }
                ],
                total: 60
            },
            {
                numero: 103,
                fecha: '2026-09-15',
                placa: 'PBA-1234',
                vehiculo: 'Toyota Corolla',
                cedulaCliente: '1710034065',
                cliente: 'Carlos Perez',
                mecanicoId: 1,
                mecanico: 'Luis Torres',
                estado: 'ENTREGADA',
                observaciones: 'Entregado conforme',
                detalle: [
                    { codigoServicio: 'SRV-001', nombre: 'Cambio de aceite', precio: 45, cantidad: 1 }
                ],
                total: 45
            }
        ]
    };
}

/**
 * Intercepta todas las peticiones a /api/** y responde con el estado en memoria.
 */
async function configurarApiMock(page, opciones = {}) {
    const estado = crearEstadoInicial();
    let siguienteServicio = 3;
    let siguienteMecanico = 3;
    let siguienteOrden = 104;

    await page.route('**/api/**', async (route) => {
        const req = route.request();
        const url = new URL(req.url());
        const ruta = url.pathname;
        const metodo = req.method();
        const cuerpo = req.postData() ? JSON.parse(req.postData()) : null;

        // Permite simular fallos de red o respuestas con ok: false en pruebas específicas
        if (opciones.abortarRuta && ruta.startsWith(opciones.abortarRuta)) {
            return route.abort();
        }
        if (opciones.forzarError && opciones.forzarError(ruta, metodo)) {
            return route.fulfill({
                status: 400,
                contentType: 'application/json',
                body: JSON.stringify({ ok: false, mensaje: 'Error simulado del servidor' })
            });
        }

        const responder = (data, status = 200) =>
            route.fulfill({
                status,
                contentType: 'application/json',
                body: JSON.stringify(data)
            });

        // --- AUTH ---
        if (ruta === '/api/auth/login' && metodo === 'POST') {
            if (!cuerpo?.usuario || !cuerpo?.password) {
                return responder({ ok: false, mensaje: 'Ingrese usuario y contrasena.' }, 400);
            }
            if (cuerpo.usuario === 'admin' && cuerpo.password === 'admin123') {
                return responder({
                    ok: true,
                    token: 'token-demo-valido.firma',
                    usuario: { id: 0, usuario: 'admin', nombres: 'Administrador', rol: 'ADMIN' }
                });
            }
            return responder({ ok: false, mensaje: 'Credenciales incorrectas.' }, 401);
        }
        if (ruta === '/api/auth/me' && metodo === 'GET') {
            const auth = req.headers()['authorization'] || '';
            if (auth === 'Bearer token-demo-valido.firma') {
                return responder({ ok: true, usuario: { id: 0, usuario: 'admin', rol: 'ADMIN' } });
            }
            return responder({ ok: false, mensaje: 'Sesion no valida o expirada.' }, 401);
        }
        if (ruta === '/api/auth/logout' && metodo === 'POST') {
            return responder({ ok: true, mensaje: 'Sesion cerrada correctamente.' });
        }

        // --- CLIENTES ---
        if (ruta === '/api/clientes' && metodo === 'GET') {
            const q = (url.searchParams.get('busqueda') || '').toLowerCase();
            const datos = q
                ? estado.clientes.filter(c => c.nombres.toLowerCase().includes(q) || c.cedula.includes(q))
                : estado.clientes;
            return responder({ ok: true, datos });
        }
        if (ruta === '/api/clientes' && metodo === 'POST') {
            if (!cuerpo.cedula || !cuerpo.nombres) {
                return responder({ ok: false, mensaje: 'Datos de cliente incompletos' }, 400);
            }
            estado.clientes.push(cuerpo);
            return responder({ ok: true, mensaje: 'Cliente creado correctamente', datos: cuerpo }, 201);
        }
        if (ruta.startsWith('/api/clientes/') && metodo === 'PUT') {
            const cedula = ruta.split('/').pop();
            const idx = estado.clientes.findIndex(c => c.cedula === cedula);
            if (idx === -1) return responder({ ok: false, mensaje: 'Cliente no encontrado' }, 404);
            estado.clientes[idx] = { ...estado.clientes[idx], ...cuerpo, cedula };
            return responder({ ok: true, mensaje: 'Cliente actualizado correctamente' });
        }
        if (ruta.startsWith('/api/clientes/') && metodo === 'DELETE') {
            const cedula = ruta.split('/').pop();
            estado.clientes = estado.clientes.filter(c => c.cedula !== cedula);
            return responder({ ok: true, mensaje: 'Cliente eliminado correctamente' });
        }

        // --- VEHICULOS ---
        if (ruta === '/api/vehiculos' && metodo === 'GET') {
            const q = (url.searchParams.get('busqueda') || '').toLowerCase();
            const datos = q
                ? estado.vehiculos.filter(v =>
                    v.placa.toLowerCase().includes(q) ||
                    v.marca.toLowerCase().includes(q) ||
                    v.modelo.toLowerCase().includes(q))
                : estado.vehiculos;
            return responder({ ok: true, datos });
        }
        if (ruta === '/api/vehiculos' && metodo === 'POST') {
            if (!cuerpo.placa || !cuerpo.cedulaCliente) {
                return responder({ ok: false, mensaje: 'Datos de vehiculo incompletos' }, 400);
            }
            const cli = estado.clientes.find(c => c.cedula === cuerpo.cedulaCliente);
            const nuevo = {
                ...cuerpo,
                anio: Number(cuerpo.anio),
                cliente: cli ? cli.nombres : ''
            };
            estado.vehiculos.push(nuevo);
            return responder({ ok: true, mensaje: 'Vehiculo creado correctamente', datos: nuevo }, 201);
        }
        if (ruta.startsWith('/api/vehiculos/') && metodo === 'PUT') {
            const placa = decodeURIComponent(ruta.split('/').pop());
            const idx = estado.vehiculos.findIndex(v => v.placa === placa);
            if (idx === -1) return responder({ ok: false, mensaje: 'Vehiculo no encontrado' }, 404);
            const cli = estado.clientes.find(c => c.cedula === cuerpo.cedulaCliente);
            estado.vehiculos[idx] = {
                ...estado.vehiculos[idx],
                ...cuerpo,
                placa,
                anio: Number(cuerpo.anio),
                cliente: cli ? cli.nombres : estado.vehiculos[idx].cliente
            };
            return responder({ ok: true, mensaje: 'Vehiculo actualizado correctamente' });
        }
        if (ruta.startsWith('/api/vehiculos/') && metodo === 'DELETE') {
            const placa = decodeURIComponent(ruta.split('/').pop());
            estado.vehiculos = estado.vehiculos.filter(v => v.placa !== placa);
            return responder({ ok: true, mensaje: 'Vehiculo eliminado correctamente' });
        }

        // --- SERVICIOS ---
        if (ruta === '/api/servicios' && metodo === 'GET') {
            const q = (url.searchParams.get('busqueda') || '').toLowerCase();
            const datos = q
                ? estado.servicios.filter(s =>
                    s.nombre.toLowerCase().includes(q) || s.codigo.toLowerCase().includes(q))
                : estado.servicios;
            return responder({ ok: true, datos });
        }
        if (ruta === '/api/servicios' && metodo === 'POST') {
            if (!cuerpo.nombre) {
                return responder({ ok: false, mensaje: 'El nombre del servicio es obligatorio' }, 400);
            }
            const codigo = 'SRV-00' + (siguienteServicio++);
            const nuevo = {
                codigo,
                nombre: cuerpo.nombre,
                descripcion: cuerpo.descripcion || '',
                precio: Number(cuerpo.precio),
                duracion: Number(cuerpo.duracion)
            };
            estado.servicios.push(nuevo);
            return responder({ ok: true, mensaje: 'Servicio creado correctamente', datos: nuevo }, 201);
        }
        if (ruta.startsWith('/api/servicios/') && metodo === 'PUT') {
            const codigo = ruta.split('/').pop();
            const idx = estado.servicios.findIndex(s => s.codigo === codigo);
            if (idx === -1) return responder({ ok: false, mensaje: 'Servicio no encontrado' }, 404);
            estado.servicios[idx] = {
                ...estado.servicios[idx],
                nombre: cuerpo.nombre,
                descripcion: cuerpo.descripcion || '',
                precio: Number(cuerpo.precio),
                duracion: Number(cuerpo.duracion)
            };
            return responder({ ok: true, mensaje: 'Servicio actualizado correctamente' });
        }
        if (ruta.startsWith('/api/servicios/') && metodo === 'DELETE') {
            const codigo = ruta.split('/').pop();
            estado.servicios = estado.servicios.filter(s => s.codigo !== codigo);
            return responder({ ok: true, mensaje: 'Servicio eliminado correctamente' });
        }

        // --- MECANICOS ---
        if (ruta === '/api/mecanicos' && metodo === 'GET') {
            const q = (url.searchParams.get('busqueda') || '').toLowerCase();
            const datos = q
                ? estado.mecanicos.filter(m =>
                    m.nombres.toLowerCase().includes(q) || m.especialidad.toLowerCase().includes(q))
                : estado.mecanicos;
            return responder({ ok: true, datos });
        }
        if (ruta === '/api/mecanicos' && metodo === 'POST') {
            if (!cuerpo.nombres || !cuerpo.usuario) {
                return responder({ ok: false, mensaje: 'Datos de mecanico incompletos' }, 400);
            }
            const nuevo = {
                id: siguienteMecanico++,
                nombres: cuerpo.nombres,
                especialidad: cuerpo.especialidad,
                usuario: cuerpo.usuario,
                rol: cuerpo.rol,
                activo: cuerpo.activo
            };
            estado.mecanicos.push(nuevo);
            return responder({ ok: true, mensaje: 'Mecanico creado correctamente', datos: nuevo }, 201);
        }
        if (ruta.startsWith('/api/mecanicos/') && metodo === 'PUT') {
            const id = Number(ruta.split('/').pop());
            const idx = estado.mecanicos.findIndex(m => m.id === id);
            if (idx === -1) return responder({ ok: false, mensaje: 'Mecanico no encontrado' }, 404);
            estado.mecanicos[idx] = { ...estado.mecanicos[idx], ...cuerpo, id };
            return responder({ ok: true, mensaje: 'Mecanico actualizado correctamente' });
        }
        if (ruta.startsWith('/api/mecanicos/') && metodo === 'DELETE') {
            const id = Number(ruta.split('/').pop());
            estado.mecanicos = estado.mecanicos.filter(m => m.id !== id);
            return responder({ ok: true, mensaje: 'Mecanico eliminado correctamente' });
        }

        // --- ORDENES ---
        if (ruta === '/api/ordenes' && metodo === 'GET') {
            const q = (url.searchParams.get('busqueda') || '').toLowerCase();
            const est = url.searchParams.get('estado') || '';
            let datos = estado.ordenes;
            if (est) datos = datos.filter(o => o.estado === est);
            if (q) {
                datos = datos.filter(o =>
                    String(o.numero).includes(q) ||
                    o.placa.toLowerCase().includes(q) ||
                    o.cliente.toLowerCase().includes(q) ||
                    o.mecanico.toLowerCase().includes(q));
            }
            return responder({ ok: true, datos });
        }
        if (ruta === '/api/ordenes' && metodo === 'POST') {
            if (!cuerpo.detalle || cuerpo.detalle.length === 0) {
                return responder({ ok: false, mensaje: 'Agregue al menos un servicio' }, 400);
            }
            const veh = estado.vehiculos.find(v => v.placa === cuerpo.placa);
            const mec = estado.mecanicos.find(m => m.id === cuerpo.mecanicoId);
            const detalle = cuerpo.detalle.map(d => {
                const srv = estado.servicios.find(s => s.codigo === d.codigoServicio);
                return { codigoServicio: srv.codigo, nombre: srv.nombre, precio: srv.precio, cantidad: d.cantidad };
            });
            const total = detalle.reduce((s, d) => s + d.precio * d.cantidad, 0);
            const nueva = {
                numero: siguienteOrden++,
                fecha: cuerpo.fecha,
                placa: cuerpo.placa,
                vehiculo: veh ? veh.marca + ' ' + veh.modelo : '',
                cedulaCliente: veh ? veh.cedulaCliente : '',
                cliente: veh ? veh.cliente : '',
                mecanicoId: cuerpo.mecanicoId,
                mecanico: mec ? mec.nombres : '',
                estado: cuerpo.estado,
                observaciones: cuerpo.observaciones || '',
                detalle,
                total
            };
            estado.ordenes.push(nueva);
            return responder({ ok: true, mensaje: 'Orden creada correctamente', datos: nueva }, 201);
        }
        if (ruta.startsWith('/api/ordenes/') && metodo === 'PUT') {
            const numero = Number(ruta.split('/').pop());
            const idx = estado.ordenes.findIndex(o => o.numero === numero);
            if (idx === -1) return responder({ ok: false, mensaje: 'Orden no encontrada' }, 404);
            const detalle = cuerpo.detalle.map(d => {
                const srv = estado.servicios.find(s => s.codigo === d.codigoServicio);
                return { codigoServicio: srv.codigo, nombre: srv.nombre, precio: srv.precio, cantidad: d.cantidad };
            });
            const total = detalle.reduce((s, d) => s + d.precio * d.cantidad, 0);
            estado.ordenes[idx] = {
                ...estado.ordenes[idx],
                fecha: cuerpo.fecha,
                estado: cuerpo.estado,
                observaciones: cuerpo.observaciones || '',
                detalle,
                total
            };
            return responder({ ok: true, mensaje: 'Orden actualizada correctamente' });
        }
        if (ruta.startsWith('/api/ordenes/') && metodo === 'DELETE') {
            const numero = Number(ruta.split('/').pop());
            estado.ordenes = estado.ordenes.filter(o => o.numero !== numero);
            return responder({ ok: true, mensaje: 'Orden eliminada correctamente' });
        }

        // --- CONSULTAS ---
        if (ruta === '/api/consultas/ordenes-cliente' && metodo === 'GET') {
            const cedula = url.searchParams.get('cedula') || '';
            const datos = (cedula
                ? estado.ordenes.filter(o => o.cedulaCliente === cedula)
                : estado.ordenes
            ).map(o => ({ numero: o.numero, fecha: o.fecha, cliente: o.cliente, estado: o.estado, total: o.total }));
            return responder({ ok: true, datos });
        }
        if (ruta === '/api/consultas/ordenes-fechas' && metodo === 'GET') {
            const desde = url.searchParams.get('desde') || '';
            const hasta = url.searchParams.get('hasta') || '';
            const datos = estado.ordenes
                .filter(o => o.fecha >= desde && o.fecha <= hasta)
                .map(o => ({ numero: o.numero, fecha: o.fecha, placa: o.placa, estado: o.estado, total: o.total }));
            return responder({ ok: true, datos });
        }

        return responder({ ok: false, mensaje: 'Ruta no encontrada' }, 404);
    });
}

/**
 * Función auxiliar de autenticación.
 * Centraliza el inicio de sesión con credenciales válidas para evitar
 * duplicación de código en las pruebas posteriores.
 */
async function login(page) {
    await page.goto('/');
    await page.getByLabel('Usuario', { exact: true }).fill('admin');
    await page.getByLabel('Contrasena', { exact: true }).fill('admin123');
    await page.getByRole('button', { name: 'Iniciar sesion' }).click();
    await expect(page.getByRole('button', { name: 'Cerrar sesion' })).toBeVisible();
}

// Prueba 0: Validación del proceso de autenticación con token y cierre de sesión
test('debe validar el proceso de autenticacion y cierre de sesion - Robalino Alejandro', async ({ page }) => {
    await configurarApiMock(page);
    await page.goto('/');

    // Verificar estado inicial del login
    await expect(page.locator('#login-message')).toHaveText('');
    await expect(page.getByRole('button', { name: 'Cerrar sesion' })).not.toBeVisible();

    // Intentar con credenciales inválidas
    await page.getByLabel('Usuario', { exact: true }).fill('alejandro_invalido');
    await page.getByLabel('Contrasena', { exact: true }).fill('claveIncorrecta2026');
    await page.getByRole('button', { name: 'Iniciar sesion' }).click();
    await expect(page.locator('#login-message')).toHaveText('Credenciales incorrectas.');
    await expect(page.getByRole('button', { name: 'Cerrar sesion' })).not.toBeVisible();

    // Ingresar credenciales válidas y verificar acceso al panel
    await page.getByLabel('Usuario', { exact: true }).fill('admin');
    await page.getByLabel('Contrasena', { exact: true }).fill('admin123');
    await page.getByRole('button', { name: 'Iniciar sesion' }).click();
    await expect(page.getByRole('button', { name: 'Cerrar sesion' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Iniciar sesion' })).not.toBeVisible();

    // Recargar página y verificar persistencia de sesión por token
    await page.reload();
    await expect(page.getByRole('button', { name: 'Cerrar sesion' })).toBeVisible();

    // Cerrar sesión y confirmar regreso al formulario de login
    await page.getByRole('button', { name: 'Cerrar sesion' }).click();
    await expect(page.getByRole('heading', { name: 'Iniciar sesion' })).toBeVisible();
});

// Prueba 1: Carga inicial del panel principal y navegación entre todas las secciones
test('debe cargar el panel principal y navegar entre secciones - Robalino Alejandro', async ({ page }) => {
    await configurarApiMock(page);
    await login(page);

    // Verificar las 4 tarjetas de resumen en el panel principal
    await expect(page.locator('#tarjetas-resumen .tarjeta')).toHaveCount(4);
    await expect(page.locator('#tarjetas-resumen')).toContainText('Clientes');
    await expect(page.locator('#tarjetas-resumen')).toContainText('Ordenes abiertas');
    await expect(page.locator('#tarjetas-resumen')).toContainText('Facturado (entregadas)');

    // Verificar que la tabla de inicio muestre solo las 2 órdenes sin entregar
    await expect(page.locator('#tabla-inicio tbody tr')).toHaveCount(2);
    await expect(page.locator('#tabla-inicio')).toContainText('PENDIENTE');
    await expect(page.locator('#tabla-inicio')).toContainText('EN PROCESO');

    // Navegar por todas las secciones del menú superior
    for (const nombre of ['Ordenes', 'Clientes', 'Vehiculos', 'Servicios', 'Mecanicos', 'Consultas', 'Inicio']) {
        await page.getByRole('button', { name: nombre, exact: true }).click();
        await expect(page.getByRole('button', { name: nombre, exact: true })).toHaveClass(/activo/);
    }
});

// Prueba 2: CRUD completo, búsqueda y manejo de errores en Clientes
test('debe gestionar clientes con creacion, edicion, busqueda y eliminacion - Robalino Alejandro', async ({ page }) => {
    await configurarApiMock(page);
    await login(page);
    await page.getByRole('button', { name: 'Clientes', exact: true }).click();

    // Verificar listado inicial
    await expect(page.locator('#tabla-clientes tbody tr')).toHaveCount(2);

    // Probar búsqueda con resultados y sin resultados
    await page.getByLabel('Buscar clientes').fill('Carlos');
    await page.locator('#clientes').getByRole('button', { name: 'Buscar' }).click();
    await expect(page.locator('#tabla-clientes tbody tr')).toHaveCount(1);

    await page.getByLabel('Buscar clientes').fill('Inexistente');
    await page.locator('#clientes').getByRole('button', { name: 'Buscar' }).click();
    await expect(page.locator('#tabla-clientes')).toContainText('No se encontraron registros');

    // Limpiar búsqueda
    await page.getByLabel('Buscar clientes').fill('');
    await page.locator('#clientes').getByRole('button', { name: 'Buscar' }).click();

    // Abrir formulario y cancelar
    await page.getByRole('button', { name: 'Nuevo cliente' }).click();
    await expect(page.locator('#formulario-cliente')).toBeVisible();
    await page.locator('#formulario-cliente').getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.locator('#formulario-cliente')).toBeHidden();

    // Validar error al guardar cliente incompleto
    await page.getByRole('button', { name: 'Nuevo cliente' }).click();
    await page.locator('#formulario-cliente').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Datos de cliente incompletos');

    // Crear un nuevo cliente válido
    await page.getByLabel('Cedula *').fill('1730056087');
    await page.getByLabel('Nombres *').first().fill('Pedro Salazar');
    await page.getByLabel('Telefono *').fill('0997778899');
    await page.getByLabel('Email *').fill('pedro@correo.com');
    await page.getByLabel('Direccion *').fill('Av. Colon 300');
    await page.locator('#formulario-cliente').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Cliente creado correctamente');
    await expect(page.locator('#tabla-clientes tbody tr')).toHaveCount(3);

    // Editar el cliente recién creado (la cédula debe permanecer deshabilitada)
    const filaPedro = page.locator('#tabla-clientes tbody tr', { hasText: 'Pedro Salazar' });
    await filaPedro.getByRole('button', { name: 'Editar' }).click();
    await expect(page.getByLabel('Cedula *')).toBeDisabled();
    await page.getByLabel('Nombres *').first().fill('Pedro Salazar Editado');
    await page.locator('#formulario-cliente').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Cliente actualizado correctamente');
    await expect(page.locator('#tabla-clientes')).toContainText('Pedro Salazar Editado');

    // Cancelar eliminación y luego confirmar eliminación
    page.once('dialog', dialog => dialog.dismiss());
    await page.locator('#tabla-clientes tbody tr', { hasText: 'Pedro Salazar Editado' })
        .getByRole('button', { name: 'Borrar' }).click();
    await expect(page.locator('#tabla-clientes tbody tr')).toHaveCount(3);

    page.once('dialog', dialog => dialog.accept());
    await page.locator('#tabla-clientes tbody tr', { hasText: 'Pedro Salazar Editado' })
        .getByRole('button', { name: 'Borrar' }).click();
    await expect(page.locator('#aviso')).toContainText('Cliente eliminado correctamente');
    await expect(page.locator('#tabla-clientes tbody tr')).toHaveCount(2);
});

// Prueba 3: CRUD completo y búsqueda en Vehículos
test('debe gestionar vehiculos con creacion, edicion, busqueda y eliminacion - Robalino Alejandro', async ({ page }) => {
    await configurarApiMock(page);
    await login(page);
    await page.getByRole('button', { name: 'Vehiculos', exact: true }).click();

    await expect(page.locator('#tabla-vehiculos tbody tr')).toHaveCount(1);

    // Buscar vehículo
    await page.getByLabel('Buscar vehiculos').fill('Toyota');
    await page.locator('#vehiculos').getByRole('button', { name: 'Buscar' }).click();
    await expect(page.locator('#tabla-vehiculos tbody tr')).toHaveCount(1);
    await page.getByLabel('Buscar vehiculos').fill('');
    await page.locator('#vehiculos').getByRole('button', { name: 'Buscar' }).click();

    // Abrir y cancelar formulario
    await page.getByRole('button', { name: 'Nuevo vehiculo' }).click();
    await page.locator('#formulario-vehiculo').getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.locator('#formulario-vehiculo')).toBeHidden();

    // Validar error al guardar vacío
    await page.getByRole('button', { name: 'Nuevo vehiculo' }).click();
    await page.locator('#formulario-vehiculo').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Datos de vehiculo incompletos');

    // Crear vehículo nuevo
    await page.getByLabel('Placa *').fill('pbc-9876');
    await page.getByLabel('Marca *').fill('Hyundai');
    await page.getByLabel('Modelo *').fill('Accent');
    await page.getByLabel('Anio *').fill('2023');
    await page.getByLabel('Cliente dueno *').selectOption('1720045076');
    await page.locator('#formulario-vehiculo').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Vehiculo creado correctamente');
    await expect(page.locator('#tabla-vehiculos')).toContainText('PBC-9876');

    // Editar vehículo
    const filaVehiculo = page.locator('#tabla-vehiculos tbody tr', { hasText: 'PBC-9876' });
    await filaVehiculo.getByRole('button', { name: 'Editar' }).click();
    await expect(page.getByLabel('Placa *')).toBeDisabled();
    await page.getByLabel('Modelo *').fill('Elantra');
    await page.locator('#formulario-vehiculo').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Vehiculo actualizado correctamente');
    await expect(page.locator('#tabla-vehiculos')).toContainText('Elantra');

    // Eliminar vehículo
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#tabla-vehiculos tbody tr', { hasText: 'PBC-9876' })
        .getByRole('button', { name: 'Borrar' }).click();
    await expect(page.locator('#aviso')).toContainText('Vehiculo eliminado correctamente');
    await expect(page.locator('#tabla-vehiculos tbody tr')).toHaveCount(1);
});

// Prueba 4: CRUD completo y búsqueda en Servicios
test('debe gestionar servicios con creacion, edicion, busqueda y eliminacion - Robalino Alejandro', async ({ page }) => {
    await configurarApiMock(page);
    await login(page);
    await page.getByRole('button', { name: 'Servicios', exact: true }).click();

    await expect(page.locator('#tabla-servicios tbody tr')).toHaveCount(2);

    // Buscar servicio
    await page.getByLabel('Buscar servicios').fill('aceite');
    await page.locator('#servicios').getByRole('button', { name: 'Buscar' }).click();
    await expect(page.locator('#tabla-servicios tbody tr')).toHaveCount(1);
    await page.getByLabel('Buscar servicios').fill('');
    await page.locator('#servicios').getByRole('button', { name: 'Buscar' }).click();

    // Abrir y cancelar formulario
    await page.getByRole('button', { name: 'Nuevo servicio' }).click();
    await page.locator('#formulario-servicio').getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.locator('#formulario-servicio')).toBeHidden();

    // Error al guardar sin nombre
    await page.getByRole('button', { name: 'Nuevo servicio' }).click();
    await page.locator('#formulario-servicio').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('El nombre del servicio es obligatorio');

    // Crear servicio
    await page.getByLabel('Nombre *').fill('Cambio de frenos');
    await page.getByLabel('Precio ($) *').fill('80');
    await page.getByLabel('Duracion (minutos) *').fill('90');
    await page.getByLabel('Descripcion').fill('Pastillas delanteras');
    await page.locator('#formulario-servicio').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Servicio creado correctamente');
    await expect(page.locator('#tabla-servicios')).toContainText('Cambio de frenos');

    // Editar servicio
    await page.locator('#tabla-servicios tbody tr', { hasText: 'Cambio de frenos' })
        .getByRole('button', { name: 'Editar' }).click();
    await page.getByLabel('Precio ($) *').fill('85');
    await page.locator('#formulario-servicio').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Servicio actualizado correctamente');

    // Eliminar servicio
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#tabla-servicios tbody tr', { hasText: 'Cambio de frenos' })
        .getByRole('button', { name: 'Borrar' }).click();
    await expect(page.locator('#aviso')).toContainText('Servicio eliminado correctamente');
    await expect(page.locator('#tabla-servicios tbody tr')).toHaveCount(2);
});

// Prueba 5: CRUD completo y búsqueda en Mecánicos
test('debe gestionar mecanicos con creacion, edicion, busqueda y eliminacion - Robalino Alejandro', async ({ page }) => {
    await configurarApiMock(page);
    await login(page);
    await page.getByRole('button', { name: 'Mecanicos', exact: true }).click();

    await expect(page.locator('#tabla-mecanicos tbody tr')).toHaveCount(2);
    await expect(page.locator('#tabla-mecanicos')).toContainText('ACTIVO');
    await expect(page.locator('#tabla-mecanicos')).toContainText('INACTIVO');

    // Buscar mecánico
    await page.getByLabel('Buscar mecanicos').fill('Motor');
    await page.locator('#mecanicos').getByRole('button', { name: 'Buscar' }).click();
    await expect(page.locator('#tabla-mecanicos tbody tr')).toHaveCount(1);
    await page.getByLabel('Buscar mecanicos').fill('');
    await page.locator('#mecanicos').getByRole('button', { name: 'Buscar' }).click();

    // Abrir y cancelar formulario
    await page.getByRole('button', { name: 'Nuevo mecanico' }).click();
    await page.locator('#formulario-mecanico').getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.locator('#formulario-mecanico')).toBeHidden();

    // Error al guardar vacío
    await page.getByRole('button', { name: 'Nuevo mecanico' }).click();
    await page.locator('#formulario-mecanico').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Datos de mecanico incompletos');

    // Crear mecánico
    await page.locator('#mec-nombres').fill('Diego Morales');
    await page.getByLabel('Especialidad *').fill('Frenos');
    await page.getByLabel('Usuario *').fill('dmorales');
    await page.locator('#mec-password').fill('clave123');
    await page.getByLabel('Rol *').selectOption('ADMIN');
    await page.getByLabel('Activo').selectOption('true');
    await page.locator('#formulario-mecanico').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Mecanico creado correctamente');
    await expect(page.locator('#tabla-mecanicos')).toContainText('Diego Morales');

    // Editar mecánico
    await page.locator('#tabla-mecanicos tbody tr', { hasText: 'Diego Morales' })
        .getByRole('button', { name: 'Editar' }).click();
    await page.getByLabel('Especialidad *').fill('Suspension');
    await page.getByLabel('Activo').selectOption('false');
    await page.locator('#formulario-mecanico').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Mecanico actualizado correctamente');
    await expect(page.locator('#tabla-mecanicos')).toContainText('Suspension');

    // Eliminar mecánico
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#tabla-mecanicos tbody tr', { hasText: 'Diego Morales' })
        .getByRole('button', { name: 'Borrar' }).click();
    await expect(page.locator('#aviso')).toContainText('Mecanico eliminado correctamente');
    await expect(page.locator('#tabla-mecanicos tbody tr')).toHaveCount(2);
});

// Prueba 6: Órdenes de trabajo (filtros, detalle de servicios, validaciones, crear, editar y eliminar)
test('debe gestionar ordenes de trabajo con detalle de servicios y filtros - Robalino Alejandro', async ({ page }) => {
    await configurarApiMock(page);
    await login(page);
    await page.getByRole('button', { name: 'Ordenes', exact: true }).click();

    // Verificar listado inicial (incluye orden ENTREGADA marcada como Cerrada)
    await expect(page.locator('#tabla-ordenes tbody tr')).toHaveCount(3);
    await expect(page.locator('#tabla-ordenes')).toContainText('Cerrada');

    // Filtrar por estado y texto de búsqueda
    await page.getByLabel('Filtrar ordenes por estado').selectOption('PENDIENTE');
    await page.getByLabel('Buscar ordenes', { exact: true }).fill('PBA-1234');
    await page.locator('#ordenes').getByRole('button', { name: 'Buscar' }).click();
    await expect(page.locator('#tabla-ordenes tbody tr')).toHaveCount(1);

    // Restablecer filtros
    await page.getByLabel('Filtrar ordenes por estado').selectOption('');
    await page.getByLabel('Buscar ordenes', { exact: true }).fill('');
    await page.locator('#ordenes').getByRole('button', { name: 'Buscar' }).click();
    await expect(page.locator('#tabla-ordenes tbody tr')).toHaveCount(3);

    // Abrir formulario nueva orden y probar validaciones
    await page.getByRole('button', { name: 'Nueva orden' }).click();
    await page.locator('#formulario-orden').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Seleccione un cliente con vehiculo');

    // Seleccionar cliente sin vehículos y luego cliente con vehículo
    await page.getByLabel('Cliente *').selectOption('1720045076');
    await expect(page.getByLabel('Vehiculo *')).toContainText('El cliente no tiene vehiculos');

    await page.getByLabel('Cliente *').selectOption('1710034065');
    await expect(page.getByLabel('Vehiculo *')).toHaveValue('PBA-1234');

    // Validar cantidad inválida al agregar servicio
    await page.getByLabel('Cantidad del servicio').fill('0');
    await page.getByRole('button', { name: 'Agregar servicio' }).click();
    await expect(page.locator('#aviso')).toContainText('La cantidad debe ser un entero mayor a 0');

    // Agregar el mismo servicio dos veces para verificar acumulación de cantidad y luego quitarlo
    await page.getByLabel('Cantidad del servicio').fill('1');
    await page.getByRole('button', { name: 'Agregar servicio' }).click();
    await page.getByLabel('Cantidad del servicio').fill('2');
    await page.getByRole('button', { name: 'Agregar servicio' }).click();
    await expect(page.locator('#detalle-orden tbody tr')).toHaveCount(1);
    await expect(page.locator('#detalle-orden')).toContainText('3');

    await page.locator('#detalle-orden').getByRole('button', { name: 'Quitar' }).click();
    await expect(page.locator('#detalle-orden')).toContainText('No se encontraron registros');

    // Intentar guardar sin servicios (error del servidor)
    await page.locator('#formulario-orden').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Agregue al menos un servicio');

    // Agregar servicio válido y guardar la nueva orden
    await page.getByLabel('Cantidad del servicio').fill('1');
    await page.getByRole('button', { name: 'Agregar servicio' }).click();
    await page.getByLabel('Observaciones').fill('Orden creada en prueba E2E');
    await page.locator('#formulario-orden').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Orden creada correctamente');
    await expect(page.locator('#tabla-ordenes tbody tr')).toHaveCount(4);

    // Editar orden existente (incluye mecánico inactivo) y cambiar estado a TERMINADA
    const fila102 = page.locator('#tabla-ordenes tbody tr', { hasText: '102' });
    await fila102.getByRole('button', { name: 'Editar' }).click();
    await page.getByLabel('Estado *').selectOption('TERMINADA');
    await page.locator('#formulario-orden').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#aviso')).toContainText('Orden actualizada correctamente');

    // Cancelar formulario de orden
    await page.getByRole('button', { name: 'Nueva orden' }).click();
    await page.locator('#formulario-orden').getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.locator('#formulario-orden')).toBeHidden();

    // Eliminar orden creada (104)
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#tabla-ordenes tbody tr', { hasText: '104' })
        .getByRole('button', { name: 'Borrar' }).click();
    await expect(page.locator('#aviso')).toContainText('Orden eliminada correctamente');
    await expect(page.locator('#tabla-ordenes tbody tr')).toHaveCount(3);
});

// Prueba 7: Consultas parametrizadas y manejo de error de conexión en api.js
test('debe ejecutar consultas por cliente y fechas y manejar errores de red - Robalino Alejandro', async ({ page }) => {
    await configurarApiMock(page);
    await login(page);
    await page.getByRole('button', { name: 'Consultas', exact: true }).click();

    // Consultar todas las órdenes por cliente (cédula vacía)
    const paneles = page.locator('#consultas .panel');
    await paneles.nth(0).getByRole('button', { name: 'Consultar' }).click();
    await expect(page.locator('#tabla-consulta-cliente tbody tr')).toHaveCount(3);

    // Consultar por cédula específica
    await page.getByLabel('Buscar ordenes por cedula de cliente').fill('1710034065');
    await paneles.nth(0).getByRole('button', { name: 'Consultar' }).click();
    await expect(page.locator('#tabla-consulta-cliente tbody tr')).toHaveCount(3);

    // Validar error cuando faltan fechas
    await page.getByLabel('Desde').fill('');
    await paneles.nth(1).getByRole('button', { name: 'Consultar' }).click();
    await expect(page.locator('#aviso')).toContainText('Indique ambas fechas');

    // Consultar por rango de fechas válido
    await page.getByLabel('Desde').fill('2026-09-01');
    await page.getByLabel('Hasta').fill('2026-09-30');
    await paneles.nth(1).getByRole('button', { name: 'Consultar' }).click();
    await expect(page.locator('#tabla-consulta-fechas tbody tr')).toHaveCount(3);

    // Simular desconexión del servidor para validar el catch de API.pedir
    await page.route('**/api/consultas/ordenes-cliente**', route => route.abort());
    await paneles.nth(0).getByRole('button', { name: 'Consultar' }).click();
    await expect(page.locator('#aviso')).toContainText('No se pudo conectar con el servidor');
});

