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

Un plugin pour que votre agent utilise **vos** tags et vos catégories. Il tient un seul dictionnaire de tags, avec leurs autres noms et leur hiérarchie, propose des tags à partir de lui, retrouve les notes grâce à lui et modifie le frontmatter sans toucher un mot de la note. Il fonctionne dans votre coffre Obsidian et depuis n'importe quel projet de développement, dans Claude Code, Codex et Google Antigravity.

> **Version :** 0.8.0.

## Pourquoi TOW ?

**Un même index pour que les humains et l'IA trouvent le bon livre, pas un extrait.** Plutôt que de découper ou de réécrire les documents pour la recherche par IA, l'écosystème Tag Ontology indexe uniquement la **carte** — tags conceptuels, alias, descriptions et leur hiérarchie — afin que les humains et les agents IA partagent exactement le même index de navigation tout en laissant les notes originales intactes. Lisez la [Philosophie](https://github.com/tag-ontology/tag-ontology/blob/main/docs/philosophy.md) complète.

TOW est né pour automatiser le classement de l'Inbox dans un coffre Obsidian basé sur PARA sans laisser un LLM altérer l'intention de l'auteur ni réécrire la prose. À partir du classement de l'Inbox, il est devenu un ensemble de compétences pour agents dédié à la recherche classée par pertinence, à la maintenance du dictionnaire et à l'intégration entre projets.

## Rôle dans l'écosystème

TOW est le **client d'agent IA** de l'écosystème Tag Ontology — offrant à Claude Code, Codex et Google Antigravity une recherche déterministe et des workflows sûrs de métadonnées et de dictionnaire sur le même dictionnaire de tags que celui que vous visualisez dans Obsidian et VS Code.

| Dépôt | Rôle |
| --- | --- |
| [`tag-ontology`](https://github.com/tag-ontology/tag-ontology) | Bibliothèque principale partagée, CLI et moteur de graphe navigateur `@tag-ontology/ui` |
| [`obsidian-tag-ontology`](https://github.com/tag-ontology/obsidian-tag-ontology) | Plugin Obsidian (bureau et mobile) pour la gestion des tags du coffre et les graphes interactifs |
| [`vscode-tag-ontology`](https://github.com/tag-ontology/vscode-tag-ontology) | Extension VS Code / Open VSX pour les documents de projet et les coffres Obsidian connectés |
| **[`tag-ontology-wiki`](https://github.com/tag-ontology/tag-ontology-wiki)** *(ce dépôt)* | **Compétences d'agent TOW pour Claude Code, Codex et Google Antigravity** |

## Présentation

Les notes sur un même sujet finissent en `ML`, `machine-learning` et `apprentissage-automatique`, et chaque agent invente un tag de plus. TOW vous donne, à vous et à vos agents, une seule référence commune :

- **Un dictionnaire de tags** : chaque tag avec une description, ses autres noms, et ce qui est plus large ou plus précis. L'agent consulte le dictionnaire avant de proposer un nouveau tag et ne l'enregistre qu'avec votre accord.
- **Un dictionnaire de catégories**, si vous le souhaitez : où une note a sa place, par exemple `ai/rag`.
- **Le reste du frontmatter vous appartient.** TOW retrouve les notes par n'importe quelle propriété et ne modifie que ce que vous demandez. Il s'adapte à vos dossiers et propriétés actuels.

TOW laisse à d'autres outils ce qu'ils font bien : déplacer les notes et vérifier les liens (Obsidian CLI), chercher un mot exact (`grep`), écrire et mettre en forme (votre agent). Les règles et un format possible se trouvent dans [Garder ses notes en ordre](../docs/methodology.md) (en anglais).

Le paquet contient des compétences, des conventions partagées et `tow`, une commande destinée aux agents ([`scripts/tow.js`](../scripts/tow.js)). `tow` recherche dans vos notes et les documents du projet, vérifie les règles de classification, et lit et modifie le dictionnaire de tags avec [`tag-ontology`](https://github.com/tag-ontology/tag-ontology), inclus dans le paquet. L'environnement de votre agent fournit le modèle et les outils de gestion de fichiers.

Associez TOW au [plugin Obsidian](https://github.com/tag-ontology/obsidian-tag-ontology) ou à l'[extension VS Code](https://github.com/tag-ontology/vscode-tag-ontology) pour explorer visuellement et éditer la même hiérarchie de tags dans des graphes interactifs.

```text
tag-ontology              vérifications du dictionnaire, requêtes, modifications, analyse des notes
      ▲  inclus dans scripts/tow.js
tow (ce plugin)           vérifications des conventions du coffre, compétences d'agent
      ▲  Claude Code / Codex / Antigravity
votre coffre Obsidian et vos projets de développement
```

## Compétences

| Compétence | Pour | Ce qui change |
| --- | --- | --- |
| `tow-setup` | Configurer un coffre, le relier à vos projets, installer TOW dans vos autres agents | Les réglages que vous acceptez |
| `tow-frontmatter` | Proposer, ajouter, modifier ou vérifier des tags, catégories et autres propriétés ; étiqueter les documents du projet | Les valeurs choisies. Jamais le texte d'une note ni un document du projet |
| `tow-dictionary` | Enregistrer, renommer, fusionner ou consulter des tags ; enregistrer une catégorie | Le dictionnaire et le frontmatter des notes qui utilisent un tag renommé |
| `tow-query` | Trouver des notes par sujet, tag, propriété ou mots, dans le coffre et le projet actuel | Rien |
| `tow-send-vault` | Envoyer un document du projet dans le coffre comme nouvelle note | Crée une note avec le texte exact que vous avez choisi |

Dans Claude Code, invoquez `/tow:tow-query` ; dans Codex, sélectionnez `tow-query` avec `$` ou `/skills` ; dans Antigravity, invoquez `/tow-query`.

## Votre texte reste tel quel

`tow set` ne modifie que les valeurs indiquées puis, avant d'enregistrer, compare le reste de la note octet par octet. C'est aussi vrai pour une note dont les modifications ne sont pas encore validées dans Git. Dans Claude Code, les compétences de tags et de dictionnaire bloquent les outils d'édition jusqu'à la fin de votre demande ; demandez une modification du texte à part et tout fonctionne comme d'habitude.

Ce n'est pas un verrou absolu : un agent qui ignore ses instructions peut encore modifier un fichier avec une commande shell. Git ou une sauvegarde reste utile.

## Prérequis

- Claude Code, Codex ou Google Antigravity avec prise en charge des plugins
- Git, pour l'installation depuis GitHub
- Node.js 22.18 ou version ultérieure
- Obsidian CLI est facultative ; la recherche native exige son activation et l'accès au coffre cible dans l'application en cours d'exécution. La recherche de fichiers reste disponible sans elle
- Python 3.10 ou version ultérieure, pour les commandes autres que la recherche, l'installation et la mise à jour (bibliothèque standard uniquement)

Les compétences lisent les fichiers du coffre compris dans le périmètre que vous définissez et n'appliquent que les changements que vous approuvez. L'environnement de votre agent traite le contenu des notes ouvertes selon ses propres paramètres de modèle et de confidentialité. TOW n'a pas de backend hébergé ; rien n'est téléchargé lors de l'exécution d'une commande et l'environnement contrôle l'accès aux fichiers.

## Installer depuis GitHub

Installez directement depuis ce dépôt public. L'inscription dans l'annuaire officiel est facultative. Les commandes ci-dessous utilisent `main` ; après l'installation, démarrez une nouvelle session de votre environnement. Consultez le [guide d'installation et de dépannage](../docs/installation.md) pour la vérification, les paramètres du coffre et les mises à jour.

### Claude Code

```text
/plugin install tow --marketplace tag-ontology/tag-ontology-wiki
```

Sur les versions de Claude Code antérieures à 2.1.275 :

```text
/plugin marketplace add tag-ontology/tag-ontology-wiki
/plugin install tow@tag-ontology-wiki
```

### Codex

Exécutez dans votre terminal :

```bash
codex plugin marketplace add tag-ontology/tag-ontology-wiki --ref main
codex plugin add tow@tag-ontology-wiki
```

### Antigravity

Exécutez dans votre terminal, puis démarrez une nouvelle session Antigravity :

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

## Mettre à jour

Exécutez les commandes correspondant à votre environnement dans votre terminal, puis démarrez une nouvelle session.

**Claude Code :**

```bash
claude plugin update tow@tag-ontology-wiki
```

**Codex :**

```bash
codex plugin marketplace upgrade tag-ontology-wiki
codex plugin add tow@tag-ontology-wiki
```

**Antigravity :** réinstallez depuis la même source.

```bash
agy plugin install https://github.com/tag-ontology/tag-ontology-wiki
```

Confirmez la version installée avec la commande de liste ou de détails des plugins de votre environnement. Voir [mises à jour et dépannage](../docs/installation.md#update) pour le comportement et les vérifications propres à chaque environnement.

## Première utilisation

Pour la maintenance du coffre uniquement, ouvrez-le comme espace de travail de votre environnement. Les fichiers TOW du coffre sont dans le dossier visible `tow/` ; les métadonnées des projets externes restent dans leur `.tow/`. Pour utiliser TOW depuis un projet, ouvrez le projet et sélectionnez `tow-setup` afin de connecter le coffre et d'enregistrer les métadonnées du projet. Dans une nouvelle session du projet, sélectionnez `tow-query` et envoyez :

```text
Mon coffre se trouve dans /absolute/path/to/vault. Trouve les notes de projet sur RAG par catégorie
ou concept, en excluant les documents remplacés. Recherche à la fois dans ce projet et dans le
coffre connecté, lis les notes correspondantes avant de les résumer, et indique la source, les
chemins, les raisons des correspondances et le nombre de résultats. Ne modifie aucun fichier.
```

La recherche est possible sans enregistrer le projet ni disposer de dictionnaires ; l'étiquetage du projet nécessite des métadonnées `.tow/`. La connexion personnelle est enregistrée dans `$TOW_VAULT` ou `~/.tow/config.json`, jamais dans les fichiers du projet. Si le répertoire courant se trouve dans un coffre, celui-ci est prioritaire sur la connexion personnelle ; utilisez `--root` pour choisir explicitement. Depuis un coffre, les requêtes ne recherchent que dans ce coffre. Pour organiser le coffre, sélectionnez `tow-setup` ; il vous demandera si vous souhaitez PARA et préservera la structure et le schéma existants. La nouvelle configuration du coffre se trouve dans `tow/config.json` ; les anciens coffres `.tow/` et 0.4.x restent lisibles avant leur migration vers `tow/`. La migration reporte les documents de règles Markdown hérités dans `tow/tags.md` / `tow/categories.md` ; mettez à jour les liens vers les anciens fichiers si vous les supprimez. Consultez le [guide de configuration](../docs/installation.md#configure-the-vault) et les [instructions de connexion d'un projet](../docs/installation.md#connect-a-vault-to-a-project).

## CLI et vérifications de configuration

Les agents exécutent `tow`. `tow-setup` l'enregistre une fois ; il exécute ensuite toujours le plugin installé, si bien que mettre à jour le plugin met à jour la commande. `tow install` installe aussi TOW dans vos autres agents et `tow update` le met à jour dans tous ; les deux affichent leur plan tant que vous n'ajoutez pas `--apply`. Sans enregistrement, `node <plugin>/scripts/tow.js` fait la même chose. `tow help` liste les commandes. Exécutez les commandes de projet depuis le projet ; pour désigner un coffre, utilisez `--root <vault>`.

Ni TOW 0.8.0 ni `tag-ontology` 0.8.0 ne possèdent de commande `doctor`. Commencez par :

```bash
python3 --version
node --version
tow --version
```

Suivez ensuite les [vérifications de configuration](../docs/installation.md#check-the-setup). `tow check` liste les tags et catégories absents de vos dictionnaires ; un coffre sans dictionnaire n'est pas une erreur.

## Documentation

- [Installation, paramètres du coffre et dépannage](../docs/installation.md)
- [Conventions du coffre et commandes de l'utilitaire](../docs/methodology.md)
- [Évaluation et limites de vérification](../docs/evaluation.md)

Les guides détaillés sont maintenus en anglais, avec une édition coréenne dans [`docs/ko/`](../docs/ko).

## Contribuer

Les rapports de bugs, corrections ciblées, améliorations de la documentation et corrections de traduction sont les bienvenus. Lisez [CONTRIBUTING.md](../CONTRIBUTING.md) pour la configuration de développement, les vérifications et la distinction entre les références des compétences et les traductions destinées aux lecteurs. Utilisez les [formulaires de signalement](https://github.com/tag-ontology/tag-ontology-wiki/issues/new/choose) pour signaler un bug ou suggérer une fonctionnalité.

## Soutien

TOW est gratuit et open source. S'il vous fait gagner du temps, vous pouvez [m'offrir un café](https://buymeacoffee.com/namhyunko).

## Licence

[Apache-2.0](../LICENSE)
