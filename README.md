# Fotos con precio

Webapp local para preparar fotos de artículos a la venta (grupos de WhatsApp):
elegir carpeta → identificar/agrupar artículos → poner precios → exportar fotos con el precio impreso.

## Ejecutar

```bash
node server.mjs                             # → http://localhost:5178
```

Sin dependencias (Node ≥ 18). El servidor solo escucha en 127.0.0.1.
También puedes abrir `index.html` directamente, pero entonces solo funcionan las opciones con API key.

## Identificación automática (Ajustes → "Identificar con")

| Opción | Requiere |
|---|---|
| Claude Code local (`claude -p`) | `claude` en el PATH con sesión iniciada; correr vía `server.mjs` |
| Codex local (`codex exec`) | `codex` en el PATH con sesión iniciada; correr vía `server.mjs` |
| Anthropic API key (`sk-ant-…`) | key; modelo por defecto `claude-opus-5-5` |
| OpenAI API key (`sk-…`) | key; modelo por defecto `gpt-5-mini` (editable) |

Las fotos se reducen a 1024 px antes de enviarse. Al pegar una key se elige el proveedor según su prefijo.
La key queda guardada en el localStorage de tu navegador.

## Uso

- Cada tarjeta es un artículo. El selector bajo cada miniatura mueve esa foto a otro artículo o a uno nuevo.
- **Mover el precio**: arrastra la etiqueta en la vista previa. La posición se guarda por foto (y para el collage)
  y se usa al exportar. "↺ Posición" vuelve a la posición por defecto de Ajustes.
- El precio se escribe en el campo "Precio". Si hay un precio sugerido por la IA, haz clic en "Sugerido…" para usarlo.
- Exportar: **ZIP**, **Guardar en carpeta** (Chrome/Edge; crea la subcarpeta `con-precio/`), o por artículo:
  *Copiar foto* (para pegar en WhatsApp Web), *Copiar texto*, *Descargar*, *Compartir*.
- **Collage**: los artículos con 2 o más fotos tienen una miniatura "🧩 Collage" que las combina en una sola imagen
  (1600 px, la grilla se elige para recortar lo menos posible) con precio y nombre. En Ajustes → "Al exportar" eliges
  collage + fotos, solo collage, o solo fotos.
- "Vendido" excluye el artículo de las exportaciones.
## Proyectos

- La pantalla inicial lista los proyectos guardados (uno por carpeta).
- Nombres, precios y agrupación se guardan solos en `localStorage`. Las fotos nunca se copian: se leen de la carpeta.
- **Chrome/Edge**: "Abrir" reabre la carpeta con un clic. El acceso a la carpeta queda en IndexedDB, y el
  navegador puede pedir confirmar el permiso. "Guardar en carpeta" escribe directo en `con-precio/` de esa carpeta.
- **Firefox/Safari**: "Abrir" pide elegir la carpeta otra vez y luego restaura todo.
- **Respaldo** descarga el proyecto como JSON, e **Importar respaldo** lo restaura (útil para cambiar de navegador o PC).
- Los proyectos se identifican por el nombre de la carpeta, y lo guardado pertenece a la dirección exacta
  (`http://localhost:5178`): si cambias el puerto, no verás los proyectos guardados con el puerto anterior.
