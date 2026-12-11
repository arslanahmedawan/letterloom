/*!
 * Letterloom — interface strings (English / Français)
 * Copyright (c) 2026 Letterloom contributors · GPL-3.0-or-later
 */
(function () {
  "use strict";

  const en = {
    brand_sub: "type workshop",
    skip: "Skip to drawing",
    progl: "characters drawn",
    help: "Guide",
    preview: "Preview",
    s1: "The set",
    s2: "The drawing",
    s3: "The font",
    all: "All",
    todo: "To do",
    demo: "Load demo alphabet",
    variant: "variant",
    prev: "Previous character",
    next: "Next character",
    stage_note: "draw inside the frame",
    zone: "Drawing area. Draw the selected character.",
    hint: "Draw with your mouse, finger or stylus",
    kbd_move: "change letter",
    kbd_undo: "undo",
    undo: "Undo",
    clear: "Clear glyph",
    t_pen: "The pen",
    smooth: "Smoothing",
    weight: "Stroke weight",
    snap: "Snap to guides",
    ghost: "Show previous variant",
    t_font: "The typeface",
    fname: "Family name",
    trk: "Letter spacing",
    wsp: "Word space",
    reset_spacing: "Reset spacing",
    t_weights: "Weights to export",
    weights_note: "Each weight is generated from the same drawing with a different pen width.",
    t_export: "Export",
    export: "Export fonts",
    export_note: "You get .otf and .ttf files for every selected weight, plus a README, in one ZIP.",
    save: "Save project",
    import: "Open project",
    start_over: "Start over",
    t_phone: "Your phone as a tablet",
    phone_note: "Draw on your phone while the letters appear here. Both devices need this page open.",
    phone_off: "Not connected",
    phone_connect: "Pair a phone",
    phone_scan: "Scan this code with your phone camera.",
    phone_or: "Or open this link on your phone:",
    copy: "Copy",
    phone_stop: "Stop pairing",
    snd_on: "Sound on",
    snd_off: "Sound off",
    all_done: "Everything is drawn. Beautiful.",
    saved_local: "Saved on this device",
    foot_tag: "— a font workshop in your browser",
    license: "GPL-3.0",
    guide: "Guide",
    offline_note: "Works offline once loaded",
    steps_label: "Steps",
    st1: "Set",
    st2: "Draw",
    st3: "Font",

    welcome_t: "Make a font from your own hand.",
    welcome_lede: "Draw a few letters, adjust the pen, and leave with a real typeface you can install on your computer.",
    welcome_s1_t: "Pick a letter",
    welcome_s1_b: "Start with A. Or draw only the letters you need.",
    welcome_s2_t: "Draw it",
    welcome_s2_b: "Use a mouse, a finger or a stylus. Three variants per letter are supported.",
    welcome_s3_t: "Export the font",
    welcome_s3_b: "Download .otf and .ttf files, install them, and type in your own hand.",
    welcome_note: "Free, open source and private. Your drawings never leave this device.",
    try_demo: "Try a demo",
    start: "Start drawing",

    preview_title: "Live preview",
    preview_text: "Your text",
    size: "Size",
    preview_hint: "Try all three variants, then export.",
    help_title: "Guide",
    replay_welcome: "Show welcome again",

    export_title: "Export the font",
    export_intro: "Letterloom turns your strokes into filled outlines and writes standard OpenType files. No server is involved.",
    family: "Family",
    weights: "Weights",
    coverage: "Coverage",
    export_hint: "Tip: on iPhone use the Files app to open the ZIP, then install the .otf with a font manager. On desktop, double-click the file.",
    save_project: "Save project (.json)",
    export_go: "Generate fonts",
    close: "Close",

    g_caps: "Uppercase",
    g_lower: "Lowercase",
    g_accents: "Accented letters",
    g_digits: "Digits",
    g_punct: "Punctuation",
    g_extra: "Extras",
    wn_xl: "ExtraLight",
    wn_l: "Light",
    wn_r: "Regular",
    wn_b: "Bold",
    wn_k: "Black",

    name_hint: "Your font will be called “{name}”. Keep it short — it appears in the font menu.",
    saved: "Saved on this device",
    saving: "Saving…",
    savefail: "Could not save locally. Your browser storage may be full.",
    saved_file: "Project downloaded.",
    reset_confirm: "Start over? Your current drawings will be erased.",
    reset_done: "A fresh page. Start with A.",
    demo_confirm: "Load the demo alphabet? It will replace your current drawings.",
    demo_loaded: "Demo alphabet loaded. Draw over it, or clear a letter and make it yours.",
    import_confirm: "Open this project and replace the current drawings?",
    import_ok: "Project opened.",
    import_fail: "This file is not a Letterloom project.",
    export_none: "Select at least one weight.",
    export_empty: "No letters drawn yet. Draw at least one character first.",
    copied: "Copied.",
    copy_fail: "Could not copy. Select the link and copy it manually.",
    settings: "Settings",

    e_preparing: "Preparing…",
    e_drawing: "Building outlines",
    e_writing: "Writing font files",
    e_done: "Fonts ready. The download should start automatically.",
    e_downloaded: "Downloaded {name}",
    e_fail: "Something went wrong while building the font.",
    e_cancelled: "Export cancelled.",
    e_missing_caps: "Some uppercase letters are missing: accented capitals will use their base shape.",
    e_reports: "{n} glyph adjustment(s) were reported.",
    e_zip: "Download ZIP again",
    e_busy: "Working…",
    e_progress: "{p}% — {msg}",

    p_empty: "Draw a letter to see it here.",
    p_missing: "{n} character(s) are not drawn yet.",
    p_stats: "{w} weight · {n} characters drawn",
    p_size: "size",
    p_variant: "Variant {n}",

    phone_wait: "Waiting for your phone…",
    phone_connected: "Phone connected",
    phone_lost: "Phone disconnected",
    phone_err: "Pairing error",
    phone_no_lib: "Pairing library did not load. Check your connection and reload.",
    phone_copied: "Link copied.",
    phone_link_aria: "Pairing link",
    phone_offline: "Pairing needs an internet connection the first time.",

    status_ready: "Ready",
    err_storage: "Local storage is unavailable. Save your project to a file to keep it.",
    confirm_clear: "Clear this glyph? You can still undo.",
    clear_done: "Glyph cleared. Undo is available.",
    name_default: "My Handwriting",
    untitled: "Untitled Type",
    weights_count: "{n} weight(s)",
    coverage_count: "{n} characters",
    export_range: "{a}–{b}",
    demo_name: "Loom Sans",
    json_saved: "Saved {name}",
    welcome_again: "Welcome",

    help_topics: [
      {
        t: "Getting started",
        h: "Three steps, one typeface",
        intro: "Letterloom works like a small print shop: choose a character, draw it, then set the press in motion.",
        steps: [
          ["Pick a character", "The left column lists every character. Start with A, or with the letters in your name. A green pip means the character has at least one drawing."],
          ["Draw it", "Use the large sheet in the middle. Each character can hold three variants, selected with the 1 / 2 / 3 tabs."],
          ["Set the type", "In the right column, choose the pen width, family name and the weights you want. Then export a real .otf and .ttf."]
        ],
        tip: "Nothing is sent anywhere. Your drawings are saved in this browser, and exported on your device."
      },
      {
        t: "Drawing tips",
        h: "How to get a lively alphabet",
        p: [
          "Draw one letter at a time and keep the pen moving. Short, confident strokes look better than slow corrections.",
          "The four coloured guides are your friends: the top line is the ascender, the second is the x-height, the third is the baseline, and the bottom one is the descender. Turn on “Snap to guides” to align the important points.",
          "Use the smoothing slider if your hand shakes. Values between 2 and 5 keep the personality while removing digital jitter.",
          "Lowercase letters do not need to be perfect copies of the uppercase. That is where the character of a typeface lives."
        ],
        tip: "A single dot is a valid stroke. It is useful for the dot of i, j and for punctuation."
      },
      {
        t: "Variants",
        h: "Three versions of each letter",
        p: [
          "Each character has three slots. Use them for an alternate shape — a rounder a, a swashy capital, a different g. They are not required.",
          "In the app, the variant tabs let you switch while drawing. In the exported font, the extra variants are available as the OpenType stylistic sets ss01 and ss02.",
          "The live preview can show each variant before you export, so you can compare them at text size."
        ],
        tip: "A common trick: variant 1 is your normal hand, variant 2 is the same letter drawn a little faster, variant 3 is a deliberate flourish."
      },
      {
        t: "Spacing and weights",
        h: "From a drawing to a typeface",
        p: [
          "Letter spacing adds air after every character. Positive values open the text; negative values tighten it. Start at 0 and adjust while looking at a full line.",
          "Word space changes the width of the space character only, which is useful for handwriting with narrow or wide gaps.",
          "Every weight is generated from the same strokes with a different pen width. The Regular weight uses the stroke weight slider; the other weights scale it up or down.",
          "Because the drawing is re-outlined for each weight, thick weights stay smooth instead of simply getting fatter bitmap edges."
        ],
        tip: "Export only the weights you need. Two weights are usually enough for a personal font."
      },
      {
        t: "Exporting",
        h: "What is inside the ZIP",
        p: [
          "For every selected weight you get two files: an .otf (CFF outlines) and a .ttf (TrueType outlines). Both contain the same design.",
          "A README with installation notes is included. On macOS and Windows, double-click the font file and choose Install. On Linux, copy it to ~/.local/share/fonts and run fc-cache.",
          "Accented letters are composed automatically when the base letter and the accent mark are drawn. If a mark is missing, the accented character falls back to the base shape.",
          "The exporter also embeds the project’s copyright and license strings. Edit them in the project JSON if you need different metadata."
        ],
        tip: "Test the exported font in a real document before sharing it. Some apps cache fonts aggressively; restart the app if a new export does not appear."
      },
      {
        t: "Privacy and offline",
        h: "Your drawings stay yours",
        p: [
          "Letterloom has no account, no server and no analytics. Drawing, previewing and exporting all happen in this tab.",
          "The project is saved in your browser’s local storage after every change. Use “Save project” to keep a permanent .json copy — clearing browser data will remove the local copy.",
          "Once the page has loaded, it can work offline. The service worker caches the app shell; fonts and exports are generated locally.",
          "Opening a project file is safe: data is validated before it replaces your work."
        ],
        tip: "Keep a project file in your cloud drive if you want to continue on another computer."
      },
      {
        t: "Phone as a tablet",
        h: "A bigger sheet in your hand",
        p: [
          "Open the pairing panel and scan the QR code with your phone. The phone opens a simplified drawing sheet connected to this tab.",
          "Draw on the phone with your finger or stylus; the strokes appear here instantly. The desktop keyboard and buttons still work.",
          "Pairing uses a peer-to-peer WebRTC connection through the public PeerJS broker. The drawing data travels directly between your two devices and is not stored.",
          "If pairing is blocked on your network, the rest of Letterloom still works offline."
        ],
        tip: "For the smoothest lines, use a stylus and turn on “Snap to guides”."
      },
      {
        t: "Keyboard and accessibility",
        h: "Shortcuts",
        p: [
          "Left / Right arrows change the selected character when the drawing sheet is not focused on a control.",
          "Ctrl+Z (or ⌘Z) undoes the last stroke or clear action.",
          "Tab moves through the interface. The drawing sheet is a canvas; a keyboard user can still preview and export the font.",
          "The interface follows reduced-motion preferences and works at 200% zoom. Colour is never the only way to read a state; selected tiles also invert."
        ],
        tip: "Every dialog can be closed with Escape, and focus returns to the button that opened it."
      }
    ]
  };

  const fr = {
    brand_sub: "atelier de caractères",
    skip: "Aller au dessin",
    progl: "caractères dessinés",
    help: "Guide",
    preview: "Aperçu",
    s1: "Le jeu",
    s2: "Le dessin",
    s3: "La police",
    all: "Tout",
    todo: "À faire",
    demo: "Charger l’alphabet démo",
    variant: "variante",
    prev: "Caractère précédent",
    next: "Caractère suivant",
    stage_note: "dessinez dans le cadre",
    zone: "Zone de dessin. Dessinez le caractère sélectionné.",
    hint: "Dessinez à la souris, au doigt ou au stylet",
    kbd_move: "changer de lettre",
    kbd_undo: "annuler",
    undo: "Annuler",
    clear: "Effacer le caractère",
    t_pen: "La plume",
    smooth: "Lissage",
    weight: "Épaisseur du trait",
    snap: "Aligner sur les repères",
    ghost: "Voir la variante précédente",
    t_font: "La police",
    fname: "Nom de la famille",
    trk: "Interlettrage",
    wsp: "Espace mot",
    reset_spacing: "Réinitialiser l’espacement",
    t_weights: "Graisses à exporter",
    weights_note: "Chaque graisse est générée à partir du même dessin, avec une plume différente.",
    t_export: "Exporter",
    export: "Exporter les polices",
    export_note: "Vous obtenez des fichiers .otf et .ttf pour chaque graisse, plus un README, dans un ZIP.",
    save: "Enregistrer le projet",
    import: "Ouvrir un projet",
    start_over: "Recommencer",
    t_phone: "Votre téléphone comme tablette",
    phone_note: "Dessinez sur le téléphone, les lettres apparaissent ici. Les deux appareils doivent garder la page ouverte.",
    phone_off: "Non connecté",
    phone_connect: "Associer un téléphone",
    phone_scan: "Scannez ce code avec l’appareil photo du téléphone.",
    phone_or: "Ou ouvrez ce lien sur le téléphone :",
    copy: "Copier",
    phone_stop: "Arrêter l’association",
    snd_on: "Son activé",
    snd_off: "Son désactivé",
    all_done: "Tout est dessiné. Magnifique.",
    saved_local: "Enregistré sur cet appareil",
    foot_tag: "— un atelier de caractères dans votre navigateur",
    license: "GPL-3.0",
    guide: "Guide",
    offline_note: "Fonctionne hors ligne une fois chargé",
    steps_label: "Étapes",
    st1: "Jeu",
    st2: "Dessin",
    st3: "Police",

    welcome_t: "Faites une police avec votre propre main.",
    welcome_lede: "Dessinez quelques lettres, réglez la plume, et repartez avec une vraie police à installer sur votre ordinateur.",
    welcome_s1_t: "Choisissez une lettre",
    welcome_s1_b: "Commencez par A. Ou dessinez seulement les lettres dont vous avez besoin.",
    welcome_s2_t: "Dessinez-la",
    welcome_s2_b: "À la souris, au doigt ou au stylet. Trois variantes par lettre sont possibles.",
    welcome_s3_t: "Exportez la police",
    welcome_s3_b: "Téléchargez les fichiers .otf et .ttf, installez-les, et écrivez de votre main.",
    welcome_note: "Libre, open source et privé. Vos dessins ne quittent jamais cet appareil.",
    try_demo: "Essayer la démo",
    start: "Commencer à dessiner",

    preview_title: "Aperçu en direct",
    preview_text: "Votre texte",
    size: "Taille",
    preview_hint: "Essayez les trois variantes, puis exportez.",
    help_title: "Guide",
    replay_welcome: "Revoir l’accueil",

    export_title: "Exporter la police",
    export_intro: "Letterloom transforme vos traits en contours pleins et écrit des fichiers OpenType standard. Aucun serveur n’intervient.",
    family: "Famille",
    weights: "Graisses",
    coverage: "Couverture",
    export_hint: "Astuce : sur iPhone, ouvrez le ZIP dans Fichiers, puis installez le .otf avec un gestionnaire de polices. Sur ordinateur, double-cliquez sur le fichier.",
    save_project: "Enregistrer le projet (.json)",
    export_go: "Générer les polices",
    close: "Fermer",

    g_caps: "Capitales",
    g_lower: "Bas de casse",
    g_accents: "Lettres accentuées",
    g_digits: "Chiffres",
    g_punct: "Ponctuation",
    g_extra: "Extras",
    wn_xl: "ExtraLight",
    wn_l: "Light",
    wn_r: "Regular",
    wn_b: "Bold",
    wn_k: "Black",

    name_hint: "Votre police s’appellera « {name} ». Restez bref : ce nom apparaît dans le menu des polices.",
    saved: "Enregistré sur cet appareil",
    saving: "Enregistrement…",
    savefail: "Impossible d’enregistrer localement. Le stockage du navigateur est peut-être plein.",
    saved_file: "Projet téléchargé.",
    reset_confirm: "Recommencer ? Vos dessins actuels seront effacés.",
    reset_done: "Une page blanche. Commencez par A.",
    demo_confirm: "Charger l’alphabet démo ? Il remplacera vos dessins actuels.",
    demo_loaded: "Alphabet démo chargé. Dessinez par-dessus, ou effacez une lettre pour vous l’approprier.",
    import_confirm: "Ouvrir ce projet et remplacer les dessins actuels ?",
    import_ok: "Projet ouvert.",
    import_fail: "Ce fichier n’est pas un projet Letterloom.",
    export_none: "Sélectionnez au moins une graisse.",
    export_empty: "Aucune lettre dessinée. Dessinez d’abord un caractère.",
    copied: "Copié.",
    copy_fail: "Impossible de copier. Sélectionnez le lien et copiez-le à la main.",
    settings: "Réglages",

    e_preparing: "Préparation…",
    e_drawing: "Construction des contours",
    e_writing: "Écriture des fichiers",
    e_done: "Polices prêtes. Le téléchargement démarre automatiquement.",
    e_downloaded: "{name} téléchargé",
    e_fail: "Une erreur est survenue pendant la fabrication de la police.",
    e_cancelled: "Export annulé.",
    e_missing_caps: "Il manque des capitales : les capitales accentuées utiliseront leur forme de base.",
    e_reports: "{n} ajustement(s) de glyphes signalé(s).",
    e_zip: "Télécharger le ZIP à nouveau",
    e_busy: "En cours…",
    e_progress: "{p} % — {msg}",

    p_empty: "Dessinez une lettre pour la voir ici.",
    p_missing: "{n} caractère(s) ne sont pas encore dessinés.",
    p_stats: "graisse {w} · {n} caractères dessinés",
    p_size: "taille",
    p_variant: "Variante {n}",

    phone_wait: "En attente du téléphone…",
    phone_connected: "Téléphone connecté",
    phone_lost: "Téléphone déconnecté",
    phone_err: "Erreur d’association",
    phone_no_lib: "La bibliothèque d’association n’a pas chargé. Vérifiez la connexion et rechargez.",
    phone_copied: "Lien copié.",
    phone_link_aria: "Lien d’association",
    phone_offline: "L’association nécessite une connexion la première fois.",

    status_ready: "Prêt",
    err_storage: "Le stockage local est indisponible. Enregistrez le projet dans un fichier.",
    confirm_clear: "Effacer ce caractère ? Vous pourrez encore annuler.",
    clear_done: "Caractère effacé. L’annulation est disponible.",
    name_default: "Ma police",
    untitled: "Police sans nom",
    weights_count: "{n} graisse(s)",
    coverage_count: "{n} caractères",
    export_range: "{a}–{b}",
    demo_name: "Loom Sans",
    json_saved: "{name} enregistré",
    welcome_again: "Accueil",

    help_topics: [
      {
        t: "Premiers pas",
        h: "Trois étapes, une police",
        intro: "Letterloom fonctionne comme un petit atelier d’imprimerie : choisissez un caractère, dessinez-le, puis lancez la presse.",
        steps: [
          ["Choisissez un caractère", "La colonne de gauche liste tous les caractères. Commencez par A, ou par les lettres de votre nom. Un point vert signifie qu’il y a au moins un dessin."],
          ["Dessinez-le", "Utilisez la grande feuille au centre. Chaque caractère peut contenir trois variantes, choisies avec les onglets 1 / 2 / 3."],
          ["Réglez la police", "Dans la colonne de droite, choisissez l’épaisseur de plume, le nom et les graisses. Exportez ensuite de vrais .otf et .ttf."]
        ],
        tip: "Rien n’est envoyé nulle part. Vos dessins sont enregistrés dans ce navigateur et exportés sur votre appareil."
      },
      {
        t: "Conseils de dessin",
        h: "Un alphabet vivant",
        p: [
          "Dessinez une lettre à la fois et gardez la main en mouvement. Des traits courts et sûrs valent mieux que de lentes corrections.",
          "Les quatre repères colorés sont vos alliés : la ligne haute est l’ascendante, la deuxième la hauteur d’x, la troisième la ligne de base, la dernière le jambage. Activez « Aligner sur les repères » pour placer les points importants.",
          "Utilisez le lissage si votre main tremble. Les valeurs entre 2 et 5 gardent la personnalité tout en retirant le tremblement numérique.",
          "Les bas de casse n’ont pas besoin d’être des copies des capitales. C’est là que vit le caractère d’une police."
        ],
        tip: "Un simple point est un trait valide. Utile pour le point du i, du j et pour la ponctuation."
      },
      {
        t: "Variantes",
        h: "Trois versions de chaque lettre",
        p: [
          "Chaque caractère a trois emplacements. Utilisez-les pour une forme alternative — un a plus rond, une capitale ornée, un g différent. Ce n’est pas obligatoire.",
          "Dans l’application, les onglets changent de variante pendant le dessin. Dans la police exportée, les variantes supplémentaires sont disponibles via les jeux stylistiques OpenType ss01 et ss02.",
          "L’aperçu en direct montre chaque variante avant l’export, pour les comparer à la taille du texte."
        ],
        tip: "Une astuce courante : la variante 1 est votre écriture normale, la 2 la même lettre dessinée plus vite, la 3 un geste volontairement orné."
      },
      {
        t: "Espacement et graisses",
        h: "Du dessin à la police",
        p: [
          "L’interlettrage ajoute de l’air après chaque caractère. Les valeurs positives ouvrent le texte, les négatives le resserrent. Commencez à 0 et ajustez sur une ligne complète.",
          "L’espace mot ne change que la largeur du caractère espace, utile pour une écriture aux écarts étroits ou larges.",
          "Chaque graisse est générée à partir des mêmes traits avec une plume différente. La graisse Regular utilise le curseur d’épaisseur ; les autres l’agrandissent ou la réduisent.",
          "Comme le dessin est reconverti en contours pour chaque graisse, les grasses restent lisses au lieu d’épaissir des pixels."
        ],
        tip: "N’exportez que les graisses utiles. Deux graisses suffisent souvent pour une police personnelle."
      },
      {
        t: "Exporter",
        h: "Ce que contient le ZIP",
        p: [
          "Pour chaque graisse sélectionnée, vous obtenez deux fichiers : un .otf (contours CFF) et un .ttf (contours TrueType). Les deux contiennent le même dessin.",
          "Un README avec les instructions d’installation est inclus. Sur macOS et Windows, double-cliquez sur le fichier et choisissez Installer. Sur Linux, copiez-le dans ~/.local/share/fonts puis lancez fc-cache.",
          "Les lettres accentuées sont composées automatiquement quand la lettre de base et l’accent sont dessinés. Si un accent manque, le caractère accentué reprend la forme de base.",
          "L’exporteur intègre aussi les mentions de copyright et de licence du projet. Modifiez-les dans le JSON du projet si nécessaire."
        ],
        tip: "Testez la police exportée dans un vrai document avant de la partager. Certaines applications mettent les polices en cache ; redémarrez-les si le nouvel export n’apparaît pas."
      },
      {
        t: "Confidentialité et hors ligne",
        h: "Vos dessins restent les vôtres",
        p: [
          "Letterloom n’a ni compte, ni serveur, ni statistiques. Le dessin, l’aperçu et l’export se font dans cet onglet.",
          "Le projet est enregistré dans le stockage local du navigateur après chaque modification. Utilisez « Enregistrer le projet » pour garder une copie .json permanente — effacer les données du navigateur supprime la copie locale.",
          "Une fois la page chargée, elle peut fonctionner hors ligne. Le service worker met en cache l’application ; les polices et les exports sont générés localement.",
          "L’ouverture d’un projet est sûre : les données sont validées avant de remplacer votre travail."
        ],
        tip: "Gardez un fichier de projet dans votre cloud pour continuer sur un autre ordinateur."
      },
      {
        t: "Téléphone comme tablette",
        h: "Une plus grande feuille dans la main",
        p: [
          "Ouvrez le panneau d’association et scannez le QR code avec le téléphone. Le téléphone ouvre une feuille de dessin simplifiée reliée à cet onglet.",
          "Dessinez au doigt ou au stylet sur le téléphone ; les traits apparaissent ici instantanément. Le clavier et les boutons de l’ordinateur restent actifs.",
          "L’association utilise une connexion pair-à-pair WebRTC via le service public PeerJS. Les données de dessin passent directement entre vos deux appareils et ne sont pas stockées.",
          "Si l’association est bloquée sur votre réseau, le reste de Letterloom fonctionne hors ligne."
        ],
        tip: "Pour les traits les plus lisses, utilisez un stylet et activez « Aligner sur les repères »."
      },
      {
        t: "Clavier et accessibilité",
        h: "Raccourcis",
        p: [
          "Les flèches gauche / droite changent le caractère sélectionné quand la feuille de dessin n’est pas focus sur un contrôle.",
          "Ctrl+Z (ou ⌘Z) annule le dernier trait ou effacement.",
          "Tab parcourt l’interface. La feuille est un canvas ; un utilisateur au clavier peut tout de même prévisualiser et exporter la police.",
          "L’interface respecte la préférence de mouvement réduit et fonctionne à 200 % de zoom. La couleur n’est jamais le seul indicateur : les tuiles sélectionnées s’inversent."
        ],
        tip: "Toutes les fenêtres se ferment avec Échap, et le focus revient au bouton qui les a ouvertes."
      }
    ]
  };

  window.I18N = { en, fr };
})();
