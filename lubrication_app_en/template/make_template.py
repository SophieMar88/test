"""Generates the Excel data-entry template for lubrication data."""
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.comments import Comment
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "lubrication_data_template.xlsx"
wb = Workbook()
TEAL, INK = "0D6B5E", "17222C"
thin = Side(style="thin", color="C9CFC6"); box = Border(left=thin, right=thin, top=thin, bottom=thin)
H = lambda c: PatternFill("solid", fgColor=c)

# columns: (name, group, unit, required, explanation, example, width)
COLS = [
 ("id", "Identification", "", "recommended", "Unique sample identifier. Several rows with the same id = one TS–porosity profile (one row per porosity).", "L040a", 11),
 ("formulation", "Identification", "", "recommended", "Formulation name. Formulation + lubricant define a group: one model is fitted per group.", "F1 MCC-lactose", 18),
 ("lubricant_pct", "Identification", "% m/m", "recommended", "Lubricant concentration (e.g. 1 for 1% magnesium stearate).", "1", 12),
 ("stage", "Identification", "blend / ff", "yes", "blend = tablet made from the blend alone; ff = tablet made from the blend after passing through the feed frame. Empty = blend.", "blend", 9),
 ("blender", "Identification", "", "recommended", "Blender name (bin_1L, mini_blender, prod_100L…). Used for grouping and for proposing times.", "bin_1L", 14),
 ("blender_type", "Identification", "", "no", "Write turbula for a Turbula (factor 1.5 on V^(1/3)). Leave empty otherwise.", "", 12),
 ("role", "Identification", "calib / valid", "recommended", "calib = used to fit the model; valid = batch kept aside to check the prediction (other scale, other blender). Empty = calib.", "calib", 10),
 ("V_cm3", "Blending process", "cm³", "yes (blend)", "Blender volume. Always use the same unit (cm³).", "1000", 10),
 ("H", "Blending process", "0 to 1", "yes (blend)", "Headspace fraction = 1 − powder volume / blender volume.", "0.5", 7),
 ("N_rpm", "Blending process", "rpm", "yes (blend)", "Blender rotation speed.", "20", 9),
 ("t_min", "Blending process", "min", "yes (if R_rev empty)", "Blending time. t = 0 for the unblended point (K = 0).", "2", 9),
 ("R_rev", "Blending process", "revs", "alternative", "Number of revolutions if you know it; otherwise leave empty: R = N × t.", "", 9),
 ("radius_m", "Blending process", "m", "if high intensity", "Blender radius (to compute the Froude number Fr = ω²r/g).", "0.16", 10),
 ("porosity", "Measurement", "0 to 1", "recommended", "Tablet porosity ε = 1 − ρ_tablet/ρ_true. Several porosities per id (0.10 to 0.20) allow TS to be read at ε = 0.15. Empty = TS already at ε = 0.15.", "0.13", 9),
 ("TS_MPa", "Measurement", "MPa", "yes", "Measured tensile strength: TS = 2F/(π·D·t) (diametral compression, flat tablet).", "5.38", 9),
 ("blend_K", "Feed frame", "", "yes (ff)", "Blend K before the feed frame (K = V^(1/3)·H·R).", "", 9),
 ("ff_rpm", "Feed frame", "rpm", "yes (ff)", "Feed-frame paddle speed.", "", 9),
 ("rp_m", "Feed frame", "m", "yes (ff)", "Paddle radius.", "", 8),
 ("tF_s", "Feed frame", "s", "yes (ff)", "Residence time of the powder in the feed frame (to be measured).", "", 8),
 ("Np", "Feed frame", "", "yes (ff)", "Number of paddles.", "", 6),
]
GFILL = {"Identification": "3F5B73", "Blending process": TEAL, "Measurement": "B45F06", "Feed frame": "6A4C93"}

# ---------------- Instructions
ws = wb.active; ws.title = "Instructions"
ws.sheet_view.showGridLines = False
ws.column_dimensions["A"].width = 24; ws.column_dimensions["B"].width = 20; ws.column_dimensions["C"].width = 14; ws.column_dimensions["D"].width = 20; ws.column_dimensions["E"].width = 78
r = 1
ws.cell(r, 1, "Data-entry template: tablet lubrication").font = Font(size=16, bold=True, color=TEAL); r += 1
ws.cell(r, 1, "One row per tablet (or per batch). Fill in the “Data” sheet, then import the file as is into the Lubrication calibrator (Data step).").alignment = Alignment(wrap_text=True)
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
title("How to fill in")
for t in [
 "1. Write only in the “Data” sheet, from row 2. Do not rename, move or delete the columns of row 1.",
 "2. One row = one tablet. For a TS–porosity profile, repeat the same id on several rows, changing porosity and TS_MPa (at least 3 porosities bracketing 0.15, e.g. 0.10; 0.13; 0.17; 0.20).",
 "3. Leave empty the columns that do not apply to you (e.g. the feed-frame part for a blend-only experiment).",
 "4. Always use the same units: V in cm³, speeds in rpm, times in minutes, radii in metres, TS in MPa. Decimals with a comma or a point are accepted.",
 "5. Do not merge cells and do not add a title row or a total row in “Data”. The “Filled example” sheet shows what a correct entry looks like.",
 "6. Keep validation batches (role = valid) separate from calibration batches: do not use them to fit the model.",
 "7. Save as .xlsx (or export the “Data” sheet as CSV), then import the file into the app: the “Evaluation” step tells you whether to redo, complete or carry on."]: line(t)
r += 1; title("Calculations to do before entering data")
line("TS (MPa) = 2·F / (π·D·t), where F is the breaking force in diametral compression (N), D the diameter (mm) and t the thickness (mm) of the flat tablet. For a convex tablet, use the appropriate formula.")
line("Porosity ε = 1 − ρ_tablet / ρ_true, with ρ_tablet = mass / (π·D²·t/4) and ρ_true the true density of the blend (helium pycnometer).")
line("Number of revolutions R = N × t. K = V^(1/3) × H × R (× 1.5 on V^(1/3) for a Turbula). The “Experiment plan” sheet computes the R values and times to test.")
r += 1; title("Minimum experiment plan")
hdr = ["Experiment", "When", "Levels", "Replicates", "What to record"]
for j, t in enumerate(hdr, 1):
    c = ws.cell(r, j, t); c.font = Font(bold=True); c.fill = H("E4EEEA"); c.border = box
r += 1
plan = [
 ("A. Lubrication curve in the lab", "always", "6 to 8 K levels: one at K ≈ 0, 3 to 4 in the decay, 2 on the plateau (K ≥ 3/γ)", "2 on at least 3 levels", "V, H, N, t (or R), TS at 3 to 4 porosities per sample"),
 ("B. High-intensity blending", "if Fr > 1 (mini-blender)", "at least 3 speeds, 4 to 5 times per speed, plus K = 0", "1 to 2", "blender radius, N, t, TS"),
 ("C. Feed frame", "if the feed frame is studied", "at least 2 blend K × 3 paddle speeds", "2 per condition", "stage = ff, blend_K, ff_rpm, rp_m, tF_s, Np, TS"),
 ("D. Validation batches", "always", "3 to 5 batches at another scale or in another blender, set at the predicted R; 2 feed-frame batches", "1", "role = valid, same columns as above"),
]
for p in plan:
    for j, t in enumerate(p, 1):
        c = ws.cell(r, j, t); c.alignment = Alignment(wrap_text=True, vertical="top"); c.border = box
    ws.row_dimensions[r].height = 62; r += 1
r += 1; title("Column dictionary of the “Data” sheet")
for j, t in enumerate(["Column", "Group", "Unit", "Required", "Explanation"], 1):
    c = ws.cell(r, j, t); c.font = Font(bold=True); c.fill = H("E4EEEA"); c.border = box
r += 1
for n, g, u, ob, ex, _, _ in COLS:
    for j, t in enumerate([n, g, u, ob, ex], 1):
        c = ws.cell(r, j, t); c.alignment = Alignment(wrap_text=True, vertical="top"); c.border = box
        if j == 1: c.font = Font(bold=True, color=GFILL[g])
    ws.row_dimensions[r].height = 15 * (1 + len(ex) // 70); r += 1

# ---------------- Data
wd = wb.create_sheet("Data")
for j, (n, g, u, ob, ex, eg, w) in enumerate(COLS, 1):
    c = wd.cell(1, j, n); c.font = Font(bold=True, color="FFFFFF"); c.fill = H(GFILL[g]); c.alignment = Alignment(horizontal="center", vertical="center")
    c.comment = Comment(f"{ex}\nUnit: {u or '–'}  ·  Required: {ob}", "Template"); c.comment.width = 320; c.comment.height = 120
    wd.column_dimensions[get_column_letter(j)].width = w
    for i in range(2, 502): wd.cell(i, j).border = box
wd.row_dimensions[1].height = 24; wd.freeze_panes = "B2"
def dv(rng, formula, msg):
    d = DataValidation(type="list", formula1=formula, allow_blank=True, showErrorMessage=True, errorTitle="Value not recognised", error=msg); wd.add_data_validation(d); d.add(rng)
dv("D2:D501", '"blend,ff"', "Write blend or ff.")
dv("G2:G501", '"calib,valid"', "Write calib or valid.")
d = DataValidation(type="decimal", operator="greaterThan", formula1="0", allow_blank=True, showErrorMessage=True, errorTitle="Invalid TS", error="TS must be a positive number in MPa."); wd.add_data_validation(d); d.add("O2:O501")
d = DataValidation(type="decimal", operator="between", formula1="0", formula2="1", allow_blank=True, showErrorMessage=True, errorTitle="Value out of range", error="Between 0 and 1."); wd.add_data_validation(d); d.add("I2:I501"); d.add("N2:N501")

# ---------------- Filled example
we = wb.create_sheet("Filled example")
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
we.cell(len(rows) + 3, 1, "Fictitious example: do not copy it as is. The L040a rows form a TS–porosity profile (same id, 4 porosities). L000a is the unblended point (t = 0). P25 is a validation batch.").font = Font(italic=True, color="555555")

# ---------------- Experiment plan (formulas)
wp = wb.create_sheet("Experiment plan")
wp.sheet_view.showGridLines = False
for col, w in zip("ABCDEF", (36, 14, 14, 16, 18, 40)): wp.column_dimensions[col].width = w
wp["A1"] = "Planner for the lubrication levels to test"; wp["A1"].font = Font(size=14, bold=True, color=TEAL)
wp["A2"] = "Fill in the yellow cells. The proposed K levels cover the start, the decay and the plateau of the curve."; wp.merge_cells("A2:F2")
inp = [("Blender volume V (cm³)", 1000), ("Headspace H (0 to 1)", 0.5), ("Speed N (rpm)", 20), ("Turbula? (1 = yes, 0 = no)", 0), ("Estimated γ (provisional)", 0.0025)]
for i, (lab, v) in enumerate(inp, 4):
    wp.cell(i, 1, lab); c = wp.cell(i, 2, v); c.fill = H("FFF2CC"); c.border = box
wp["F8"] = "Starting value, to be replaced by the fitted γ after a first run."; wp["F8"].font = Font(italic=True, color="555555")
wp["A10"] = "K per revolution"; wp["B10"] = "=IF(B7=1,1.5,1)*B4^(1/3)*B5"; wp["B10"].number_format = "0.000"
heads = ["Position on the curve", "Factor (× 1/γ)", "Target K", "Revolutions R (rounded up)", "Time (min)", "Role"]
for j, t in enumerate(heads, 1):
    c = wp.cell(12, j, t); c.font = Font(bold=True, color="FFFFFF"); c.fill = H(TEAL); c.alignment = Alignment(wrap_text=True)
levels = [("Unblended", 0, "Fixes σmax"), ("Start of decay", 0.3, "Decay"), ("Decay", 0.7, "Decay"), ("Decay", 1.2, "Decay"), ("Decay", 1.8, "Decay"), ("End of decay", 2.6, "Decay"), ("Plateau", 3.5, "Fixes σmin"), ("Plateau", 4.6, "Fixes σmin")]
for i, (lab, fct, role) in enumerate(levels, 13):
    wp.cell(i, 1, lab); wp.cell(i, 2, fct); wp.cell(i, 3, f"=B{i}/$B$8"); wp.cell(i, 4, f"=ROUNDUP(C{i}/$B$10,0)"); wp.cell(i, 5, f"=D{i}/$B$6"); wp.cell(i, 6, role)
    wp.cell(i, 3).number_format = "0"; wp.cell(i, 5).number_format = "0.0"
    for j in range(1, 7): wp.cell(i, j).border = box
wp["A22"] = "Run at least 3 levels in duplicate. Copy V, H, N and t (or R) into the “Data” sheet."; wp.merge_cells("A22:F22"); wp["A22"].font = Font(italic=True)
wb.active = 0
wb.save(OUT); print("ok", OUT)
