
import {
  buscarOcupacaoPublica,
  listarAmbientesPublicos,
} from "../models/consulta.model.js";

import {
  renderizarOcupacaoPublica,
  mostrarErroConsulta,
} from "../views/consulta.view.js";

const INTERVALO_ATUALIZACAO = 10000;

let idAmbienteSelecionado = null;
let versaoConsulta = 0;

// Carrega a lista pública de ambientes.
async function carregarAmbientes() {
  const seletor = document.getElementById(
    "seletorAmbienteConsulta"
  );

  if (!seletor) return false;

  try {
    const ambientes = await listarAmbientesPublicos();

    seletor.replaceChildren();

    if (!ambientes.length) {
      seletor.add(new Option("Nenhum ambiente cadastrado", ""));
      seletor.disabled = true;
      mostrarErroConsulta("Nenhum ambiente disponível.");
      return false;
    }

    for (const ambiente of ambientes) {
      seletor.add(
        new Option(
          ambiente.nome,
          String(ambiente.id_ambiente)
        )
      );
    }

    // Seleciona o Laboratório TADS inicialmente, se existir.
    const ambientePadrao = ambientes.find(
      (ambiente) => ambiente.id_ambiente === 1
    );

    idAmbienteSelecionado = ambientePadrao
      ? ambientePadrao.id_ambiente
      : ambientes[0].id_ambiente;

    seletor.value = String(idAmbienteSelecionado);
    seletor.disabled = false;

    return true;
  } catch (erro) {
    console.error("Erro ao listar ambientes:", erro);

    seletor.replaceChildren(
      new Option("Erro ao carregar ambientes", "")
    );

    seletor.disabled = true;

    mostrarErroConsulta(
      "Não foi possível carregar os ambientes."
    );

    return false;
  }
}

// Busca a ocupação do ambiente selecionado.
async function atualizarOcupacao() {
  if (idAmbienteSelecionado === null) return;

  const id = idAmbienteSelecionado;
  const versao = ++versaoConsulta;

  try {
    const dados = await buscarOcupacaoPublica(id);

    // Ignora respostas antigas após uma troca de ambiente.
    if (
      versao !== versaoConsulta ||
      id !== idAmbienteSelecionado
    ) {
      return;
    }

    renderizarOcupacaoPublica(dados);
  } catch (erro) {
    if (
      versao !== versaoConsulta ||
      id !== idAmbienteSelecionado
    ) {
      return;
    }

    console.error("Erro ao atualizar ocupação:", erro);

    mostrarErroConsulta(
      "Não foi possível atualizar a ocupação. Tente novamente."
    );
  }
}

// Inicializa a página de consulta pública.
async function iniciarConsultaPublica() {
  const carregou = await carregarAmbientes();

  if (!carregou) return;

  const seletor = document.getElementById(
    "seletorAmbienteConsulta"
  );

  seletor.addEventListener("change", () => {
    const novoId = Number(seletor.value);

    if (
      !Number.isSafeInteger(novoId) ||
      novoId <= 0
    ) {
      return;
    }

    idAmbienteSelecionado = novoId;

    // Invalida qualquer resposta anterior.
    versaoConsulta++;

    // Atualiza imediatamente ao trocar de ambiente.
    atualizarOcupacao();
  });

  // Primeira consulta.
  await atualizarOcupacao();

  // Atualiza automaticamente a cada 10 segundos.
  setInterval(
    atualizarOcupacao,
    INTERVALO_ATUALIZACAO
  );
}

iniciarConsultaPublica();
