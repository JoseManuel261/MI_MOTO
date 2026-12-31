# Mi Moto

Aplicación personal para hacer seguimiento del crédito de la motocicleta y de sus gastos. La interfaz está en español y registra valores en pesos colombianos (COP).

## Requisitos

- Node.js 20.9 o posterior.
- Un proyecto Supabase.

## Preparar Supabase

1. Crea un proyecto en Supabase.
2. En **SQL Editor**, ejecuta el contenido de [`supabase/schema.sql`](./supabase/schema.sql).
3. En **Authentication → Providers → Email**, desactiva los registros públicos.
4. En **Authentication → Users**, agrega manualmente tu correo como usuario y define una contraseña segura.
5. En **Authentication → URL Configuration**, configura:
   - Site URL: `http://localhost:3000` durante el desarrollo.
   - Redirect URLs: `http://localhost:3000/reset-password` y el dominio de Vercel terminado en `/reset-password`.
6. Copia la URL del proyecto desde **Data API** y la clave **Publishable** desde **API Keys**.

La aplicación nunca necesita una clave **Secret** ni `service_role`. No las agregues a variables `NEXT_PUBLIC_*` ni al repositorio.

## Ejecutar localmente

```bash
npm install
cp .env.example .env.local
```

Completa `.env.local` con la URL y clave pública de tu proyecto Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=tu-clave-publishable
```

Luego ejecuta:

```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) e inicia sesión con el usuario que creaste en Supabase.

## Publicar en Vercel

1. Sube este proyecto a un repositorio privado.
2. Importa el repositorio en Vercel.
3. Añade `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en las variables de entorno de Vercel.
4. En Supabase, agrega el dominio de producción a **Authentication → URL Configuration → Redirect URLs**, con la ruta `/reset-password`.
5. Despliega y prueba el inicio de sesión y la recuperación de contraseña.

## Instalar en Android

La aplicación incluye un manifiesto web y sus iconos de instalación. Una vez desplegada en Vercel con HTTPS, ábrela en Chrome para Android, inicia sesión y selecciona **⋮ → Instalar aplicación** o **Añadir a pantalla de inicio**. El nombre y el icono de Mi Moto aparecerán como acceso independiente en el teléfono.

## Qué registra

- Crédito inicial de $13.000.000 COP a 36 meses.
- Plan de pagos confirmado: primer cobro de $43.615 COP el 5 de enero de 2027 (solo intereses), cuotas de $524.763 COP el día 5 y última cuota de $524.759 COP.
- Proyección total del crédito de $18.935.079 COP, incluidos $4.484.510 COP de intereses, $190.569 COP de seguro y $1.260.000 COP de aportes.
- Abonos con fecha y nota opcional.
- Próximo vencimiento según el plan y los pagos que registres. El saldo pendiente se actualiza manualmente con el valor que informe la entidad financiera.
- Elección entre V-Strom 160 ($13.500.000) y DR160X ($13.000.000).
- Gastos de gasolina, aceite, revisiones de garantía, mantenimiento, repuestos y otros, con fecha y kilometraje opcional.

El saldo pendiente se actualiza manualmente con el valor que informe la entidad financiera. No se calcula restando los abonos al crédito inicial, porque las cuotas pueden incluir intereses. Los gastos de papeles y trámites no se incluyen en los totales.

## Comprobaciones

```bash
npm run lint
npm run build
```
