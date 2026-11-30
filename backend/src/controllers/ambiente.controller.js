import { prisma } from "../lib/prisma.js";
import {
  consultarEstadoArduino,
  solicitarPausaArduino,
  retomarMonitoramentoArduino,
  sincronizarBuzzerAmbienteMonitorado,
} from "../serial/arduinoSerial.js";

import {
  iniciarManutencaoMonitoramento,
  finalizarManutencaoMonitoramento,
  monitoramentoEmManutencao,
} from "../services/monitoramento-lock.service.js";

export async function criarAmbiente(req, res) {
  try {
    const { nome, max_pessoas } = req.body;
    const id_adm = req.session.administradorId;

   if (
  typeof nome !== "string" ||
  !nome.trim() ||
  !Number.isSafeInteger(Number(max_pessoas)) ||
  max_pessoas === null ||
  String(max_pessoas).trim() === "" ||
  Number(max_pessoas) <= 0 ||
  !Number.isSafeInteger(Number(id_adm)) ||
  id_adm === null ||
  String(id_adm).trim() === "" ||
  Number(id_adm) <= 0
) {
  return res.status(400).json({
    erro: "Informe um nome, uma capacidade máxima válida e um ID de administrador válido.",
  });
}

  const ambiente = await prisma.$transaction(async (tx) => {
   const novoAmbiente = await tx.ambiente.create({
    data: {
      nome: nome.trim(),
      max_pessoas: Number(max_pessoas),
      id_adm: Number(id_adm),
    },
  });

  await tx.ocupacao.create({
    data: {
      id_ambiente: novoAmbiente.id_ambiente,
      ocupacao_atual: 0,
    },
  });

  return novoAmbiente;
});

    return res.status(201).json({
      mensagem: "Ambiente criado com sucesso.",
      dados: ambiente,
    });
    } catch (error) {
    console.error(error);

    if (error.code === "P2003") {
      return res.status(400).json({
        erro: "O administrador informado não existe ou é inválido.",
      });
    }

    return res.status(500).json({
      erro: "Erro ao criar ambiente.",
    });
  }
}

export async function listarAmbientes(req, res) {
  try {
    const ambientes = await prisma.ambiente.findMany({
      include: {
        administrador: {
          select: {
            id_adm: true,
            nome: true,
            email: true,
          },
        },
        sensores: true,
        ocupacao: true,
      },
      orderBy: {
        nome: "asc",
      },
    });

    return res.json({
      dados: ambientes,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      erro: "Erro ao listar ambientes.",
    });
  }
}

export async function buscarAmbientePorId(req, res) {
  try {
    const { id } = req.params;
        // Valida o ID do ambiente antes de consultar o banco
      if (
        !/^[1-9]\d*$/.test(id) ||
        !Number.isSafeInteger(Number(id))
      ) {
        return res.status(400).json({
          erro: "O ID do ambiente deve ser um número inteiro positivo válido.",
        });
      }
    const ambiente = await prisma.ambiente.findUnique({
      where: {
        id_ambiente: Number(id),
      },
      include: {
        sensores: true,
        ocupacao: true,
        alertas: true,
      },
    });

    if (!ambiente) {
      return res.status(404).json({
        erro: "Ambiente não encontrado.",
      });
    }

    return res.json({
      dados: ambiente,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      erro: "Erro ao buscar ambiente.",
    });
  }
}

export async function atualizarAmbiente(req, res) {
  try {
    const { id } = req.params;
    const { nome, max_pessoas } = req.body;
    
    if (
      !/^[1-9]\d*$/.test(id) ||
      !Number.isSafeInteger(Number(id))
    ) {
      return res.status(400).json({
        erro: "O ID do ambiente deve ser um número inteiro positivo válido.",
      });
    }
    if (
  max_pessoas !== undefined &&
  (
    max_pessoas === null ||
    String(max_pessoas).trim() === "" ||
    !Number.isInteger(Number(max_pessoas)) ||
    Number(max_pessoas) <= 0
  )
) {
  return res.status(400).json({
    erro: "A capacidade máxima deve ser um número inteiro maior que zero.",
  });
}

if (
  nome !== undefined &&
  (typeof nome !== "string" || !nome.trim())
) {
  return res.status(400).json({
    erro: "O nome do ambiente deve ser válido.",
  });
}
  const ambiente = await prisma.ambiente.update({
      where: {
        id_ambiente: Number(id),
      },
      data: {
        nome: nome !== undefined ? nome.trim() : undefined,
        max_pessoas:
          max_pessoas !== undefined ? Number(max_pessoas) : undefined,        
      },
  });

    return res.json({
      mensagem: "Ambiente atualizado com sucesso.",
      dados: ambiente,
    });
  } catch (error) {
  console.error(error);

  if (error.code === "P2025") {
    return res.status(404).json({
      erro: "Ambiente não encontrado.",
    });
  }

  return res.status(500).json({
    erro: "Erro ao atualizar ambiente.",
  });
}
}



export async function deletarAmbiente(req, res) {
  try {
    const { id } = req.params;

    if (
      !/^[1-9]\d*$/.test(id) ||
      !Number.isSafeInteger(Number(id))
    ) {
      return res.status(400).json({
        erro: "O ID do ambiente deve ser um inteiro positivo válido.",
      });
    }

    const idAmbiente = Number(id);

    const resultado = await prisma.$transaction(async (tx) => {
      const ambiente = await tx.ambiente.findUnique({
        where: { id_ambiente: idAmbiente },
      });

      if (!ambiente) {
        return { situacao: "nao_encontrado" };
      }

      // Protege ambientes que possuem dados vinculados.
      const [leituras, sensores, alertas] = await Promise.all([
        tx.leitura.count({
          where: { id_ambiente: idAmbiente },
        }),
        tx.sensor.count({
          where: { id_ambiente: idAmbiente },
        }),
        tx.logAlerta.count({
          where: { id_ambiente: idAmbiente },
        }),
      ]);

      if (leituras > 0 || sensores > 0 || alertas > 0) {
        return { situacao: "possui_registros" };
      }

      // Remove somente o registro de ocupação associado.
      await tx.ocupacao.deleteMany({
        where: { id_ambiente: idAmbiente },
      });

      await tx.ambiente.delete({
        where: { id_ambiente: idAmbiente },
      });

      return { situacao: "excluido" };
    });

    if (resultado.situacao === "nao_encontrado") {
      return res.status(404).json({
        erro: "Ambiente não encontrado.",
      });
    }

    if (resultado.situacao === "possui_registros") {
      return res.status(409).json({
        erro: "Este ambiente possui sensores, leituras ou alertas vinculados e não pode ser excluído.",
      });
    }

    return res.json({
      mensagem: "Ambiente excluído com sucesso.",
    });
  } catch (erro) {
    console.error("Erro ao excluir ambiente:", erro);

    if (erro.code === "P2003") {
      return res.status(409).json({
        erro: "Existem registros vinculados que impedem a exclusão.",
      });
    }

    return res.status(500).json({
      erro: "Não foi possível excluir o ambiente.",
    });
  }
}

export async function obterAmbienteMonitorado(req, res) {
  try {
    const idEntrada = Number(process.env.SENSOR_ENTRADA_ID || 1);
    const idSaida = Number(process.env.SENSOR_SAIDA_ID || 2);

    if (
      !Number.isSafeInteger(idEntrada) ||
      !Number.isSafeInteger(idSaida) ||
      idEntrada <= 0 ||
      idSaida <= 0 ||
      idEntrada === idSaida
    ) {
      return res.status(500).json({
        erro: "Configuração dos sensores inválida.",
      });
    }

    const sensores = await prisma.sensor.findMany({
      where: {
        id_sensor: {
          in: [idEntrada, idSaida],
        },
      },
      include: {
        ambiente: {
          select: {
            id_ambiente: true,
            nome: true,
            max_pessoas: true,
          },
        },
      },
    });

    const entrada = sensores.find(
      (sensor) => sensor.id_sensor === idEntrada
    );

    const saida = sensores.find(
      (sensor) => sensor.id_sensor === idSaida
    );

    if (
      !entrada ||
      !saida ||
      entrada.tipo !== "ENTRADA" ||
      saida.tipo !== "SAIDA" ||
      entrada.id_ambiente !== saida.id_ambiente
    ) {
      return res.status(409).json({
        erro: "Os sensores físicos não estão configurados no mesmo ambiente.",
      });
    }

    return res.json({
      dados: {
        ambiente: entrada.ambiente,
        sensores: {
          entrada: entrada.id_sensor,
          saida: saida.id_sensor,
        },
      },
    });
  } catch (erro) {
    console.error("Erro ao consultar ambiente monitorado:", erro);

    return res.status(500).json({
      erro: "Não foi possível identificar o ambiente monitorado.",
    });
  }
}

let transferenciaEmAndamento = false;
// Começa bloqueado até o estado físico do Arduino
// ser confirmado por um procedimento de recuperação.
let estadoMonitoramentoIncerto = true;


export async function ativarMonitoramento(req, res) {
  const { id } = req.params;

  if (
    !/^[1-9]\d*$/.test(id) ||
    !Number.isSafeInteger(Number(id))
  ) {
    return res.status(400).json({
      erro: "Informe um ID de ambiente válido.",
    });
  }

  const idDestino = Number(id);
  const idEntrada = Number(process.env.SENSOR_ENTRADA_ID || 1);
  const idSaida = Number(process.env.SENSOR_SAIDA_ID || 2);

  if (
    !Number.isSafeInteger(idEntrada) ||
    !Number.isSafeInteger(idSaida) ||
    idEntrada <= 0 ||
    idSaida <= 0 ||
    idEntrada === idSaida
  ) {
    return res.status(500).json({
      erro: "Configuração dos sensores inválida.",
    });
  }

  if (estadoMonitoramentoIncerto) {
    return res.status(503).json({
      erro:
        "O estado do Arduino não está confirmado. " +
        "Verifique a placa antes de outra transferência.",
    });
  }

  if (transferenciaEmAndamento) {
    return res.status(409).json({
      erro: "Já existe uma transferência em andamento.",
    });
  }

  transferenciaEmAndamento = true;

  let pausaConfirmada = false;
  let resultado = null;
  let erroOperacao = null;
  let erroRetomada = null;
  let buzzerSincronizado = false;

  try {
    // A partir daqui, qualquer falha exige verificação
    // até que a operação termine com segurança.
    estadoMonitoramentoIncerto = true;

    // 1. Aguarda o Arduino parar de contar pessoas.
    await solicitarPausaArduino();
    pausaConfirmada = true;

    // 2. Transfere os sensores no MySQL.
    resultado = await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`
          SELECT id_sensor
          FROM sensores
          WHERE id_sensor IN (${idEntrada}, ${idSaida})
          ORDER BY id_sensor
          FOR UPDATE
        `;

        const sensores = await tx.sensor.findMany({
          where: {
            id_sensor: {
              in: [idEntrada, idSaida],
            },
          },
        });

        const entrada = sensores.find(
          (sensor) => sensor.id_sensor === idEntrada
        );

        const saida = sensores.find(
          (sensor) => sensor.id_sensor === idSaida
        );

        if (
          !entrada ||
          !saida ||
          entrada.tipo !== "ENTRADA" ||
          saida.tipo !== "SAIDA" ||
          entrada.id_ambiente !== saida.id_ambiente
        ) {
          return { situacao: "sensores_invalidos" };
        }

        const ambiente = await tx.ambiente.findUnique({
          where: { id_ambiente: idDestino },
        });

        if (!ambiente) {
          return { situacao: "nao_encontrado" };
        }

        if (entrada.id_ambiente === idDestino) {
          return {
            situacao: "ja_ativo",
            ambiente,
          };
        }

        const sensoresExistentes = await tx.sensor.count({
          where: {
            id_ambiente: idDestino,
            tipo: {
              in: ["ENTRADA", "SAIDA"],
            },
          },
        });

        if (sensoresExistentes > 0) {
          return { situacao: "conflito_sensores" };
        }

        const atualizacao = await tx.sensor.updateMany({
          where: {
            id_sensor: {
              in: [idEntrada, idSaida],
            },
          },
          data: {
            id_ambiente: idDestino,
          },
        });

        if (atualizacao.count !== 2) {
          throw new Error("TRANSFERENCIA_INCOMPLETA");
        }

        // As leituras antigas permanecem em seus ambientes.
        return {
          situacao: "transferido",
          ambiente,
        };
      },
      {
        maxWait: 5000,
        timeout: 10000,
      }
    );

    // 3. Atualiza o buzzer antes de retomar o Arduino.
    if (
      resultado.situacao === "transferido" ||
      resultado.situacao === "ja_ativo"
    ) {
      buzzerSincronizado =
        await sincronizarBuzzerAmbienteMonitorado();

      if (!buzzerSincronizado) {
        throw new Error("BUZZER_NAO_SINCRONIZADO");
      }
    }
  } catch (erro) {
    erroOperacao = erro;
    console.error("Erro na transferência:", erro);
  } finally {
    // 4. Tenta retomar sempre que a pausa foi confirmada,
    // inclusive se o MySQL apresentar um erro.
    if (pausaConfirmada) {
      try {
        await retomarMonitoramentoArduino();
      } catch (erro) {
        erroRetomada = erro;
        console.error(
          "Arduino não confirmou a retomada:",
          erro
        );
      }
    }

    // Somente uma operação totalmente confirmada
    // libera futuras transferências.
    
  if (
    !erroOperacao &&
    !erroRetomada &&
    (
      resultado?.situacao === "transferido" ||
      resultado?.situacao === "ja_ativo"
    ) &&
    buzzerSincronizado
  ) {
    estadoMonitoramentoIncerto = false;
  }


    transferenciaEmAndamento = false;
  }

  // A retomada não confirmada tem prioridade.
  if (erroRetomada) {
    return res.status(503).json({
      erro:
        "A operação terminou sem confirmação de retomada " +
        "do Arduino. Verifique o equipamento.",
      estado_incerto: true,
    });
  }

  if (erroOperacao) {
    if (erroOperacao.code === "P2002") {
      return res.status(409).json({
        erro: "Já existem sensores desse tipo no destino.",
        estado_incerto: true,
      });
    }

    if (erroOperacao.code === "P2034") {
      return res.status(409).json({
        erro: "Conflito na operação com o banco de dados.",
        estado_incerto: true,
      });
    }

    return res.status(503).json({
      erro:
        "A transferência não foi concluída com segurança. " +
        "Verifique o estado do Arduino e dos sensores.",
      estado_incerto: true,
    });
  }

  if (resultado.situacao === "nao_encontrado") {
    return res.status(404).json({
      erro: "Ambiente de destino não encontrado.",
    });
  }

  if (resultado.situacao === "sensores_invalidos") {
    return res.status(409).json({
      erro: "Os sensores físicos não estão configurados corretamente.",
    });
  }

  if (resultado.situacao === "conflito_sensores") {
    return res.status(409).json({
      erro: "O ambiente já possui sensores vinculados.",
    });
  }

  if (resultado.situacao === "ja_ativo") {
    return res.json({
      mensagem: "Este ambiente já está sendo monitorado.",
      dados: resultado.ambiente,
      buzzer_sincronizado: buzzerSincronizado,
    });
  }

  return res.json({
    mensagem:
      "Monitoramento transferido e retomado com confirmação do Arduino.",
    dados: resultado.ambiente,
    buzzer_sincronizado: buzzerSincronizado,
  });
}

export async function consultarEstadoMonitoramento(req, res) {
  try {
    // Não consulta o equipamento durante uma transferência.
    if (transferenciaEmAndamento) {
      return res.status(409).json({
        erro: "Existe uma transferência de monitoramento em andamento.",
      });
    }

    const estado = await consultarEstadoArduino();
    const idEntrada = Number(process.env.SENSOR_ENTRADA_ID || 1);
    const idSaida = Number(process.env.SENSOR_SAIDA_ID || 2);

    if (
      !Number.isSafeInteger(idEntrada) ||
      !Number.isSafeInteger(idSaida) ||
      idEntrada <= 0 ||
      idSaida <= 0 ||
      idEntrada === idSaida
    ) {
      throw new Error("CONFIGURACAO_SENSORES_INVALIDA");
    }

    const sensores = await prisma.sensor.findMany({
      where: {
        id_sensor: {
          in: [idEntrada, idSaida],
        },
      },
      include: {
        ambiente: {
          select: {
            id_ambiente: true,
            nome: true,
          },
        },
      },
    });

    const entrada = sensores.find(
      (sensor) => sensor.id_sensor === idEntrada
    );

    const saida = sensores.find(
      (sensor) => sensor.id_sensor === idSaida
    );

    const sensoresValidos =
      entrada?.tipo === "ENTRADA" &&
      saida?.tipo === "SAIDA" &&
      entrada.id_ambiente === saida.id_ambiente;

    return res.json({
      mensagem: "Estado do Arduino consultado com sucesso.",
      dados: {
        estado,
        sensores_validos: sensoresValidos,
        ambiente_monitorado: sensoresValidos
          ? entrada.ambiente
          : null,
        transferencia_bloqueada: estadoMonitoramentoIncerto,
      },
    });
  } catch (erro) {
    console.error("Erro ao consultar estado do Arduino:", erro);

    return res.status(503).json({
      erro: "Não foi possível confirmar o estado do Arduino.",
      transferencia_bloqueada: true,
    });
  }
}

export async function recuperarMonitoramento(req, res) {
  if (transferenciaEmAndamento) {
    return res.status(409).json({
      erro: "Existe outra operação em andamento.",
    });
  }

  if (req.body?.confirmacao_manual !== true) {
    return res.status(400).json({
      erro:
        "É necessário confirmar a verificação física " +
        "do Arduino e da contagem de pessoas.",
    });
  }

  transferenciaEmAndamento = true;
  estadoMonitoramentoIncerto = true;

  try {
    // Confirma que o Arduino está ativo e sem
    // uma passagem em andamento.
    const estado = await consultarEstadoArduino();

    if (estado !== "ACTIVE_IDLE") {
      return res.status(409).json({
        erro:
          "O Arduino precisa estar ativo e sem passagem " +
          "em andamento para concluir a recuperação.",
        estado,
      });
    }

    const idEntrada = Number(
      process.env.SENSOR_ENTRADA_ID || 1
    );

    const idSaida = Number(
      process.env.SENSOR_SAIDA_ID || 2
    );

    if (
      !Number.isSafeInteger(idEntrada) ||
      !Number.isSafeInteger(idSaida) ||
      idEntrada <= 0 ||
      idSaida <= 0 ||
      idEntrada === idSaida
    ) {
      throw new Error("CONFIGURACAO_SENSORES_INVALIDA");
    }

    const sensores = await prisma.sensor.findMany({
      where: {
        id_sensor: {
          in: [idEntrada, idSaida],
        },
      },
    });

    const entrada = sensores.find(
      (sensor) => sensor.id_sensor === idEntrada
    );

    const saida = sensores.find(
      (sensor) => sensor.id_sensor === idSaida
    );

    if (
      !entrada ||
      !saida ||
      entrada.tipo !== "ENTRADA" ||
      saida.tipo !== "SAIDA" ||
      entrada.id_ambiente !== saida.id_ambiente
    ) {
      return res.status(409).json({
        erro: "Os sensores físicos não estão sincronizados.",
      });
    }

    const buzzerSincronizado =
      await sincronizarBuzzerAmbienteMonitorado();

    if (!buzzerSincronizado) {
      throw new Error("BUZZER_NAO_SINCRONIZADO");
    }

    // Verifica novamente se a placa segue respondendo.
    const estadoFinal = await consultarEstadoArduino();

    if (estadoFinal !== "ACTIVE_IDLE") {
      return res.status(409).json({
        erro: "O estado do Arduino mudou durante a recuperação.",
        estado: estadoFinal,
      });
    }

    // A recuperação foi confirmada.
    // Libera o bloqueio temporário de leituras.
    finalizarManutencaoMonitoramento();

    estadoMonitoramentoIncerto = false;

  return res.json({
      mensagem:
        "Recuperação administrativa concluída.",
      ambiente_id: entrada.id_ambiente,
      estado: estadoFinal,
      transferencia_bloqueada: false,
    });
  } catch (erro) {
    console.error("Erro na recuperação:", erro);

    return res.status(503).json({
      erro: "Não foi possível recuperar o monitoramento.",
      transferencia_bloqueada: true,
    });
  } finally {
    transferenciaEmAndamento = false;
  }
}

export async function ajustarOcupacaoAmbiente(req, res) {
  const { id } = req.params;
  const { ocupacao_atual } = req.body;

  if (
    !/^[1-9]\d*$/.test(id) ||
    !Number.isSafeInteger(Number(id))
  ) {
    return res.status(400).json({
      erro: "ID do ambiente inválido.",
    });
  }

  if (
    !Number.isSafeInteger(ocupacao_atual) ||
    ocupacao_atual < 0
  ) {
    return res.status(400).json({
      erro: "Informe uma ocupação inteira maior ou igual a zero.",
    });
  }

  if (transferenciaEmAndamento) {
    return res.status(409).json({
      erro: "Existe outra operação de monitoramento em andamento.",
    });
  }

  if (req.body.confirmacao_manual !== true) {
    return res.status(400).json({
      erro: "Confirme que verificou a ocupação real do laboratório.",
    });
  }

  transferenciaEmAndamento = true;
  let manutencaoIniciada = false;

  let pausaConfirmada = false;
  let ajusteRealizado = false;
  let retomadaConfirmada = false;
  let erroOperacao = null;

  try {
    const estado = await consultarEstadoArduino();

    if (estado !== "ACTIVE_IDLE") {
      throw new Error("ARDUINO_NAO_ESTA_LIVRE");
    }

    await solicitarPausaArduino();
    pausaConfirmada = true;
    // O ajuste também pode acontecer durante o bloqueio
    // inicial, após a confirmação de pausa do Arduino.
    if (!monitoramentoEmManutencao()) {
      if (!iniciarManutencaoMonitoramento()) {
        throw new Error("MANUTENCAO_JA_INICIADA");
      }
    }

    // Registra que esta operação utilizará o bloqueio.
    // Ele só será liberado após retomada confirmada.
    manutencaoIniciada = true;

    const idAmbiente = Number(id);

    await prisma.$transaction(async (tx) => {
      const ambiente = await tx.ambiente.findUnique({
        where: { id_ambiente: idAmbiente },
      });

      if (!ambiente) {
        throw new Error("AMBIENTE_NAO_ENCONTRADO");
      }

      // Garante que apenas o ambiente monitorado
      // pelos sensores físicos possa ser ajustado.
      const idEntrada = Number(process.env.SENSOR_ENTRADA_ID || 1);
      const idSaida = Number(process.env.SENSOR_SAIDA_ID || 2);

      if (
        !Number.isSafeInteger(idEntrada) ||
        !Number.isSafeInteger(idSaida) ||
        idEntrada <= 0 ||
        idSaida <= 0 ||
        idEntrada === idSaida
      ) {
        throw new Error("CONFIGURACAO_SENSORES_INVALIDA");
      }

      await tx.$queryRaw`
        SELECT id_sensor
        FROM sensores
        WHERE id_sensor IN (${idEntrada}, ${idSaida})
        ORDER BY id_sensor
        FOR UPDATE
      `;

      const sensores = await tx.sensor.findMany({
        where: {
          id_sensor: { in: [idEntrada, idSaida] },
        },
      });

      const entrada = sensores.find(
        (sensor) => sensor.id_sensor === idEntrada
      );

      const saida = sensores.find(
        (sensor) => sensor.id_sensor === idSaida
      );

      if (
        entrada?.tipo !== "ENTRADA" ||
        saida?.tipo !== "SAIDA" ||
        entrada.id_ambiente !== idAmbiente ||
        saida.id_ambiente !== idAmbiente
      ) {
        throw new Error("AMBIENTE_NAO_MONITORADO");
      }

      await tx.ocupacao.upsert({
        where: { id_ambiente: idAmbiente },
        update: { ocupacao_atual },
        create: {
          id_ambiente: idAmbiente,
          ocupacao_atual,
        },
      });
    });

    ajusteRealizado = true;

    const buzzerSincronizado =
      await sincronizarBuzzerAmbienteMonitorado();

    if (!buzzerSincronizado) {
      throw new Error("BUZZER_NAO_SINCRONIZADO");
    }
  } catch (erro) {
    erroOperacao = erro;
    console.error("Erro no ajuste de ocupação:", erro);
  } finally {
    if (pausaConfirmada) {
      try {
        await retomarMonitoramentoArduino();
        retomadaConfirmada = true;
      } catch (erro) {
        erroOperacao ??= erro;
        console.error("Falha na retomada:", erro);
      }
    }

  // Uma falha exige nova verificação administrativa.
  if (erroOperacao) {
    estadoMonitoramentoIncerto = true;
  }

  // Só libera novas leituras se o Arduino
  // confirmou que retomou o monitoramento.
  if (manutencaoIniciada && retomadaConfirmada) {
    finalizarManutencaoMonitoramento();
  }

  transferenciaEmAndamento = false;
}

if (erroOperacao) {
  return res.status(503).json({
    erro: retomadaConfirmada
      ? "O ajuste apresentou uma falha. Verifique a ocupação registrada."
      : "O estado do Arduino não foi confirmado. Interrompa os testes e verifique o equipamento.",
    ajuste_realizado: ajusteRealizado,
    retomada_confirmada: retomadaConfirmada,
    transferencia_bloqueada: true,
    codigo_erro: erroOperacao.message,
  });
}

return res.json({
  mensagem: "Ocupação ajustada e monitoramento retomado.",
  dados: {
    id_ambiente: Number(id),
    ocupacao_atual,
  },
  transferencia_bloqueada: estadoMonitoramentoIncerto,
});

}
