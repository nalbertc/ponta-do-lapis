#!/usr/bin/env python3
"""
Avaliação v2 — um único modelo para todos os perfis.

Premissa: o sistema não sabe qual é o perfil do usuário, então o modelo precisa
(1) errar pouco quando o usuário é previsível, (2) não errar de forma
catastrófica quando é volátil e (3) informar a incerteza de cada usuário.
Eventos imprevistos (batida de carro, promoção etc.) existem nos dados de
propósito: não são "erro do modelo", mas precisam ser medidos à parte.

Requer o arquivo avaliacao_previsao.py (v1) na mesma pasta.

Métricas novas em relação à v1:
  WAPE_normal / WAPE_evento / share_erro_evento
      O mês-alvo é marcado como "evento" quando a suavização (mediana/MAD,
      aplicada sobre a série inteira, SÓ para classificar o mês na análise)
      o considera outlier. É uma aproximação: se o seu gerador de dados
      registra os eventos, use essa coluna no lugar (ver --col-evento).
  skill_vs_baseline
      1 - WAPE_modelo / WAPE_baseline, por persona. >0 = melhor que o
      baseline; mede se o modelo agrega valor em TODOS os perfis, mesmo os
      de erro absoluto alto.
  falhas_graves
      Fração das previsões com erro maior que 100% do valor real
      (captura explosões como as da LR em previsão recursiva).
  cobertura_80 / largura_rel
      Intervalo empírico de 80% (previsão ± quantil 80% dos erros PASSADOS do
      próprio usuário, calculado só com erros já observados). Cobertura
      próxima de 0,80 = a incerteza informada ao usuário é honesta.

Modelos novos (variantes do pipeline atual):
  - sem a feature `delta` (colinear com x e x_t-1);
  - sazonalidade conservadora (com < 3 observações do mês, usa o fator mais
    próximo de 1 em vez da mediana de 2 pontos);
  - limite (clip) no valor estrutural previsto, evitando explosões.

Uso:
  python avaliacao_previsao_v2.py --csv persona_teste.csv
  python avaliacao_previsao_v2.py --csv persona_teste.csv --inicio 12 --com-arvore
"""
from __future__ import annotations

import argparse
import warnings
from pathlib import Path

import avaliacao_previsao as v1
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import HuberRegressor, LinearRegression
from sklearn.preprocessing import StandardScaler

warnings.filterwarnings("ignore")

FEATURES_SEM_DELTA = ["x_t1", "x", "ema", "mes_sin", "mes_cos"]
MIN_OBS_SAZ = 3


# --------------------------------------------------------------------------
# Variantes de modelo
# --------------------------------------------------------------------------
def fatores_sazonais_cons(real, est, meses, min_obs: int = MIN_OBS_SAZ) -> dict[int, float]:
    """Mediana dos ratios se houver >= min_obs observações do mês; senão, o ratio mais próximo de 1."""
    real = np.asarray(real, float)
    est = np.asarray(est, float)
    ratio = np.where(est != 0, real / np.where(est != 0, est, 1.0), np.nan)
    ciclo = ((np.asarray(meses) - 1) % 12) + 1
    out = {}
    for c in range(1, 13):
        r = ratio[ciclo == c]
        r = r[~np.isnan(r)]
        if len(r) == 0:
            continue
        out[c] = float(np.median(r)) if len(
            r) >= min_obs else float(r[np.argmin(np.abs(r - 1))])
    return out


def prever_reg(real, meses, H, fabrica, features, saz_cons: bool, clip: bool):
    est = v1.suavizar(real)
    fat = (fatores_sazonais_cons if saz_cons else v1.fatores_sazonais)(
        real, est, meses)
    d = v1.montar_features(est, meses, True).dropna()
    if len(d) < v1.MIN_LINHAS_TREINO:
        return np.full(H, np.nan)

    scaler = StandardScaler()
    X = scaler.fit_transform(d[features])
    modelo = fabrica().fit(X, d["alvo"].values)

    if clip:
        janela = est[-24:]
        lo, hi = 0.5 * janela.min(), 1.5 * janela.max()
    else:
        lo, hi = -np.inf, np.inf

    hist = list(est)
    x, x1 = hist[-1], hist[-2]
    delta = x - x1
    ema = pd.Series(hist).ewm(span=v1.EMA_SPAN, adjust=False).mean().iloc[-1]
    mes = int(meses[-1])

    prev = []
    for _ in range(H):
        prox = mes + 1
        linha = pd.DataFrame(
            [[x1, x, delta, np.sin(2 * np.pi * prox / 12),
              np.cos(2 * np.pi * prox / 12), ema]],
            columns=v1.FEATURES,
        )[features]
        pe = float(modelo.predict(scaler.transform(linha))[0])
        pe = min(max(pe, lo), hi)
        prev.append(pe * fat.get(v1._ciclo(prox), 1.0))
        hist.append(pe)
        x1, delta, x = x, pe - x, pe
        ema = pd.Series(hist).ewm(span=v1.EMA_SPAN,
                                  adjust=False).mean().iloc[-1]
        mes = prox
    return np.array(prev)


def prever_nivel_ema(real, meses, H, saz_cons: bool):
    est = v1.suavizar(real)
    fat = (fatores_sazonais_cons if saz_cons else v1.fatores_sazonais)(
        real, est, meses)
    nivel = pd.Series(est).ewm(span=v1.EMA_SPAN, adjust=False).mean().iloc[-1]
    mes = int(meses[-1])
    return np.array([nivel * fat.get(v1._ciclo(mes + k), 1.0) for k in range(1, H + 1)])


def construir_modelos_v2(com_arvore: bool) -> dict:
    base = v1.construir_modelos(com_arvore)
    manter = ["naive", "mediana_12m", "nivel_ema_x_saz", "LR_atual", "Huber"]
    modelos = {k: base[k] for k in manter}
    def huber(): return HuberRegressor(epsilon=1.35, max_iter=500)  # noqa: E731

    modelos["nivel_ema_x_saz_cons"] = lambda r, m, H: prever_nivel_ema(
        r, m, H, True)
    modelos["LR_sem_delta_cons_clip"] = lambda r, m, H: prever_reg(
        r, m, H, LinearRegression, FEATURES_SEM_DELTA, True, True)
    modelos["Huber_sem_delta"] = lambda r, m, H: prever_reg(
        r, m, H, huber, FEATURES_SEM_DELTA, False, False)
    modelos["Huber_sem_delta_cons"] = lambda r, m, H: prever_reg(
        r, m, H, huber, FEATURES_SEM_DELTA, True, False)
    modelos["Huber_sem_delta_cons_clip"] = lambda r, m, H: prever_reg(
        r, m, H, huber, FEATURES_SEM_DELTA, True, True)
    if com_arvore:
        modelos["RandomForest"] = base["RandomForest"]
        modelos["RF_cons"] = lambda r, m, H: prever_reg(
            r, m, H,
            lambda: RandomForestRegressor(
                n_estimators=200, min_samples_leaf=2, random_state=0),
            v1.FEATURES, True, False)
    return modelos


# --------------------------------------------------------------------------
# Marcação de eventos e intervalos
# --------------------------------------------------------------------------
def marcar_eventos(res: pd.DataFrame, df: pd.DataFrame, col_evento: str | None) -> pd.DataFrame:
    """Adiciona a coluna booleana `evento` (mês-alvo é um choque/outlier)."""
    flags = {}
    for persona, g in df.groupby("persona"):
        g = g.sort_values("mes").reset_index(drop=True)
        for var in ["receita", "despesa"]:
            y = g[f"{var}_total"].values.astype(float)
            if col_evento and col_evento in g.columns:
                flags[(persona, var)] = g[col_evento].astype(bool).values
            else:
                flags[(persona, var)] = v1.suavizar(y) != y
    res = res.copy()
    res["evento"] = [
        bool(flags[(p, v)][int(o) + int(h) - 1])
        for p, v, o, h in zip(res.persona, res.variavel, res.origem, res.horizonte)
    ]
    return res


def adicionar_intervalos(res: pd.DataFrame, nivel: float = 0.8, min_cal: int = 8) -> pd.DataFrame:
    """Intervalo empírico: previsão ± quantil dos erros absolutos passados (já observados)."""
    res = res.sort_values(["persona", "variavel", "modelo",
                          "horizonte", "origem"]).reset_index(drop=True)
    dentro = np.full(len(res), np.nan)
    largura = np.full(len(res), np.nan)
    chaves = ["persona", "variavel", "modelo", "horizonte"]
    for _, idx in res.groupby(chaves).indices.items():
        sub = res.iloc[idx]
        h = int(sub["horizonte"].iloc[0])
        prev, real = sub["previsto"].values, sub["real"].values
        ae = np.abs(prev - real)
        for k in range(len(sub)):
            n_cal = k - h + 1          # erros cujo alvo já era conhecido na origem k
            if n_cal < min_cal:
                continue
            q = np.quantile(ae[:n_cal], nivel)
            lo, hi = max(0.0, prev[k] - q), prev[k] + q
            dentro[idx[k]] = float(lo <= real[k] <= hi)
            largura[idx[k]] = hi - lo
    res["dentro_intervalo"] = dentro
    res["largura_intervalo"] = largura
    return res


# --------------------------------------------------------------------------
# Métricas
# --------------------------------------------------------------------------
def _wape(ae, real):
    s = np.abs(real).sum()
    return ae.sum() / s if s > 0 else np.nan


def metricas_v2(g: pd.DataFrame) -> pd.Series:
    prev, real = g["previsto"].values, g["real"].values
    ae = np.abs(prev - real)
    ev = g["evento"].values
    rel = ae[real > 0] / real[real > 0]
    cal = g["dentro_intervalo"].notna().values
    return pd.Series({
        "n": len(g),
        "n_evento": int(ev.sum()),
        "MAE": ae.mean(),
        "WAPE": _wape(ae, real),
        "WAPE_normal": _wape(ae[~ev], real[~ev]) if (~ev).any() else np.nan,
        "WAPE_evento": _wape(ae[ev], real[ev]) if ev.any() else np.nan,
        "share_erro_evento": ae[ev].sum() / ae.sum() if ae.sum() > 0 else np.nan,
        "vies": (prev - real).mean(),
        "P90_erro_abs": np.quantile(ae, 0.9),
        "falhas_graves": float((rel > 1).mean()) if len(rel) else np.nan,
        "erro_rel_max": float(rel.max()) if len(rel) else np.nan,
        "cobertura_80": float(g.loc[cal, "dentro_intervalo"].mean()) if cal.any() else np.nan,
        "largura_rel": g.loc[cal, "largura_intervalo"].sum() / real[cal].sum() if cal.any() else np.nan,
    })


def resumo_v2(por_persona: pd.DataFrame) -> pd.DataFrame:
    linhas = []
    for (var, h, modelo), g in por_persona.groupby(["variavel", "horizonte", "modelo"]):
        pior = g.loc[g["WAPE"].idxmax()]
        linhas.append(dict(
            variavel=var, horizonte=h, modelo=modelo,
            WAPE_medio=g["WAPE"].mean(),
            WAPE_normal_medio=g["WAPE_normal"].mean(),
            WAPE_pior=pior["WAPE"], persona_pior=pior["persona"],
            skill_medio=g["skill_vs_baseline"].mean(),
            skill_pior=g["skill_vs_baseline"].min(),
            personas_melhores_que_baseline=int(
                (g["skill_vs_baseline"] > 0).sum()),
            falhas_graves_medio=g["falhas_graves"].mean(),
            erro_rel_max=g["erro_rel_max"].max(),
            cobertura_80_media=g["cobertura_80"].mean(),
            cobertura_80_min=g["cobertura_80"].min(),
            share_erro_evento_medio=g["share_erro_evento"].mean(),
        ))
    return pd.DataFrame(linhas).sort_values(["variavel", "horizonte", "WAPE_medio"]).reset_index(drop=True)


def main():
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--csv", default="persona_teste.csv")
    ap.add_argument("--inicio", type=int, default=24)
    ap.add_argument("--horizonte", type=int, default=3)
    ap.add_argument("--saida", default="resultados_previsao_v2")
    ap.add_argument("--baseline", default="mediana_12m",
                    help="modelo de referência do skill score")
    ap.add_argument("--modelo-foco", default="Huber_sem_delta_cons_clip",
                    help="modelo exibido em detalhe por persona")
    ap.add_argument("--col-evento", default=None,
                    help="coluna booleana do CSV que marca meses com evento (se o gerador registrar)")
    ap.add_argument("--com-arvore", action="store_true")
    ap.add_argument("--personas", nargs="*")
    a = ap.parse_args()

    df = v1.carregar(Path(a.csv))
    modelos = construir_modelos_v2(a.com_arvore)
    if a.baseline not in modelos:
        raise SystemExit(
            f"baseline '{a.baseline}' não existe. Opções: {list(modelos)}")

    res = v1.walk_forward(df, modelos, a.inicio, a.horizonte, a.personas)
    if res.empty:
        raise SystemExit("Sem previsões válidas (verifique --inicio).")
    res = marcar_eventos(res, df, a.col_evento)
    res = adicionar_intervalos(res)

    por_persona = (res.groupby(["variavel", "horizonte", "persona", "modelo"])
                   .apply(metricas_v2).reset_index())
    base = (por_persona[por_persona["modelo"] == a.baseline]
            [["variavel", "horizonte", "persona", "WAPE"]].rename(columns={"WAPE": "WAPE_baseline"}))
    por_persona = por_persona.merge(
        base, on=["variavel", "horizonte", "persona"])
    por_persona["skill_vs_baseline"] = 1 - \
        por_persona["WAPE"] / por_persona["WAPE_baseline"]
    resumo = resumo_v2(por_persona)

    out = Path(a.saida)
    out.mkdir(parents=True, exist_ok=True)
    res.to_csv(out / "previsoes_v2.csv", index=False)
    por_persona.to_csv(out / "metricas_v2_por_persona.csv", index=False)
    resumo.to_csv(out / "resumo_v2.csv", index=False)

    pd.set_option("display.width", 250)
    pd.set_option("display.max_columns", 40)
    f3 = "{:.3f}".format
    fmt = {c: f3 for c in ["WAPE_medio", "WAPE_normal_medio", "WAPE_pior", "skill_medio", "skill_pior",
                           "falhas_graves_medio", "cobertura_80_media", "cobertura_80_min",
                           "share_erro_evento_medio"]}
    fmt["erro_rel_max"] = "{:.1f}".format
    print(
        f"\nBaseline do skill score: {a.baseline} | início: {a.inicio} meses | personas: {df['persona'].nunique()}")
    print("skill>0: melhor que o baseline | falhas_graves: fração com erro >100% do real | "
          "cobertura_80: ideal ~0.80\n")
    horizontes = sorted({1, a.horizonte})
    cols = ["modelo", "WAPE_medio", "WAPE_normal_medio", "skill_medio", "skill_pior",
            "personas_melhores_que_baseline", "falhas_graves_medio", "erro_rel_max",
            "cobertura_80_media", "cobertura_80_min"]
    for (var, h), g in resumo[resumo["horizonte"].isin(horizontes)].groupby(["variavel", "horizonte"]):
        print(f"=== {var.upper()} | h={h} ===")
        print(g[cols].to_string(index=False, formatters=fmt))
        print()

    if a.modelo_foco in modelos:
        print(f"##### Detalhe por persona — {a.modelo_foco} #####")
        cp = ["variavel", "horizonte", "persona", "WAPE", "WAPE_normal", "WAPE_evento",
              "share_erro_evento", "WAPE_baseline", "skill_vs_baseline", "cobertura_80", "largura_rel"]
        det = por_persona[(por_persona["modelo"] == a.modelo_foco)
                          & por_persona["horizonte"].isin(horizontes)]
        print(det[cp].sort_values(["variavel", "horizonte", "persona"])
              .to_string(index=False, float_format=lambda x: f"{x:.3f}"))
    print(f"\nArquivos gravados em: {out.resolve()}")


if __name__ == "__main__":
    main()
