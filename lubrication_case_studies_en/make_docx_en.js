const fs=require('fs');
const {ImageRun,Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,WidthType,ShadingType,BorderStyle,HeadingLevel,AlignmentType,LevelFormat,Footer,PageNumber}=require('docx');
const F="Calibri";
const RES=JSON.parse(fs.readFileSync(__dirname+'/results.json'));
const FD=__dirname+'/figures/';
const f2=(x,d=2)=>{let t=Number(x).toFixed(d); if(Number(t)===0) t=t.replace('-',''); return t;};
let figN=0; const FIGNUM={};
function fig(file,alt,cap,wpx=610){
  figN++; FIGNUM[file]=figN; const [w,h]=RES.dims[file]; const hp=Math.round(wpx*h/w);
  return [new Paragraph({alignment:AlignmentType.CENTER,keepNext:true,spacing:{before:80,after:40},children:[new ImageRun({type:'png',data:fs.readFileSync(FD+file),transformation:{width:wpx,height:hp},altText:{title:cap.slice(0,60),description:alt,name:file}})]}),
    new Paragraph({alignment:AlignmentType.LEFT,spacing:{after:140},children:[new TextRun({text:'Figure '+figN+'. ',bold:true,size:19}),new TextRun({text:cap,size:19,color:'404040'})]})];
}
const N=(file)=>'Figure '+FIGNUM[file];
const W=9638;
const p=(t,o={})=>new Paragraph({spacing:{after:100},...o,children:Array.isArray(t)?t:[new TextRun(t)]});
const b=(t)=>new TextRun({text:t,bold:true});
const h1=t=>new Paragraph({heading:HeadingLevel.HEADING_1,children:[new TextRun(t)]});
const h2=t=>new Paragraph({heading:HeadingLevel.HEADING_2,children:[new TextRun(t)]});
const bul=(t,l=0)=>new Paragraph({numbering:{reference:"bul",level:l},spacing:{after:60},children:Array.isArray(t)?t:[new TextRun(t)]});
const num=(t,ref)=>new Paragraph({numbering:{reference:ref,level:0},spacing:{after:60},children:Array.isArray(t)?t:[new TextRun(t)]});
const eq=t=>new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:60,after:100},children:[new TextRun({text:t,italics:true})]});
const bd={style:BorderStyle.SINGLE,size:4,color:"BFBFBF"};
const borders={top:bd,bottom:bd,left:bd,right:bd};
function table(widths,head,rows){
  const cell=(t,w,hd)=>new TableCell({width:{size:w,type:WidthType.DXA},borders,margins:{top:60,bottom:60,left:100,right:100},
    shading:hd?{type:ShadingType.CLEAR,fill:"DCE6F1",color:"auto"}:undefined,
    children:[new Paragraph({children:[new TextRun({text:t,bold:hd,size:20})]})]});
  return new Table({width:{size:W,type:WidthType.DXA},columnWidths:widths,rows:[
    new TableRow({tableHeader:true,children:head.map((t,i)=>cell(t,widths[i],true))}),
    ...rows.map(r=>new TableRow({cantSplit:true,children:r.map((t,i)=>cell(t,widths[i],false))}))]});
}
const sp=()=>new Paragraph({spacing:{after:80},children:[]});

const c=[];
c.push(new Paragraph({alignment:AlignmentType.LEFT,spacing:{after:80},children:[new TextRun({text:"Procedure for implementing the lubrication models",bold:true,size:40,font:F})]}));
c.push(new Paragraph({spacing:{after:200},border:{bottom:{style:BorderStyle.SINGLE,size:8,color:"1F4E79",space:4}},children:[new TextRun({text:"Calibration, validation and use of the Kushner–Moore, extended Kushner–Moore and Kushner–Moore + feed frame models",size:24,color:"404040"})]}));
c.push(p([b("Source: "),new TextRun("report “Lubrication in Tabletting” (M. Osman, 27 November 2026). "),b("Status: "),new TextRun("working proposal, with example plots (section 7) and fictitious case studies (section 8). The numerical acceptance thresholds and experimental designs are suggestions to be validated; the report does not provide any.")]));

c.push(h1("1. Purpose and principle"));
c.push(p("The report describes three chained empirical models that predict the loss of tablet mechanical strength (tensile strength, TS) caused by magnesium stearate (MgSt) lubrication along the process:"));
c.push(bul([b("Step 1 – KM (Kushner–Moore): "),new TextRun("laboratory blending and scale-up in low-shear blenders (bin, V-shell, Turbula).")]));
c.push(bul([b("Step 2 – extended KM: "),new TextRun("high-intensity blending (Froude number Fr > 1), for example a paddle mini-blender.")]));
c.push(bul([b("Step 3 – KM + feed frame: "),new TextRun("additional TS loss caused by shear in the feed frame before compression.")]));
c.push(p("The common principle is an exponential decay of TS from a maximum value to a minimum value as the extent of lubrication increases. Each model separates formulation parameters (to be calibrated) from process parameters (known or measurable)."));

c.push(h2("Reference equations"));
c.push(eq("KM:  σ = σmin + (σmax − σmin)·exp(−γ·K),   K = V^(1/3) · H · R,   R = N · t     (eq. 1–2)"));
c.push(eq("β = (σmax − σmin) / σmax     (eq. 3)"));
c.push(eq("Extended KM:  σ = σmin + (σmax − σmin)·exp(−γ·K·Fr^n),   Fr = ω²r/g,   ω = 2πN/60     (eq. 6)"));
c.push(eq("n = 0 if Fr < 1;  n = ½ if Fr > 1"));
c.push(eq("Feed frame:  K_FF = 2π·r_p·(rpm/60)·t_F·N_p     (eq. 11)"));
c.push(eq("λ_FF = −(1/K_FF)·ln[(σ_F − σB,min)/(σB(K) − σB,min)]     (eq. 12)"));
c.push(eq("σ_F(K, K_FF) = σB,min + [σB(K) − σB,min]·exp(−λ_FF·K_FF)     (eq. 13)"));
c.push(p("All σ values are TS at the reference porosity ε = 0.15 (solid fraction 0.85). V: blender volume; H: headspace fraction; N: rotation speed (rpm); t: time; r: blender radius (m); r_p: paddle radius (m); t_F: residence time; N_p: number of paddles; g = 9.81 m/s². For the Turbula, V^(1/3) is replaced by 1.5·V^(1/3).",{}));

c.push(h1("2. Choice of model according to the question of interest"));
c.push(table([3600,2500,3538],["Question of interest","Model","Output / remark"],[
 ["What TS is obtained for a given blending process?","KM","TS(K); direct prediction"],
 ["What time or number of revolutions is needed to reach a target TS?","KM (inverse formula)","Target K, then R = K / (V^(1/3)·H)"],
 ["How to transfer a blend from one scale to another?","KM, constant K","Demonstrated from 30 mL to 2000 L (Kushner and Schlack, 2014)"],
 ["Which formulation is the most sensitive to over-lubrication?","KM: β and γ","High β = larger loss; high γ = faster loss"],
 ["High-intensity blending (Fr > 1); time saving with the mini-blender","Extended KM","Useful only if Fr > 1; otherwise KM is sufficient"],
 ["What additional TS loss occurs at the feed frame? Which settings (rpm, paddles, residence time)?","KM + feed frame","σ_F; solve eq. 13 for K_FF"],
 ["Other lubricant concentration, other porosity, new excipient, other blender","None directly","Recalibration (see section 6)"],
]));
c.push(sp());
c.push(...fig("fig00_decision_chart.png","Decision chart","Choice of model according to the question of interest.",560));

c.push(h1("3. Calibration"));
c.push(h2("3.1 KM model (laboratory)"));
c.push(num("Fix the formulation, the lubricant concentration, the blender type and the reference porosity (ε = 0.15).","c1"));
c.push(num("Vary K by changing R (speed × time), with V and H known. Plan at least 6 levels of K, including one level close to K = 0 (lubricant present, no blending) and a plateau where TS no longer changes. Place several points in the decay region, which determines γ. Repeat the batches.","c1"));
c.push(num("At each K, compress at several pressures and fit the Ryshkewitsch–Duckworth model (σ = σ₀·exp(−b·ε), eq. 5) to read σ* at ε = 0.15. If compression can be done directly at ε = 0.15, this step is unnecessary.","c1"));
c.push(num("Fit eq. 1 by nonlinear least squares. Two options: σmax and σmin measured and only γ fitted; or σmax, σmin and γ fitted together. Compute β.","c1"));
c.push(num("Record σmax, σmin, γ, β, their confidence intervals (bootstrap or covariance matrix) and the RMSE.","c1"));
c.push(h2("3.2 Extended KM model"));
c.push(num("Compute Fr for each tested speed and assign n (0 if Fr < 1; ½ if Fr > 1). The blender radius r is required.","c2"));
c.push(num("Measure TS at several speeds (in the report: 50, 100, 200, 300 rpm, i.e. Fr from 0.33 to 11.97) and at several K.","c2"));
c.push(num("Fit γ globally on all data with Fr > 1, with common σmax and σmin.","c2"));
c.push(num("Check the assumption: repeat the fit with n free. An estimated n far from 0.5 calls the assigned exponent into question.","c2"));
c.push(num("For Fr < 1, use the simple KM (the report shows that the correction brings nothing at 50 rpm and below).","c2"));
c.push(h2("3.3 KM + feed frame model"));
c.push(num("Compute K_FF (eq. 11): paddle radius, speed, number of paddles and powder residence time must be known.","c3"));
c.push(num("Choose batches blended at low K, where the gap between blender TS and post-feed-frame TS is largest, and run them through the feed frame. Compress and measure σ_F at ε = 0.15.","c3"));
c.push(num("Compute λ_FF with eq. 12, using the measured σB(K) (or the one predicted by KM) and σB,min.","c3"));
c.push(num("The report calibrates λ_FF on a single point (K = 71.25; 50 rpm). I recommend at least 2 values of K × 3 feed-frame speeds, in order to test the single-λ_FF assumption and estimate its uncertainty.","c3"));

c.push(h1("4. Validation"));
c.push(p("A model is considered validated only if it predicts data that were not used to fit it."));
c.push(table([2300,4300,3038],["Level","Test","Criterion (proposal)"],[
 ["Internal (all models)","Residuals with no trend in K; cross-validation leaving out one K level at a time; confidence interval of γ; coverage of the decay region and of the plateau","Random residuals; identifiable γ (CI not aberrant)"],
 ["KM, external","Batch at another scale or in another blender: predict R for the target TS, make the batch, compare","Error ≤ experimental uncertainty of TS or specification tolerance"],
 ["Extended KM","Calibrate on the mini-blender; predict the bin blender curve (20 rpm, Fr = 0.07) and a speed not used in the fit","Same"],
 ["Feed frame","Calibrate λ_FF on one point; predict other K and other rpm; compare","Same; λ_FF stable across conditions"],
]));
c.push(sp());
c.push(p("The numerical acceptance criteria (for example tolerance as a % of TS) are to be set by the team, according to the variability of the TS test and the product specifications."));

c.push(h1("5. Use: complete decision chain"));
c.push(num("Define the target TS σ_t. It must lie between σmin and σmax of the model, otherwise it cannot be reached.","u"));
c.push(num([new TextRun("Compute the extent of lubrication to aim for (inverse of eq. 1): "),new TextRun({text:"K = −(1/γ)·ln[(σ_t − σmin)/(σmax − σmin)]",italics:true}),new TextRun(".")],"u"));
c.push(num([new TextRun("Determine the production setting: "),new TextRun({text:"R = K / (V^(1/3)·H)",italics:true}),new TextRun(" for a low-shear blender, keeping K constant from one scale to another. For Fr > 1, apply eq. 6: "),new TextRun({text:"R = K / (V^(1/3)·H·Fr^½)",italics:true}),new TextRun(".")],"u"));
c.push(num([new TextRun("If the feed frame matters, start from σB(K) and solve eq. 13: "),new TextRun({text:"K_FF = −(1/λ_FF)·ln[(σ_t − σB,min)/(σB(K) − σB,min)]",italics:true}),new TextRun(", then deduce rpm or t_F with eq. 11. Condition: σB,min < σ_t < σB(K).")],"u"));
c.push(num("Check what the models do not cover: regular die filling, acceptable ejection force, absence of defects (sticking, picking, capping).","u"));
c.push(p("The inverse formulas above are derived algebraically from the report's equations; they do not appear there explicitly."));

c.push(h1("6. Limits and recalibration criteria"));
c.push(p("A new calibration is needed in the following cases:"));
c.push(bul("new formulation, new excipient, new excipient grade or lot (the parameters depend on composition);"));
c.push(bul("other lubricant concentration (not taken into account as a model variable);"));
c.push(bul("reference porosity other than 0.15;"));
c.push(bul("blender type other than those tested (the mini-blender → bin transfer is the only one demonstrated for the extended KM);"));
c.push(bul("different feed frame (geometry, number of paddles);"));
c.push(bul("particle size and specific surface area: these properties are not in the model and act indirectly through the fitted parameters."));
c.push(p("Improvement paths cited in the report: link the parameters to the physical properties of the materials, model blends from the individual components, extend the predictions to a range of porosities."));

c.push(h1("7. Typical plots to draw"));
c.push(p([new TextRun("The figures below are "),b("examples drawn on fictitious data"),new TextRun(" (generated by the script "),new TextRun({text:"lubrication_case_studies_en/make_case_studies_en.py",font:"Consolas",size:20}),new TextRun(", fixed seed). They serve as templates: same axes, same annotations, to be reproduced with real data.")]));
const r1=RES.c1, r2=RES.c2, r3=RES.c3, r4=RES.c4;
c.push(h2("7.1 KM calibration and validation"));
c.push(...fig("fig01_ts_porosity_profiles.png","TS-porosity profiles","TS–porosity profiles at several K, on a semi-logarithmic scale. The lines are Ryshkewitsch–Duckworth fits; the vertical line marks ε = 0.15 where σ* is read.",470));
c.push(p([b("Check: "),new TextRun("points aligned on the log scale (the exponential model is suitable), slopes b close from one K to another, ε = 0.15 lying inside the measured porosity range (interpolation, not extrapolation).")]));
c.push(...fig("fig02_km_calibration.png","KM fit","KM model fit on TS at ε = 0.15 versus K, with the 95 % confidence interval of the model, replicates distinguished and parameters annotated.",470));
c.push(p([b("Check: "),new TextRun("points present in the decay region and on the plateau; a point close to K = 0 for σmax; scatter of the replicates consistent with the confidence band.")]));
c.push(...fig("fig03_internal_validation.png","Residuals and cross-validation","Internal validation of KM: (left) fit residuals versus K, with the ± 2 repeatability standard deviation band; (right) cross-validation leaving out one K level at a time.",560));
c.push(p([b("Check: "),new TextRun("residuals with no trend and inside the band; in cross-validation, points close to the diagonal. The extreme levels (K = 0 and plateau) are the most sensitive.")]));
c.push(...fig("fig04_km_scale_up.png","KM scale-up","Scale-up by conservation of K: (a) at equal number of revolutions, laboratory and production give different curves; (b) as a function of K, the production measurements fall on the curve calibrated in the laboratory.",560));
c.push(p([b("Check: "),new TextRun("the large-scale points fall inside the confidence band. Otherwise, the “constant K” criterion is not sufficient for this blender.")]));
c.push(...fig("fig05_formulation_comparison.png","Formulation comparison","Comparison of two formulations: (a) KM curves with β and γ; (b) relative TS (TS/σmax) to compare the kinetics.",560));
c.push(h2("7.2 Extended KM calibration and validation"));
c.push(...fig("fig06_extended_km.png","Extended KM","Extended KM: (a) distinct trajectories by Fr versus K; (b) superposition versus K·Frⁿ; (c) residual sum of squares versus the imposed exponent n.",610));
c.push(p([b("Check: "),new TextRun("in (a) the curves at Fr > 1 depart from the curve at Fr < 1; in (b) they superimpose; in (c) the minimum lies near n = ½.")]));
c.push(...fig("fig07_bin_transfer.png","Transfer to the bin","External validation: prediction for the bin blender (Fr = 0.07; n = 0) with the parameters calibrated on the mini-blender, compared with the bin measurements.",430));
c.push(h2("7.3 Feed frame model calibration, validation and use"));
c.push(...fig("fig08_feed_frame.png","Feed frame","Feed frame: (a) TS after blending only and after the feed frame at 50 rpm, with the λFF calibration point; (b) diagnostic ln[(σF − σmin)/(σB − σmin)] versus K_FF, which must be linear with slope −λFF and independent of K.",560));
c.push(p([b("Check: "),new TextRun("in (b), points aligned on a line through the origin, with the same slope for all K; otherwise the single-λFF assumption must be abandoned.")]));
c.push(...fig("fig09_operating_map.png","Operating map","Feed frame operating map: predicted TS versus paddle speed, for three blending lubrication levels, with the minimum TS and the minimum speed for die filling.",440));
c.push(p([b("Check: "),new TextRun("presence of an rpm window between the filling constraint (left) and the minimum TS (right). The absence of a window requires reducing K at blending or K_FF.")]));
c.push(h2("7.4 Out-of-domain case: recalibration"));
c.push(...fig("fig10_recalibration.png","Recalibration","Out-of-domain case: the parameters calibrated at 1 % MgSt do not describe the data at 2 %; a recalibration is needed.",410));

c.push(h1("8. Fictitious case studies"));
c.push(p([b("All data and values in this section are invented"),new TextRun(" to illustrate the approach; they do not represent any real product or any industrial process duration. The simulated data rely on “true” parameters chosen by me (σmax = 4.6; σmin = 1.4; γ = 0.0025 for formulation F1), with a measurement noise of 0.075 MPa. The fits are genuine fits on these data. Unit of V: cm³ (to be harmonised with that of the real data, see section 9).")]));
c.push(h2("8.1 KM — Questions 1 to 4"));
c.push(p([b("Context. "),new TextRun("Formulation F1 (MCC/lactose + 1 % MgSt). Laboratory blender: 1 L bin blender (V = 1000 cm³), H = 0.5, 20 rpm, i.e. K = 5·R. Production blender: 100 L (V = 100 000 cm³), H = 0.5, i.e. K = "+f2(r1.kpr_prod,1)+"·R.")]));
c.push(p([b("Calibration. "),new TextRun("8 levels of R (0, 10, 20, 40, 80, 160, 320, 640) × 2 replicates, TS read at ε = 0.15 from 4 porosities per sample ("+N("fig01_ts_porosity_profiles.png")+"). Fit of eq. 1 ("+N("fig02_km_calibration.png")+"):")]));
c.push(table([3200,3300,3138],["Parameter","Fitted value ± standard error","Remark"],[
 ["σmax (MPa)",f2(r1.smax)+" ± "+f2(r1.se[0]),"TS without blending"],
 ["σmin (MPa)",f2(r1.smin)+" ± "+f2(r1.se[1]),"plateau, reached around K ≈ 2000"],
 ["γ",f2(r1.g,5)+" ± "+f2(r1.se[2],5),"rate of TS loss"],
 ["β = (σmax − σmin)/σmax",f2(r1.beta),"maximum loss ≈ "+Math.round(r1.beta*100)+" %"],
 ["RMSE; repeatability standard deviation",f2(r1.rmse,3)+"; "+f2(r1.sd_rep,3)+" MPa","residuals at the level of the measurement noise"],
]));
c.push(sp());
c.push(p([b("Internal validation. "),new TextRun("The residuals stay within ± 2 repeatability standard deviations and the leave-one-K-out cross-validation shows no bias ("+N("fig03_internal_validation.png")+"). The K = 0 level is the hardest to predict when it is excluded, because it sets σmax.")]));
const kp=r1.prod;
c.push(h2("Question 1 — What TS for a given process?"));
const Kq=500, sq=r1.smin+(r1.smax-r1.smin)*Math.exp(-r1.g*Kq);
c.push(p("1 L bin, 20 rpm, 5 min: R = 100 revolutions, K = 5 × 100 = 500, hence TS = "+f2(sq)+" MPa at ε = 0.15 (eq. 1 with the parameters of the table). The value is reported with its confidence interval (band in "+N("fig02_km_calibration.png")+")."));
c.push(h2("Question 2 — How many revolutions to reach a target TS?"));
c.push(p("Target: TS = "+f2(r1.ts_target,1)+" MPa. Inverse formula: K = −(1/γ)·ln[(2.5 − σmin)/(σmax − σmin)] = "+Math.round(r1.K_target)+". In the laboratory: R = K/5 = "+Math.round(r1.R_lab)+" revolutions, i.e. "+f2(r1.R_lab/20,1)+" min at 20 rpm."));
c.push(h2("Question 3 — Transferring the lubrication to production"));
c.push(p("K = "+Math.round(r1.K_target)+" is kept: R = K/"+f2(r1.kpr_prod,1)+" = "+f2(r1.R_prod,1)+" revolutions, i.e. "+f2(r1.t_prod_15rpm,1)+" min at 15 rpm (fictitious duration). External validation: 5 production batches at R = 5, 12, 25, 50 and 100 revolutions ("+N("fig04_km_scale_up.png")+")."));
c.push(table([1600,1700,2100,2100,2138],["R (revolutions)","K","Measured TS (MPa)","Predicted TS (MPa)","Difference (MPa)"],
 kp.map(q=>[String(q[0]),String(Math.round(q[1])),f2(q[2]),f2(q[3]),f2(q[2]-q[3])])));
c.push(sp());
c.push(p("RMSE = "+f2(r1.prod_rmse,3)+" MPa, maximum difference "+f2(r1.prod_err_max,3)+" MPa, of the same order as the repeatability ("+f2(r1.sd_rep,3)+" MPa). Conclusion: the model is validated for this scale-up, subject to the acceptance criterion adopted."));
const f2r=r1.f2;
c.push(h2("Question 4 — Which formulation is the most sensitive to lubrication?"));
c.push(p("A second formulation F2 (DCP-based), calibrated in the same way ("+N("fig05_formulation_comparison.png")+"):"));
c.push(table([3400,2100,2100,2038],["Indicator","F1 (MCC/lactose)","F2 (DCP)","Reading"],[
 ["β",f2(r1.beta),f2(f2r.beta),"F1 loses more TS"],
 ["γ",f2(r1.g,5),f2(f2r.g,5),"F1 loses its TS faster"],
 ["K for 95 % of the maximum loss",String(Math.round(f2r.K95_f1)),String(Math.round(f2r.K95_f2)),"F2 stays sensitive longer"],
 ["TS at K = "+Math.round(f2r.Kref)+" (MPa)",f2(f2r.ts_f1_at_ref),f2(f2r.ts_at_ref),"F2 keeps more TS"],
]));
c.push(sp());
c.push(p("Conclusion: F2 is less sensitive to over-lubrication (lower β and γ); for the same process, it leaves a wider margin on K."));

c.push(h2("8.2 Extended KM — Question 5: high-intensity blending"));
c.push(p([b("Context. "),new TextRun("Same formulation F1. Paddle mini-blender of radius r = "+f2(r2.R_mini)+" m, V = 1000 cm³, H = 0.2 (K = 2·R). Four speeds: 50, 100, 200 and 300 rpm, i.e. Fr = "+f2(r2.fr["50"])+"; "+f2(r2.fr["100"])+"; "+f2(r2.fr["200"])+"; "+f2(r2.fr["300"])+". Five durations per speed, plus three points without blending (K = 0).")]));
c.push(p([b("Calibration. "),new TextRun("The data at Fr > 1 (100, 200, 300 rpm) and the points at K = 0 are fitted together with n = ½ ("+N("fig06_extended_km.png")+"): σmax = "+f2(r2.smax)+", σmin = "+f2(r2.smin)+", γ = "+f2(r2.g,5)+" ± "+f2(r2.se[2],5)+". The distinct trajectories versus K superimpose versus K·Fr^½. The check with n free gives n = "+f2(r2.n_free,3)+" ± "+f2(r2.n_se,3)+", and the sum-of-squares profile is minimal at n = "+f2(r2.n_best_profile,2)+": the n = ½ assumption is confirmed. At 50 rpm (Fr < 1), the simple KM (n = 0) is sufficient.")]));
c.push(p([b("External validation. "),new TextRun("The mini-blender parameters predict the bin blender curve at 20 rpm (Fr = "+f2(r2.fr_bin,2)+", n = 0; "+N("fig07_bin_transfer.png")+") with an RMSE of "+f2(r2.bin_rmse,3)+" MPa and a maximum difference of "+f2(r2.bin_maxerr,2)+" MPa. The maximum difference exceeds 2 repeatability standard deviations ("+f2(2*r1.sd_rep,2)+" MPa): this is acceptable only if the specification tolerance is wider, which the team must decide.")]));
c.push(p([b("Use. "),new TextRun("Target TS = 2.5 MPa: K·Fr^½ = "+Math.round(r2.K_target)+". Three ways to get there:")]));
c.push(table([4000,2400,3238],["Process","Number of revolutions R","Duration"],[
 ["Mini-blender, 300 rpm (Fr = "+f2(r2.fr300,1)+")",f2(r2.R_mini300,0),f2(r2.t_mini300_s,0)+" s"],
 ["Laboratory bin blender, 20 rpm (K = 5·R)",f2(r2.R_bin_lab,0),f2(r2.t_bin_lab_min,1)+" min"],
 ["Production bin blender, 15 rpm (K = "+f2(r1.kpr_prod,1)+"·R)",f2(r2.R_bin_prod,1),f2(r2.t_bin_prod_min,1)+" min"],
]));
c.push(sp());
c.push(p("The mini-blender reaches the same extent of lubrication about "+Math.round(r2.gain)+" times faster than the laboratory bin. For the transfer to the production bin (Fr < 1), we go back to the simple KM: n = 0, so the target K is unchanged."));

c.push(h2("8.3 KM + feed frame — Question 6: feed frame settings"));
c.push(p([b("Context. "),new TextRun("Paddles of radius r_p = "+f2(r3.rp,2)+" m, N_p = "+r3.Np+", residence time t_F = "+f2(r3.tF,0)+" s assumed constant (in practice to be measured, it depends on throughput). At 50 rpm, K_FF = "+f2(r3.kff50,1)+" m. Batches blended at K = 100, 300 and three other levels are run through the feed frame at 20, 50 and 80 rpm according to the design (9 conditions, 2 to 3 replicates).")]));
c.push(p([b("One-point calibration (report method). "),new TextRun("At K = 100, 50 rpm (3 replicates), the mean TS after the feed frame is "+f2(r3.sF100_50_mean)+" MPa, versus "+f2(r3.sB100)+" MPa predicted for the blender alone: λFF = "+f2(r3.lam_single,4)+" m⁻¹ (eq. 12).")]));
c.push(p([b("Validation. "),new TextRun("The 8 other conditions are predicted ("+N("fig08_feed_frame.png")+"). RMSE = "+f2(r3.rmse_single_val,3)+" MPa, i.e. "+f2(r3.rmse_single_val/r3.sd_ff,1)+" times the repeatability standard deviation ("+f2(r3.sd_ff,3)+" MPa); maximum difference "+f2(r3.maxerr_single_val,2)+" MPa. With a proposed criterion of RMSE ≤ 1.5 × repeatability, the single-point λFF is rejected: it is biased downwards and overestimates the TS after the feed frame.")]));
c.push(p([b("Recalibration on all conditions. "),new TextRun("Global fit: λFF = "+f2(r3.lam_glob,4)+" ± "+f2(r3.lam_glob_se,4)+" m⁻¹. Leave-one-condition-out cross-validation: RMSE = "+f2(r3.rmse_loco,3)+" MPa ("+f2(r3.rmse_loco/r3.sd_ff,1)+" × repeatability), maximum difference "+f2(r3.maxerr_loco,2)+" MPa. The diagnostic in "+N("fig08_feed_frame.png")+" (b) shows aligned points with a common slope for K = 100 and K = 300: the single-λFF assumption holds over this domain.")]));
c.push(p([b("Use: operating window. "),new TextRun("Fictitious constraints: TS ≥ "+f2(r3.ts_min,1)+" MPa after the feed frame and paddle speed ≥ "+r3.rpm_min+" rpm for regular die filling. Solving eq. 13 for K_FF and then eq. 11 for rpm ("+N("fig09_operating_map.png")+"):")]));
const rm=r3.rpm_max;
c.push(table([3000,2300,4338],["Lubrication at blending","Maximum rpm","Conclusion"],[
 ["K = 100 (σB = "+f2(r3.sB100)+" MPa)",f2(rm["100"],1),"usable window from "+r3.rpm_min+" to "+f2(rm["100"],1)+" rpm"],
 ["K = 200 (σB = "+f2(r3.sB200)+" MPa)",f2(rm["200"],1),"almost no window ("+r3.rpm_min+" to "+f2(rm["200"],1)+" rpm)"],
 ["K = 300 (σB = "+f2(r3.sB300)+" MPa)",f2(rm["300"],1),"below the filling minimum: no window"],
]));
c.push(sp());
c.push(p("Decision: aim for blending at K ≈ 100 and a feed frame around 20 rpm. If the process requires K = 300, K_FF must be reduced (fewer paddles, shorter residence time) or a lower TS accepted. As the report specifies, the model predicts neither die filling nor ejection force, which must be checked separately."));

c.push(h2("8.4 Question 7 — Out-of-domain case: change of lubricant concentration"));
c.push(p("The parameters calibrated at 1 % MgSt are used to predict a batch at 2 % MgSt (8 levels of K, 1 measurement each, "+N("fig10_recalibration.png")+"). The RMSE reaches "+f2(r4.rmse_old,2)+" MPa and the maximum difference "+f2(r4.maxerr_old,2)+" MPa, far above the repeatability: validation fails, as expected from limit no. 2 of the report (concentration is not a model input)."));
c.push(p("The full recalibration gives σmax = "+f2(r4.smax)+"; σmin = "+f2(r4.smin)+"; γ = "+f2(r4.g,4)+" (RMSE "+f2(r4.rmse_new,3)+" MPa). This fit is validated only against itself: before use, an independent validation batch, replicates and a new check of the criteria in section 4 are required."));

c.push(h1("9. Additional information needed"));
c.push(table([500,9138-500],["#","Information to provide"],[
 ["1","The real question of interest: blender scale-up, feed frame optimisation, formulation choice, transfer to a specific production unit?"],
 ["2","The scope: product or platform; blenders, press and feed frame concerned; targeted lubricant concentrations."],
 ["3","The existing data (K, TS, porosity): formats, replicates, TS–porosity profiles."],
 ["4","The acceptance criteria: target TS or range, tolerated predicted / measured difference, internal validation and documentation rules (GMP)."],
 ["5","The audience and final format: quality procedure or scientific guide; whether to attach fitting scripts (Python or R)."],
 ["6","The feed frame parameters: method to measure the residence time t_F, radius r_p, number of paddles N_p."],
 ["7","The radius r of the mini-blender, to compute Fr, and the unit of V used in K (the report does not specify it; the case studies use cm³)."],
 ["8","The annexes cited but missing from the report (“??” references on p. 11 and p. 21): TS–porosity profiles and feed frame calibration data."],
]));

c.push(h1("10. Points to correct in the source report"));
c.push(bul("Eq. 4 uses a lowercase “k” instead of K."));
c.push(bul("Several equation cross-references seem shifted (for example, K is defined in eq. 2 but cited as “Equation 2” about σ); to be re-checked."));
c.push(bul("Figure 10 writes “F” in the exponent (V^(1/3)·F·R) whereas eq. 6 uses H, the headspace fraction."));
c.push(bul("Figure 10 speaks of solid fraction SF = 0.85 and the text of ε = 0.15; this is equivalent but should be unified."));
c.push(bul("The conclusions (p. 23) calibrate λ_FF with a measurement at low K and a feed frame above 10 rpm, whereas the body of the text (p. 21) uses K = 71.25 at 50 rpm."));

const doc=new Document({
 creator:"",title:"Procedure for implementing the lubrication models",
 styles:{default:{document:{run:{font:F,size:22}}},
  paragraphStyles:[
   {id:"Heading1",name:"Heading 1",basedOn:"Normal",next:"Normal",quickFormat:true,run:{font:F,size:30,bold:true,color:"1F4E79"},paragraph:{spacing:{before:320,after:120},keepNext:true,outlineLevel:0}},
   {id:"Heading2",name:"Heading 2",basedOn:"Normal",next:"Normal",quickFormat:true,run:{font:F,size:25,bold:true,color:"2E75B6"},paragraph:{spacing:{before:200,after:100},keepNext:true,outlineLevel:1}}]},
 numbering:{config:[
  {reference:"bul",levels:[{level:0,format:LevelFormat.BULLET,text:"•",alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:540,hanging:270}}}},{level:1,format:LevelFormat.BULLET,text:"–",alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:1080,hanging:270}}}}]},
  ...["c1","c2","c3","u"].map(r=>({reference:r,levels:[{level:0,format:LevelFormat.DECIMAL,text:"%1.",alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:540,hanging:360}}}}]}))]},
 sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1134,bottom:1134,left:1134,right:1134}}},
  footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({children:["Page ",PageNumber.CURRENT," / ",PageNumber.TOTAL_PAGES],size:18,color:"7F7F7F"})]})]})},
  children:c}]});
Packer.toBuffer(doc).then(buf=>fs.writeFileSync(require('path').join(__dirname,'..','Lubrication_models_procedure_EN.docx'),buf));
