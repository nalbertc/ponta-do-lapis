from datetime import datetime, timedelta
from typing import Any, Dict, List, Tuple, TypedDict


class AgendamentoType(TypedDict):
    id: int
    descricao: str
    tipo: str
    valor: float
    pago: bool
    categoriaId: int
    categoria: str
    dataLancamento: datetime
    usuarioId: int
    contaId: int
    transacaoOrigem: int
    frequencia: str | None
    origem: str
    tags: list[str]

def calcular_tags(valor: float, tipo: str):
    tags = []

    # tags por valor
    if tipo == "despesa":
      if valor < 30:
          tags.append("valor_baixo")
      elif valor < 150:
          tags.append("valor_medio")
      elif valor < 500:
          tags.append("valor_alto")
      else:
          tags.append("valor_muito_alto")


    return tags


from typing import Dict, List, Set


class TagsEssenciais:
    def __init__(self):
        # TAGS ESSENCIAIS ORGANIZADAS POR DIMENSÃO
        self.tags_essenciais = {
            'prioridade': {
                'alta': ['essencial', 'obrigatorio', 'fixo'],
                'media': ['importante', 'regular'],
                'baixa': ['opcional', 'luxo', 'discretionario']
            },

            'frequencia': {
                'recorrente': ['mensal', 'semanal', 'diario'],
                'esporadico': ['unico', 'eventual', 'extraordinario']
            },

            'valor': {
                'baixo': ['pequeno', 'acessivel'],
                'medio': ['moderado', 'razoavel'],
                'alto': ['significativo', 'expressivo']
            },

            'natureza': {
                'necessidade': ['sobrevivencia', 'basico', 'fundamental'],
                'conforto': ['qualidade_vida', 'conveniencia'],
                'crescimento': ['investimento', 'educacao', 'futuro']
            }
        }

        # MAPEAMENTO CATEGORIA → TAGS ESSENCIAIS
        self.mapeamento_categorias = {
            # 🏠 NECESSIDADES BÁSICAS (Prioridade ALTA)
            'Saúde': ['essencial', 'obrigatorio', 'sobrevivencia', 'alta_prioridade'],
            'Moradia': ['essencial', 'fixo', 'obrigatorio', 'sobrevivencia', 'alta_prioridade'],
            'Alimentação': ['essencial', 'basico', 'sobrevivencia', 'alta_prioridade'],

            # 🚗 NECESSIDADES SECUNDÁRIAS (Prioridade MÉDIA)
            'Transporte': ['importante', 'necessario', 'mobilidade', 'media_prioridade'],
            'Celular/TV/Internet': ['importante', 'conveniencia', 'comunicacao', 'media_prioridade'],

            # 👤 VIDA PESSOAL (Prioridade VARIÁVEL)
            'Despesas pessoais': ['pessoal', 'variavel', 'qualidade_vida', 'media_prioridade'],

            # 🎉 LAZER (Prioridade BAIXA)
            'Lazer': ['opcional', 'luxo', 'entretenimento', 'baixa_prioridade'],

            # 💰 RECEITAS
            'Salário': ['renda_principal', 'fixo', 'essencial', 'previsivel'],
            'Renda Extra': ['renda_adicional', 'variavel', 'oportunidade']
        }

    def calcular_tags_essenciais(self, transacao: AgendamentoType) -> List[str]:
        """Calcula tags essenciais baseadas em regras simples"""
        tags = []
        categoria = transacao.get('categoria', '')
        valor = transacao['valor']
        origem = transacao.get('origem', 'transacao')

        # 1. TAGS DA CATEGORIA (base para ML futuro)
        if categoria in self.mapeamento_categorias:
            tags.extend(self.mapeamento_categorias[categoria])
        else:
            tags.extend(['categoria_nao_mapeada', 'analisar'])

        # 2. TAGS DE VALOR (dados numéricos para ML)
        if valor < 30:
            tags.extend(['valor_baixo', 'pequeno'])
        elif valor < 100:
            tags.extend(['valor_medio', 'moderado'])
        elif valor < 300:
            tags.extend(['valor_alto', 'significativo'])
        else:
            tags.extend(['valor_muito_alto', 'expressivo'])

        # 3. TAGS DE FREQUÊNCIA (padrões temporais para ML)
        if origem == 'agendamento' or origem == "projecao":
            tags.extend(['recorrente', 'previsivel'])
            tags.extend([transacao["frequencia"]])
        else:
            tags.extend(['esporadico', 'eventual', 'unico'])

        return list(set(tags))  # Remove duplicatas

    def get_tags_para_ml(self):
        """Retorna todas as tags possíveis para treinar modelo futuro"""
        todas_tags = set()

        # Tags das categorias
        for tags in self.mapeamento_categorias.values():
            todas_tags.update(tags)

        # Tags de valor
        todas_tags.update(['valor_baixo', 'valor_medio', 'valor_alto', 'valor_muito_alto'])

        # Tags de frequência
        todas_tags.update(['recorrente', 'esporadico', 'mensal', 'previsivel', 'eventual'])

        return sorted(list(todas_tags))