# Guion E2E del formulario de registro

Recorridos manuales reproducibles. Complementan a `bun test`, que cubre la
validacion, la capa de datos y el endpoint, pero no el navegador.

## Preparacion

```bash
rm -f data/e2e.sqlite*
DATABASE_PATH=./data/e2e.sqlite IP_HASH_SALT=e2e bun server/index.ts &
bun run dev
```

Abrir `http://localhost:5173`. Al terminar: `rm -f data/e2e.sqlite*`.

## 1. Registro exitoso

1. Escribir un correo valido, un nombre completo y elegir una talla.
2. Marcar la casilla de consentimiento.
3. Pulsar **Registrarme**.

**Esperado:** aparece el panel «Listo, quedaste registrado» con el nombre, la
talla y el correo; el foco pasa al encabezado del panel;
`GET /api/health` sube el contador en uno.

## 2. Correo duplicado

1. Completar el recorrido 1.
2. Pulsar **Registrar a otra persona**.
3. Repetir el mismo correo cambiando mayusculas y agregando espacios
   (`  ANA@Example.COM  `), con nombre y talla validos, y aceptar.

**Esperado:** el campo de correo muestra «Este correo ya esta registrado», el
formulario conserva lo escrito, y el total de registros no cambia.

## 3. Validacion en cliente

1. Con el formulario vacio, pulsar **Registrarme**.

**Esperado:** los tres campos marcan error, el estado del formulario anuncia
«Revisa los datos marcados antes de enviar» y **no** sale ninguna peticion.

## 4. Consentimiento obligatorio

1. Completar los tres campos correctamente y **no** marcar la casilla.
2. Pulsar **Registrarme**.

**Esperado:** «Necesitamos tu confirmacion para guardar estos datos» junto a la
casilla; el formulario sigue visible y no se crea ningun registro.

## 5. Servidor caido

1. Detener el proceso de la API (`pkill -f server/index.ts`).
2. Completar el formulario y enviarlo.

**Esperado:** «No pudimos conectar con el servidor...» en el estado del
formulario; los datos escritos se conservan para reintentar.

## 6. Teclado y accesibilidad

1. Recorrer el formulario solo con Tab, sin tocar el raton.

**Esperado:** el orden es correo -> nombre -> grupo de tallas (una sola parada;
las flechas mueven dentro del grupo) -> enlace del aviso -> consentimiento ->
boton. El foco siempre es visible.

2. Ejecutar una auditoria Lighthouse de accesibilidad en modo claro y oscuro.

**Esperado:** 100 en ambos.

## Resultados de la ultima ejecucion — 2026-08-22

| Recorrido | Resultado |
| --------- | --------- |
| 1. Registro exitoso | OK — panel visible, foco en el encabezado, 1 registro en la base |
| 2. Correo duplicado | OK — error en el campo correo, sin fila nueva |
| 3. Validacion en cliente | OK — se detiene antes de la red |
| 4. Consentimiento obligatorio | OK — envio bloqueado |
| 5. Servidor caido | OK — error legible, datos conservados |
| 6. Teclado | OK — orden `email, fullName, size-XS, size-S, enlace, consent, submit`, contorno de foco de 2px |
| 6. Lighthouse accesibilidad | 100 en claro y 100 en oscuro |

Tambien verificado a 320px de ancho: sin scroll horizontal
(`scrollWidth === clientWidth === 320`) y objetivos tactiles de 46-48px.

## Notas

- El fallo de `robots.txt` que reporta Lighthouse en SEO es un artefacto del
  dev server de Vite, que devuelve `index.html` para rutas desconocidas. No
  aparece sirviendo `dist/` en produccion.
- El rate limit por defecto son 5 registros cada 10 minutos por IP. Al repetir
  los recorridos varias veces seguidas aparecera un 429: reiniciar el servidor
  reinicia el contador, porque vive en memoria.
