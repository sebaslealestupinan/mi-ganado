# Mi Ganado (MVP)

App web instalable (PWA) para registrar vacas con 3 fotos, contarlas y registrar ventas con guía y recibo. Todo sobre Supabase, sin servidor propio.

## Puesta en marcha

1. **Supabase**: crea un proyecto en supabase.com.
2. **SQL Editor**: pega y ejecuta todo `schema.sql` (crea tablas, seguridad y buckets privados).
3. **Authentication > Providers > Email**: para pruebas rápidas puedes desactivar "Confirm email".
4. **Project Settings > API**: copia la *Project URL* y la *anon public key* en `config.js`.
5. **Probar en local** (los módulos JS no funcionan abriendo el archivo directo):
   ```
   npx serve .
   ```
   y abre la URL que muestre. Para probar la cámara en el celular necesitas HTTPS, así que lo más fácil es desplegar.
6. **Desplegar gratis**: sube la carpeta a Netlify (arrastrar y soltar), Vercel o GitHub Pages. Abre la URL en el celular y usa "Agregar a pantalla de inicio".

## Qué hace

- Registro con correo y contraseña; cada usuario solo ve sus datos (RLS).
- Agregar animal: nombre + 3 fotos (frente, izquierda, derecha), comprimidas a ~1280 px antes de subir.
- Contadores de activos y vendidos, búsqueda por nombre, ver fotos en grande.
- Vender: elegir uno o varios animales, adjuntar guía y recibo (foto o PDF), comprador, fecha y notas. Los animales pasan a "vendido".
- Historial de ventas con enlaces a la guía y el recibo.

## Estructura

- `schema.sql`: tablas `animals` y `sales`, políticas y buckets `animal-photos` y `sale-docs`.
- `index.html`, `app.js`, `config.js`: la interfaz y la lógica.
- `manifest.json`, `sw.js`: instalación como app y caché básico.

## Pendiente a futuro

Funcionamiento sin conexión con sincronización, peso y fecha de nacimiento, madre/cría, historial de cambios, reconocimiento por foto.
