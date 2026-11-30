

from app.services.intelligense.isf import isf
from app.services.intelligense.tratamento import (df, df_processado,
                                                  fator_sazonal, previsoes)


def gerar_dados():

    return {
        "previsoes": previsoes,
        "isf": isf,
        # "fator_sazonal": fator_sazonal,
        # "df": df,
        "df_processado": df_processado,
    }
