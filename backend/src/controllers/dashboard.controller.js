
import {
  buscarDashboardAmbiente,
  buscarOcupacaoPublica,
  buscarDashboardSemanal,
  buscarDashboardMensal,
} from "../models/dashboard.model.js";
import { prisma } from "../lib/prisma.js";

// RELATÓRIO DIÁRIO
export async function buscarDashboardAmbienteController(req, res) {
  try {
    const { idAmbiente } = req.params;

    if (
      !/^[1-9]\d*$/.test(idAmbiente) ||
      !Number.isSafeInteger(Number(idAmbiente))
    ) {
      return res.status(400).json({
        erro: "O ID do ambiente deve ser um número inteiro positivo válido.",
      });
    }

    const dashboard = await buscarDashboardAmbiente(idAmbiente);

    return res.json({
      dados: dashboard,
    });
  } catch (erro) {
    console.error("Erro ao buscar relatório diário:", erro);

    if (erro.message === "AMBIENTE_NAO_ENCONTRADO") {
      return res.status(404).json({
        erro: "Ambiente não encontrado.",
      });
    }

    return res.status(500).json({
      erro: "Erro ao buscar dados do dashboard.",
    });
  }
}

// CONSULTA PÚBLICA
export async function buscarOcupacaoPublicaController(req, res) {
  try {
    const { idAmbiente } = req.params;

    if (
      !/^[1-9]\d*$/.test(idAmbiente) ||
      !Number.isSafeInteger(Number(idAmbiente))
    ) {
      return res.status(400).json({
        erro: "Identificador do ambiente inválido.",
      });
    }

    const dados = await buscarOcupacaoPublica(Number(idAmbiente));

    if (!dados) {
      return res.status(404).json({
        erro: "Ambiente não encontrado.",
      });
    }

    return res.json({
      dados,
    });
  } catch (erro) {
    console.error("Erro na consulta pública:", erro);

    return res.status(500).json({
      erro: "Não foi possível consultar a ocupação.",
    });
  }
}

// RELATÓRIO SEMANAL
export async function buscarDashboardSemanalController(req, res) {
  try {
    const { idAmbiente } = req.params;

    if (
      !/^[1-9]\d*$/.test(idAmbiente) ||
      !Number.isSafeInteger(Number(idAmbiente))
    ) {
      return res.status(400).json({
        erro: "O ID do ambiente deve ser um número inteiro positivo válido.",
      });
    }

    const dashboard = await buscarDashboardSemanal(idAmbiente);

    return res.json({
      dados: dashboard,
    });
  } catch (erro) {
    console.error("Erro ao buscar relatório semanal:", erro);

    if (erro.message === "AMBIENTE_NAO_ENCONTRADO") {
      return res.status(404).json({
        erro: "Ambiente não encontrado.",
      });
    }

    return res.status(500).json({
      erro: "Não foi possível buscar o relatório semanal.",
    });
  }
}

 // RELATÓRIO MENSAL
export async function buscarDashboardMensalController(req, res) {
  try {
    const { idAmbiente } = req.params;
    const { mes, ano } = req.query;

    // Valida o ID do ambiente.
    if (
      !/^[1-9]\d*$/.test(idAmbiente) ||
      !Number.isSafeInteger(Number(idAmbiente))
    ) {
      return res.status(400).json({
        erro: "O ID do ambiente deve ser um número inteiro positivo válido.",
      });
    }

    // Mês e ano devem ser informados juntos.
    if ((mes === undefined) !== (ano === undefined)) {
      return res.status(400).json({
        erro: "Informe o mês e o ano juntos.",
      });
    }

    let mesSelecionado;
    let anoSelecionado;

    if (mes !== undefined) {
      if (
        typeof mes !== "string" ||
        !/^\d{1,2}$/.test(mes) ||
        Number(mes) < 1 ||
        Number(mes) > 12
      ) {
        return res.status(400).json({
          erro: "Informe um mês válido, entre 1 e 12.",
        });
      }

      if (
        typeof ano !== "string" ||
        !/^\d{4}$/.test(ano) ||
        Number(ano) < 2000 ||
        Number(ano) > 9999
      ) {
        return res.status(400).json({
          erro: "Informe um ano válido, entre 2000 e 9999.",
        });
      }

      mesSelecionado = Number(mes);
      anoSelecionado = Number(ano);
    }

    const dashboard = await buscarDashboardMensal(
      Number(idAmbiente),
      mesSelecionado,
      anoSelecionado
    );

    return res.json({
      dados: dashboard,
    });
  } catch (erro) {
    console.error("Erro ao buscar relatório mensal:", erro);

    if (erro.message === "AMBIENTE_NAO_ENCONTRADO") {
      return res.status(404).json({
        erro: "Ambiente não encontrado.",
      });
    }

    return res.status(500).json({
      erro: "Não foi possível buscar o relatório mensal.",
    });
  }
}

export async function listarAmbientesPublicosController(req, res) {
  try {
    const ambientes = await prisma.ambiente.findMany({
      select: {
        id_ambiente: true,
        nome: true,
        max_pessoas: true,
      },
      orderBy: {
        nome: "asc",
      },
    });

    return res.json({
      dados: ambientes,
    });
  } catch (erro) {
    console.error("Erro ao listar ambientes públicos:", erro);

    return res.status(500).json({
      erro: "Não foi possível listar os ambientes.",
    });
  }
}
