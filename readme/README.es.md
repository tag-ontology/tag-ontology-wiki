<p align="center">
  <img src="../assets/icon.png" alt="TOW — Tag Ontology for Wiki" width="128" height="128">
</p>

<h1 align="center">TOW — Tag Ontology for Wiki</h1>

<p align="center">
  <a href="https://github.com/tag-ontology/tag-ontology-wiki/releases/latest"><img alt="TOW" src="https://img.shields.io/github/v/release/tag-ontology/tag-ontology-wiki?label=TOW&amp;color=D97757"></a>
  <a href="https://github.com/tag-ontology/tag-ontology-wiki"><img alt="Stars" src="https://img.shields.io/github/stars/tag-ontology/tag-ontology-wiki?style=flat&amp;label=Stars&amp;color=E3B341"></a>
  <a href="https://github.com/tag-ontology/tag-ontology-wiki/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/tag-ontology/tag-ontology-wiki/ci.yml?branch=main&amp;label=CI"></a>
  <a href="https://tag-ontology.github.io/docs/tow/installation/"><img alt="docs" src="https://img.shields.io/badge/docs-tag--ontology-8B5CF6"></a>
  <a href="../LICENSE"><img alt="license" src="https://img.shields.io/badge/license-Apache--2.0-blue"></a>
</p>

<p align="center"><a href="../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a></p>

Un plugin para que tu agente use **tus** etiquetas y categorías. Mantiene un único diccionario de etiquetas con sus otros nombres y su jerarquía, sugiere etiquetas a partir de él, encuentra notas gracias a él y cambia el frontmatter sin tocar una palabra de la nota. Funciona en tu bóveda de Obsidian y desde cualquier proyecto de programación, en Claude Code, Codex y Google Antigravity.

> **Versión:** 0.8.0.

## ¿Por qué TOW?

**Un mismo índice para que personas e IA encuentren el libro adecuado, no un fragmento.** En lugar de fragmentar o reescribir documentos para la recuperación con IA, el ecosistema Tag Ontology indexa únicamente el **mapa** —etiquetas conceptuales, alias, descripciones y su jerarquía— para que las personas y los agentes de IA compartan exactamente el mismo índice de navegación manteniendo intactas las notas originales. Lee la [Filosofía](https://github.com/tag-ontology/tag-ontology/blob/main/docs/philosophy.md) completa.

TOW nació para automatizar la organización del Inbox en una bóveda de Obsidian basada en PARA sin permitir que un LLM altere la intención del autor ni reescriba su prosa. Desde la organización del Inbox, creció hasta convertirse en un conjunto de habilidades para agentes orientadas a la búsqueda ordenada por relevancia, el mantenimiento del diccionario y la integración entre proyectos.

## Papel en el ecosistema

TOW es el **cliente de agentes de IA** del ecosistema Tag Ontology: ofrece a Claude Code, Codex y Google Antigravity búsqueda determinista y flujos seguros de metadatos y diccionario sobre el mismo diccionario de etiquetas que visualizas en Obsidian y VS Code.

| Repositorio | Papel |
| --- | --- |
| [`tag-ontology`](https://github.com/tag-ontology/tag-ontology) | Biblioteca principal compartida, CLI y motor de grafos en navegador `@tag-ontology/ui` |
| [`obsidian-tag-ontology`](https://github.com/tag-ontology/obsidian-tag-ontology) | Plugin de Obsidian (escritorio y móvil) para gestión de etiquetas de la bóveda y grafos interactivos |
| [`vscode-tag-ontology`](https://github.com/tag-ontology/vscode-tag-ontology) | Extensión de VS Code / Open VSX para documentos de proyecto y bóvedas de Obsidian conectadas |
| **[`tag-ontology-wiki`](https://github.com/tag-ontology/tag-ontology-wiki)** *(este repositorio)* | **Habilidades de agente TOW para Claude Code, Codex y Google Antigravity** |

## Descripción general

Las notas sobre lo mismo acaban como `ML`, `machine-learning` y `aprendizaje-automático`, y cada agente inventa otra etiqueta. TOW os da a ti y a tus agentes un único criterio compartido:

- **Un diccionario de etiquetas**: cada una con su descripción, sus otros nombres y lo que es más amplio o más específico. El agente consulta el diccionario antes de sugerir una etiqueta nueva y solo la registra si estás de acuerdo.
- **Un diccionario de categorías**, si lo quieres: a dónde pertenece una nota, por ejemplo `ai/rag`.
- **El resto del frontmatter es tuyo.** TOW encuentra notas por cualquier propiedad y cambia solo lo que pides. Funciona con las carpetas y propiedades que ya tienes.

TOW deja a otras herramientas lo que hacen bien: mover notas y comprobar enlaces (Obsidian CLI), buscar una palabra exacta (`grep`), escribir y dar formato (tu agente). Las reglas y un formato que puedes usar están en [Mantener las notas en orden](../docs/methodology.md) (en inglés).

El paquete contiene habilidades, convenciones compartidas y `tow`, un comando para agentes ([`scripts/tow.js`](../scripts/tow.js)). `tow` busca en tus notas y en los documentos del proyecto, comprueba las reglas de clasificación y lee y modifica el diccionario de etiquetas con [`tag-ontology`](https://github.com/tag-ontology/tag-ontology), incluido en el paquete. El entorno de tu agente proporciona el modelo y las herramientas de archivos.

Combina TOW con el [plugin de Obsidian](https://github.com/tag-ontology/obsidian-tag-ontology) o la [extensión de VS Code](https://github.com/tag-ontology/vscode-tag-ontology) para explorar y editar visualmente la misma jerarquía de etiquetas en grafos interactivos.

```text
tag-ontology              comprobaciones del diccionario, consultas, ediciones, análisis de notas
      ▲  incluido en scripts/tow.js
tow (este plugin)         comprobaciones de las convenciones de la bóveda, habilidades de agente
      ▲  Claude Code / Codex / Antigravity
tu bóveda de Obsidian y proyectos de programación
```

## Habilidades

| Habilidad | Úsala para | Qué cambia |
| --- | --- | --- |
| `tow-setup` | Configurar una bóveda, conectarla a tus proyectos, instalar TOW en tus otros agentes | Los ajustes que aceptes |
| `tow-frontmatter` | Sugerir, añadir, cambiar o comprobar etiquetas, categorías y otras propiedades; etiquetar documentos del proyecto | Los valores elegidos. Nunca el texto de una nota ni un documento del proyecto |
| `tow-dictionary` | Registrar, renombrar, fusionar o consultar etiquetas; registrar una categoría | El diccionario y el frontmatter de las notas que usan una etiqueta renombrada |
| `tow-query` | Encontrar notas por tema, etiqueta, propiedad o palabras, en la bóveda y en el proyecto actual | Nada |
| `tow-send-vault` | Enviar un documento del proyecto a la bóveda como nota nueva | Crea una nota con el texto exacto que elegiste |

En Claude Code, invoca `/tow:tow-query`; en Codex, selecciona `tow-query` con `$` o `/skills`; en Antigravity, invoca `/tow-query`.

## Tu texto se queda como está

`tow set` cambia solo los valores que indicaste y, antes de guardar, compara el resto de la nota byte por byte. También con notas que tienen cambios sin confirmar en Git. En Claude Code, las habilidades de etiquetas y diccionario bloquean las herramientas de edición hasta que termina tu petición; si pides un cambio del texto en otra petición, funciona como siempre.

No es un cerrojo absoluto: un agente que ignore sus instrucciones todavía puede cambiar un archivo con un comando del shell. Conviene seguir usando Git o una copia de seguridad.

## Requisitos

- Claude Code, Codex o Google Antigravity con compatibilidad con plugins
- Git, para la instalación desde GitHub
- Node.js 22.18 o posterior
- Obsidian CLI es opcional; la búsqueda nativa requiere que esté habilitada y que la bóveda de destino sea accesible en la aplicación en ejecución. La búsqueda en archivos sigue disponible sin ella
- Python 3.10 o posterior, para los comandos que no sean de búsqueda, instalación o actualización (solo biblioteca estándar)

Las habilidades leen los archivos de la bóveda cuyo alcance delimites y aplican solo los cambios que apruebes. El entorno de tu agente procesa el contenido de las notas abiertas según sus propios ajustes de modelo y privacidad. TOW no tiene backend alojado; no se descarga nada al ejecutar un comando y el entorno controla el acceso a los archivos.

## Instalar desde GitHub

Instala directamente desde este repositorio público. El registro en el directorio oficial es opcional. Los comandos siguientes utilizan `main`; después de la instalación, inicia una nueva sesión del entorno. Consulta la [guía de instalación y resolución de problemas](../docs/installation.md) para la verificación, los ajustes de la bóveda y las actualizaciones.

### Claude Code

```text
/plugin install tow --marketplace tag-ontology/tag-ontology-wiki
```

En versiones de Claude Code anteriores a 2.1.275:

```text
/plugin marketplace add tag-ontology/tag-ontology-wiki
/plugin install tow@tag-ontology-wiki
```

### Codex

Ejecuta en tu terminal:

```bash
codex plugin marketplace add tag-ontology/tag-ontology-wiki --ref main
codex plugin add tow@tag-ontology-wiki
```

### Antigravity

Ejecuta en tu terminal y, después, inicia una nueva sesión de Antigravity:

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

## Actualizar

Ejecuta los comandos de tu entorno en la terminal y, después, inicia una nueva sesión.

**Claude Code:**

```bash
claude plugin update tow@tag-ontology-wiki
```

**Codex:**

```bash
codex plugin marketplace upgrade tag-ontology-wiki
codex plugin add tow@tag-ontology-wiki
```

**Antigravity:** vuelve a instalar desde la misma fuente.

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

Confirma la versión instalada con el comando de lista o detalles de plugins de tu entorno. Consulta [actualizaciones y resolución de problemas](../docs/installation.md#update) para conocer el comportamiento y las comprobaciones específicos de cada entorno.

## Primer uso

Para el mantenimiento exclusivo de la bóveda, ábrela como espacio de trabajo del entorno. Los archivos TOW de la bóveda están en `tow/`, visible; los metadatos de proyectos externos permanecen en `.tow/`. Para usar TOW desde un proyecto, abre el proyecto y selecciona `tow-setup` para conectar la bóveda y registrar los metadatos del proyecto. En una sesión nueva del proyecto, selecciona `tow-query` y envía:

```text
Mi bóveda está en /absolute/path/to/vault. Busca notas de proyectos sobre RAG por categoría
o concepto, excluyendo los documentos sustituidos. Busca tanto en este proyecto como en la
bóveda conectada, lee las notas coincidentes antes de resumirlas y devuelve origen, rutas,
motivos de coincidencia y cantidad. No modifiques archivos.
```

Puedes buscar sin registrar el proyecto ni tener diccionarios; para etiquetar el proyecto se necesitan metadatos `.tow/`. La conexión personal se guarda en `$TOW_VAULT` o `~/.tow/config.json`, nunca en los archivos del proyecto. Si el directorio actual está dentro de una bóveda, esa bóveda tiene prioridad sobre la conexión personal; usa `--root` para elegirla explícitamente. Las consultas desde una bóveda solo buscan en ella. Para organizar la bóveda, selecciona `tow-setup`; preguntará si quieres PARA y conservará la estructura y el esquema existentes. La nueva configuración de la bóveda se guarda en `tow/config.json`; las bóvedas antiguas `.tow/` y 0.4.x siguen siendo legibles hasta migrarlas a `tow/`. La migración lleva los documentos de reglas Markdown heredados a `tow/tags.md` / `tow/categories.md`; actualiza los enlaces a los archivos antiguos si los eliminas. Consulta la [guía de configuración](../docs/installation.md#configure-the-vault) y las [instrucciones de conexión del proyecto](../docs/installation.md#connect-a-vault-to-a-project).

## CLI y comprobaciones de configuración

Los agentes ejecutan `tow`. `tow-setup` lo registra una vez y, a partir de entonces, siempre ejecuta el plugin instalado, así que al actualizar el plugin se actualiza el comando. `tow install` también instala TOW en tus otros agentes y `tow update` lo actualiza en todos; ambos muestran su plan hasta que añades `--apply`. Sin registrarlo, `node <plugin>/scripts/tow.js` hace lo mismo. `tow help` muestra los comandos. Ejecuta los comandos de proyecto desde el proyecto; para indicar una bóveda, usa `--root <vault>`.

Ni TOW 0.8.0 ni `tag-ontology` 0.8.0 tienen un comando `doctor`. Empieza con:

```bash
python3 --version
node --version
tow --version
```

Después sigue las [comprobaciones de configuración](../docs/installation.md#check-the-setup). `tow check` muestra las etiquetas y categorías que no están en tus diccionarios; una bóveda sin diccionarios no es un error.

## Documentación

- [Instalación, ajustes de la bóveda y resolución de problemas](../docs/installation.md)
- [Convenciones de la bóveda y comandos del auxiliar](../docs/methodology.md)
- [Evaluación y límites de verificación](../docs/evaluation.md)

Las guías detalladas se mantienen en inglés, con una edición en coreano en [`docs/ko/`](../docs/ko).

## Contribuir

Son bienvenidos los informes de errores, las correcciones puntuales, las mejoras de documentación y las correcciones de traducción. Lee [CONTRIBUTING.md](../CONTRIBUTING.md) para conocer la configuración de desarrollo, las comprobaciones y la distinción entre las referencias de las habilidades y las traducciones para lectores. Utiliza los [formularios de incidencias](https://github.com/tag-ontology/tag-ontology-wiki/issues/new/choose) para informar de un error o sugerir una función.

## Apoyo

TOW es gratuito y de código abierto. Si te ahorra tiempo, puedes [invitarme a un café](https://buymeacoffee.com/namhyunko).

## Licencia

[Apache-2.0](../LICENSE)
