# Task Manager

<div align="center">

![Angular](https://img.shields.io/badge/Angular-21-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Playwright](https://img.shields.io/badge/Testing-Playwright-45ba4b?logo=playwright&logoColor=white)
![Status](https://img.shields.io/badge/Status-Active-success)

</div>

Aplicación web de gestión de tareas desarrollada con Angular, pensada para funcionar con un backend Java y PostgreSQL. Además del tablero Kanban y la administración de proyectos y usuarios, ahora incluye colaboración en tiempo real, chat con canales y mensajes directos, videollamadas WebRTC y notificaciones push.

## Descripción

Task Manager es una solución de gestión de proyectos y tareas orientada a equipos que necesitan:

- crear, organizar y priorizar tareas,
- asignar roles y permisos por usuario,
- gestionar flujos de trabajo con distintos niveles de acceso,
- colaborar desde chat, llamadas y mensajes con adjuntos,
- ejecutar la aplicación completa en entorno local con Docker.

## Características principales

- Interfaz moderna construida con Angular 21
- Gestión de autenticación y autorización, con inicio de sesión mediante Google
- Recuperación de contraseña mediante códigos de verificación
- Roles: `ADMIN`, `MANAGER`, `SCRUM`, `DEVELOPER`
- Chat por canales de proyecto y mensajes directos
- Adjuntos de chat: archivos, imágenes y audio
- Estados de entrega y lectura de mensajes
- Indicadores de presencia y de escritura en tiempo real
- Sonido, avisos visuales y notificaciones push del navegador
- Llamadas de voz y videollamadas WebRTC 1 a 1
- Temas claro, oscuro y azul, con preferencia configurable desde el perfil
- Perfiles de usuario con foto, cargo, biografía y zona horaria
- Planes de suscripción y control de límites por funcionalidades
- Administración de usuarios y gestión de proyectos
- Desarrollo local simplificado con Docker Compose
- Proxy de API configurado para entorno frontend/backend
- Diseño responsive para escritorio y dispositivos móviles
- Pruebas unitarias y E2E con Vitest y Playwright
- Configuración de variables de entorno segura

## Novedades recientes

### Octubre 2026

- Preparación de variables de entorno y configuración para despliegue en Vercel y Render.
- Integración de suscripciones, planes y páginas de recuperación de contraseña.
- Nuevo flujo de autenticación con Google.
- Corrección del manejo de cookies y cierre de sesión.
- Diseño responsive añadido a las vistas que todavía tenían problemas en móvil.
- Mejora continua del tablero Kanban y de la gestión de tareas.

### Noviembre 2026

- Lanzamiento del chat de canales y conversaciones directas.
- Soporte para enviar archivos, imágenes y audio.
- Burbujas de mensajes, agrupación visual por autor y ajuste de textos largos.
- Estados de mensaje enviado, recibido y visto.
- Indicadores de presencia, estado de conexión y actividad de escritura.
- Notificaciones push con estado activo, inactivo o bloqueado.
- Mejoras de accesibilidad y corrección del menú móvil.
- Selección de tema claro, oscuro y azul con una paleta inspirada en iOS.
- Corrección del arrastre y colocación de tareas en el tablero.

### Diciembre 2026

- Llamadas de voz y videollamadas WebRTC privadas dentro de mensajes directos.
- Configuración separada de permisos y acciones para llamadas y videollamadas.
- Señalización WebRTC por eventos de oferta, respuesta y candidatos ICE.
- Imagen de perfil utilizada como avatar de llamada cuando el usuario no comparte cámara.
- Recuperación de contraseña reforzada con flujo por código.
- Mejoras finales de presencia y experiencia visual del chat.

## Stack tecnológico

- Angular 21
- TypeScript
- RxJS
- Tailwind CSS
- WebRTC
- Service Workers / notificaciones push
- Vitest
- Playwright
- Docker / Docker Compose
- PostgreSQL 16
- Java 17 + Spring Boot (backend asociado)

## Requisitos previos

Antes de iniciar el proyecto asegúrate de tener instalado:

- Node.js 22+ (versiones soportadas en `engines.node`)
- npm 10.9+ (el proyecto fija `npm@10.9.2` en `packageManager`)
- Docker
- Docker Compose

## Inicio rápido

### Opción 1: Ejecutar con Docker Compose

```bash
docker-compose up --build -d
```

La aplicación quedará disponible en:

- Frontend: http://localhost:4300
- API: http://localhost:8082/api/health
- Base de datos PostgreSQL: localhost:5433

Para ver logs:

```bash
docker-compose logs -f
```

Para detener los servicios:

```bash
docker-compose down
```

### Opción 2: Desarrollo local sin Docker

```bash
npm ci
npm start
```

Esto arrancará la app frontend en modo de desarrollo y usará el proxy configurado para la API.

## Variables de entorno

El repositorio incluye un archivo `.env.example` como referencia. Cópialo a `.env` y configura valores seguros para tu entorno local:

```bash
cp .env.example .env
```

Variables recomendadas:

- `DB_PASSWORD`
- `JWT_SECRET`
- `STRIPE_PUBLISHABLE_KEY` (opcional para Stripe.js; solo clave pública `pk_test_...` o `pk_live_...`)
- `BILLING_SIMULATE` (opcional; solo `true`, `false` o vacío)
- `API_URL` (opcional; ruta base de la API, por defecto `/api`)

Los comandos `npm start`, `npm run build` y `npm test` generan temporalmente la configuración Angular a partir de `STRIPE_PUBLISHABLE_KEY`, `API_URL` y `BILLING_SIMULATE`, y la eliminan al terminar. Para Compose, define esas variables en `.env` antes de construir el frontend. Nunca uses aquí `STRIPE_SECRET_KEY` ni `STRIPE_WEBHOOK_SECRET`.

No compartas estos valores ni los subas a repositorios públicos.

### Despliegue en Vercel

`vercel.json` publica `dist/task-front/browser` y reescribe `/api/:path*` hacia el backend en Render. En Vercel **no definas `API_URL`** (o déjala vacía): el front usa `/api`, el rewrite enruta al backend y las cookies HttpOnly de autenticación se mantienen en el mismo origen.

Si defines `API_URL` con la URL completa del backend (por ejemplo `https://task-back-vosa.onrender.com/api`), las peticiones pasan a ser cross-site y las cookies `SameSite=Lax` no se envían, por lo que el login falla aunque las credenciales sean correctas.

`BILLING_SIMULATE` solo admite `true`, `false` o vacío; cualquier otro valor detiene el build con un mensaje explícito.

El proyecto fija `npm@10.9.2` en `packageManager` porque Vercel compila con Node 22 y npm 10. Al añadir o actualizar dependencias usa ese mismo npm:

```bash
npx -y npm@10.9.2 install
```

Un `package-lock.json` regenerado con npm 11 puede ser rechazado por `npm ci` en Vercel con errores del tipo `Missing: <paquete> from lock file`.

## Scripts disponibles

```bash
npm run start
npm run build
npm test -- --watch=false
npm run lint
npm run e2e
npm run e2e:smoke
```

## Estructura del proyecto

```text
.
├── .env.example
├── .gitignore
├── README.md
├── angular.json
├── compose.yaml
├── package.json
├── proxy.conf.json
├── proxy.docker.conf.json
├── proxy.e2e.conf.json
├── public/
├── scripts/
├── src/
├── tailwind.config.js
├── tsconfig.app.json
├── tsconfig.json
├── tsconfig.spec.json
└── e2e/
```

## Pruebas

Para ejecutar la suite de pruebas del frontend:

```bash
npm test -- --watch=false
```

Para pruebas de navegador con Playwright:

```bash
npx playwright install chromium
npm run e2e
```

## Seguridad

Este proyecto sigue buenas prácticas para evitar la exposición de secretos:

- no se deben commitear archivos `.env` ni credenciales reales,
- se usa `.env.example` como base segura de configuración,
- la documentación evita incluir contraseñas o tokens en el repositorio.

## Contribución

Las contribuciones son bienvenidas. Si deseas colaborar:

1. Haz fork del proyecto.
2. Crea una rama para tu cambio.
3. Realiza tus modificaciones.
4. Abre un pull request con una descripción clara.

## Contacto

Si necesitas ayuda o quieres colaborar en el proyecto, puedes contactar con el responsable del repositorio o abrir una issue en GitHub.

---

Hecho con Angular, TypeScript y Docker para desarrollo moderno y escalable.
