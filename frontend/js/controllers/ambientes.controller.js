import {
  listarAmbientes,
  buscarAmbientePorId,
  cadastrarAmbiente,
  atualizarAmbiente,
  excluirAmbiente,
} from "../models/ambientes.model.js";

import { AmbientesView } from "../views/ambientes.view.js";

const view = new AmbientesView();

let idAmbienteEmEdicao = null;
let salvando = false;

let transferindoMonitoramento = false;

async function ativarMonitoramentoAmbiente(id) {
  if (transferindoMonitoramento || salvando || excluindo) {
    return;
  }

  try {
    const ambiente = await buscarAmbientePorId(id);

    const confirmado = window.confirm(
      `Deseja ativar o monitoramento no ambiente "${ambiente.nome}"?\n\n` +
      "Os sensores físicos do Arduino serão transferidos para este laboratório.\n\n" +
      "Confirme que não há pessoas passando pelos sensores."
    );

    if (!confirmado) return;

    transferindoMonitoramento = true;

    view.mostrarMensagem(
      "Transferindo monitoramento. Não realize passagens pelos sensores..."
    );

    const resposta = await fetch(
      `http://127.0.0.1:3000/ambientes/${id}/ativar-monitoramento`,
      {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      }
    );

    const resultado = await resposta.json();

    if (!resposta.ok) {
      throw new Error(
        resultado.erro || "Não foi possível transferir o monitoramento."
      );
    }

    await carregarAmbientes();

  const estadoTexto = document.getElementById(
    "estadoMonitoramento"
  );

  if (estadoTexto) {
    estadoTexto.textContent =
      `Ambiente monitorado atualmente: ${ambiente.nome}.`;
  }

  view.mostrarMensagem(
    `Monitoramento ativado com sucesso em "${ambiente.nome}"!`
  );
    } catch (erro) {
      console.error("Erro ao ativar monitoramento:", erro);

      view.mostrarMensagem(
        `${erro.message} Verifique o estado do Arduino antes de tentar novamente.`,
        true
      );
    } finally {
      transferindoMonitoramento = false;
    }
  }


// Confere se existe uma sessão de administrador.
async function verificarSessao() {
  try {
    const resposta = await fetch(
      "http://127.0.0.1:3000/administradores/sessao",
      {
        credentials: "include",
        cache: "no-store",
      }
    );

    if (!resposta.ok) {
      window.location.replace("../auth/login.html");
      return false;
    }

    return true;
  } catch (erro) {
    console.error("Erro ao verificar sessão:", erro);
    window.location.replace("../auth/login.html");
    return false;
  }
}

// Consulta e exibe os ambientes cadastrados.
async function carregarAmbientes() {
  try {
    const ambientes = await listarAmbientes();
    view.renderizarAmbientes(ambientes);
    const estadoTexto = document.getElementById(
  "estadoMonitoramento"
);

if (estadoTexto && !transferindoMonitoramento && !recuperandoMonitoramento) {
  try {
    const resposta = await fetch(
      "http://127.0.0.1:3000/ambientes/monitoramento/estado",
      {
        credentials: "include",
        cache: "no-store",
      }
    );

    const resultado = await resposta.json();

    if (!resposta.ok) {
      throw new Error(resultado.erro || "Falha na consulta.");
    }

    const dados = resultado.dados;
    const nome = dados.ambiente_monitorado?.nome || "Desconhecido";

    estadoTexto.textContent = dados.transferencia_bloqueada
      ? `Arduino vinculado a: ${nome}. Recuperação administrativa necessária.`
      : `Ambiente monitorado atualmente: ${nome}.`;
  } catch (erro) {
    estadoTexto.textContent =
      "Não foi possível confirmar o estado do Arduino.";
  }
}
  } catch (erro) {
    console.error("Erro ao listar ambientes:", erro);
    view.mostrarMensagem(erro.message, true);
  }
}

// Seleciona um ambiente para edição.
async function editarAmbiente(id) {
  try {
    const ambiente = await buscarAmbientePorId(id);

    idAmbienteEmEdicao = ambiente.id_ambiente;
    view.preencherFormulario(ambiente);
    view.mostrarMensagem(`Editando ambiente: ${ambiente.nome}`);
  } catch (erro) {
    console.error("Erro ao consultar ambiente:", erro);
    view.mostrarMensagem(erro.message, true);
  }
}

function cancelarEdicao() {
  idAmbienteEmEdicao = null;
  view.limparFormulario();
  view.mostrarMensagem("");
}

let excluindo = false;

async function confirmarExclusaoAmbiente(id) {
  if (excluindo || salvando) return;

  try {
    // Consulta o ambiente antes da exclusão.
    const ambiente = await buscarAmbientePorId(id);

    const confirmado = window.confirm(
      `Tem certeza que deseja excluir o ambiente "${ambiente.nome}"?\n\n` +
      "Essa ação não poderá ser desfeita.\n" +
      "Ambientes com sensores, leituras ou alertas vinculados não podem ser excluídos."
    );

    if (!confirmado) return;

    excluindo = true;

    await excluirAmbiente(id);

    if (idAmbienteEmEdicao === id) {
      idAmbienteEmEdicao = null;
      view.limparFormulario();
    }

    await carregarAmbientes();

    view.mostrarMensagem("Ambiente excluído com sucesso!");
  } catch (erro) {
    console.error("Erro ao excluir ambiente:", erro);
    view.mostrarMensagem(erro.message, true);
  } finally {
    excluindo = false;
  }
}


async function salvarAmbiente(evento) {
  evento.preventDefault();

  if (salvando) return;

  try {
    const dados = view.obterDadosFormulario();

    salvando = true;
    view.definirSalvando(true);

    if (idAmbienteEmEdicao === null) {
      await cadastrarAmbiente(dados);
      view.mostrarMensagem("Ambiente cadastrado com sucesso!");
    } else {
      await atualizarAmbiente(idAmbienteEmEdicao, dados);
      view.mostrarMensagem("Ambiente atualizado com sucesso!");
    }

    idAmbienteEmEdicao = null;
    view.limparFormulario();

    await carregarAmbientes();
  } catch (erro) {
    console.error("Erro ao salvar ambiente:", erro);
    view.mostrarMensagem(erro.message, true);
  } finally {
    salvando = false;
    view.definirSalvando(false);
  }
}


let recuperandoMonitoramento = false;

async function recuperarMonitoramentoArduino() {
  if (recuperandoMonitoramento || transferindoMonitoramento) {
    return;
  }

  const botao = document.getElementById(
    "botaoRecuperarMonitoramento"
  );

  const estadoTexto = document.getElementById(
    "estadoMonitoramento"
  );

  try {
    const respostaEstado = await fetch(
      "http://127.0.0.1:3000/ambientes/monitoramento/estado",
      {
        credentials: "include",
        cache: "no-store",
      }
    );

    const resultadoEstado = await respostaEstado.json();

    if (!respostaEstado.ok) {
      throw new Error(
        resultadoEstado.erro || "Não foi possível consultar o Arduino."
      );
    }

    const dados = resultadoEstado.dados;

    if (dados.estado !== "ACTIVE_IDLE" || !dados.sensores_validos) {
      throw new Error(
        "O Arduino não está livre ou os sensores estão inválidos."
      );
    }

    const nomeAmbiente =
      dados.ambiente_monitorado?.nome || "Ambiente desconhecido";

    const confirmado = window.confirm(
      `Recuperar o monitoramento de "${nomeAmbiente}"?\n\n` +
      "Antes de confirmar:\n" +
      "1. Verifique fisicamente a ocupação do laboratório.\n" +
      "2. Confira se ela corresponde ao valor exibido no sistema.\n" +
      "3. Confira se os sensores estão livres e o Arduino está conectado.\n\n" +
      "Confirma que realizou essas verificações?"
    );

    if (!confirmado) return;

    recuperandoMonitoramento = true;
    botao.disabled = true;
    estadoTexto.textContent = "Recuperando monitoramento...";

    const resposta = await fetch(
      "http://127.0.0.1:3000/ambientes/monitoramento/recuperar",
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          confirmacao_manual: true,
        }),
      }
    );

    const resultado = await resposta.json();

    if (!resposta.ok) {
      throw new Error(
        resultado.erro || "Não foi possível recuperar o monitoramento."
      );
    }

    estadoTexto.textContent =
      `Monitoramento recuperado: ${nomeAmbiente}.`;

    view.mostrarMensagem(
      "Recuperação administrativa concluída com sucesso!"
    );

    await carregarAmbientes();
  } catch (erro) {
    console.error("Erro na recuperação:", erro);

    estadoTexto.textContent = "Monitoramento não recuperado.";
    view.mostrarMensagem(erro.message, true);
  } finally {
    recuperandoMonitoramento = false;
    if (botao) botao.disabled = false;
  }
}



async function iniciarAmbientes() {
  const autenticado = await verificarSessao();

  if (!autenticado) return;

  view.formulario?.addEventListener("submit", salvarAmbiente);

  view.botaoCancelar?.addEventListener("click", cancelarEdicao);

  document
  .getElementById("botaoRecuperarMonitoramento")
  ?.addEventListener("click", recuperarMonitoramentoArduino);

  view.lista?.addEventListener("click", (evento) => {
  const botao = evento.target.closest("button[data-acao]");

  if (!botao) return;

  const id = Number(botao.dataset.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return;
  }

  if (botao.dataset.acao === "editar") {
    editarAmbiente(id);
  }

  if (botao.dataset.acao === "excluir") {
    confirmarExclusaoAmbiente(id);
  }

  if (botao.dataset.acao === "ativar") {
  ativarMonitoramentoAmbiente(id);
  }

  });


  document
    .getElementById("botaoAtualizarAmbientes")
    ?.addEventListener("click", carregarAmbientes);

  await carregarAmbientes();
}

iniciarAmbientes();
