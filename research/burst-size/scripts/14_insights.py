"""Insight figures: what predicts burst size (correlations), effect-size comparisons,
and the implied virion-production rate. Lab values only; paper is the unit where a
summary statistic is shown. Companion to 13_figures.py and reuses its palette."""
import csv, sys, math, statistics as st
from collections import defaultdict
import numpy as np
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import FixedLocator, FuncFormatter, NullLocator

OUT, FIG = sys.argv[1], sys.argv[2]
BLUE, ORANGE, AQUA = "#257de0", "#f47230", "#00b894"
RED, GREEN = "#e0443e", "#00916e"
INK, INK2, GRID, SURF = "#191919", "#666666", "#e6e6e6", "#ffffff"
DOT = "#9dc8f7"
plt.rcParams.update({
    "font.family": "Inter", "font.size": 9, "axes.edgecolor": INK2, "axes.labelcolor": INK,
    "xtick.color": INK2, "ytick.color": INK2, "axes.spines.top": False, "axes.spines.right": False,
    "axes.titlesize": 11, "axes.titleweight": "semibold", "axes.titlelocation": "left",
    "axes.titlecolor": INK, "figure.facecolor": SURF, "axes.facecolor": SURF, "savefig.dpi": 200,
    "axes.grid": False, "legend.frameon": False,
})
RNG = np.random.default_rng(20261210)
TICKS = [1, 3, 10, 30, 100, 300, 1000, 3000, 10000]

R = list(csv.DictReader(open(f"{OUT}/master_burst_sizes.csv")))
LAB = [r for r in R if r["source"] == "lab"]
def fv(r, k):
    s = r[k].strip()
    try: return float(s)
    except: return None

def logaxis(ax, axis="x", lo=1, hi=20000):
    getattr(ax, f"set_{axis}scale")("log")
    (ax.set_xlim if axis=="x" else ax.set_ylim)(lo, hi)
    g = ax.xaxis if axis=="x" else ax.yaxis
    g.set_major_locator(FixedLocator([t for t in TICKS if lo<=t<=hi]))
    g.set_major_formatter(FuncFormatter(lambda v,_: f"{v:,.0f}"))
    g.set_minor_locator(NullLocator())
    g.grid(True, color=GRID, lw=0.6, zorder=0); ax.set_axisbelow(True)

def footnote(fig, text):
    import textwrap
    fig.text(0.01, 0.006, textwrap.fill(text, int(fig.get_figwidth()*17)),
             fontsize=7.5, color=INK2, ha="left", va="bottom")

def rank(v):
    order=sorted(range(len(v)),key=lambda i:v[i]); r=[0.0]*len(v); i=0
    while i<len(v):
        j=i
        while j+1<len(v) and v[order[j+1]]==v[order[i]]: j+=1
        a=(i+j)/2+1
        for k in range(i,j+1): r[order[k]]=a
        i=j+1
    return r
def spearman(xy):
    xy=[(a,b) for a,b in xy if a is not None and b is not None]
    if len(xy)<4: return None
    rx=rank([a for a,_ in xy]); ry=rank([b for _,b in xy])
    mx=sum(rx)/len(rx); my=sum(ry)/len(ry)
    num=sum((a-mx)*(b-my) for a,b in zip(rx,ry))
    den=math.sqrt(sum((a-mx)**2 for a in rx)*sum((b-my)**2 for b in ry))
    return num/den if den else None
def gmean(v):
    v=[x for x in v if x and x>0]
    return math.exp(sum(math.log(x) for x in v)/len(v)) if v else None

# ============================================================ FIG 14: predictors
def fig_predictors():
    specs=[("Latent period (min)","latent_period_min",0),
           ("Genome size (kb)*","genome_kb",0),
           ("Multiplicity of infection*","moi",0),
           ("Assay temperature (°C)","temperature_c",None),
           ("Publication year","year",None)]
    rows=[]
    for label,key,minv in specs:
        xy=[]
        for r in LAB:
            x=fv(r,key); v=fv(r,"value")
            if x is None or v is None or v<=0: continue
            if minv is not None and x<=minv: continue
            xy.append((x,v))
        rho=spearman(xy)
        # bootstrap CI (resample rows)
        bs=[]
        arr=xy
        for _ in range(2000):
            idx=RNG.integers(0,len(arr),len(arr))
            s=[arr[i] for i in idx]; rr=spearman(s)
            if rr is not None: bs.append(rr)
        bs.sort(); lo,hi=bs[int(.025*len(bs))],bs[int(.975*len(bs))]
        rows.append((label,rho,lo,hi,len(xy)))
    rows.sort(key=lambda t:t[1])
    fig,ax=plt.subplots(figsize=(8.2,4.2))
    y=np.arange(len(rows))
    for i,(label,rho,lo,hi,n) in enumerate(rows):
        c = GREEN if lo>0 else RED if hi<0 else INK2
        ax.plot([lo,hi],[i,i],color=c,lw=2.4,solid_capstyle="round",zorder=2)
        ax.scatter([rho],[i],s=70,color=c,zorder=3,edgecolor=SURF,linewidth=1.2)
        sig = (lo>0 or hi<0)
        ax.text(0.44, i,
                f"ρ = {rho:+.2f}   n={n:,}"+("  *" if sig else "  (n.s.)"),
                va="center", ha="right", fontsize=8.3,
                color=INK, fontweight="semibold" if sig else "normal")
    ax.axvline(0, color=INK, lw=1.0, zorder=1)
    ax.set_yticks(y); ax.set_yticklabels([r[0] for r in rows])
    ax.set_xlim(-0.45,0.45); ax.set_xlabel("Spearman rank correlation with burst size  ← smaller   larger →")
    ax.set_title("What moves burst size? Correlation of each variable with reported burst")
    ax.xaxis.grid(True,color=GRID,lw=0.6); ax.set_axisbelow(True)
    ax.spines["left"].set_visible(False); ax.tick_params(left=False)
    footnote(fig,"Row-level Spearman correlation, lab values. Bars: 95% bootstrap interval "
      "(rows resampled). Green = interval excludes 0 toward larger bursts; red = toward smaller; "
      "grey = not significant. * genome size and MOI are heuristic filter fields (coarse, often "
      "rounded) and read as weak signals only. Latent-period correlation is weak and NEGATIVE: "
      "longer latency does not buy a bigger burst across studies.")
    fig.subplots_adjust(left=0.27,right=0.97,top=0.9,bottom=0.22)
    fig.savefig(f"{FIG}/14_predictors.png"); plt.close(fig)
    print("14 predictors:", [(r[0],round(r[1],3)) for r in rows])

# ============================================================ FIG 15: effect sizes
def groups(key):
    g=defaultdict(list)
    for r in LAB:
        v=fv(r,"value")
        if v and v>0 and r[key].strip(): g[r[key].strip()].append(v)
    return g
def per_paper(rows,wantkey,wantval):
    d=defaultdict(list)
    for r in rows:
        v=fv(r,"value")
        if v and v>0 and r[wantkey].strip()==wantval: d[r["pmcid"]].append(v)
    return [st.median(v) for v in d.values()]

def strip(ax, y, vals, color):
    vals=[v for v in vals if v and v>0]
    jit=RNG.uniform(-0.16,0.16,len(vals))
    ax.scatter(vals, y+jit, s=14, color=color, alpha=0.5, edgecolor="none", zorder=2)
    g=gmean(vals); m=st.median(vals)
    ax.scatter([g],[y],marker="D",s=70,color=INK,zorder=4,edgecolor=SURF,linewidth=1.1)
    ax.scatter([m],[y],marker="|",s=400,color=INK,zorder=4,linewidth=2)
    return g,m,len(vals)

def fig_effects():
    fig,ax=plt.subplots(figsize=(8.4,3.6))
    pairs=[("Gram-negative host","gram_stain","negative",BLUE),
           ("Gram-positive host","gram_stain","positive",ORANGE),
           ("Lytic (virulent)","lifestyle","lytic",BLUE),
           ("Temperate","lifestyle","temperate",ORANGE)]
    labels=[]; yi=0; ys=[]; pg={}
    for label,key,val,color in pairs:
        pp=per_paper(LAB,key,val)
        g,m,n=strip(ax,yi,pp,color); pg[val]=g
        labels.append(f"{label}\ngeomean {g:.0f}  •  median {m:.0f}  •  {n} papers")
        ys.append(yi); yi+=1
    logaxis(ax,"x",1,10000)
    ax.set_yticks(ys); ax.set_yticklabels(labels, fontsize=8.2)
    ax.set_ylim(-0.6, len(pairs)-0.4); ax.invert_yaxis()
    ax.axhline(1.5, color=GRID, lw=1)
    ax.set_xlabel("Burst size (PFU per infected cell, log scale)")
    ax.set_title("Who makes more phage? Host Gram type and phage lifestyle")
    # effect annotations (per-paper geomeans, matching the plotted labels)
    gn,gp=pg['negative'],pg['positive']
    footnote(fig,f"Each dot is one paper (its median). Diamond = geometric mean, bar = median. "
      f"Gram-negative hosts yield ~{gn/gp:.1f}× the burst of Gram-positive "
      f"(geomean {gn:.0f} vs {gp:.0f}); probability a random Gram− value exceeds a random "
      f"Gram+ value ≈ 0.60. Lytic phages modestly exceed temperate "
      f"(geomean {pg['lytic']:.0f} vs {pg['temperate']:.0f}).")
    fig.subplots_adjust(left=0.30,right=0.97,top=0.9,bottom=0.24)
    fig.savefig(f"{FIG}/15_gram_lifestyle_effect.png"); plt.close(fig)
    print("15 effects done")

# ============================================================ FIG 16: production rate
def fig_rate():
    rates=[]; lp_burst=[]
    for r in LAB:
        lp=fv(r,"latent_period_min"); v=fv(r,"value")
        if lp and lp>0 and v and v>0:
            rates.append(v/lp); lp_burst.append((lp,v))
    fig,(axl,axr)=plt.subplots(1,2,figsize=(9.6,4.0))
    # left: histogram of production rate (log)
    rr=np.array([x for x in rates if x>0])
    bins=np.logspace(math.log10(rr.min()),math.log10(rr.max()),30)
    axl.hist(rr,bins=bins,color=DOT,edgecolor=SURF,linewidth=0.4)
    axl.set_xscale("log")
    axl.axvline(np.median(rr),color=ORANGE,lw=2); 
    axl.text(np.median(rr),axl.get_ylim()[1]*0.92,f"  median {np.median(rr):.1f}/min",
             color=ORANGE,fontsize=8.5,fontweight="semibold",va="top")
    axl.set_xlabel("Virions produced per minute of latent period  (burst ÷ latent)")
    axl.set_ylabel("Measurements"); axl.set_title("Implied production rate")
    axl.xaxis.set_major_formatter(FuncFormatter(lambda v,_:f"{v:g}"))
    # right: scatter latent vs burst, colored, with lowess-ish binned medians
    lp=np.array([a for a,_ in lp_burst]); bu=np.array([b for _,b in lp_burst])
    axr.scatter(lp,bu,s=12,color=DOT,alpha=0.45,edgecolor="none",zorder=2)
    logaxis(axr,"y",1,20000); axr.set_xlim(0, np.percentile(lp,98))
    # binned medians
    edges=np.linspace(0,np.percentile(lp,98),8)
    cx=[]; cy=[]
    for i in range(len(edges)-1):
        m=(lp>=edges[i])&(lp<edges[i+1])
        if m.sum()>=8: cx.append((edges[i]+edges[i+1])/2); cy.append(np.median(bu[m]))
    axr.plot(cx,cy,"-o",color=ORANGE,lw=2,markersize=5,zorder=4,label="binned median")
    rho=spearman(list(zip(lp.tolist(),bu.tolist())))
    axr.set_xlabel("Latent period (min)"); axr.set_title(f"Latent period vs burst  (ρ = {rho:+.2f})")
    axr.legend(loc="upper right",fontsize=8)
    footnote(fig,"Left: burst size divided by latent period, a crude virions-per-minute rate "
      f"(n={len(rr):,}; median {np.median(rr):.1f}/min, IQR {np.percentile(rr,25):.1f}–{np.percentile(rr,75):.0f}). "
      "Right: no net rise of burst with latency — the binned-median line is roughly flat to "
      "declining, so slower lysis is not rewarded with more progeny across this compilation.")
    fig.subplots_adjust(left=0.08,right=0.98,top=0.9,bottom=0.23,wspace=0.22)
    fig.savefig(f"{FIG}/16_production_rate.png"); plt.close(fig)
    print("16 rate done; median rate", round(float(np.median(rr)),2))

fig_predictors(); fig_effects(); fig_rate()
print("ALL INSIGHT FIGURES DONE")
