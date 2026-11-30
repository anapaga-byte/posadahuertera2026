# Posada Huertera 2026

Lista compartida de aportaciones para el sábado 5 de diciembre de 2026, de 15:30 a 20:00 h, aproximadamente en el km 15 de la carretera Conkal–Chicxulub Puerto. La lista se abre desde un enlace en el celular o la computadora.

## 1. Crear la base de datos en Supabase

1. Entra en [supabase.com/dashboard](https://supabase.com/dashboard) y crea una cuenta para ti como organizadora.
2. Pulsa **New project**. Ponle un nombre como **Posada Huertera 2026**, elige una región y guarda en un gestor de contraseñas la contraseña de base de datos que te solicita Supabase.
3. Cuando el proyecto esté listo, abre **SQL Editor → New query**. Abre el archivo [supabase/setup.sql](supabase/setup.sql) en GitHub, copia todo su contenido y pégalo en el editor. Pulsa **Run** una sola vez. Esto crea el catálogo de 17 artículos, los controles de acceso y la sincronización en tiempo real. La lista empieza sin aportaciones.
4. En **Connect** o **Project Settings → API Keys**, copia la **Project URL** (por ejemplo, `https://abc.supabase.co`) y la clave **Publishable key** (empieza con `sb_publishable_`). Si tu proyecto solo muestra las claves anteriores, puedes usar la clave pública **anon**. La contraseña de base de datos y la clave **service_role** o **secret** deben permanecer privadas.

## 2. Dar acceso a la organizadora

1. En **Authentication → Users**, pulsa **Add user → Create new user**.
2. Escribe tu correo y una contraseña exclusiva para la administración de esta página. Activa **Auto Confirm User** si aparece. Pulsa **Create user**.
3. En el listado de usuarios, copia el **UID** de esa cuenta. En **SQL Editor → New query**, pega estas líneas y sustituye `PEGA_AQUÍ_EL_UID` por el UID que copiaste. Conserva las comillas simples. Pulsa **Run**.

   ```sql
   insert into posada_private.organizers (user_id)
   values ('PEGA_AQUÍ_EL_UID')
   on conflict do nothing;
   ```

4. Puedes desactivar **Allow new users to sign up** desde la configuración de Authentication, ya que las cuentas de organización se crean desde el panel. Las personas invitadas entran directamente y solo escriben su nombre al aportar.

## 3. Publicar la página en Vercel

1. Confirma que estos archivos estén guardados en la rama `main` de tu repositorio en GitHub, incluidos `package-lock.json`, `vercel.json` y las carpetas `src`, `public` y `supabase`.
2. Entra en [vercel.com](https://vercel.com) y vincula tu cuenta de GitHub. Pulsa **Add New → Project**, busca `anapaga-byte/posadahuertera2026` y pulsa **Import**. El proyecto usa **Vite** y la carpeta raíz del repositorio.
3. En **Environment Variables** agrega estas dos entradas. Copia los valores del paso 1 y activa **Production**. Si quieres probar antes de compartir, activa también **Preview** con un proyecto Supabase de prueba.

   | Nombre en Vercel | Valor |
   | --- | --- |
   | `VITE_SUPABASE_URL` | **Project URL** de Supabase |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | **Publishable key** o clave pública **anon** |

4. Pulsa **Deploy**. Cuando termine, pulsa **Visit** para abrir el enlace HTTPS. Si Vercel te pide iniciar sesión al abrir el enlace, revisa **Settings → Deployment Protection** y elige que el dominio de producción sea accesible para invitados.
5. La fecha, el horario y la ubicación vienen de la invitación. Para cambiar alguno desde Vercel, agrega `VITE_EVENT_DATE`, `VITE_EVENT_TIME` o `VITE_EVENT_LOCATION` con el texto que quieras mostrar. Después de cualquier cambio de variables, vuelve a desplegar desde **Deployments → Redeploy** para que se incorporen al sitio.

## 4. Comprobar el enlace antes de compartirlo

1. Abre el enlace de producción en una ventana normal y otra de incógnito. En ambas deben aparecer los 17 artículos sin pedir que inicies sesión.
2. Preferentemente en un proyecto Supabase de prueba, elige **Ventiladores** en la primera ventana, escribe tu nombre, selecciona dos y confirma. En la otra ventana deben quedar dos pendientes y aparecer tu nombre en **Quién lleva qué**. Después de confirmar, la primera ventana abre **Mis aportaciones**.
3. En la primera ventana, recarga la página y abre **Mis aportaciones**. Comprueba que puedes editar la cantidad, copiar tu lista y abrir el enlace de WhatsApp. Cancela la aportación de prueba al terminar.
4. En el pie de página, abre **Organización** e inicia sesión con la cuenta que creaste. Desde allí puedes corregir cantidades, actualizar el nombre de una persona en todas sus aportaciones o cancelar una aportación escribiendo cantidad 0.
5. Comparte por WhatsApp el enlace de producción de Vercel cuando hayas comprobado que la lista está vacía y lista para recibir aportaciones reales.

Los nombres y las cantidades se muestran a quienes abran la página. Cada dispositivo recibe una clave aleatoria que le permite editar sus propias aportaciones. Si una persona cambia de navegador o borra los datos del sitio, puede pedir una corrección a la organizadora. Dos personas con el mismo nombre conservan listas independientes. Las frutas se reservan en seis turnos de diez frutas, con un turno por participante.

## Desarrollo local

1. Instala [Node.js 22](https://nodejs.org/) (versión 22.12 o posterior) o Node.js 24.
2. Desde la carpeta del proyecto, abre una terminal y ejecuta `npm ci`.
3. Para habilitar las aportaciones, copia `.env.example` con el nombre `.env.local` y completa la URL y la clave pública de tu proyecto Supabase de prueba. Con las variables vacías, la página muestra el catálogo en modo de solo lectura.
4. Ejecuta `npm run dev` y abre la dirección que muestra la terminal. Ejecuta `npm run build` para comprobar TypeScript y generar la versión de producción.
