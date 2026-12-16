"""Génère le modèle Excel de saisie des données de lubrification."""
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.comments import Comment
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "modele_donnees_lubrification.xlsx"
wb = Workbook()
TEAL, INK = "0D6B5E", "17222C"
thin = Side(style="thin", color="C9CFC6"); box = Border(left=thin, right=thin, top=thin, bottom=thin)
H = lambda c: PatternFill("solid", fgColor=c)

# colonnes : (nom, groupe, unité, obligatoire, explication, exemple, largeur)
COLS = [
 ("id", "Identification", "", "recommandé", "Identifiant unique de l'échantillon. Plusieurs lignes avec le même id = un profil TS–porosité (une ligne par porosité).", "L040a", 11),
 ("formulation", "Identification", "", "recommandé", "Nom de la formulation. Formulation + lubrifiant définissent un groupe : un modèle est ajusté par groupe.", "F1 MCC-lactose", 18),
 ("lubricant_pct", "Identification", "% m/m", "recommandé", "Concentration de lubrifiant (par exemple 1 pour 1 % de stéarate de magnésium).", "1", 12),
 ("stage", "Identification", "blend / ff", "oui", "blend = comprimé issu du mélange seul ; ff = comprimé issu du mélange puis passé au feed frame. Vide = blend.", "blend", 9),
 ("blender", "Identification", "", "recommandé", "Nom du mélangeur (bin_1L, mini_blender, prod_100L…). Sert à regrouper et à proposer les durées.", "bin_1L", 14),
 ("blender_type", "Identification", "", "non", "Écrire turbula pour un Turbula (facteur 1,5 sur V^(1/3)). Laisser vide sinon.", "", 12),
 ("role", "Identification", "calib / valid", "recommandé", "calib = sert à ajuster le modèle ; valid = lot gardé de côté pour vérifier la prédiction (autre scale, autre mélangeur). Vide = calib.", "calib", 10),
 ("V_cm3", "Procédé de mélange", "cm³", "oui (blend)", "Volume du mélangeur. Utilisez toujours la même unité (cm³).", "1000", 10),
 ("H", "Procédé de mélange", "0 à 1", "oui (blend)", "Fraction de headspace = 1 − volume de poudre / volume du mélangeur.", "0.5", 7),
 ("N_rpm", "Procédé de mélange", "rpm", "oui (blend)", "Vitesse de rotation du mélangeur.", "20", 9),
 ("t_min", "Procédé de mélange", "min", "oui (si R_rev vide)", "Temps de mélange. t = 0 pour le point sans mélange (K = 0).", "2", 9),
 ("R_rev", "Procédé de mélange", "tours", "alternative", "Nombre de tours si vous le connaissez ; sinon laisser vide : R = N × t.", "", 9),
 ("radius_m", "Procédé de mélange", "m", "si haute intensité", "Rayon du mélangeur (pour calculer le nombre de Froude Fr = ω²r/g).", "0.16", 10),
 ("porosity", "Mesure", "0 à 1", "recommandé", "Porosité du comprimé ε = 1 − ρ_comprimé/ρ_vrai. Plusieurs porosités par id (de 0,10 à 0,20) permettent de lire la TS à ε = 0,15. Vide = TS déjà à ε = 0,15.", "0.13", 9),
 ("TS_MPa", "Mesure", "MPa", "oui", "Résistance à la traction mesurée : TS = 2F/(π·D·t) (compression diamétrale, comprimé plat).", "5.38", 9),
 ("blend_K", "Feed frame", "", "oui (ff)", "K du mélange avant passage au feed frame (K = V^(1/3)·H·R).", "", 9),
 ("ff_rpm", "Feed frame", "rpm", "oui (ff)", "Vitesse des palettes du feed frame.", "", 9),
 ("rp_m", "Feed frame", "m", "oui (ff)", "Rayon des palettes.", "", 8),
 ("tF_s", "Feed frame", "s", "oui (ff)", "Temps de séjour de la poudre dans le feed frame (à mesurer).", "", 8),
 ("Np", "Feed frame", "", "oui (ff)", "Nombre de palettes.", "", 6),
]
GFILL = {"Identification": "3F5B73", "Procédé de mélange": TEAL, "Mesure": "B45F06", "Feed frame": "6A4C93"}

# ---------------- Instructions
ws = wb.active; ws.title = "Instructions"
ws.sheet_view.showGridLines = False
ws.column_dimensions["A"].width = 24; ws.column_dimensions["B"].width = 20; ws.column_dimensions["C"].width = 14; ws.column_dimensions["D"].width = 20; ws.column_dimensions["E"].width = 78
r = 1
ws.cell(r, 1, "Modèle de saisie : lubrification des comprimés").font = Font(size=16, bold=True, color=TEAL); r += 1
ws.cell(r, 1, "Une ligne par comprimé (ou par lot). Remplissez l'onglet « Données », puis importez le fichier tel quel dans le Calibrateur de lubrification (étape 1).").alignment = Alignment(wrap_text=True)
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=5); ws.row_dimensions[r].height = 30; r += 2
def title(t):
    global r
    c = ws.cell(r, 1, t); c.font = Font(bold=True, size=12, color="FFFFFF"); 
    for j in range(1, 6): ws.cell(r, j).fill = H(TEAL)
    r += 1
def line(t, h=None):
    global r
    c = ws.cell(r, 1, t); c.alignment = Alignment(wrap_text=True, vertical="top"); ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=5)
    ws.row_dimensions[r].height = h or (15 * (1 + len(t) // 120)); r += 1
title("Comment remplir")
for t in [
 "1. N'écrivez que dans l'onglet « Données », à partir de la ligne 2. Ne renommez pas, ne déplacez pas et ne supprimez pas les colonnes de la ligne 1.",
 "2. Une ligne = un comprimé. Pour un profil TS–porosité, répétez le même id sur plusieurs lignes en changeant porosity et TS_MPa (au moins 3 porosités encadrant 0,15, par exemple 0,10 ; 0,13 ; 0,17 ; 0,20).",
 "3. Laissez vides les colonnes qui ne vous concernent pas (par exemple la partie feed frame pour un essai de mélange seul).",
 "4. Utilisez toujours les mêmes unités : V en cm³, vitesses en rpm, temps en minutes, rayons en mètres, TS en MPa. Les décimales avec virgule ou avec point sont acceptées.",
 "5. Ne fusionnez pas de cellules et n'ajoutez ni ligne de titre ni ligne de total dans « Données ». L'onglet « Exemple rempli » montre à quoi ressemble une saisie correcte.",
 "6. Gardez les lots de validation (role = valid) séparés des lots de calibration : ne les utilisez pas pour ajuster le modèle.",
 "7. Enregistrez en .xlsx (ou exportez l'onglet « Données » en CSV), puis importez le fichier dans l'appli : l'étape « Évaluation » dit s'il faut refaire, compléter ou continuer."]: line(t)
r += 1; title("Calculs à faire avant la saisie")
line("TS (MPa) = 2·F / (π·D·t), avec F la force de rupture en compression diamétrale (N), D le diamètre (mm) et t l'épaisseur (mm) du comprimé plat. Pour un comprimé bombé, utiliser la formule adaptée.")
line("Porosité ε = 1 − ρ_comprimé / ρ_vrai, avec ρ_comprimé = masse / (π·D²·t/4) et ρ_vrai la masse volumique vraie du mélange (pycnomètre à hélium).")
line("Nombre de tours R = N × t. K = V^(1/3) × H × R (× 1,5 sur V^(1/3) pour un Turbula). L'onglet « Plan d'expériences » calcule les R et durées à tester.")
r += 1; title("Plan d'expériences minimal")
hdr = ["Expérience", "Quand", "Niveaux", "Répétitions", "À relever"]
for j, t in enumerate(hdr, 1):
    c = ws.cell(r, j, t); c.font = Font(bold=True); c.fill = H("E4EEEA"); c.border = box
r += 1
plan = [
 ("A. Courbe de lubrification au laboratoire", "toujours", "6 à 8 niveaux de K : un à K ≈ 0, 3 à 4 dans la décroissance, 2 sur le plateau (K ≥ 3/γ)", "2 sur au moins 3 niveaux", "V, H, N, t (ou R), TS à 3 à 4 porosités par échantillon"),
 ("B. Mélange haute intensité", "si Fr > 1 (mini-blender)", "au moins 3 vitesses, 4 à 5 durées par vitesse, plus K = 0", "1 à 2", "rayon du mélangeur, N, t, TS"),
 ("C. Feed frame", "si le feed frame est étudié", "au moins 2 K de mélange × 3 vitesses de palettes", "2 par condition", "stage = ff, blend_K, ff_rpm, rp_m, tF_s, Np, TS"),
 ("D. Lots de validation", "toujours", "3 à 5 lots à un autre scale ou dans un autre mélangeur, réglés aux R prédits ; 2 lots feed frame", "1", "role = valid, mêmes colonnes que ci-dessus"),
]
for p in plan:
    for j, t in enumerate(p, 1):
        c = ws.cell(r, j, t); c.alignment = Alignment(wrap_text=True, vertical="top"); c.border = box
    ws.row_dimensions[r].height = 62; r += 1
r += 1; title("Dictionnaire des colonnes de l'onglet « Données »")
for j, t in enumerate(["Colonne", "Groupe", "Unité", "Obligatoire", "Explication"], 1):
    c = ws.cell(r, j, t); c.font = Font(bold=True); c.fill = H("E4EEEA"); c.border = box
r += 1
for n, g, u, ob, ex, _, _ in COLS:
    for j, t in enumerate([n, g, u, ob, ex], 1):
        c = ws.cell(r, j, t); c.alignment = Alignment(wrap_text=True, vertical="top"); c.border = box
        if j == 1: c.font = Font(bold=True, color=GFILL[g])
    ws.row_dimensions[r].height = 15 * (1 + len(ex) // 70); r += 1

# ---------------- Données
wd = wb.create_sheet("Données")
for j, (n, g, u, ob, ex, eg, w) in enumerate(COLS, 1):
    c = wd.cell(1, j, n); c.font = Font(bold=True, color="FFFFFF"); c.fill = H(GFILL[g]); c.alignment = Alignment(horizontal="center", vertical="center")
    c.comment = Comment(f"{ex}\nUnité : {u or '–'}  ·  Obligatoire : {ob}", "Modèle"); c.comment.width = 320; c.comment.height = 120
    wd.column_dimensions[get_column_letter(j)].width = w
    for i in range(2, 502): wd.cell(i, j).border = box
wd.row_dimensions[1].height = 24; wd.freeze_panes = "B2"
def dv(rng, formula, msg):
    d = DataValidation(type="list", formula1=formula, allow_blank=True, showErrorMessage=True, errorTitle="Valeur non reconnue", error=msg); wd.add_data_validation(d); d.add(rng)
dv("D2:D501", '"blend,ff"', "Écrire blend ou ff.")
dv("G2:G501", '"calib,valid"', "Écrire calib ou valid.")
d = DataValidation(type="decimal", operator="greaterThan", formula1="0", allow_blank=True, showErrorMessage=True, errorTitle="TS invalide", error="La TS doit être un nombre positif en MPa."); wd.add_data_validation(d); d.add("O2:O501")
d = DataValidation(type="decimal", operator="between", formula1="0", formula2="1", allow_blank=True, showErrorMessage=True, errorTitle="Valeur hors plage", error="Entre 0 et 1."); wd.add_data_validation(d); d.add("I2:I501"); d.add("N2:N501")

# ---------------- Exemple rempli
we = wb.create_sheet("Exemple rempli")
for j, (n, g, *_r) in enumerate(COLS, 1):
    c = we.cell(1, j, n); c.font = Font(bold=True, color="FFFFFF"); c.fill = H(GFILL[g]); c.alignment = Alignment(horizontal="center")
    we.column_dimensions[get_column_letter(j)].width = COLS[j - 1][6]
ex = lambda **k: [k.get(n, "") for n, *_ in COLS]
rows = []
for e, ts in [(0.10, 5.37), (0.13, 4.31), (0.17, 2.83), (0.20, 2.27)]:
    rows.append(ex(id="L040a", formulation="F1 MCC-lactose", lubricant_pct=1, stage="blend", blender="bin_1L", role="calib", V_cm3=1000, H=0.5, N_rpm=20, t_min=10, radius_m=0.16, porosity=e, TS_MPa=ts))
rows.append(ex(id="L000a", formulation="F1 MCC-lactose", lubricant_pct=1, stage="blend", blender="bin_1L", role="calib", V_cm3=1000, H=0.5, N_rpm=20, t_min=0, radius_m=0.16, TS_MPa=4.58))
rows.append(ex(id="M300-0.25", formulation="F1 MCC-lactose", lubricant_pct=1, stage="blend", blender="mini_blender", role="calib", V_cm3=1000, H=0.2, N_rpm=300, t_min=0.25, radius_m=0.12, TS_MPa=1.71))
rows.append(ex(id="P25", formulation="F1 MCC-lactose", lubricant_pct=1, stage="blend", blender="prod_100L", role="valid", V_cm3=100000, H=0.5, N_rpm=15, R_rev=25, radius_m=0.5, TS_MPa=2.20))
rows.append(ex(id="FF100-50-1", formulation="F1 MCC-lactose", lubricant_pct=1, stage="ff", blender="bin_1L", role="calib", blend_K=100, ff_rpm=50, rp_m=0.05, tF_s=20, Np=10, TS_MPa=2.39))
for i, rw in enumerate(rows, 2):
    for j, v in enumerate(rw, 1): we.cell(i, j, v if v != "" else None)
we.cell(len(rows) + 3, 1, "Exemple fictif : à ne pas recopier tel quel. Les lignes L040a forment un profil TS–porosité (même id, 4 porosités). L000a est le point sans mélange (t = 0). P25 est un lot de validation.").font = Font(italic=True, color="555555")

# ---------------- Plan d'expériences (formules)
wp = wb.create_sheet("Plan d'expériences")
wp.sheet_view.showGridLines = False
for col, w in zip("ABCDEF", (36, 14, 14, 16, 18, 40)): wp.column_dimensions[col].width = w
wp["A1"] = "Planificateur des niveaux de lubrification à tester"; wp["A1"].font = Font(size=14, bold=True, color=TEAL)
wp["A2"] = "Renseignez les cellules jaunes. Les niveaux de K proposés couvrent le départ, la décroissance et le plateau de la courbe."; wp.merge_cells("A2:F2")
inp = [("Volume du mélangeur V (cm³)", 1000), ("Headspace H (0 à 1)", 0.5), ("Vitesse N (rpm)", 20), ("Turbula ? (1 = oui, 0 = non)", 0), ("γ estimé (provisoire)", 0.0025)]
for i, (lab, v) in enumerate(inp, 4):
    wp.cell(i, 1, lab); c = wp.cell(i, 2, v); c.fill = H("FFF2CC"); c.border = box
wp["F8"] = "Valeur de départ à remplacer par le γ ajusté après un premier essai."; wp["F8"].font = Font(italic=True, color="555555")
wp["A10"] = "K par tour"; wp["B10"] = "=IF(B7=1,1.5,1)*B4^(1/3)*B5"; wp["B10"].number_format = "0.000"
heads = ["Position sur la courbe", "Facteur (× 1/γ)", "K cible", "Tours R (arrondi)", "Durée (min)", "Rôle"]
for j, t in enumerate(heads, 1):
    c = wp.cell(12, j, t); c.font = Font(bold=True, color="FFFFFF"); c.fill = H(TEAL); c.alignment = Alignment(wrap_text=True)
levels = [("Sans mélange", 0, "Fixe σmax"), ("Début de décroissance", 0.3, "Décroissance"), ("Décroissance", 0.7, "Décroissance"), ("Décroissance", 1.2, "Décroissance"), ("Décroissance", 1.8, "Décroissance"), ("Fin de décroissance", 2.6, "Décroissance"), ("Plateau", 3.5, "Fixe σmin"), ("Plateau", 4.6, "Fixe σmin")]
for i, (lab, fct, role) in enumerate(levels, 13):
    wp.cell(i, 1, lab); wp.cell(i, 2, fct); wp.cell(i, 3, f"=B{i}/$B$8"); wp.cell(i, 4, f"=ROUNDUP(C{i}/$B$10,0)"); wp.cell(i, 5, f"=D{i}/$B$6"); wp.cell(i, 6, role)
    wp.cell(i, 3).number_format = "0"; wp.cell(i, 5).number_format = "0.0"
    for j in range(1, 7): wp.cell(i, j).border = box
wp["A22"] = "Faire chaque niveau en double au moins pour 3 niveaux. Reporter V, H, N et t (ou R) dans l'onglet « Données »."; wp.merge_cells("A22:F22"); wp["A22"].font = Font(italic=True)
wb.active = 0
wb.save(OUT); print("ok", OUT)
