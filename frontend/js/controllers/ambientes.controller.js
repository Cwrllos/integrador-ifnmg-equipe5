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

async function iniciarAmbientes() {
  const autenticado = await verificarSessao();

  if (!autenticado) return;

  view.formulario?.addEventListener("submit", salvarAmbiente);

  view.botaoCancelar?.addEventListener("click", cancelarEdicao);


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
});


  document
    .getElementById("botaoAtualizarAmbientes")
    ?.addEventListener("click", carregarAmbientes);

  await carregarAmbientes();
}

iniciarAmbientes();
