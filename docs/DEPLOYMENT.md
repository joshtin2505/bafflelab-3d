# Despliegue y verificación local

## Repositorio y Vercel

El repositorio es [joshtin2505/bafflelab-3d](https://github.com/joshtin2505/bafflelab-3d), con rama principal `main`. El proyecto de Vercel se llama `bafflelab-3d`, usa Vite y despliega automáticamente al recibir un push a `main`. La dirección de Vercel es [https://bafflelab-3d.vercel.app](https://bafflelab-3d.vercel.app).

## Dominio

En Cloudflare, para la zona `joshtin.tech`, el registro es:

```text
CNAME bafflelab.joshtin.tech -> 7e0fb70533a02492.vercel-dns-017.com
```

Está configurado como **DNS only**, sin proxy de Cloudflare; Vercel gestiona automáticamente SSL para el dominio. La aplicación se publica también en [https://bafflelab.joshtin.tech](https://bafflelab.joshtin.tech). Estos datos de infraestructura y la verificación HTTP 200 de ambas direcciones proceden de la información proporcionada para esta documentación; no son configuración contenida en este repositorio.

## Portafolio

La integración figura en el repositorio `joshtin2505/joshtin.dev`, publicado en [https://joshtin.tech](https://joshtin.tech). Los archivos indicados para esa integración son `public/mockups/bafflelab.jpg`, `src/lib/payload/queries.ts` y `src/mocks/cv.json`, relativos al repositorio del portafolio, no a este proyecto. Comprueba los cambios allí al mantener la ficha o su mockup.

## Verificación local

Con Node.js 22 y pnpm instalados:

```sh
pnpm install
pnpm dev
pnpm test
pnpm build
pnpm preview
```

`dev` inicia Vite; `test` ejecuta Vitest; `build` ejecuta `tsc -b` y después `vite build`; `preview` sirve la compilación generada. La vista previa requiere haber compilado primero.
