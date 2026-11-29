import { SerialPort } from "serialport";
import { ReadlineParser } from "@serialport/parser-readline";
import { registrarLeituraService } from "../services/leitura.service.js";
import { buscarDashboardAmbiente } from "../models/dashboard.model.js";
import { prisma } from "../lib/prisma.js";
import { randomUUID } from "node:crypto";

let serialConectada = false;
let ultimaMensagemArduino = null;
let portaSerialAtiva = null;
let confirmacaoPausaPendente = null;
let confirmacaoRetomadaPendente = null;
let consultaEstadoPendente = null;

// Gera um identificador único para cada comando serial.
function gerarIdentificadorComando() {
  return randomUUID();
}

function cancelarConfirmacoesPendentes(erro) {
  const pausa = confirmacaoPausaPendente;
  const retomada = confirmacaoRetomadaPendente;
  const consulta = consultaEstadoPendente;

  confirmacaoPausaPendente = null;
  confirmacaoRetomadaPendente = null;
  consultaEstadoPendente = null;

  pausa?.cancelar?.(erro);
  retomada?.cancelar?.(erro);
  consulta?.cancelar?.(erro);
}


export async function consultarEstadoArduino() {
  if (!portaSerialAtiva?.isOpen) {
    throw new Error("ARDUINO_DESCONECTADO");
  }

  if (consultaEstadoPendente) {
    throw new Error("CONSULTA_ESTADO_EM_ANDAMENTO");
  }

  const identificador = gerarIdentificadorComando();

  return new Promise((resolve, reject) => {
    let finalizado = false;

    const tempoLimite = setTimeout(() => {
      if (finalizado) return;

      finalizado = true;
      consultaEstadoPendente = null;

      reject(new Error("TIMEOUT_CONSULTA_ESTADO"));
    }, 8000);

    consultaEstadoPendente = {
      identificador,

      confirmar: (estado) => {
        if (finalizado) return;

        finalizado = true;
        clearTimeout(tempoLimite);
        consultaEstadoPendente = null;

        resolve(estado);
      },

      cancelar: (erro) => {
        if (finalizado) return;

        finalizado = true;
        clearTimeout(tempoLimite);
        consultaEstadoPendente = null;

        reject(erro);
      },
    };

    portaSerialAtiva.write(
      `STATUS_REQUEST:${identificador}\n`,
      (erro) => {
        if (!erro || finalizado) return;

        consultaEstadoPendente.cancelar(erro);
      }
    );
  });
}


export async function solicitarPausaArduino() {
  if (!portaSerialAtiva?.isOpen) {
    throw new Error("ARDUINO_DESCONECTADO");
  }

  if (
    confirmacaoPausaPendente ||
    confirmacaoRetomadaPendente
  ) {
    throw new Error("OPERACAO_SERIAL_EM_ANDAMENTO");
  }

  return new Promise((resolve, reject) => {
    let finalizado = false;
    const identificador = gerarIdentificadorComando();
    
      const tempoLimite = setTimeout(() => {
        if (finalizado) return;

        finalizado = true;
        confirmacaoPausaPendente = null;

        console.error(
          "O Arduino não confirmou a pausa. " +
          "O estado do monitoramento precisa ser verificado."
        );

        reject(new Error("TIMEOUT_PAUSA_ARDUINO"));
      }, 8000);


    // Executado após o PAUSED_ACK passar pela fila serial.
    confirmacaoPausaPendente = {
     identificador,

      confirmar: () => {
      if (finalizado) return;

      finalizado = true;
      clearTimeout(tempoLimite);
      confirmacaoPausaPendente = null;

      console.log("Pausa confirmada pelo Arduino.");
      resolve(true);
      },

      cancelar: (erro) => {
      if (finalizado) return;

      finalizado = true;
      clearTimeout(tempoLimite);
      confirmacaoPausaPendente = null;

      reject(erro);
      },
    };

    portaSerialAtiva.write(
      `PAUSE_REQUEST:${identificador}\n`,
      (erro) => {
        if (!erro || finalizado) return;

        finalizado = true;
        clearTimeout(tempoLimite);
        confirmacaoPausaPendente = null;

        reject(erro);
      }
    );
  });
}


export async function retomarMonitoramentoArduino() {
  if (!portaSerialAtiva?.isOpen) {
    throw new Error("ARDUINO_DESCONECTADO");
  }

  if (
    confirmacaoPausaPendente ||
    confirmacaoRetomadaPendente
  ) {
    throw new Error("OPERACAO_SERIAL_EM_ANDAMENTO");
  }

  return new Promise((resolve, reject) => {
    let finalizado = false;
    const identificador = gerarIdentificadorComando();
    
    const tempoLimite = setTimeout(() => {
      if (finalizado) return;

      finalizado = true;
      confirmacaoRetomadaPendente = null;

      reject(new Error("TIMEOUT_RETOMADA_ARDUINO"));
    }, 8000);

    // Executado quando o RESUMED_ACK é processado.
    confirmacaoRetomadaPendente = {
      identificador,

      confirmar: () => {
        if (finalizado) return;

        finalizado = true;
        clearTimeout(tempoLimite);
        confirmacaoRetomadaPendente = null;

        console.log("Retomada confirmada pelo Arduino.");
        resolve(true);
      },

      cancelar: (erro) => {
        if (finalizado) return;

        finalizado = true;
        clearTimeout(tempoLimite);
        confirmacaoRetomadaPendente = null;

        reject(erro);
      },
    };

  portaSerialAtiva.write(
    `RESUME:${identificador}\n`,
    (erro) => {
      if (!erro || finalizado) return;

      finalizado = true;
      clearTimeout(tempoLimite);
      confirmacaoRetomadaPendente = null;

      reject(erro);
    }
  );
  });
}




export async function sincronizarBuzzerAmbienteMonitorado() {
  if (!portaSerialAtiva?.isOpen) {
    console.warn(
      "Arduino desconectado. Buzzer será sincronizado na próxima inicialização."
    );

    return false;
  }

  const idEntrada = Number(
    process.env.SENSOR_ENTRADA_ID || 1
  );

  const idSaida = Number(
    process.env.SENSOR_SAIDA_ID || 2
  );

  const sensores = await prisma.sensor.findMany({
    where: {
      id_sensor: {
        in: [idEntrada, idSaida],
      },
    },
    include: {
      ambiente: {
        include: {
          ocupacao: true,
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
    throw new Error("SENSORES_NAO_SINCRONIZADOS");
  }

  const ambiente = entrada.ambiente;

  const ocupacaoAtual =
    ambiente.ocupacao?.ocupacao_atual ?? 0;

  const capacidadeMaxima = ambiente.max_pessoas;

  const comando =
    ocupacaoAtual > capacidadeMaxima
      ? "BUZZER_ON"
      : "BUZZER_OFF";

  await new Promise((resolve, reject) => {
    portaSerialAtiva.write(`${comando}\n`, (erro) => {
      if (erro) {
        reject(erro);
      } else {
        resolve();
      }
    });
  });

  console.log(
    `Buzzer sincronizado: ${ambiente.nome} | ` +
    `${ocupacaoAtual}/${capacidadeMaxima} | ${comando}`
  );

  return true;
}


export function obterStatusArduino() {
  const habilitado = process.env.ENABLE_SERIAL === "true";

  return {
    habilitado,
    conectado: habilitado && serialConectada,
    porta: process.env.ARDUINO_SERIAL_PORT || null,
    ultima_mensagem: ultimaMensagemArduino,
  };
}


export function interpretarLinhaSerial(linha) {
  const texto = linha.trim();

  if (!texto) {
    return null;
  }

  console.log("Recebido do Arduino:", texto);

  if (texto.startsWith("{")) {
  let dados;

  try {
    dados = JSON.parse(texto);
  } catch (erro) {
    console.warn("JSON inválido recebido do Arduino:", texto);
    return null;
  }

  const sensorId = dados?.sensorId ?? dados?.id_sensor;

  if (
    sensorId === null ||
    sensorId === undefined ||
    String(sensorId).trim() === "" ||
    !Number.isSafeInteger(Number(sensorId)) ||
    Number(sensorId) <= 0
  ) {
    console.warn("ID de sensor inválido recebido do Arduino.");
    return null;
  }

  return Number(sensorId);
  }

  if (texto === "ENTRADA") {
    return Number(process.env.SENSOR_ENTRADA_ID || 1);
  }

  if (texto === "SAIDA") {
    return Number(process.env.SENSOR_SAIDA_ID || 2);
  }

  return null;
}

export function iniciarLeituraSerial() {
  const porta = process.env.ARDUINO_SERIAL_PORT;
  const baudRate = Number(process.env.ARDUINO_BAUD_RATE || 9600);

  if (!porta) {
    console.log("ARDUINO_SERIAL_PORT não configurada no .env");
    return;
  }

  const serial = new SerialPort({
    path: porta,
    baudRate,
  });

  const parser = serial.pipe(
    new ReadlineParser({
      delimiter: "\n",
    })
  );

    
  serial.on("open", () => {
    serialConectada = true;
    portaSerialAtiva = serial;

    console.log(`Serial conectada em ${porta} com baud rate ${baudRate}`);
  });

  serial.on("close", () => {
  serialConectada = false;

  if (portaSerialAtiva === serial) {
    portaSerialAtiva = null;
  }

  cancelarConfirmacoesPendentes(
  new Error("ARDUINO_DESCONECTADO")
  );

  console.log("Conexão serial encerrada.");
  });


  serial.on("error", (error) => {
    console.error("Erro na porta serial:", error.message);

    cancelarConfirmacoesPendentes(
      new Error("ERRO_COMUNICACAO_ARDUINO")
    );
  });
  
  function enviarComandoArduino(comando) {
    if (!serial.isOpen) {
      console.warn("Porta serial fechada. Comando não enviado:", comando);
      return;
    }

    serial.write(`${comando}\n`, (erro) => {
      if (erro) {
        console.error("Erro ao enviar comando ao Arduino:", erro.message);
        return;
      }

      console.log("Comando enviado ao Arduino:", comando);
    });
  }

  let filaProcessamento = Promise.resolve();

  parser.on("data", (linha) => {
    ultimaMensagemArduino = new Date().toISOString();

  filaProcessamento = filaProcessamento.then(async () => {
    try {
      

if (linha.trim().startsWith("STATUS_RESPONSE:")) {
  const resposta = linha.trim();
  const partes = resposta.split(":");

  if (partes.length !== 3) {
    console.warn("Resposta de estado inválida:", resposta);
    return;
  }

  const identificadorRecebido = partes[1];
  const estadoRecebido = partes[2];

  const estadosValidos = [
    "PAUSED",
    "PENDING",
    "ACTIVE_BUSY",
    "ACTIVE_IDLE",
  ];

  if (!estadosValidos.includes(estadoRecebido)) {
    console.warn("Estado desconhecido:", estadoRecebido);
    return;
  }

  if (
    consultaEstadoPendente &&
    consultaEstadoPendente.identificador === identificadorRecebido
  ) {
    const pendente = consultaEstadoPendente;

    console.log("Estado confirmado pelo Arduino:", estadoRecebido);

    pendente.confirmar(estadoRecebido);
  } else {
    console.warn(
      "Resposta de estado ignorada: identificador não corresponde."
    );
  }

  return;
}
  
      
if (linha.trim().startsWith("PAUSED_ACK:")) {
  const identificadorRecebido = linha
    .trim()
    .substring("PAUSED_ACK:".length)
    .trim();

  if (
    confirmacaoPausaPendente &&
    confirmacaoPausaPendente.identificador === identificadorRecebido
  ) {
    const confirmar = confirmacaoPausaPendente;
    confirmacaoPausaPendente = null;

    console.log(
      "Arduino confirmou a pausa com o identificador correto."
    );

    confirmar.confirmar();
  } else {
    console.warn(
      "Confirmação de pausa ignorada: identificador não corresponde."
    );
  }

  return;
}


if (linha.trim().startsWith("PAUSE_REJECTED:")) {
  const identificadorRecebido = linha
    .trim()
    .substring("PAUSE_REJECTED:".length)
    .trim();

  if (
    confirmacaoPausaPendente &&
    confirmacaoPausaPendente.identificador === identificadorRecebido
  ) {
    const pendente = confirmacaoPausaPendente;

    console.warn(
      "Arduino recusou a solicitação de pausa."
    );

    pendente.cancelar(
      new Error("PAUSA_RECUSADA_ARDUINO")
    );
  } else {
    console.warn(
      "Resposta PAUSE_REJECTED ignorada: identificador não corresponde."
    );
  }

  return;
}

    
if (linha.trim().startsWith("RESUMED_ACK:")) {
  const identificadorRecebido = linha
    .trim()
    .substring("RESUMED_ACK:".length)
    .trim();

  if (
    confirmacaoRetomadaPendente &&
    confirmacaoRetomadaPendente.identificador === identificadorRecebido
  ) {
    const confirmar = confirmacaoRetomadaPendente;
    confirmacaoRetomadaPendente = null;

    console.log(
      "Arduino confirmou a retomada com o identificador correto."
    );

    confirmar.confirmar();
  } else {
    console.warn(
      "Confirmação de retomada ignorada: identificador não corresponde."
    );
  }

  return;
}

if (linha.trim().startsWith("RESUME_REJECTED:")) {
  const identificadorRecebido = linha
    .trim()
    .substring("RESUME_REJECTED:".length)
    .trim();

  if (
    confirmacaoRetomadaPendente &&
    confirmacaoRetomadaPendente.identificador === identificadorRecebido
  ) {
    const pendente = confirmacaoRetomadaPendente;

    console.warn(
      "Arduino recusou a retomada do monitoramento."
    );

    pendente.cancelar(
      new Error("RETOMADA_RECUSADA_ARDUINO")
    );
  }

  return;
}

             
      if (linha.trim() === "ARDUINO_READY") {
        // Identifica o ambiente atualmente vinculado ao sensor físico.
        const idSensorEntrada = Number(
          process.env.SENSOR_ENTRADA_ID || 1
        );

        const sensorEntrada = await prisma.sensor.findUnique({
          where: {
            id_sensor: idSensorEntrada,
          },
          select: {
            id_ambiente: true,
          },
        });

        if (!sensorEntrada) {
          console.error(
            "Não foi possível sincronizar o buzzer: sensor de entrada não encontrado."
          );
          enviarComandoArduino("BUZZER_OFF");
          return;
        }

        const dashboard = await buscarDashboardAmbiente(
          sensorEntrada.id_ambiente
        );


              const ocupacaoAtual = dashboard.ocupacao_atual;
              const capacidadeMaxima = dashboard.ambiente.max_pessoas;

              const comando =
                ocupacaoAtual > capacidadeMaxima
                  ? "BUZZER_ON"
                  : "BUZZER_OFF";

              enviarComandoArduino(comando);

              console.log(
                `Buzzer sincronizado após ARDUINO_READY: ${ocupacaoAtual}/${capacidadeMaxima}`
              );

              return;
            }
      const sensorId = interpretarLinhaSerial(linha);

      if (!sensorId) {
        return;
      }

      const resultado = await registrarLeituraService({
        sensorId,
        origem: "SERIAL_USB",
      });
    // Verifica a lotação oficial registrada no MySQL
  const ocupacaoAtual = resultado.ocupacao.ocupacao_atual;
  const capacidadeMaxima = resultado.ambiente.max_pessoas;

  // Envia o comando ao Arduino conforme a lotação
  if (ocupacaoAtual > capacidadeMaxima) {
     enviarComandoArduino("BUZZER_ON");
    } else {
  enviarComandoArduino("BUZZER_OFF");
      }    
      console.log(
        `Leitura registrada: ${resultado.leitura.tipo} | Ocupação: ${resultado.ocupacao.ocupacao_atual}/${resultado.ambiente.max_pessoas}`
      );
        } catch (error) {
      console.error("Erro ao processar leitura serial:", error);
    }
  });
});
}