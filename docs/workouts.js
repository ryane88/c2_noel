// Source IDs refer to the day numbers in the official Concept2 calendar, not C2 dates.
export const conceptSource = "https://log.concept2.com/assets/pdf/challenges/holiday/2026/calendar.pdf";
const concept = {
    1: ["2 000 m sprint. Rameur ou SkiErg : parcourir 2 000 m le plus rapidement possible, à une intensité adaptée à ton niveau. Fais un court échauffement avant de commencer.", []],
    2: ["4 × 750 m. Repos de 1 min entre les intervalles.", [["ErgData", "airlur97"]]],
    3: ["Échauffement de 2 000 m, course de 500 m, puis retour au calme de 2 000 m sur RowErg ou SkiErg.", [["RowErg ou SkiErg", "e4di2uk9"]]],
    4: ["2 × 10 min. Repos de 90 s entre les intervalles.", [["ErgData", "t2lirlmy"]]],
    5: ["Rameur ou SkiErg : 2–3–4–3–2 min, avec 1 minute de repos entre les intervalles.", [], "Pyramide de Noël", "14 min d’effort · 4 min de repos · 18 min au total."],
    6: ["Échelle de coups : 1 coup d’effort et 1 coup facile, puis 2 et 2, et ainsi de suite jusqu’à 30 coups d’effort et 30 coups faciles.", []],
    8: ["12 × 10 calories. Repos de 20 s entre les intervalles.", [["ErgData", "c6i5lvmp"]]],
    9: ["3 tours de 5 min faciles, 3 min à intensité modérée et 1 min soutenue.", [["ErgData", "gqeqynbu"]]],
    10: ["10 × (2 min 30 s d’effort et 30 s de repos). Programme ces deux durées sur le moniteur.", [["ErgData", "yscwslqs"]]],
    11: ["10 000 m sur RowErg ou SkiErg.", [["RowErg ou SkiErg", "lyyknxl4"]]],
    12: ["4 000 m.", [["ErgData", "a6qmnqj1"]]],
    13: ["2 500 m, avec un changement de cadence tous les 500 m. RowErg : 22, 24, 26, 24, 22 coups/min. SkiErg : 32, 34, 36, 34, 32 coups/min.", []],
    15: ["15 × (1 min soutenue et 1 min facile).", [["ErgData", "nnc6sicl"]]],
    16: ["20 × 200 m avec repos de durée libre. Entre les intervalles, fais 10 répétitions d’un exercice au choix, par exemple des squats, des pompes ou des redressements assis.", [["ErgData", "23dao7nw"]]],
    17: ["3 000 m, 2 min de repos, 2 000 m, 1 min de repos, puis 1 000 m.", [["ErgData", "ijatlwhb"]]],
    18: ["4 séries de Tabata. Chaque série comprend 8 répétitions de 20 s d’effort et 10 s de repos. Change le réglage du volet de résistance à chaque série.", [["ErgData", "fsvextob"]]],
    20: ["20 min au total. Chaque minute, fais 10 coups soutenus.", []],
    22: ["Rameur ou SkiErg : 6 × 500 m, avec 2 minutes de repos entre les intervalles. Distance totale : 3 000 m.", []],
    23: ["Rameur ou SkiErg : 6–4–2–4–6 min, avec 1 minute de repos entre les intervalles.", [], "Pyramide inversée", "22 min d’effort · 4 min de repos · 26 min au total."],
    25: ["6 × (3 min soutenues et 3 min faciles).", [["ErgData", "1uhnfg1d"]]],
    26: ["5 tours en duo : pendant qu’une personne fait 30 calories sur l’ergomètre, l’autre fait des exercices au poids du corps, puis échangez. En solo, fais 90 s d’exercices au poids du corps à chaque tour. Exemples : planche, abdos, squats, pompes, chaise au mur, burpees ou fentes.", [["ErgData", "m39xjj0c"]]],
    27: ["5 min faciles, puis 4 × 1 000 m. Repos de 1 min entre les efforts de 1 000 m.", [["ErgData", "89niyil3"]]],
    28: ["300 calories.", [["ErgData", "juqpmktg"]]],
    29: ["30 min à ton effort maximal soutenable.", [["ErgData", "z9umolyz"]]]
};

export const conceptDays = [2,12,8,3,13,6,1,18,17,22,4,28,16,23,20,9,10,29,26,11,25,27,15,5]
    .map(sourceDay => {
        const [instruction, links, title, summary] = concept[sourceDay];
        return {sourceDay, instruction, title, summary, links: links.map(([label, id]) => ({
            label, url: "https://workout.ergdata.com/shared/" + id
        }))};
    });

export const elfDays = [
    ["La planche du lutin", "Accumuler 5 min de planche."],
    ["Le renne agile", "3 tours : 10 wipers, 10 primal pull-throughs, 10 dead bugs."],
    ["Le réveil des épaules", "3 tours : 5 Snow Angels, 5 World’s Greatest Stretches et 5 Twisted Crosses."],
    ["Le bonhomme de neige", "Accumuler 4 min de chaise au mur."],
    ["Les burpees du Père Noël", "50 burpees à son rythme."],
    ["Le lutin souple", "2 tours : 60 s de squat profond, 60 s de posture du pigeon par côté."],
    ["Le traîneau invisible", "3 tours : 15 glute bridges, 10 bird dogs, 20 s de hollow hold."],
    ["Le sapin immobile", "3 tours : 30 s de planche latérale par côté, 30 s de chaise au mur."],
    ["Les jambes du renne", "3 tours : 15 squats, 10 fentes arrière, 20 calf raises."],
    ["Le dégel", "10 cat-cows, 10 rotations thoraciques par côté, 10 inchworms, 2 min de mobilité libre."],
    ["Le ventre du Père Noël", "3 tours : 15 dead bugs, 15 reverse crunches, 20 s de hollow hold."],
    ["Le cadeau immobile", "Accumuler 2 min de hollow hold et 2 min d’arch hold."],
    ["La cheminée", "3 tours : 10 pompes, 10 shoulder taps, 5 inchworms."],
    ["Le renne en équilibre", "3 tours : 30 s d’équilibre par jambe, 10 single-leg RDL sans poids."],
    ["Les épaules du lutin", "3 tours : 10 scapular push-ups, 10 wall slides, 10 rotations thoraciques."],
    ["La tempête de neige", "AMRAP 8 min : 5 burpees, 10 squats, 15 jumping jacks."],
    ["Le flocon", "3 tours : 10 wipers, 10 bird dogs, 10 glute bridge marches."],
    ["Le traîneau gelé", "Accumuler 2 min de planche, 2 min de chaise au mur, 1 min de hollow hold."],
    ["Le repos du renne", "2 tours : 60 s de couch stretch par côté, 60 s de posture de l’enfant, 60 s de squat profond."],
    ["La fabrique de jouets", "EMOM 10 min : alterner 10 squats et 8 pompes."],
    ["Le lutin rampant", "3 tours : 10 primal pull-throughs, 20 pas de bear crawl, 10 crab reaches."],
    ["Le sapin solide", "Accumuler 2 min de planche latérale par côté."],
    ["Avant le réveillon", "10 min de mobilité complète au choix."],
    ["Le dernier défi du lutin", "AMRAP 10 min : 4 burpees, 8 fentes, 12 squats."]
];

export const exerciseHelp = {
    "wipers": "Assieds-toi, pieds au sol et genoux pliés. Bascule les deux genoux d’un côté pour former une position 90/90 (50/50), puis de l’autre. Appuie les mains derrière toi au besoin.",
    "primal pull-throughs": "Pars en planche haute, mains sous les épaules. Pousse dans les mains et monte les hanches vers l’arrière et le haut, comme en chien tête en bas. Reviens en planche pour terminer la répétition.",
    "dead bugs": "Sur le dos, bras vers le plafond et genoux pliés, tends un bras et la jambe opposée. Reviens et alterne.",
    "Snow Angels": "Allonge-toi sur le dos, genoux pliés. Fais glisser les bras le long du sol, des hanches jusqu’au-dessus de la tête, puis reviens sans forcer.",
    "World’s Greatest Stretches": "En fente, pose la main opposée au pied avant au sol. Tourne le haut du corps vers la jambe avant et lève le bras du même côté. Reviens, puis change de côté.",
    "Twisted Crosses": "Allonge-toi sur le ventre, les bras en T. Garde un bras au sol et pousse doucement avec l’autre main pour rouler sur le côté du bras tendu. Reviens au centre et alterne.",
    "posture du pigeon": "Au sol, replie une jambe devant toi et allonge l’autre derrière. Garde le mouvement confortable.",
    "glute bridges": "Sur le dos, genoux pliés, pousse dans les pieds pour lever les hanches, puis redescends.",
    "bird dogs": "À quatre pattes, tends un bras et la jambe opposée sans tourner le bassin, puis alterne.",
    "hollow hold": "Sur le dos, soulève légèrement les épaules et les jambes en gardant le bas du dos au sol. Plie les genoux au besoin.",
    "calf raises": "Monte sur la pointe des pieds, puis redescends lentement.",
    "cat-cows": "À quatre pattes, arrondis le dos, puis creuse-le doucement en alternance.",
    "rotations thoraciques": "Sur le côté, genoux pliés et superposés, ouvre le bras du dessus en tournant doucement le haut du dos.",
    "inchworms": "Debout, pose les mains au sol, avance-les jusqu’à la planche, puis ramène-les vers les pieds.",
    "reverse crunches": "Sur le dos, ramène les genoux vers la poitrine en décollant légèrement le bassin.",
    "arch hold": "Sur le ventre, décolle légèrement les bras et les jambes sans forcer le bas du dos.",
    "shoulder taps": "En planche, touche ton épaule opposée d’une main à la fois en gardant le bassin stable.",
    "single-leg RDL": "En équilibre sur une jambe, penche le buste en reculant les hanches et tends l’autre jambe derrière toi.",
    "scapular push-ups": "En planche, garde les bras tendus. Rapproche les omoplates, puis repousse le sol pour les écarter.",
    "wall slides": "Dos au mur, fais glisser les bras vers le haut, puis redescends sans cambrer le dos.",
    "jumping jacks": "Écarte les pieds et lève les bras, puis rapproche les pieds en baissant les bras. Fais la version sans saut au besoin.",
    "glute bridge marches": "Hanches levées en pont, soulève un pied puis l’autre sans laisser basculer le bassin.",
    "couch stretch": "En fente à genou, rapproche le pied arrière d’un mur et redresse doucement le buste.",
    "bear crawl": "Avance à quatre pattes, genoux légèrement décollés, en déplaçant une main et le pied opposé.",
    "crab reaches": "Assis, pieds et mains au sol, soulève les hanches et tends un bras au-dessus de la tête. Alterne.",
    "AMRAP": "Fais autant de tours que tu peux pendant le temps indiqué, à un rythme qui te permet de bien bouger.",
    "EMOM": "Au début de chaque minute, fais les répétitions prévues, puis repose-toi jusqu’à la minute suivante. Ici, fais les squats aux minutes impaires et les pompes aux minutes paires."
};
