# SPEC — Producto Maestro (Prototipo)

> **Versión:** 1.0  
> **Fecha:** 2026-07-31  
> **Tipo:** Single Page Application (SPA) — Frontend Prototype  
> **Stack:** Vanilla JavaScript (ES Modules) + Bootstrap 5.3 + Node.js (servidor estático)

---

## 1. Propósito

El sistema **Producto Maestro** es un prototipo de gestión de catálogo de productos. Permite administrar entidades `ProductMaster` (productos agrupadores), sus `SKU`s (variantes físicas), una jerarquía de categorías y las opciones maestras de atributos.

El prototipo corre completamente en el navegador: persiste en `localStorage` y carga datos semilla desde archivos JSON estáticos. No requiere base de datos ni backend de negocio.

---

## 2. Arquitectura General

```
┌─────────────────────────────────────────────────────┐
│                  index.html + app.js                 │
│              (entry point / SPA router)              │
└──────────────────────┬──────────────────────────────┘
                       │ hash routing (#/screen/param)
         ┌─────────────▼──────────────┐
         │          api.js            │  ← única interfaz pública
         │  (data access + business)  │
         └──┬────────┬────────┬───────┘
            │        │        │
     ┌──────▼──┐  ┌──▼───┐  ┌▼────────┐
     │  repo   │  │derive│  │ filters │  domain/
     │  .js    │  │  .js │  │  .js    │
     └──┬──────┘  └──────┘  └─────────┘
        │
   localStorage
   + seed JSON
```

**Capas:**

| Capa | Archivo(s) | Responsabilidad |
|---|---|---|
| **Entry / Router** | `app.js` | Inicialización, routing por hash, renderizado de pantalla |
| **Layout** | `layout.js` | Shell visual compartido (sidebar, header, área de contenido) |
| **API** | `api.js` | Fachada única hacia datos y dominio. Las pantallas sólo llaman a `api.*` |
| **Repository** | `data/repository.js` | Abstracción de `localStorage`. Carga seed JSON, persiste cambios |
| **Domain** | `domain/derive.js`, `domain/filters.js`, `domain/rules.js` | Lógica de negocio pura, sin dependencia de UI |
| **Screens** | `screens/*.js` | Renderizado de cada vista (HTML + event listeners) |
| **Components** | `components.js` | Fragmentos HTML reutilizables (cards, badges, filtros) |
| **Seed Data** | `data/*.json` | Datos iniciales de ejemplo |
| **Servidor** | `server.js` | Servidor HTTP estático en Node.js (puerto 5500) |

---

## 3. Modelo de Datos

### 3.1 ProductMaster

Entidad central del sistema. Representa un producto agrupador que puede tener múltiples variantes (SKUs).

```json
{
  "id": "pm-001",                    // string — generado: "pm-{timestamp}"
  "name": "Vaso Bagazo Eco",         // string — requerido
  "description": "...",              // string — opcional
  "categoryId": "cat-2-001",         // string — referencia a Categoría
  "status": "published",             // enum: "draft" | "published" | "archived"
  "managedAttributes": {
    "material":    "Bagazo",         // requerido
    "sector":      "Alimentos y Bebidas", // requerido
    "application": "Bebidas",        // requerido
    "productType": "Vaso"            // requerido
  },
  "media": {
    "mainImageUrl":   "https://...", // requerido para publicar
    "thumbnailUrl":   "https://...",
    "mobileImageUrl": "https://...",
    "galleryUrls":    ["https://...", "..."]
  },
  "skuIds": ["sku-001", "sku-002"],  // array de IDs de SKUs asociados
  "derivedAttributes": {             // calculado — read-only
    "colors":     ["Negro", "Marrón"],
    "sizes":      ["500ml", "1L"],
    "capacities": ["500ml", "1L"]
  }
}
```

> `derivedAttributes` no se persiste: se recalcula en tiempo real desde los SKUs asociados en cada llamada a `api.getAllProducts()`, `api.getProductById()`, etc.

### 3.2 SKU

Variante física individualizable de un producto. Tiene atributos de identificación, dimensiones físicas y características de variante.

```json
{
  "id":   "sku-001",
  "code": "SKU-BAGAZO-NEGRO-500",    // código legible
  "attributes": {
    "color":    "Negro",
    "size":     "500ml",
    "capacity": "500ml",
    "length":   "10 cm",             // valor + unidad (ej: "30 cm", "12 in")
    "width":    "10 cm",
    "height":   "15 cm",
    "weight":   "80 g"
  }
}
```

**Regla de cardinalidad:** Un SKU sólo puede pertenecer a un único `ProductMaster`. La API rechaza la asignación si hay conflicto.

### 3.3 Categoría

Árbol de 3 niveles (0 → 1 → 2). Cada nodo tiene un padre referenciado por `parentIds`.

```json
{
  "id":           "cat-1-001",
  "code":         "bebidas-calientes",
  "label":        "Bebidas Calientes",
  "level":        1,                   // 0 | 1 | 2
  "parentIds":    ["cat-0-001"],
  "description":  "...",
  "longDescription": "...",
  "externalCode": "HOT001",
  "order":        1,
  "mainImageUrl": "https://...",
  "mobileImageUrl": "https://..."
}
```

### 3.4 CatalogOptions

Opciones maestras predefinidas para los atributos gestionados. Se cargan desde `catalog-options.json` y pueden editarse en la pantalla **Admin. de Atributos**.

| Clave | Descripción |
|---|---|
| `materials` | Materiales (Bagazo, Plástico, Metal, Vidrio, Variado) |
| `sectors` | Sectores de aplicación (Alimentos y Bebidas, Deportes...) |
| `applications` | Tipo de aplicación (Bebidas, Hidratación, Multi-propósito) |
| `productTypes` | Tipo de producto (Vaso, Botella, Set) |
| `shapes` | Formas geométricas (Cilindro, Cubo, Esfera...) |
| `dimensionUnits` | Unidades de dimensión (mm, cm, m, in, ft) |
| `weightUnits` | Unidades de peso (g, kg, mg, oz, lb) |

---

## 4. Reglas de Negocio

### 4.1 Creación de ProductMaster (`rules.validateBasic`)

| Campo | Regla |
|---|---|
| `name` | Obligatorio, no vacío |
| `managedAttributes` | Objeto presente |
| `managedAttributes.material` | Obligatorio |
| `managedAttributes.sector` | Obligatorio |
| `managedAttributes.application` | Obligatorio |
| `managedAttributes.productType` | Obligatorio |

### 4.2 Publicación de ProductMaster (`rules.validatePublishable`)

Además de los requisitos básicos:

| Regla | Descripción |
|---|---|
| Al menos 1 SKU | `skuIds.length >= 1` |
| SKUs deben existir | Todos los IDs referenciados existen en el repositorio |
| Imagen principal | `media.mainImageUrl` no vacía |

### 4.3 Cardinalidad SKU ↔ ProductMaster

Un SKU no puede estar asignado a más de un `ProductMaster` simultáneamente. La API (`ensureSkuCardinality`) valida esto antes de crear o actualizar un producto y lanza error con detalle de conflictos.

### 4.4 Estados del ProductMaster

```
draft ──► published ──► archived
  ▲              │
  └──────────────┘ (puede volver a draft)
```

| Estado | Descripción |
|---|---|
| `draft` | Borrador. No visible en catálogo público |
| `published` | Publicado. Visible en catálogo. Requiere pasar validación completa |
| `archived` | Archivado. No visible en catálogo |

> El campo `status` es editable sólo desde la pantalla **Admin** (actualmente el selector está deshabilitado en el formulario — pendiente habilitación).

### 4.5 Atributos Derivados (read-only)

Los atributos `colors`, `sizes` y `capacities` del `ProductMaster` son **calculados** en `derive.computeDerivedAttributes()`:

- Se extraen de los atributos `color`, `size`, `capacity` de cada SKU asociado.
- Se deduplican y ordenan alfabéticamente.
- El usuario no puede editarlos directamente.

---

## 5. Motor de Filtros

Implementado en `domain/filters.js`.

**Lógica:** `AND` entre dimensiones distintas, `OR` dentro de la misma dimensión.

```
Ejemplo:
  (material = Bagazo OR material = Plástico)
  AND
  (sector = Alimentos y Bebidas)
  AND
  (color = Negro OR color = Blanco)
```

| Dimensión | Tipo de atributo | Campo fuente |
|---|---|---|
| `material` | Gestionado | `managedAttributes.material` |
| `sector` | Gestionado | `managedAttributes.sector` |
| `application` | Gestionado | `managedAttributes.application` |
| `productType` | Gestionado | `managedAttributes.productType` |
| `color` | Derivado (array) | `derivedAttributes.colors` |
| `capacity` | Derivado (array) | `derivedAttributes.capacities` |
| `size` | Derivado (array) | `derivedAttributes.sizes` |

Los filtros de catálogo sólo aplican sobre productos con `status = "published"`.

---

## 6. Pantallas

### 6.1 Catálogo (`#/catalog`)

**Propósito:** Vista principal de consulta del catálogo público.

**Funcionalidades:**
- Grid de tarjetas de productos publicados.
- Sidebar de filtros por checkboxes (multi-selección por dimensión).
- Buscador por ID o nombre (coincidencia parcial, case-insensitive).
- Botón "Limpiar filtros".
- Contador de resultados.
- Acceso rápido a "Nuevo Producto".
- Click en tarjeta navega a `#/detail/:id`.

### 6.2 Detalle (`#/detail/:id`)

**Propósito:** Vista de detalle de un ProductMaster.

**Funcionalidades:**
- Imagen principal con galería de miniaturas clickeables.
- Ficha con atributos gestionados (Material, Sector, Aplicación, Tipo).
- Sección de variantes derivadas (colores, capacidades, tamaños) como badges.
- Botón "Editar" → navega a `#/admin/:id`.
- Botón "Volver al Catálogo".
- Si se accede sin ID, muestra lista de productos para seleccionar.

### 6.3 Administración de Producto (`#/admin/:id`)

**Propósito:** Editar un ProductMaster existente.

**Funcionalidades:**
- Formulario con: Nombre, ID (read-only), Descripción, Estado.
- Selectores jerárquicos de Categoría (3 niveles en cascada).
- Atributos gestionados (selects con opciones del catálogo).
- Lista de SKUs con checkboxes para asociar/desasociar.
- Preview de atributos derivados (actualización en tiempo real al cambiar SKUs).
- Botones: "Guardar cambios", "Cancelar".
- Alertas de éxito/error inline.

> Si se accede sin ID (`#/admin`), redirige a `#/catalog`.

### 6.4 Crear Producto (`#/create-product`)

**Propósito:** Crear un nuevo ProductMaster desde cero.

**Funcionalidades:**
- Formulario completo: Nombre, Descripción, Categoría jerárquica, Atributos gestionados, Media (URLs), SKUs.
- Preview de derivados en tiempo real.
- Dos modos de guardado:
  - **Borrador** (`status: draft`) — sin validación de publicación.
  - **Crear y Publicar** (`status: published`) — requiere validación completa.
- Botón "Limpiar formulario".

### 6.5 Administración de Atributos (`#/attributes`)

**Propósito:** Gestionar las opciones maestras de los atributos del catálogo.

**Funcionalidades:**
- Selector de tipo de atributo (Materiales, Sectores, Aplicaciones, Tipos de Productos, Formas, Unidades de Dimensión, Unidades de Peso).
- Tabla con opciones existentes (Código/Valor + Descripción/Etiqueta).
- CRUD de opciones: Agregar, Editar, Eliminar (con confirmación).
- Modal de edición/creación.

### 6.6 Administración de Categorías (`#/categories`)

**Propósito:** Gestionar el árbol de categorías.

**Funcionalidades:**
- Vista de exploración: grid de categorías raíz (nivel 0) con imagen.
- Buscador por código o descripción.
- Vista de detalle: información de la categoría + lista de hijos.
- Navegación jerárquica hacia subcategorías.
- CRUD completo: Crear categoría de cualquier nivel, Editar, Eliminar.
- Modal de creación/edición con campos: código, etiqueta, código externo, orden, descripción, descripción larga, imagen principal, imagen móvil.

### 6.7 Atributos de SKUs (`#/sku-attributes`)

**Propósito:** Administrar los atributos técnicos individuales de cada SKU.

**Funcionalidades:**
- Lista de SKUs con buscador por código.
- Filtros por atributo (largo, ancho, alto, peso, color, tamaño, capacidad).
- Editor de atributos al seleccionar un SKU:
  - **Dimensiones** (largo, ancho, alto, peso): campo valor + selector de unidad.
  - **Características** (color, tamaño, capacidad): selectores simples.
- Guardado directo con feedback de éxito/error.

---

## 7. Navegación (Hash Routing)

| Ruta | Pantalla |
|---|---|
| `#/` | Redirige a `#/catalog` |
| `#/catalog` | Catálogo |
| `#/detail/:id` | Detalle de producto |
| `#/admin/:id` | Editar producto |
| `#/create-product` | Crear producto |
| `#/attributes` | Admin. de atributos del catálogo |
| `#/categories` | Admin. de categorías |
| `#/sku-attributes` | Admin. de atributos de SKUs |

---

## 8. Persistencia

### Estrategia de inicialización

1. Se cargan siempre los JSON semilla (`skus.json`, `product-masters.json`, `catalog-options.json`).
2. Si existe estado en `localStorage` (clave `product-master-prototype:state`):
   - Se conservan los `products` y `skus` guardados por el usuario.
   - Se hace **merge** de `catalogOptions`: las opciones del JSON semilla sobreescriben las guardadas (para incorporar nuevos atributos sin perder datos del usuario).
3. Si no hay estado en `localStorage`, se inicializa desde los semilla y se persiste.

### Estructura del estado en localStorage

```json
{
  "version": "1.0",
  "skus": [...],
  "products": [...],
  "catalogOptions": { ... },
  "lastUpdated": "2026-07-31T..."
}
```

### Reset de datos

El botón **"🔄 Reset Seed"** en el header ejecuta `api.resetToSeed()`, borra el estado de `localStorage` y recarga la página, restaurando los datos de ejemplo originales.

---

## 9. Estructura de Archivos

```
/
├── index.html                 # Entry point HTML
├── server.js                  # Servidor estático Node.js (puerto 5500)
├── run-server.bat             # Script de arranque en Windows
└── frontend/
    ├── app.js                 # Router y orquestación de la SPA
    ├── api.js                 # Fachada de datos y negocio
    ├── layout.js              # Shell visual (sidebar, header)
    ├── components.js          # Fragmentos HTML reutilizables
    ├── data/
    │   ├── repository.js      # Abstracción de localStorage
    │   ├── catalog-options.json
    │   ├── product-masters.json
    │   └── skus.json
    ├── domain/
    │   ├── derive.js          # Cálculo de atributos derivados
    │   ├── filters.js         # Motor de filtros (AND/OR)
    │   └── rules.js           # Validaciones de negocio
    └── screens/
        ├── catalog.js
        ├── detail.js
        ├── admin.js
        ├── create-product.js
        ├── attributes.js
        ├── categories.js
        └── sku-attributes.js
```

---

## 10. Cómo ejecutar

```bash
# Requisito: Node.js instalado
node server.js
# o doble click en run-server.bat (Windows)
```

Abrir en el navegador: **http://localhost:5500**

---

## 11. Datos de Ejemplo (Seed)

### ProductMasters iniciales

| ID | Nombre | Material | Sector | Estado |
|---|---|---|---|---|
| pm-001 | Vaso Bagazo Eco | Bagazo | Alimentos y Bebidas | published |
| pm-002 | Vaso Plástico Reutilizable | Plástico | Alimentos y Bebidas | published |
| pm-003 | Botella Acero Inoxidable | Metal | Deportes y Recreación | published |
| pm-004 | Vaso Vidrio Transparente | Vidrio | Alimentos y Bebidas | published |

### SKUs de ejemplo

Los SKUs siguen el patrón de código: `SKU-{MATERIAL}-{COLOR}-{CAPACIDAD}`.  
Atributos disponibles en seed: color (Negro, Marrón, Blanco, Azul), capacidad (250ml, 500ml, 1L, 750ml).

---

## 12. Limitaciones del Prototipo

| Limitación | Descripción |
|---|---|
| Sin autenticación | No hay control de acceso ni roles de usuario |
| Sin backend real | Todo corre en el cliente; los datos no se comparten entre sesiones/dispositivos |
| IDs generados por timestamp | `pm-${Date.now()}` — no garantiza unicidad en inserciones muy rápidas |
| Imágenes placeholder | Las URLs de imágenes apuntan a `via.placeholder.com` |
| El selector `status` en Admin está deshabilitado | La transición de estados no está completamente implementada en UI |
| Sin paginación | El catálogo carga todos los productos en memoria |
| Atributos de SKU no completamente tipados | `color`, `size`, `capacity` en SKU usan listas de atributos del catálogo pero no están forzosamente vinculadas |

---

## 13. Glosario

| Término | Definición |
|---|---|
| **ProductMaster** | Entidad agrupadora de variantes. Tiene atributos gestionados y referencia SKUs |
| **SKU** | Stock Keeping Unit. Variante física de un producto con atributos únicos |
| **Atributos Gestionados** | Atributos editables por el administrador: material, sector, aplicación, tipo |
| **Atributos Derivados** | Calculados automáticamente desde los SKUs: colores, tamaños, capacidades |
| **CatalogOptions** | Listas maestras de valores permitidos para los atributos gestionados |
| **Cardinalidad SKU** | Restricción: un SKU pertenece a exactamente un ProductMaster |
| **Seed Data** | Datos de ejemplo cargados desde JSON para inicializar el prototipo |
| **Draft** | Estado borrador de un ProductMaster (no visible en catálogo) |
| **Published** | Estado publicado (visible en catálogo, cumple validación completa) |
