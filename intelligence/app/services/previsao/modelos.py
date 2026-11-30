import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.preprocessing import StandardScaler


def modelo_receita(df_limpo: pd.DataFrame):

    features_receita = [
        "receita_estrutural_t-1",
        "receita_estrutural",
        "delta_receita",
        "mes_sin", "mes_cos",
        "ema_receita"
    ]

    target_receita = ["receita_estrutural_prox_mes"]

    X = df_limpo[features_receita]
    y = df_limpo[target_receita]

    # Divisão de treino e teste (Respeitando a ordem cronológica)
    split = int(len(df_limpo) * 0.7)
    X_train, X_test = X.iloc[:split], X.iloc[split:]
    y_train, y_test = y.iloc[:split], y.iloc[split:]

    # 4. Normalização (Crucial para o Score e Lags estarem na mesma escala)
    scaler_receita = StandardScaler()
    X_train_scaled = scaler_receita.fit_transform(X_train)
    X_test_scaled = scaler_receita.transform(X_test)

    # Inicializar o modelo
    model_receita = LinearRegression()

    # A MÁGICA: Passar o sample_weight no fit
    # O scikit-learn vai minimizar o erro dando mais importância onde o peso é maior
    model_receita.fit(X_train_scaled, y_train)

    # --- 3. Predição e Métricas ---
    # Note que o predict NÃO muda, pois o modelo já "aprendeu" com os pesos
    y_pred_wls = model_receita.predict(X_test_scaled)

    mse_receita = mean_squared_error(y_test, y_pred_wls)
    mae_receita = mean_absolute_error(y_test, y_pred_wls)
    r2_receita = r2_score(y_test, y_pred_wls)

    print(f"RECEITA - MSE: {mse_receita:.2f}")
    print(f"RECEITA - MAE: {mae_receita:.2f}")
    print(f"RECEITA - R²: {r2_receita:.2f}")

    return model_receita, scaler_receita, mse_receita, mae_receita, r2_receita


def modelo_despesa(df_limpo: pd.DataFrame):

    features_despesa = [
        "despesa_estrutural_t-1",
        'despesa_estrutural',
        'delta_despesa',
        'mes_sin', 'mes_cos',  # para identificar que o período é ciclico
        "ema_despesa"
    ]

    target_despesa = ["despesa_estrutural_prox_mes"]

    X = df_limpo[features_despesa]
    y = df_limpo[target_despesa]

    # Divisão de treino e teste (Respeitando a ordem cronológica)
    split = int(len(df_limpo) * 0.7)
    X_train, X_test = X.iloc[:split], X.iloc[split:]
    y_train, y_test = y.iloc[:split], y.iloc[split:]

    # 4. Normalização (Crucial para o Score e Lags estarem na mesma escala)
    scaler_despesa = StandardScaler()
    X_train_scaled = scaler_despesa.fit_transform(X_train)
    X_test_scaled = scaler_despesa.transform(X_test)

    # Inicializar o modelo
    model_despesa = LinearRegression()

    # A MÁGICA: Passar o sample_weight no fit
    # O scikit-learn vai minimizar o erro dando mais importância onde o peso é maior
    model_despesa.fit(X_train_scaled, y_train)

    # --- 3. Predição e Métricas ---
    # Note que o predict NÃO muda, pois o modelo já "aprendeu" com os pesos
    y_pred_wls = model_despesa.predict(X_test_scaled)

    mse_despesa = mean_squared_error(y_test, y_pred_wls)
    mae_despesa = mean_absolute_error(y_test, y_pred_wls)
    r2_despesa = r2_score(y_test, y_pred_wls)

    print(f"DESPESA - MSE: {mse_despesa:.2f}")
    print(f"DESPESA - MAE: {mae_despesa:.2f}")
    print(f"DESPESA - R²: {r2_despesa:.2f}")

    return model_despesa, scaler_despesa, mse_despesa, mae_despesa, r2_despesa
