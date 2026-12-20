# MorDesigForm

Aplicación web gratuita y de código abierto para **diseño de experimentos de mezclas**: centroide simplex, reticular simplex y vértices extremos; curva FDS; ANOVA de Scheffé con eliminación hacia atrás; Box-Cox; trazas de Cox; optimización multiobjetivo de Derringer-Suich; informes PDF y Excel. Interfaz en español e inglés.

Todo el cálculo ocurre en el navegador del usuario: no hay servidor ni base de datos.

**Usar la aplicación:** https://mordesigform.juliocesarperezarango2.workers.dev

**Código fuente:** https://github.com/Reykor1998/mordesigform

## Estructura

```
public/            ← lo que se publica (carpeta de salida en Cloudflare)
  index.html       página
  js/motor.js      núcleo estadístico (sin dependencias de la página)
  js/i18n.js       idioma español / inglés
  js/app.js        interfaz, gráficos, proyectos, Excel y PDF
  assets/          estilos (Tailwind precompilado) e íconos
  _headers         cabeceras de seguridad para Cloudflare
  robots.txt, sitemap.xml, manifest.webmanifest
tests/prueba-motor.js   prueba automática del motor (34 comprobaciones contra numpy/scipy)
```

## Probar el motor

```
npm test
```

## Publicar

Cloudflare → Workers & Pages → crear aplicación → Pages → conectar este repositorio.
Configuración de compilación: *Framework preset* **None**, comando de compilación **vacío**, directorio de salida **public**.

## Citar

Ver `CITATION.cff` (GitHub muestra el botón «Cite this repository»). Licencia MIT.
