# Auditoría UX/UI — SolarScan MX

Basado en la inspección visual (puertos 3055), los estándares de diseño y el análisis del código Next.js 15 + Tailwind CSS + shadcn.

## 1. `/` HOME (Map-first)
**Diagnóstico:**
La vista principal actual falla en entregar la experiencia inmersiva "map-first" deseada. Los textos principales (H1) se pierden sobre el mapa satelital por la falta de un *scrim* (gradiente protector). El grid de dos columnas (`lg:grid-cols-[minmax(0,440px)_1fr]`) recarga la vista, "estrangulando" el mapa. El panel derecho (placeholder con borde dashed) añade ruido innecesario, rompiendo la inmersión del mapa. 

**Mejoras Accionables:**
- **Layout Full-Canvas & Paneles Flotantes:** Romper el grid CSS. El mapa (`<LocationMap>`) debe abarcar el 100% real del viewport. Mover el `EstimatorForm` a un side-panel flotante anclado a la izquierda, emulando *AgroRentable*: `<div className="absolute top-24 left-4 z-30 w-full max-w-[400px] max-h-[calc(100vh-8rem)] overflow-y-auto rounded-2xl shadow-2xl bg-background/95 backdrop-blur-md border border-border">`.
- **Scrim de Legibilidad (Hero):** Insertar un gradiente protector detrás de la navegación superior y del Hero text: `<div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-background/95 via-background/60 to-transparent z-10" />`.
- **Selector de Capas Custom:** En `LocationMap`, setear `zoomControl={false}` nativo y crear un `<BaseLayerSelector>` flotante (ej. en `bottom-6 left-4` o `top-24 right-4`) usando `<div className="bg-background/95 backdrop-blur-sm rounded-xl p-1 shadow-lg ring-1 ring-border/50">`. Controlar el estado activo con `ring-2 ring-primary-500`.
- **Limpieza de UI:** Eliminar el placeholder derecho punteado. Dejar el lienzo del mapa completamente libre hasta que exista un resultado que valga la pena mostrar. Asegurar botones de acción vibrantes (`bg-primary text-primary-foreground`, escala amber).

**Prioridad:** P0

---

## 2. `/evaluacion`
**Diagnóstico:**
Es una vista robusta y monocromática, pero la densidad técnica (waterfall, P50/90/95) produce fatiga visual. Requiere mejor jerarquización espacial para guiar al usuario directo al retorno de inversión antes de los detalles finos.

**Mejoras Accionables:**
- **Scorecards Principales:** Levantar las métricas clave (Producción P50, Ahorro Estimado) por encima del waterfall utilizando tipografía contundente en cards de shadcn: `<div className="text-4xl font-bold tracking-tight font-[family-name:var(--font-heading)]">`.
- **Agrupación y Respiro:** Envolver las diferentes secciones analíticas en `<Card>` (con `rounded-xl border border-border bg-card/40 shadow-sm p-6 lg:p-8`). Aplicar más *whitespace* vertical (`gap-8` o `space-y-12`).
- **Acentos Positivos:** Utilizar el verde institucional de `/api` para marcar valores positivos o metodologías aprobadas (ej. `bg-emerald-500/10 text-emerald-800 dark:text-emerald-300`).

**Prioridad:** P1

---

## 3. `/comparar`
**Diagnóstico:**
Presenta fallas en los micro-copys (flechas redundantes) e inconsistencia en los call-to-actions, saturando la pantalla superior. El estado vacío (empty state) carece de dirección visual.

**Mejoras Accionables:**
- **Remover Glifos Duplicados:** En el link superior, eliminar el "←" en texto y utilizar exclusivamente el ícono: `<Button variant="ghost"><ArrowLeft className="mr-2 size-4" /> Volver a Mis cálculos</Button>`.
- **Consolidar CTAs:** Si hay cálculos, remover el botón flotante que repite "Volver"; mantener uno solo en el header.
- **Empty State Ilustrado:** Convertir el contenedor vacío en una caja inmersiva: `<div className="flex min-h-[400px] flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 bg-muted/20 p-12 text-center">`. Incluir un icono prominente (`<GitCompare className="size-16 text-muted-foreground/30 mb-4" />`), un título en `font-medium` y el CTA principal.

**Prioridad:** P1

---

## 4. `/mis-calculos`
**Diagnóstico:**
Vista que cumple bien su función, respetando identidad visual y lineamientos legales. Sin embargo, puede beneficiarse de micro-interacciones que den una sensación de aplicación nativa.

**Mejoras Accionables:**
- **Feedback Hover:** Añadir transiciones a las cards de resultados guardados: `<Card className="transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:border-primary/40 focus-within:ring-2 focus-within:ring-primary/50">`.
- **Animaciones Escaladas:** Usar Framer Motion para el listado, de forma que las cards carguen fluidamente: `initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ staggerChildren: 0.05 }}`.
- **Micro-estados:** Asegurarse que el toast o skeleton de "borrado" y "carga" tengan un estado de UI claro.

**Prioridad:** P2

---

## 5. `/api`
**Diagnóstico:**
Excelente uso de acentos visuales y estructuración monocroma. Se mantiene como la guía (*gold standard*) de legibilidad y espaciado para componentes técnicos dentro de todo el sistema.

**Mejoras Accionables:**
- **Uniformidad Monospace:** Asegurar que los snippets mantengan estricto `font-[family-name:var(--font-mono)]`. 
- **Estado de Copiado:** Para los botones de copiar, inyectar una sutil confirmación visual: transicionar temporalmente a un ícono de `<Check className="text-emerald-500" />` (durante 2 seg) tras el click.

**Prioridad:** P2
