#!/usr/bin/env python3
"""
Avaliação walk-forward do modelo de previsão (receita e despesa do próximo mês)
para todas as personas, comparando o pipeline atual com baselines e variantes.

Objetivo (alinhado à orientação do TCC):
  - usar os 48 meses de cada persona;
  - verificar se o modelo é bom para todos os perfis e não só para alguns
    (métricas por persona + resumo de equidade entre personas).

Como evita vazamento de dados:
  Em cada origem t, TODO o pipeline (suavização de outliers, fatores sazonais,
  features, StandardScaler e regressão) é recalculado usando apenas os meses
  1..t. Nada do futuro entra no treino. A previsão é comparada com o valor REAL
  (receita_total / despesa_total), já com a sazonalidade reaplicada, e não com a
  série suavizada.

Uso:
  python avaliacao_previsao.py --csv persona_teste.csv
  python avaliacao_previsao.py --csv persona_teste.csv --inicio 12 --horizonte 3
  python avaliacao_previsao.py --csv persona_teste.csv --com-arvore

Dependências: numpy, pandas, scikit-learn.

Observação: este script reimplementa o pipeline descrito/compartilhado. Antes de
citar números no TCC, confirme que as funções daqui equivalem às do seu código
(suavizar_temporal, calcular_sazonalidade_mediana, features, EMA).
"""
from __future__ import annotations

import argparse
import warnings
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import HuberRegressor, LinearRegression, Ridge
from sklearn.preprocessing import StandardScaler

warnings.filterwarnings("ignore")

# --------------------------------------------------------------------------
# Parâmetros do pipeline atual (iguais ao código do projeto)
# --------------------------------------------------------------------------
JANELA = 6          # suavização: meia-janela (contexto de 2*6+1 meses)
FATOR_MAD = 3       # suavização: limite em múltiplos do MAD
EMA_SPAN = 6
FEATURES = ["x_t1", "x", "delta", "mes_sin", "mes_cos", "ema"]
MIN_LINHAS_TREINO = 10   # mínimo de linhas para ajustar um modelo de regressão


# --------------------------------------------------------------------------
# Pipeline de tratamento
# --------------------------------------------------------------------------
def suavizar(valores, janela: int = JANELA, fator: float = FATOR_MAD) -> np.ndarray:
    """Substitui outliers pela mediana do contexto (mesma lógica do projeto).

    Em produção/avaliação, só recebe o histórico disponível até a origem,
    então no fim da série a janela é naturalmente unilateral.
    """
    v = np.asarray(valores, dtype=float)
    n = len(v)
    s = v.copy()
    for i in range(n):
        ctx = v[max(0, i - janela): min(n, i + janela + 1)]
        if len(ctx) < 3:
            continue
        med = np.median(ctx)
        mad = np.median(np.abs(ctx - med))
        if mad == 0:
            continue
        if abs(v[i] - med) > fator * mad:
            s[i] = med
    return s


def fatores_sazonais(real, estrutural, meses) -> dict[int, float]:
    """Mediana de real/estrutural por mês do ciclo anual (1..12)."""
    real = np.asarray(real, float)
    est = np.asarray(estrutural, float)
    ratio = np.where(est != 0, real / np.where(est != 0, est, 1.0), np.nan)
    ciclo = ((np.asarray(meses) - 1) % 12) + 1
    serie = pd.Series(ratio).groupby(ciclo).median().dropna()
    return {int(k): float(v) for k, v in serie.items()}


def montar_features(est, meses, fase_corrigida: bool) -> pd.DataFrame:
    """Features do modelo. O alvo é o valor estrutural do mês seguinte.

    fase_corrigida=False reproduz o código atual: mes_sin/cos do mês t
    (enquanto a previsão usa a fase do mês t+1 -> descompasso).
    fase_corrigida=True usa a fase do mês alvo (t+1) também no treino.
    """
    s = pd.Series(est, dtype=float)
    d = pd.DataFrame(
        {
            "x_t1": s.shift(1),
            "x": s,
            "delta": s.diff(),
            "ema": s.ewm(span=EMA_SPAN, adjust=False).mean(),
        }
    )
    m = np.asarray(meses, float) + (1 if fase_corrigida else 0)
    d["mes_sin"] = np.sin(2 * np.pi * m / 12)
    d["mes_cos"] = np.cos(2 * np.pi * m / 12)
    d["alvo"] = s.shift(-1)
    return d


# --------------------------------------------------------------------------
# Modelos
# --------------------------------------------------------------------------
def _ciclo(m: int) -> int:
    return ((int(m) - 1) % 12) + 1


def prever_regressao(real, meses, H, fabrica, fase_corrigida):
    """Pipeline do projeto com o regressor `fabrica`. Previsão recursiva de H meses."""
    est = suavizar(real)
    fat = fatores_sazonais(real, est, meses)
    d = montar_features(est, meses, fase_corrigida).dropna()
    if len(d) < MIN_LINHAS_TREINO:
        return np.full(H, np.nan)

    scaler = StandardScaler()
    X = scaler.fit_transform(d[FEATURES])
    modelo = fabrica().fit(X, d["alvo"].values)

    hist = list(est)
    x, x1 = hist[-1], hist[-2]
    delta = x - x1
    ema = pd.Series(hist).ewm(span=EMA_SPAN, adjust=False).mean().iloc[-1]
    mes = int(meses[-1])

    previsoes = []
    for _ in range(H):
        prox = mes + 1
        linha = pd.DataFrame(
            [[x1, x, delta, np.sin(2 * np.pi * prox / 12),
              np.cos(2 * np.pi * prox / 12), ema]],
            columns=FEATURES,
        )
        pe = float(modelo.predict(scaler.transform(linha))[0])
        previsoes.append(pe * fat.get(_ciclo(prox), 1.0))
        # atualiza o estado (mesma lógica recursiva do projeto)
        hist.append(pe)
        x1, delta, x = x, pe - x, pe
        ema = pd.Series(hist).ewm(span=EMA_SPAN, adjust=False).mean().iloc[-1]
        mes = prox
    return np.array(previsoes)


def prever_nivel_x_sazonal(real, meses, H, tipo_nivel):
    """Sem regressão: nível estrutural (constante no horizonte) x fator sazonal."""
    est = suavizar(real)
    fat = fatores_sazonais(real, est, meses)
    if tipo_nivel == "ultimo":
        nivel = est[-1]
    elif tipo_nivel == "ema":
        nivel = pd.Series(est).ewm(span=EMA_SPAN, adjust=False).mean().iloc[-1]
    elif tipo_nivel == "mediana6":
        nivel = float(np.median(est[-6:]))
    else:
        raise ValueError(tipo_nivel)
    mes = int(meses[-1])
    return np.array([nivel * fat.get(_ciclo(mes + k), 1.0) for k in range(1, H + 1)])


def prever_naive(real, meses, H):
    return np.full(H, float(real[-1]))


def prever_sazonal_naive(real, meses, H):
    n = len(real)
    return np.array([real[n + k - 1 - 12] if n + k - 1 - 12 >= 0 else np.nan for k in range(1, H + 1)])


def prever_media3(real, meses, H):
    return np.full(H, float(np.mean(real[-3:])))


def prever_mediana12(real, meses, H):
    return np.full(H, float(np.median(real[-12:])))


def construir_modelos(com_arvore: bool) -> dict:
    modelos = {
        # baselines
        "naive": prever_naive,
        "sazonal_naive": prever_sazonal_naive,
        "media_3m": prever_media3,
        "mediana_12m": prever_mediana12,
        # decomposição sem regressão
        "nivel_ultimo_x_saz": lambda r, m, H: prever_nivel_x_sazonal(r, m, H, "ultimo"),
        "nivel_ema_x_saz": lambda r, m, H: prever_nivel_x_sazonal(r, m, H, "ema"),
        "nivel_mediana6_x_saz": lambda r, m, H: prever_nivel_x_sazonal(r, m, H, "mediana6"),
        # pipeline atual e variantes
        "LR_atual": lambda r, m, H: prever_regressao(r, m, H, LinearRegression, False),
        "LR_fase_corrigida": lambda r, m, H: prever_regressao(r, m, H, LinearRegression, True),
        "Ridge": lambda r, m, H: prever_regressao(r, m, H, lambda: Ridge(alpha=1.0), True),
        "Huber": lambda r, m, H: prever_regressao(
            r, m, H, lambda: HuberRegressor(epsilon=1.35, max_iter=500), True
        ),
    }
    if com_arvore:
        modelos["RandomForest"] = lambda r, m, H: prever_regressao(
            r, m, H,
            lambda: RandomForestRegressor(
                n_estimators=200, min_samples_leaf=2, random_state=0),
            True,
        )
    return modelos


# --------------------------------------------------------------------------
# Avaliação
# --------------------------------------------------------------------------
def carregar(csv: Path) -> pd.DataFrame:
    df = pd.read_csv(csv)
    faltando = {"persona", "mes", "receita_total",
                "despesa_total"} - set(df.columns)
    if faltando:
        raise SystemExit(f"Colunas ausentes no CSV: {sorted(faltando)}")
    df = df.sort_values(["persona", "mes"]).reset_index(drop=True)
    for p, g in df.groupby("persona"):
        if not (np.diff(g["mes"].values) == 1).all():
            raise SystemExit(f"Persona {p}: meses não são consecutivos.")
    return df


def walk_forward(df, modelos, inicio, H, personas=None) -> pd.DataFrame:
    linhas = []
    for persona, g in df.groupby("persona"):
        if personas and persona not in personas:
            continue
        g = g.reset_index(drop=True)
        meses = g["mes"].values
        n = len(g)
        for var in ["receita", "despesa"]:
            y = g[f"{var}_total"].values.astype(float)
            # histórico = meses 1..t (y[:t])
            for t in range(inicio, n):
                hist, mhist = y[:t], meses[:t]
                # só horizontes com alvo observado
                max_h = min(H, n - t)
                for nome, fn in modelos.items():
                    prev = fn(hist, mhist, H)
                    for h in range(1, max_h + 1):
                        linhas.append(
                            dict(
                                persona=persona, variavel=var, origem=t, horizonte=h,
                                mes_alvo=int(meses[t + h - 1]), modelo=nome,
                                real=y[t + h - 1], previsto=prev[h - 1],
                            )
                        )
    res = pd.DataFrame(linhas)
    # comparabilidade: só entram pontos em que TODOS os modelos geraram previsão
    chave = ["persona", "variavel", "origem", "horizonte"]
    ok = res.groupby(chave)["previsto"].transform(lambda s: s.notna().all())
    return res[ok].reset_index(drop=True)


def metricas(g: pd.DataFrame) -> pd.Series:
    e = g["previsto"] - g["real"]
    ae = e.abs()
    return pd.Series(
        {
            "n": len(g),
            "MAE": ae.mean(),
            "RMSE": float(np.sqrt((e ** 2).mean())),
            # erro relativo, comparável entre personas
            "WAPE": ae.sum() / g["real"].abs().sum(),
            "vies": e.mean(),                              # >0 superestima, <0 subestima
            # base p/ faixa de incerteza empírica
            "P90_erro_abs": ae.quantile(0.9),
        }
    )


def resumo_equidade(por_persona: pd.DataFrame) -> pd.DataFrame:
    linhas = []
    for (var, h), bloco in por_persona.groupby(["variavel", "horizonte"]):
        melhor_por_persona = bloco.loc[bloco.groupby(
            "persona")["WAPE"].idxmin(), "modelo"].value_counts()
        for modelo, g in bloco.groupby("modelo"):
            pior = g.loc[g["WAPE"].idxmax()]
            melhor = g.loc[g["WAPE"].idxmin()]
            linhas.append(
                dict(
                    variavel=var, horizonte=h, modelo=modelo,
                    WAPE_medio=g["WAPE"].mean(),
                    WAPE_mediana=g["WAPE"].median(),
                    WAPE_desvio_entre_personas=g["WAPE"].std(ddof=0),
                    WAPE_pior=pior["WAPE"], persona_pior=pior["persona"],
                    WAPE_melhor=melhor["WAPE"], persona_melhor=melhor["persona"],
                    MAE_medio_R=g["MAE"].mean(),
                    vitorias=int(melhor_por_persona.get(modelo, 0)),
                )
            )
    return pd.DataFrame(linhas).sort_values(["variavel", "horizonte", "WAPE_medio"]).reset_index(drop=True)


def main():
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--csv", default="persona_teste.csv")
    ap.add_argument("--inicio", type=int, default=24,
                    help="meses de histórico na 1ª origem (24 = treina com 2 anos). Use 6/12 p/ testar histórico curto.")
    ap.add_argument("--horizonte", type=int, default=3,
                    help="máx. de meses à frente (previsão recursiva)")
    ap.add_argument("--saida", default="resultados_previsao")
    ap.add_argument("--personas", nargs="*",
                    help="restringe a algumas personas")
    ap.add_argument("--com-arvore", action="store_true",
                    help="inclui RandomForest (mais lento)")
    a = ap.parse_args()

    df = carregar(Path(a.csv))
    modelos = construir_modelos(a.com_arvore)
    res = walk_forward(df, modelos, a.inicio, a.horizonte, a.personas)
    if res.empty:
        raise SystemExit(
            "Sem previsões válidas (verifique --inicio e o tamanho das séries).")

    por_persona = (
        res.groupby(["variavel", "horizonte", "persona", "modelo"])
        .apply(metricas).reset_index()
    )
    resumo = resumo_equidade(por_persona)

    out = Path(a.saida)
    out.mkdir(parents=True, exist_ok=True)
    res.to_csv(out / "previsoes_detalhadas.csv", index=False)
    por_persona.to_csv(out / "metricas_por_persona.csv", index=False)
    resumo.to_csv(out / "resumo_equidade.csv", index=False)

    pd.set_option("display.width", 220)
    pd.set_option("display.max_columns", 30)
    fmt = {"WAPE_medio": "{:.3f}".format, "WAPE_mediana": "{:.3f}".format,
           "WAPE_desvio_entre_personas": "{:.3f}".format, "WAPE_pior": "{:.3f}".format,
           "WAPE_melhor": "{:.3f}".format, "MAE_medio_R": "{:,.0f}".format}
    print(f"\nOrigens: histórico inicial = {a.inicio} meses | personas = {df['persona'].nunique()} "
          f"| pontos avaliados = {len(res)//len(modelos)} por modelo")
    print("WAPE = soma|erro| / soma|real|  (menor é melhor)  |  vitórias = nº de personas em que o modelo foi o melhor\n")
    for (var, h), g in resumo.groupby(["variavel", "horizonte"]):
        print(f"=== {var.upper()} | horizonte {h} mês(es) ===")
        cols = ["modelo", "WAPE_medio", "WAPE_mediana", "WAPE_desvio_entre_personas",
                "WAPE_pior", "persona_pior", "MAE_medio_R", "vitorias"]
        print(g[cols].to_string(index=False, formatters=fmt))
        print()
    print(f"Arquivos gravados em: {out.resolve()}")


if __name__ == "__main__":
    main()
