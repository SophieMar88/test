"""Etudes de cas FICTIVES pour illustrer la procedure KM / KM etendu / KM + feed frame.
Toutes les donnees sont simulees (graine fixe) ; les parametres 'vrais' servent uniquement a generer les donnees.
Usage : python3 make_case_studies.py   -> figures/*.png + results.json
"""
import json, os
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
from scipy.optimize import curve_fit

OUT = os.path.dirname(os.path.abspath(__file__))
FIG = os.path.join(OUT, "figures"); os.makedirs(FIG, exist_ok=True)
rng = np.random.default_rng(42)
C = dict(blue="#0072B2", orange="#E69F00", green="#009E73", red="#D55E00", purple="#CC79A7", sky="#56B4E9", grey="#555555")
plt.rcParams.update({"font.size": 9, "axes.spines.top": False, "axes.spines.right": False, "axes.grid": True,
                     "grid.alpha": .25, "figure.dpi": 100, "savefig.dpi": 200, "legend.frameon": False})
SIG = 0.075   # ecart-type de mesure de TS (MPa), fictif
R = {}   # resultats chiffres pour le document
def save(fig, name):
    fig.savefig(os.path.join(FIG, name), bbox_inches="tight"); plt.close(fig)

def km(K, smax, smin, g): return smin + (smax - smin) * np.exp(-g * K)
def km_inv(s, smax, smin, g): return -np.log((s - smin) / (smax - smin)) / g
def fit_km(K, s, p0=(4.5, 1.5, 0.003)):
    p, cov = curve_fit(km, K, s, p0=p0, bounds=([1, 0, 1e-5], [10, 5, .1]), maxfev=20000)
    return p, cov
def band(K, p, cov, n=2000):
    ps = rng.multivariate_normal(p, cov, n); ys = np.array([km(K, *q) for q in ps])
    return np.percentile(ys, [2.5, 97.5], axis=0)

# ------------------------------------------------------------------ cas 1 : KM (lab = bin 1 L, 20 rpm)
TRUE = dict(smax=4.6, smin=1.4, g=0.0025)       # formulation F1 (MCC/lactose + 1 % MgSt), fictive
V_LAB, H_LAB = 1000.0, 0.5                       # cm3 (unite coherente a documenter), fraction headspace
KPR_LAB = round(V_LAB ** (1 / 3) * H_LAB, 6)               # K par tour = 5
Rlab = np.array([0, 10, 20, 40, 80, 160, 320, 640]); Klab = KPR_LAB * Rlab
eps = np.array([.10, .13, .17, .20]); B_TRUE = 8.5
prof, Kdat, sdat, rep = [], [], [], []
for k in Klab:
    for r in (1, 2):
        st = km(k, **{"smax": TRUE["smax"], "smin": TRUE["smin"], "g": TRUE["g"]})
        s0 = st * np.exp(B_TRUE * .15)
        y = s0 * np.exp(-B_TRUE * eps) * np.exp(rng.normal(0, .05, eps.size))
        b, a = np.polyfit(eps, np.log(y), 1)              # Ryshkewitsch-Duckworth lineaire
        sstar = np.exp(a + b * .15)
        prof.append((k, r, y, np.exp(a), -b)); Kdat.append(k); sdat.append(sstar); rep.append(r)
Kdat, sdat, rep = map(np.array, (Kdat, sdat, rep))
p1, cov1 = fit_km(Kdat, sdat); se1 = np.sqrt(np.diag(cov1))
res1 = sdat - km(Kdat, *p1); rmse1 = np.sqrt(np.mean(res1 ** 2))
# ecart-type de repetabilite (paires)
sd_rep = np.sqrt(np.mean([(sdat[(Kdat == k) & (rep == 1)][0] - sdat[(Kdat == k) & (rep == 2)][0]) ** 2 / 2 for k in Klab]))
beta1 = (p1[0] - p1[1]) / p1[0]
R["c1"] = dict(smax=p1[0], smin=p1[1], g=p1[2], se=list(se1), rmse=rmse1, sd_rep=sd_rep, beta=beta1,
               kpr_lab=KPR_LAB, data=[[float(k), float(r), float(s)] for k, r, s in zip(Kdat, rep, sdat)])

# Fig 1 : profils TS-porosite
fig, ax = plt.subplots(figsize=(6.2, 3.6))
cols = plt.cm.viridis(np.linspace(0, .85, 4)); show = [0, 50, 200, 1600]
e = np.linspace(.08, .22, 50)
for c_, kk in zip(cols, show):
    pts = [q for q in prof if q[0] == kk]
    for q in pts: ax.plot(eps, q[2], "o", color=c_, ms=4, alpha=.8)
    q = pts[0]; ax.plot(e, q[3] * np.exp(-q[4] * e), "-", color=c_, lw=1.2, label=f"K = {kk:g}   (b = {q[4]:.1f})")
ax.axvline(.15, color=C["grey"], ls="--", lw=1); ax.text(.1505, ax.get_ylim()[1] * .92, "ε = 0,15", color=C["grey"], fontsize=8)
ax.set_yscale("log"); ax.set_xlabel("Porosité ε (–)"); ax.set_ylabel("Résistance à la traction TS (MPa)")
ax.set_title("Étape 3 de la calibration KM : profils TS–porosité et lecture de σ* à ε = 0,15", fontsize=9, loc="left")
ax.legend(fontsize=8); ax.set_yticks([1, 2, 3, 5, 8]); ax.set_yticklabels(["1", "2", "3", "5", "8"]); ax.minorticks_off()
save(fig, "fig01_profils_ts_porosite.png")

# Fig 2 : ajustement KM
fig, ax = plt.subplots(figsize=(6.2, 3.6)); Kg = np.linspace(0, 3300, 300); lo, hi = band(Kg, p1, cov1)
ax.fill_between(Kg, lo, hi, color=C["blue"], alpha=.18, label="IC 95 % du modèle")
ax.plot(Kg, km(Kg, *p1), color=C["blue"], lw=1.6, label="Ajustement KM (éq. 1)")
for r_, m in ((1, "o"), (2, "s")): ax.plot(Kdat[rep == r_], sdat[rep == r_], m, color=C["red"], ms=5, label=f"Mesures, répétition {r_}")
ax.axhline(p1[0], color=C["green"], ls=":", lw=1); ax.axhline(p1[1], color=C["green"], ls=":", lw=1)
ax.text(2000, p1[0] + .06, f"σmax = {p1[0]:.2f} MPa", color=C["green"], fontsize=8)
ax.text(2000, p1[1] - .3, f"σmin = {p1[1]:.2f} MPa", color=C["green"], fontsize=8)
ax.annotate(f"γ = {p1[2]:.4f}\nβ = {beta1:.2f}", xy=(300, km(300, *p1)), xytext=(900, 3.6), fontsize=8,
            arrowprops=dict(arrowstyle="->", color=C["grey"]))
ax.set_xlabel("K = V^(1/3)·H·R"); ax.set_ylabel("TS à ε = 0,15 (MPa)"); ax.set_ylim(0, 5.5); ax.legend(fontsize=8)
ax.set_title("Calibration KM : TS à ε = 0,15 en fonction de K (données fictives)", fontsize=9, loc="left")
save(fig, "fig02_calibration_km.png")

# Fig 3 : validation interne (residus + validation croisee leave-one-K-out)
loo = []
for k in Klab:
    m = Kdat != k
    try: pp, _ = fit_km(Kdat[m], sdat[m])
    except Exception: pp = np.array([np.nan] * 3)
    loo.append((k, km(k, *pp), sdat[Kdat == k].mean()))
loo = np.array(loo); loo_err = loo[:, 1] - loo[:, 2]
R["c1"]["loo"] = [[float(a), float(b), float(c)] for a, b, c in loo]
fig, ax = plt.subplots(1, 2, figsize=(6.6, 3.1))
ax[0].axhline(0, color="k", lw=.8); ax[0].axhspan(-2 * sd_rep, 2 * sd_rep, color=C["sky"], alpha=.25, label="± 2 écarts-types de répétabilité")
ax[0].plot(Kdat, res1, "o", color=C["red"], ms=4); ax[0].set_xscale("symlog", linthresh=50); ax[0].set_xticks([0, 100, 1000]); ax[0].set_xticklabels(["0", "100", "1000"])
ax[0].set_xlabel("K"); ax[0].set_ylabel("Résidu (MPa)"); ax[0].set_title("Résidus de l'ajustement", fontsize=9, loc="left"); ax[0].legend(fontsize=7)
ax[1].plot([1, 5], [1, 5], "k-", lw=.8); ax[1].errorbar(loo[:, 2], loo[:, 1], yerr=2 * sd_rep, fmt="o", color=C["blue"], ms=4, capsize=2, lw=.8)
for k, a, b in loo[[0, -1]]: ax[1].annotate(f"K={k:g}", (b, a), fontsize=7, xytext=(4, -9), textcoords="offset points")
ax[1].set_xlabel("TS mesurée (MPa)"); ax[1].set_ylabel("TS prédite, niveau K exclu (MPa)"); ax[1].set_title("Validation croisée « leave-one-K-out »", fontsize=9, loc="left")
fig.tight_layout(); save(fig, "fig03_validation_interne.png")

# Cas 1 / question 2 et 3 : TS cible 2,5 MPa, production 100 L
V_P, H_P = 100000.0, 0.5; KPR_P = V_P ** (1 / 3) * H_P; TS_T = 2.5
Kt = km_inv(TS_T, *p1); R_lab = Kt / KPR_LAB; R_prod = Kt / KPR_P
Rp = np.array([5, 12, 25, 50, 100]); Kp = KPR_P * Rp
sp_meas = np.array([km(k, TRUE["smax"], TRUE["smin"], TRUE["g"]) + rng.normal(0, SIG) for k in Kp])
sp_pred = km(Kp, *p1); lo_p, hi_p = band(Kp, p1, cov1)
R["c1"].update(dict(ts_target=TS_T, K_target=Kt, R_lab=R_lab, R_prod=R_prod, kpr_prod=KPR_P, t_prod_15rpm=R_prod / 15,
                    prod=[[int(r), float(k), float(m), float(p), float(l), float(h)] for r, k, m, p, l, h in zip(Rp, Kp, sp_meas, sp_pred, lo_p, hi_p)],
                    prod_err_max=float(np.max(np.abs(sp_meas - sp_pred))), prod_rmse=float(np.sqrt(np.mean((sp_meas - sp_pred) ** 2)))))
fig, ax = plt.subplots(1, 2, figsize=(6.8, 3.2))
Rg = np.linspace(0, 700, 300)
ax[0].plot(Rg, km(KPR_LAB * Rg, *p1), color=C["blue"], label="Lab : V = 1 L, H = 0,5"); ax[0].plot(Rg, km(KPR_P * Rg, *p1), color=C["orange"], label="Production : V = 100 L, H = 0,5")
ax[0].set_xlabel("Nombre de tours R"); ax[0].set_ylabel("TS à ε = 0,15 (MPa)"); ax[0].set_title("(a) À R égal : courbes différentes", fontsize=9, loc="left"); ax[0].legend(fontsize=7)
ax[1].fill_between(Kg, lo, hi, color=C["blue"], alpha=.15); ax[1].plot(Kg, km(Kg, *p1), color=C["blue"], lw=1.3, label="KM calibré au lab")
ax[1].plot(Kdat, sdat, "o", color=C["blue"], ms=3, alpha=.6, label="Mesures lab")
ax[1].plot(Kp, sp_meas, "D", color=C["orange"], ms=5, label="Mesures production")
ax[1].axhline(TS_T, color=C["grey"], ls="--", lw=.8); ax[1].axvline(Kt, color=C["grey"], ls="--", lw=.8)
ax[1].text(Kt + 40, 4.0, f"K cible\n= {Kt:.0f}", fontsize=8); ax[1].set_xlim(0, 3300)
ax[1].set_xlabel("K = V^(1/3)·H·R"); ax[1].set_title("(b) À K égal : courbes superposées", fontsize=9, loc="left"); ax[1].legend(fontsize=7, loc="upper right")
fig.tight_layout(); save(fig, "fig04_scale_up_km.png")

# Cas 1 / question 4 : comparaison de deux formulations
TRUE2 = dict(smax=3.9, smin=2.2, g=0.0011)          # F2 (DCP), fictive
Kd2 = np.repeat(Klab, 2); s2 = np.array([km(k, **TRUE2) + rng.normal(0, SIG) for k in Kd2])
p2, cov2 = fit_km(Kd2, s2, p0=(3.9, 2.2, .001)); beta2 = (p2[0] - p2[1]) / p2[0]
Kref = 534.0
R["c1"]["f2"] = dict(smax=p2[0], smin=p2[1], g=p2[2], beta=beta2, ts_at_ref=float(km(Kref, *p2)), ts_f1_at_ref=float(km(Kref, *p1)),
                     K95_f1=float(-np.log(.05) / p1[2]), K95_f2=float(-np.log(.05) / p2[2]), Kref=Kref)
fig, ax = plt.subplots(1, 2, figsize=(6.8, 3.1))
ax[0].plot(Kg, km(Kg, *p1), color=C["blue"], label=f"F1 MCC/lactose (β = {beta1:.2f}, γ = {p1[2]:.4f})"); ax[0].plot(Kdat, sdat, "o", color=C["blue"], ms=3)
ax[0].plot(Kg, km(Kg, *p2), color=C["green"], label=f"F2 DCP (β = {beta2:.2f}, γ = {p2[2]:.4f})"); ax[0].plot(Kd2, s2, "s", color=C["green"], ms=3)
ax[0].set_xlabel("K"); ax[0].set_ylabel("TS à ε = 0,15 (MPa)"); ax[0].set_ylim(0, 5.5); ax[0].legend(fontsize=7); ax[0].set_title("(a) Courbes KM", fontsize=9, loc="left")
ax[1].plot(Kg, km(Kg, *p1) / p1[0], color=C["blue"]); ax[1].plot(Kg, km(Kg, *p2) / p2[0], color=C["green"])
ax[1].set_xlabel("K"); ax[1].set_ylabel("TS / σmax"); ax[1].set_ylim(0, 1.05); ax[1].set_title("(b) Rétention relative de TS", fontsize=9, loc="left")
fig.tight_layout(); save(fig, "fig05_comparaison_formulations.png")

# ------------------------------------------------------------------ cas 2 : KM etendu (mini-blender)
def fr(rpm, r): return (2 * np.pi * rpm / 60) ** 2 * r / 9.81
R_MINI, KPR_MINI = 0.12, 2.0
plan = {50: [1, 2, 5, 10, 20], 100: [.25, .5, 1, 2, 4], 200: [.1, .25, .5, 1, 2], 300: [.05, .1, .25, .5, 1]}
nn = lambda f: 0.0 if f < 1 else 0.5
rows = []
for rpm, ts in plan.items():
    f = fr(rpm, R_MINI)
    for t in ts:
        Kk = KPR_MINI * rpm * t; rows.append((rpm, f, t, Kk, km(Kk * f ** nn(f), **TRUE) + rng.normal(0, SIG)))
for _ in range(3): rows.append((0, 0, 0, 0.0, km(0, **TRUE) + rng.normal(0, SIG)))
rows = np.array(rows)
hi_m = (rows[:, 1] > 1) | (rows[:, 3] == 0)
Kx, Fx, Sx = rows[hi_m, 3], rows[hi_m, 1], rows[hi_m, 4]
def km_ext(X, smax, smin, g): K, F = X; return smin + (smax - smin) * np.exp(-g * K * np.sqrt(F))
Fx1 = np.where(Fx == 0, 1.0, Fx)
pe, cove = curve_fit(km_ext, (Kx, Fx1), Sx, p0=(4.5, 1.5, .003), bounds=([1, 0, 1e-5], [10, 5, .1]))
see = np.sqrt(np.diag(cove))
def km_extn(X, smax, smin, g, n): K, F = X; return smin + (smax - smin) * np.exp(-g * K * F ** n)
pn, covn = curve_fit(km_extn, (Kx, Fx1), Sx, p0=(4.5, 1.5, .003, .5), bounds=([1, 0, 1e-5, 0], [10, 5, .1, 2]))
sen = np.sqrt(np.diag(covn))
ngrid = np.linspace(0, 1, 41); sse = []
for n_ in ngrid:
    f_ = lambda X, a, b, g: km_extn(X, a, b, g, n_)
    pp, _ = curve_fit(f_, (Kx, Fx1), Sx, p0=(4.5, 1.5, .003), bounds=([1, 0, 1e-5], [10, 5, .1])); sse.append(np.sum((Sx - f_((Kx, Fx1), *pp)) ** 2))
sse = np.array(sse)
# prediction du bin (Fr = 0,07, n = 0) avec les parametres du mini-blender, comparaison aux donnees du cas 1
bin_pred = km(Kdat, *pe); bin_err = bin_pred - sdat
fr_bin = fr(20, 0.16)
R["c2"] = dict(R_mini=R_MINI, fr={str(k): float(fr(k, R_MINI)) for k in plan}, fr_bin=float(fr_bin), smax=pe[0], smin=pe[1], g=pe[2], se=list(see),
               n_free=float(pn[3]), n_se=float(sen[3]), n_best_profile=float(ngrid[np.argmin(sse)]),
               bin_rmse=float(np.sqrt(np.mean(bin_err ** 2))), bin_maxerr=float(np.max(np.abs(bin_err))),
               K_target=float(km_inv(TS_T, *pe)), data=rows.tolist())
Kt2 = km_inv(TS_T, *pe)
fr300 = fr(300, R_MINI)
R_mini300 = Kt2 / (KPR_MINI * np.sqrt(fr300)); t_mini300 = R_mini300 / 300
R_bin_lab = Kt2 / KPR_LAB; t_bin_lab = R_bin_lab / 20
R_bin_prod = Kt2 / KPR_P; t_bin_prod = R_bin_prod / 15
R["c2"].update(dict(fr300=float(fr300), R_mini300=float(R_mini300), t_mini300_s=float(t_mini300 * 60), R_bin_lab=float(R_bin_lab), t_bin_lab_min=float(t_bin_lab),
                    R_bin_prod=float(R_bin_prod), t_bin_prod_min=float(t_bin_prod), gain=float(t_bin_lab * 60 / (t_mini300 * 60))))
fig, ax = plt.subplots(1, 3, figsize=(7.0, 3.0))
colmap = {50: C["grey"], 100: C["blue"], 200: C["green"], 300: C["red"]}
Kg2 = np.linspace(0, 2000, 300)
for rpm in plan:
    m = rows[:, 0] == rpm; f = fr(rpm, R_MINI)
    ax[0].plot(rows[m, 3], rows[m, 4], "o", color=colmap[rpm], ms=3.5, label=f"{rpm} rpm (Fr = {f:.2f})")
    ax[0].plot(Kg2, km(Kg2 * f ** nn(f), *pe), color=colmap[rpm], lw=1)
    ax[1].plot(rows[m, 3] * f ** nn(f), rows[m, 4], "o", color=colmap[rpm], ms=3.5)
ax[0].set_xlim(0, 1500); ax[0].set_xlabel("K = V^(1/3)·H·R"); ax[0].set_ylabel("TS à ε = 0,15 (MPa)"); ax[0].legend(fontsize=6); ax[0].set_title("(a) Trajectoires selon Fr", fontsize=8, loc="left")
Ke = np.linspace(0, 3300, 300); ax[1].plot(Ke, km(Ke, *pe), color="k", lw=1.2); ax[1].set_xlim(0, 3300)
ax[1].set_xlabel("K·Fr^n"); ax[1].set_title("(b) Courbe unique après correction", fontsize=8, loc="left")
ax[2].plot(ngrid, sse, color=C["purple"]); ax[2].axvline(.5, color=C["grey"], ls="--", lw=.8); ax[2].plot(ngrid[np.argmin(sse)], sse.min(), "o", color=C["red"], ms=4)
ax[2].set_xlabel("Exposant n imposé"); ax[2].set_ylabel("Somme des carrés des résidus"); ax[2].set_title("(c) Contrôle de n = ½", fontsize=8, loc="left")
fig.tight_layout(); save(fig, "fig06_km_etendu.png")
fig, ax = plt.subplots(figsize=(5.2, 3.0))
ax.plot(Kg, km(Kg, *pe), color=C["blue"], label="Prédiction (paramètres du mini-blender, n = 0)")
ax.plot(Kdat, sdat, "o", color=C["red"], ms=4, label="Mesures bin blender, 20 rpm (Fr = 0,07)")
ax.set_xlabel("K"); ax.set_ylabel("TS à ε = 0,15 (MPa)"); ax.legend(fontsize=7); ax.set_ylim(0, 5.5)
ax.set_title("Validation externe du KM étendu : transfert vers le bin blender", fontsize=9, loc="left")
save(fig, "fig07_transfert_bin.png")

# ------------------------------------------------------------------ cas 3 : feed frame
RP, NP, TF, LAM_TRUE = 0.05, 10, 20.0, 0.02
kff = lambda rpm: 2 * np.pi * RP * rpm / 60 * TF * NP
sB = lambda K: km(K, *p1)                              # sigma_B(K) predit par le KM du cas 1
def sB_true(K): return km(K, TRUE["smax"], TRUE["smin"], TRUE["g"])
sm = p1[1]
cond = [(100, 50), (100, 20), (100, 80), (300, 20), (300, 50), (300, 80), (50, 50), (200, 50), (800, 50)]
fd = []
for K, rpm in cond:
    reps = 3 if (K, rpm) == (100, 50) else 2
    for _ in range(reps):
        fd.append((K, rpm, kff(rpm), TRUE["smin"] + (sB_true(K) - TRUE["smin"]) * np.exp(-LAM_TRUE * kff(rpm)) + rng.normal(0, SIG)))
fd = np.array(fd)
cal = (fd[:, 0] == 100) & (fd[:, 1] == 50)
lam_single = -np.log((fd[cal, 3].mean() - sm) / (sB(100) - sm)) / kff(50)
f_ff = lambda X, lam: sm + (sB(X[0]) - sm) * np.exp(-lam * X[1])
pl, cl = curve_fit(f_ff, (fd[:, 0], fd[:, 2]), fd[:, 3], p0=(.01,)); lam_glob, lam_glob_se = pl[0], np.sqrt(cl[0, 0])
val = ~cal
pred_s = f_ff((fd[:, 0], fd[:, 2]), lam_single); err_s = (pred_s - fd[:, 3])[val]
pred_g = f_ff((fd[:, 0], fd[:, 2]), lam_glob); err_g = (pred_g - fd[:, 3])
conds = sorted(set(map(tuple, fd[:, :2].tolist())))
sd_ff = np.sqrt(np.mean([np.var(fd[(fd[:, 0] == K) & (fd[:, 1] == r), 3], ddof=1) for K, r in conds]))
loco = []
for K, r in conds:
    m = (fd[:, 0] == K) & (fd[:, 1] == r)
    pp, _ = curve_fit(f_ff, (fd[~m, 0], fd[~m, 2]), fd[~m, 3], p0=(.01,))
    loco += list(f_ff((fd[m, 0], fd[m, 2]), pp[0]) - fd[m, 3])
loco = np.array(loco)
R["c3"] = dict(sd_ff=float(sd_ff), rmse_loco=float(np.sqrt(np.mean(loco ** 2))), maxerr_loco=float(np.max(np.abs(loco))), n_cond=len(conds), rp=RP, Np=NP, tF=TF, kff50=float(kff(50)), lam_true=LAM_TRUE, lam_single=float(lam_single), lam_glob=float(lam_glob), lam_glob_se=float(lam_glob_se),
               rmse_single_val=float(np.sqrt(np.mean(err_s ** 2))), rmse_glob=float(np.sqrt(np.mean(err_g ** 2))), maxerr_single_val=float(np.max(np.abs(err_s))),
               sB100=float(sB(100)), sB200=float(sB(200)), sB300=float(sB(300)), sF100_50_mean=float(fd[cal, 3].mean()),
               val=[[float(a), float(b), float(c), float(d), float(e_)] for (a, b, c, d), e_ in zip(fd[val], pred_s[val])])
fig, ax = plt.subplots(1, 2, figsize=(6.8, 3.1))
Kb = np.linspace(0, 1000, 300); ax[0].plot(Kb, sB(Kb), color=C["red"], label="Mélangeur seul (KM)")
ax[0].plot(Kb, f_ff((Kb, kff(50)), lam_glob), color=C["blue"], label="Après feed frame, 50 rpm (λFF global)")
ax[0].plot(Kb, f_ff((Kb, kff(50)), lam_single), color=C["blue"], ls="--", lw=1, label="idem, λFF d'un seul point")
for K in (50, 100, 200, 300, 800):
    m = (fd[:, 0] == K) & (fd[:, 1] == 50); ax[0].plot(fd[m, 0], fd[m, 3], "o", color=C["blue"], ms=4)
ax[0].plot(100, fd[cal, 3].mean(), "o", mfc="none", mec=C["purple"], ms=11, mew=1.5, label="Point de calibration de λFF")
ax[0].set_xlabel("K (mélangeur)"); ax[0].set_ylabel("TS à ε = 0,15 (MPa)"); ax[0].legend(fontsize=7); ax[0].set_ylim(0, 5.5); ax[0].set_title("(a) Effet du feed frame à 50 rpm", fontsize=9, loc="left")
kx = np.linspace(0, 110, 50)
for K, c_ in ((100, C["blue"]), (300, C["orange"])):
    m = fd[:, 0] == K
    if K == 300:  # ratio proche de 0 : bruit domine, on n'affiche que les ratios positifs
        pass
    ratio = (fd[m, 3] - sm) / (sB(K) - sm); ok = ratio > 0.05
    ax[1].plot(fd[m, 2][ok], np.log(ratio[ok]), "o", color=c_, ms=4, label=f"K = {K}")
    ax[1].plot(kx, -lam_glob * kx, color=c_, lw=1)
ax[1].set_xlabel("K_FF (m)"); ax[1].set_ylabel("ln[(σF − σmin)/(σB − σmin)]"); ax[1].legend(fontsize=7); ax[1].set_title("(b) Test de l'hypothèse « un seul λFF »", fontsize=9, loc="left")
fig.tight_layout(); save(fig, "fig08_feed_frame.png")

# carte de fonctionnement
TS_MIN, RPM_MIN = 2.8, 15
def rpm_max(K, ts=TS_MIN, lam=lam_glob):
    if not (sm < ts < sB(K)): return np.nan
    return -np.log((ts - sm) / (sB(K) - sm)) / lam * 60 / (2 * np.pi * RP * TF * NP)
rm = {K: rpm_max(K) for K in (100, 200, 300)}
R["c3"].update(dict(ts_min=TS_MIN, rpm_min=RPM_MIN, rpm_max={str(k): (None if np.isnan(v) else float(v)) for k, v in rm.items()},
                    Kff_max_100=float(-np.log((TS_MIN - sm) / (sB(100) - sm)) / lam_glob)))
fig, ax = plt.subplots(figsize=(5.6, 3.3)); rp_ = np.linspace(0, 80, 200)
for K, c_ in ((100, C["blue"]), (200, C["green"]), (300, C["orange"])):
    ax.plot(rp_, f_ff((K, kff(rp_)), lam_glob), color=c_, label=f"Mélange à K = {K}")
ax.axhline(TS_MIN, color=C["red"], ls="--", lw=1); ax.text(52, TS_MIN + .06, f"TS min = {TS_MIN} MPa", color=C["red"], fontsize=8)
ax.axvline(RPM_MIN, color=C["grey"], ls="--", lw=1); ax.text(0.8, 1.0, f"rpm min\n(remplissage) = {RPM_MIN}", color=C["grey"], fontsize=8, ha="left", va="bottom")
ax.axvspan(RPM_MIN, rm[100], ymin=0, ymax=1, color=C["blue"], alpha=.10); ax.text((RPM_MIN + rm[100]) / 2, 4.7, "fenêtre\nK = 100", ha="center", fontsize=8, color=C["blue"])
ax.set_xlabel("Vitesse des palettes (rpm)"); ax.set_ylabel("TS après feed frame (MPa)"); ax.set_ylim(.8, 5.2); ax.legend(fontsize=7, loc="upper right")
ax.set_title("Carte de fonctionnement : TS après feed frame selon rpm", fontsize=9, loc="left")
save(fig, "fig09_carte_fonctionnement.png")

# ------------------------------------------------------------------ cas 4 : recalibration (2 % MgSt)
TRUE3 = dict(smax=4.2, smin=1.0, g=0.0042)
K3 = np.repeat(Klab, 1); s3 = np.array([km(k, **TRUE3) + rng.normal(0, SIG) for k in K3])
pred_old = km(K3, *p1); err_old = pred_old - s3
p3, cov3 = fit_km(K3, s3, p0=(4.2, 1.0, .004))
R["c4"] = dict(rmse_old=float(np.sqrt(np.mean(err_old ** 2))), maxerr_old=float(np.max(np.abs(err_old))), smax=p3[0], smin=p3[1], g=p3[2],
               rmse_new=float(np.sqrt(np.mean((s3 - km(K3, *p3)) ** 2))))
fig, ax = plt.subplots(figsize=(5.4, 3.1))
ax.plot(Kg, km(Kg, *p1), color=C["blue"], ls="--", label="Paramètres 1 % MgSt (non valides à 2 %)")
ax.plot(Kg, km(Kg, *p3), color=C["green"], label="Recalibration à 2 % MgSt"); ax.plot(K3, s3, "o", color=C["red"], ms=4, label="Mesures à 2 % MgSt")
ax.set_xlabel("K"); ax.set_ylabel("TS à ε = 0,15 (MPa)"); ax.set_ylim(0, 5.5); ax.legend(fontsize=7)
ax.set_title("Cas hors domaine : changement de concentration de lubrifiant", fontsize=9, loc="left")
save(fig, "fig10_recalibration.png")

# ------------------------------------------------------------------ schema de decision
fig, ax = plt.subplots(figsize=(7.0, 4.3)); ax.axis("off"); ax.set_xlim(0, 100); ax.set_ylim(0, 100)
def box(x, y, w, h, t, fc, fs=7):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.4,rounding_size=1.5", fc=fc, ec="#444", lw=.8))
    ax.text(x + w / 2, y + h / 2, t, ha="center", va="center", fontsize=fs)
def arr(x1, y1, x2, y2): ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle="-|>", mutation_scale=9, color="#444", lw=.9))
qs = [("TS pour un procédé donné ?\nR pour une TS cible ?\nTransposition entre mélangeurs ?\nClassement de formulations ?", 78, "#DCE6F1", "KM", "Éq. 1–4 :\nσ(K), K cible, R, β, γ"),
      ("Mélange à haute intensité\n(Fr > 1) ou gain de temps\nvia mini-blender ?", 52, "#E2F0D9", "KM étendu", "Éq. 6 :\nσ(K·Fr^n), R ou t,\ntransfert vers bin"),
      ("Perte de TS due au feed frame ?\nRéglages rpm / t_F / N_p ?", 28, "#FCE4D6", "KM + feed frame", "Éq. 11–13 :\nσ_F, λ_FF,\nrpm admissible"),
      ("Autre lubrifiant, concentration,\nporosité, excipient ?", 6, "#EDEDED", "Recalibration", "Nouveau plan\nd'expériences, retour\nà la calibration")]
box(1, 92, 30, 7, "Question d'intérêt", "#FFFFFF", 8); box(37, 92, 24, 7, "Modèle", "#FFFFFF", 8); box(67, 92, 32, 7, "Sortie", "#FFFFFF", 8)
for t, y, fc, m, o in qs:
    box(1, y - 6, 30, 16, t, fc); box(37, y - 3, 24, 10, m, fc, 9); box(67, y - 6, 32, 16, o, fc); arr(31.8, y + 2, 36.2, y + 2); arr(61.8, y + 2, 66.2, y + 2)
ax.set_title("Choix du modèle selon la question d'intérêt", fontsize=9, loc="left")
save(fig, "fig00_schema_decision.png")

R["dims"] = {}
from PIL import Image
for f in sorted(os.listdir(FIG)):
    w, h = Image.open(os.path.join(FIG, f)).size; R["dims"][f] = [w, h]
json.dump(R, open(os.path.join(OUT, "results.json"), "w"), indent=1, default=float)
print(json.dumps({k: v for k, v in R.items() if k != "dims"}, default=float)[:100])
