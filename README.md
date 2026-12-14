# Portafolio de José Zenteno

Sitio personal en [josezenteno.dev](https://josezenteno.dev), publicado con GitHub Pages. También está [en inglés](https://josezenteno.dev/en/).

Soy desarrollador backend en formación. Estudio Programación en la UTN FRGP, mi fuerte es C# con .NET y sigo practicando Java con Spring Boot. Busco mi primer trabajo como junior o trainee.

## Proyectos que muestra

| Proyecto | Qué es | Tecnologías |
| --- | --- | --- |
| [ZUNOX 3D](https://zunox3d.com.ar) ([código](https://github.com/TechIntoBios/Gestion-3D)) | Sistema de pedidos que usa un negocio de impresión 3D. Lo hicimos entre tres, como [TechIntoBios](https://github.com/TechIntoBios). | C#, .NET 10, ADO.NET, PostgreSQL, JWT, Docker |
| [Tienda Tecnológica 2.0](https://github.com/JoseZenteno269/Tienda_Tecnologica_2.0) | La tienda rehecha en Java, con alta, edición y baja de productos. | Java, Spring Boot, JDBC, MySQL |
| [Tienda Tecnológica](https://github.com/JoseZenteno269/Tienda_Tecnologica) | API REST en capas con catálogo, carrito, stock e historial de compras. | C#, ASP.NET Core, SQL Server |
| [Gestión Clínica](https://github.com/JoseZenteno269/PROYECTO-CLINICA) | Turnos médicos con roles de administrador y médico. Lo hicimos entre dos. | C#, ASP.NET Web Forms, SQL Server |
| [Gestión de Transporte](https://github.com/JoseZenteno269/SISTEMA-DE-GESTION-TRANSPORTE) | Sistema de consola para micros, choferes, viajes y pasajes. Mi primer proyecto de la carrera. | C++, archivos binarios |

## Cómo está hecho

HTML, CSS y JavaScript, sin framework ni paso de build.

- **Proyectos:** en computadora se abren como una carpeta animada. En celular, tablet y ventanas bajas pasan como las hojas de un libro.
- **Actividad:** el mapa muestra mis contribuciones públicas de GitHub, con datos del servicio de Jogruber.
- **Tecnologías:** las tarjetas tienen un efecto de vidrio hecho con WebGL.
- **Accesibilidad:** si el sistema pide menos movimiento, el sitio reduce las animaciones.

## Páginas

| Archivo | Qué tiene |
| --- | --- |
| [`index.html`](index.html) | Portafolio en español. |
| [`en/index.html`](en/index.html) | El mismo portafolio en inglés. Los cambios de contenido van en los dos archivos. |
| [`404.html`](404.html) | Página de error, con links al inicio en los dos idiomas. |

## Archivos del sitio

| Archivo o carpeta | Uso |
| --- | --- |
| `Css/marca.css`, `Css/tema.css` | Tipografía, navegación y paleta de colores. Los colores se cambian en `tema.css`. |
| `Css/portafolio.css`, `Css/botones.css` | Estilos de las secciones y de los botones. |
| `carpeta` y `libro` (`.css` y `.js`) | Sección de proyectos en computadora y en pantallas chicas. |
| `vidrio`, `profundidad`, `scramble` y `fondo-codigo` (`.css` y `.js`) | Tarjetas de vidrio, efecto 3D, texto que se descifra y fondo de código. |
| `JavaScript/nav.js` | Menú y sección activa. |
| `JavaScript/mapa-github.js` | Mapa de contribuciones. |
| `JavaScript/orbe.js` | Orbe animado de «Quién soy». |
| `Imagenes/web/` | Capturas en WebP. Cada proyecto tiene una `-pc` para la carpeta y una `-cel` para el libro. |
| `Archivos/`, `Certificados/` | CV en español e inglés, y certificados. |
| `iconos/`, `Fuentes/` | Íconos y fuente del logo. |

El desplazamiento suave usa [Lenis](https://github.com/darkroomengineering/lenis) y el orbe usa `thinking-orbs`. Los dos se cargan desde un CDN.

## Probalo en local

Abrí una terminal en la carpeta del proyecto y ejecutá este comando.

```bash
python -m http.server 5501
```

Entrá a [localhost:5501](http://localhost:5501). Live Server en VS Code también usa el puerto 5501.

## Contacto

- [LinkedIn de José Zenteno](https://www.linkedin.com/in/jose-zenteno-357813235/)
- [GitHub de JoseZenteno269](https://github.com/JoseZenteno269)
