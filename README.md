# POS Bazar - Sistema de Punto de Venta Móvil (PWA)

Un sistema de punto de venta (POS) móvil-first inspirado en Loyverse, diseñado específicamente para bazares, ferias y comercios donde múltiples personas cobran desde sus propios celulares de forma concurrente, con **costo de \$0.00**.

---

## Características Principales

* 📱 **PWA Móvil-First:** Se instala como aplicación nativa en iPhone y Android sin pagar suscripciones a Apple Developer ni Google Play.
* ⚡ **Offline-First:** Funciona sin interrupciones incluso si la red celular se cae en el bazar. Las ventas se guardan localmente y se sincronizan al recuperar conexión.
* ☁️ **Sincronización en Tiempo Real (\$0):** Conecta Firebase Firestore en su plan gratuito permanente (Spark) para que el celular de Iván, el de Mamá y el de Novia compartan el mismo inventario en vivo.
* 🏷️ **Identificación por Dispositivo:** Cada celular tiene su propio nombre configurable (ej. *"Celular Mamá"*) para registrar auditoría de cada cobro sin necesidad de pines que hagan perder tiempo al cliente.
* 🛒 **Terminal Ágil (Grid Táctil):**
  * Catálogo de productos con fotos/colores y stock en vivo.
  * Buscador instantáneo y **lector de código de barras / QR con la cámara del celular**.
  * Carrito táctil con control rápido de cantidades (+/-).
  * **Sistema de Descuentos:** Descuentos a nivel de producto o al subtotal de la orden (porcentaje `%` o monto fijo `\$`).
* 💵 **Calculadora de Efectivo y Cambio:**
  * Denominaciones rápidas de billetes (\$50, \$100, \$200, \$500, \$1,000) o monto exacto.
  * Cálculo instantáneo de cambio.
  * Soporte para Pagos con Transferencia (SPEI) y Tarjeta (Clip / Mercado Pago).
* 🧾 **Tickets Digitales:**
  * Envío automático por **WhatsApp** al cliente con el desglose de su compra.
  * Compatible con impresión directa / PDF.
* 📦 **Control de Inventario:**
  * Alertas de stock bajo y agotado.
  * Ajuste rápido de inventario (+ / -) directo desde el listado.
  * Gestión de categorías y colores.
* 💼 **Corte de Caja Diario (Turnos):**
  * Apertura con fondo inicial de cambio.
  * Registro de entradas y salidas de efectivo (ej. comida, estacionamiento).
  * Corte X / Z con cálculo de sobrantes/faltantes y desglose por método de pago.

---

## Cómo Ejecutar en Tu Computadora

1. Abre una terminal en esta carpeta.
2. Ejecuta el servidor de desarrollo:
   ```bash
   npm run dev
   ```
3. Abre en tu navegador la dirección que aparezca (por ejemplo `http://localhost:5173`).
4. Si quieres abrirlo desde tu celular en la misma red Wi-Fi, ejecuta:
   ```bash
   npx vite --host
   ```
   e ingresa la dirección IP local mostrada en tu celular (ej. `http://192.168.1.XX:5173`).

---

## Cómo Conectar Múltiples Celulares (Sincronización Gratuita con Firebase)

1. Ve a [Firebase Console](https://console.firebase.google.com/) con tu cuenta de Google.
2. Haz clic en **Crear un proyecto** (ej. `pos-bazar`).
3. Ve a **Compilación > Firestore Database** y haz clic en **Crear base de datos** (selecciona *Modo de prueba*).
4. Ve al engrane ⚙️ de **Configuración del proyecto > General**, desliza abajo y crea una **Aplicación Web** `</>`.
5. Copia el objeto `firebaseConfig` que te muestre.
6. Abre la aplicación en tu celular, ve a la pestaña **Ajustes**, pega la configuración en la sección de **Firebase** y presiona **Guardar y Sincronizar**.
7. ¡Repite el paso 6 en los celulares de tu mamá y novia y todos estarán conectados al mismo catálogo en tiempo real!

---

## Cómo Instalar como App en Celular (PWA)

* **En iPhone (Safari):**
  1. Abre el enlace de la app en Safari.
  2. Toca el botón **Compartir** (cuadrado con flecha hacia arriba).
  3. Desliza hacia abajo y selecciona **"Agregar a pantalla de inicio"**.
* **En Android (Chrome):**
  1. Abre el enlace de la app en Chrome.
  2. Toca los **tres puntos** de la esquina superior derecha.
  3. Selecciona **"Instalar aplicación"** o **"Agregar a la pantalla principal"**.

---

## Despliegue en Vercel (100% Gratis)

Para tener tu link público en internet permanente con SSL gratuito:

```bash
npx vercel
```
* Sigue las instrucciones en pantalla (selecciona cuenta Vercel y dale Enter a todo por defecto).
* En 30 segundos tendrás una URL tipo `https://pos-bazar.vercel.app` para que todos puedan entrar desde cualquier lugar.
